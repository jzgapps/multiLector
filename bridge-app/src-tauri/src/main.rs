#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::net::{TcpListener, UdpSocket};
use std::process::{Command, Stdio};
use std::thread;

#[derive(Clone, serde::Serialize)]
struct BridgeInfo {
    running: bool,
    url: String,
    ip: String,
    port: u16,
}

fn get_local_ips() -> Vec<String> {
    let mut ips = Vec::new();
    if let Ok(socket) = UdpSocket::bind("0.0.0.0:0") {
        if socket.connect("8.8.8.8:80").is_ok() {
            if let Ok(local_addr) = socket.local_addr() {
                ips.push(local_addr.ip().to_string());
            }
        }
    }
    ips
}

fn get_primary_ip() -> String {
    let ips = get_local_ips();
    ips.into_iter()
        .find(|ip| ip.starts_with("192.") || ip.starts_with("10.") || ip.starts_with("172."))
        .unwrap_or_else(|| "127.0.0.1".to_string())
}

fn find_free_port() -> u16 {
    if let Ok(listener) = TcpListener::bind("0.0.0.0:0") {
        if let Ok(addr) = listener.local_addr() {
            return addr.port();
        }
    }
    8443
}

#[tauri::command]
fn get_config() -> BridgeInfo {
    BridgeInfo {
        running: false,
        url: String::new(),
        ip: get_primary_ip(),
        port: 8443,
    }
}

#[tauri::command]
fn start_bridge() -> Result<BridgeInfo, String> {
    let ip = get_primary_ip();
    let port = find_free_port();

    let exe_dir = match std::env::current_exe() {
        Ok(p) => p,
        Err(_) => return Err("No se pudo obtener la ruta del ejecutable".to_string()),
    };
    let exe_dir = match exe_dir.parent() {
        Some(p) => p.to_path_buf(),
        None => return Err("No se pudo obtener el directorio padre".to_string()),
    };
    let bridge_app_dir = match exe_dir.parent() {
        Some(p) => p.to_path_buf(),
        None => return Err("No se pudo obtener el directorio bridge-app".to_string()),
    };
    let multilector_dir = match bridge_app_dir.parent() {
        Some(p) => p.to_path_buf(),
        None => return Err("No se pudo obtener el directorio multiLector".to_string()),
    };

    let bridge_script = multilector_dir.join("server").join("local-bridge.js");

    if !bridge_script.exists() {
        return Err(format!("No se encontro el puente: {:?}", bridge_script));
    }

    let mut child = match Command::new("node")
        .args(&[
            bridge_script.to_str().unwrap(),
            "--port",
            &port.to_string(),
            "--host",
            "0.0.0.0",
        ])
        .current_dir(&multilector_dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
    {
        Ok(c) => c,
        Err(e) => return Err(format!("No se pudo iniciar el puente: {}", e)),
    };

    let _ = thread::spawn(move || {
        if let Some(mut stdout) = child.stdout.take() {
            let _ = std::io::Read::read_to_string(&mut stdout, &mut String::new());
        }
        let _ = child.wait();
    });

    let url = format!("https://{}:{}", ip, port);

    Ok(BridgeInfo {
        running: true,
        url,
        ip,
        port,
    })
}

#[tauri::command]
fn stop_bridge() -> Result<(), String> {
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_config, start_bridge, stop_bridge])
        .run(tauri::generate_context!())
        .expect("error al ejecutar la aplicacion");
}
