#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::net::{TcpListener, UdpSocket};
use std::os::windows::process::CommandExt;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::thread;

static CHILD_PID: Mutex<Option<u32>> = Mutex::new(None);

fn kill_child() {
    if let Some(pid) = CHILD_PID.lock().ok().and_then(|mut g| g.take()) {
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}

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

// Busca la carpeta del repo multiLector subiendo desde el exe y desde el cwd
fn find_multilector_dir() -> Option<std::path::PathBuf> {
    let mut starts = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(p) = exe.parent() {
            starts.push(p.to_path_buf());
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        starts.push(cwd);
    }
    // fallback: ruta conocida del repo en esta maquina
    starts.push(std::path::PathBuf::from(
        r"D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector",
    ));

    for start in starts {
        let mut dir = start;
        for _ in 0..8 {
            if dir.join("server").join("local-bridge.js").exists() {
                return Some(dir);
            }
            if !dir.pop() {
                break;
            }
        }
    }
    None
}

#[tauri::command]
fn start_bridge() -> Result<BridgeInfo, String> {
    kill_child();
    let ip = get_primary_ip();
    let port = find_free_port();

    let multilector_dir = match find_multilector_dir() {
        Some(d) => d,
        None => {
            return Err(
                "No se encontro la carpeta multiLector (server/local-bridge.js)".to_string(),
            )
        }
    };
    let bridge_script = multilector_dir.join("server").join("local-bridge.js");

    let mut child = match Command::new("node")
        .args(&[
            bridge_script.to_str().unwrap(),
            "--port",
            &port.to_string(),
            "--host",
            "0.0.0.0",
        ])
        .current_dir(&multilector_dir)
        .creation_flags(0x08000000) // CREATE_NO_WINDOW: sin consola negra de node
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
    {
        Ok(c) => c,
        Err(e) => return Err(format!("No se pudo iniciar el puente: {}", e)),
    };
    if let Ok(mut g) = CHILD_PID.lock() {
        *g = Some(child.id());
    }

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
    kill_child();
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_config, start_bridge, stop_bridge])
        .build(tauri::generate_context!())
        .expect("error al ejecutar la aplicacion")
        .run(|_app, event| {
            // Tauri puede salir sin volver de run(): matar node aqui igual
            if let tauri::RunEvent::Exit = event {
                kill_child();
            }
        });
    kill_child();
}
