//! Reading a vendor database must not create a WAL or shared memory next to it.
//! Never opt out of SQLite locking on a live database, even on a failed read.
use rusqlite::{Connection, OpenFlags};
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

pub(crate) struct LogDb {
    conn: Connection,
    // Drop the connection before removing the private snapshot on Windows.
    _scratch: Option<tempfile::TempDir>,
}

impl std::ops::Deref for LogDb {
    type Target = Connection;
    fn deref(&self) -> &Connection {
        &self.conn
    }
}

fn sibling(path: &Path, suffix: &str) -> PathBuf {
    let mut s = path.as_os_str().to_owned();
    s.push(suffix);
    PathBuf::from(s)
}

fn stamp(path: &Path) -> io::Result<Option<(u64, SystemTime)>> {
    match fs::metadata(path) {
        Ok(m) => Ok(Some((m.len(), m.modified()?))),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

fn snapshot(path: &Path) -> io::Result<Option<tempfile::TempDir>> {
    let wal = sibling(path, "-wal");
    let journal = sibling(path, "-journal");
    let stamps = || -> io::Result<_> { Ok([stamp(path)?, stamp(&wal)?, stamp(&journal)?]) };
    let before = stamps()?;
    let mut header = [0u8; 20];
    File::open(path)?.read_exact(&mut header)?;
    if header[18] != 2 && header[19] != 2 && before[1].is_none() {
        return Ok(None);
    }
    // Exclusive locking mode can have committed frames but no shared index.
    // A missing index also occurs during recovery. Let the owner finish first.
    if before[1].is_some_and(|s| s.0 > 0) && stamp(&sibling(path, "-shm"))?.is_none() {
        return Err(io::Error::new(
            io::ErrorKind::WouldBlock,
            "WAL index unavailable",
        ));
    }
    // Copy both files. SQLite validates WAL checksums and ignores uncommitted
    // frames. The destination has its own wal-index, unrelated to the writer.
    let mut builder = tempfile::Builder::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        builder.permissions(fs::Permissions::from_mode(0o700));
    }
    let scratch = builder.prefix("vibebar-log-").tempdir()?;
    let copy = scratch.path().join("log.db");
    for (source, target) in [(path, copy.clone()), (&wal, sibling(&copy, "-wal"))] {
        if source == wal && before[1].is_none() {
            continue;
        }
        // Do not inherit a read-only attribute or permissive source ACL.
        let len = before[usize::from(source == wal)]
            .ok_or(io::ErrorKind::NotFound)?
            .0;
        if io::copy(
            &mut File::open(source)?.take(len),
            &mut File::create(target)?,
        )? != len
        {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
    }
    if stamps()? != before || before[2].is_some_and(|s| s.0 > 0) {
        return Err(io::Error::new(
            io::ErrorKind::WouldBlock,
            "database changed while copying",
        ));
    }
    Ok(Some(scratch))
}

pub(crate) fn open(path: &Path) -> Result<LogDb, String> {
    let scratch = snapshot(path).map_err(|e| e.to_string())?;
    let db = scratch.as_ref().map(|d| d.path().join("log.db"));
    let conn = Connection::open_with_flags(
        db.as_deref().unwrap_or(path),
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|e| e.to_string())?;
    conn.busy_timeout(Duration::from_millis(40))
        .map_err(|e| e.to_string())?;
    conn.execute_batch("PRAGMA query_only = ON; BEGIN DEFERRED;")
        .map_err(|e| e.to_string())?;
    conn.query_row("SELECT count(*) FROM sqlite_schema", [], |_| Ok(()))
        .map_err(|e| e.to_string())?;
    Ok(LogDb {
        conn,
        _scratch: scratch,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exclusive_transaction_is_retried_without_dirty_reads() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("source");
        let c = Connection::open(&p).unwrap();
        c.execute_batch("CREATE TABLE t(x); BEGIN EXCLUSIVE; INSERT INTO t VALUES (1)")
            .unwrap();
        assert!(open(&p).is_err());
        c.execute_batch("ROLLBACK").unwrap();
        assert_eq!(
            open(&p)
                .unwrap()
                .query_row("SELECT count(*) FROM t", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            0
        );
    }

    #[test]
    fn includes_committed_wal_frames_and_leaves_no_source_sidecars() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("source");
        let c = Connection::open(&p).unwrap();
        c.execute_batch("PRAGMA journal_mode=WAL; CREATE TABLE t(x); INSERT INTO t VALUES (1); BEGIN; INSERT INTO t VALUES (2)").unwrap();
        let count = || {
            open(&p)
                .unwrap()
                .query_row("SELECT count(*) FROM t", [], |r| r.get::<_, i64>(0))
                .unwrap()
        };
        assert_eq!(count(), 1);
        drop(c);
        assert_eq!(count(), 1);
        assert!(!sibling(&p, "-wal").exists());
        assert!(!sibling(&p, "-shm").exists());
    }
}
