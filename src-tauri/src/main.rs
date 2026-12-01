#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if agy_usage_lib::run_statusline_capture_if_requested() {
        return;
    }
    agy_usage_lib::run()
}
