#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::net::{TcpListener, UdpSocket};
use std::os::windows::process::CommandExt;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::thread;

use tauri::menu::{Menu, MenuBuilder, MenuItem, SubmenuBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::Manager;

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

fn show_main(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn hide_main(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.hide();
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
    // fallback: %USERPROFILE%\multiLector (copia del repo en el perfil del usuario)
    if let Some(home) = std::env::var_os("USERPROFILE") {
        starts.push(std::path::PathBuf::from(home).join("multiLector"));
    }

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

fn node_ok() -> bool {
    match Command::new("node").arg("--version").creation_flags(0x08000000).output() {
        Ok(o) => String::from_utf8_lossy(&o.stdout)
            .trim()
            .strip_prefix('v')
            .and_then(|v| v.split('.').next())
            .and_then(|n| n.parse::<u32>().ok())
            .map(|n| n >= 18)
            .unwrap_or(false),
        Err(_) => false,
    }
}

fn webview2_ok() -> bool {
    if let Ok(dir) = std::env::var("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER") {
        if std::path::Path::new(&dir).join("msedgewebview2.exe").exists() {
            return true;
        }
    }
    const KEYS: [&str; 3] = [
        r"HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        r"HKLM\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        r"HKCU\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
    ];
    for key in KEYS {
        if let Ok(out) = Command::new("reg").args(["query", key, "/v", "pv"]).output() {
            let s = String::from_utf8_lossy(&out.stdout);
            if out.status.success() && s.contains("pv") && !s.contains("0.0.0.0") {
                return true;
            }
        }
    }

    // Buscar el binario directamente en rutas tipicas de instalacion
    let typical_paths = [
        r"C:\Program Files\Microsoft\EdgeWebView\Application\msedgewebview2.exe",
        r"C:\Program Files (x86)\Microsoft\EdgeWebView\Application\msedgewebview2.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedgewebview2.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedgewebview2.exe",
    ];
    for path in typical_paths {
        if std::path::Path::new(path).exists() {
            return true;
        }
    }

    // Si Edge esta instalado, usualmente trae WebView2 (especialmente Win 11)
    let edge_paths = [
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    ];
    for path in edge_paths {
        if std::path::Path::new(path).exists() {
            return true;
        }
    }

    false
}

fn install_ok() -> bool {
    find_multilector_dir()
        .map(|d| d.join("node_modules").join("selfsigned").join("package.json").exists())
        .unwrap_or(false)
}

fn requirements_missing() -> Vec<&'static str> {
    let mut missing = Vec::new();
    if !node_ok() {
        missing.push("Node.js 18 o superior");
    }
    if !webview2_ok() {
        missing.push("Microsoft Edge WebView2 Runtime");
    }
    if !install_ok() {
        missing.push("Instalacion completa (server/static/node_modules)");
    }
    missing
}

// Verificacion silenciosa al arrancar: si todo OK, el Bridge sigue normal.
// Si falta algo, abre el TUI de consola (setup/req-check.ps1) para instalarlo
// desde ahi; el Bridge solo continua cuando la verificacion este en verde.
fn ensure_requirements() -> bool {
    if requirements_missing().is_empty() {
        return true;
    }
    // setup/req-check.ps1 subiendo desde el exe y desde el cwd
    let mut starts = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(p) = exe.parent() {
            starts.push(p.to_path_buf());
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        starts.push(cwd);
    }
    let mut script = None;
    'outer: for start in starts {
        let mut dir = start;
        for _ in 0..8 {
            let candidate = dir.join("setup").join("req-check.ps1");
            if candidate.exists() {
                script = Some(candidate);
                break 'outer;
            }
            if !dir.pop() {
                break;
            }
        }
    }
    if let Some(script) = script {
        let _ = Command::new("powershell")
            .args([
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                script.to_str().unwrap_or(""),
            ])
            .creation_flags(0x00000010) // CREATE_NEW_CONSOLE: el TUI tiene su propia ventana
            .status();
        // Re-verifica; si sigue incompleto, el propio script ya explico el motivo
        return requirements_missing().is_empty();
    }
    true // sin script (caso raro): no bloquear el arranque
}

#[tauri::command]
fn start_bridge(cooldown: Option<u64>) -> Result<BridgeInfo, String> {
    kill_child();
    let ip = get_primary_ip();
    let port = find_free_port();
    let cooldown = cooldown.unwrap_or(800).min(60000);

    let multilector_dir = match find_multilector_dir() {
        Some(d) => d,
        None => {
            return Err(
                "No se encontró la carpeta multiLector (server/local-bridge.js)".to_string(),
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
            "--cooldown",
            &cooldown.to_string(),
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

/// Lanza tcp_receiver_server.exe desde C:\Program Files\tcpReceiverServer\ si existe.
#[tauri::command]
fn launch_tcp_receiver() -> Result<(), String> {
    let exe = std::path::Path::new(r"C:\Program Files\tcpReceiverServer\tcp_receiver_server.exe");
    if !exe.exists() {
        return Err("tcp_receiver_server.exe no encontrado en C:\\Program Files\\tcpReceiverServer".to_string());
    }
    match std::process::Command::new(exe).spawn() {
        Ok(_) => Ok(()),
        Err(e) => Err(format!("No se pudo lanzar tcp_receiver_server: {}", e)),
    }
}

fn main() {
    // Requisitos primero (antes de crear la ventana: sin WebView2 no podria abrirse)
    if !ensure_requirements() {
        return;
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_config, start_bridge, stop_bridge, launch_tcp_receiver])
        // Botón X / Cerrar de la barra de título: minimize a la bandeja en vez de salir
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .setup(|app| {
            // Menú de la barra de título: Archivo > Minimizar a bandeja / Salir
            let minimize =
                MenuItem::with_id(app, "minimize", "Minimizar a bandeja", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;
            let archivo = SubmenuBuilder::new(app, "Archivo")
                .item(&minimize)
                .item(&quit)
                .build()?;
            let menu = MenuBuilder::new(app).items(&[&archivo]).build()?;
            app.set_menu(menu)?;
            app.on_menu_event(|app, event| match event.id().0.as_str() {
                "minimize" => hide_main(app),
                "quit" => {
                    kill_child();
                    app.exit(0);
                }
                _ => {}
            });

            // Icono en la bandeja del sistema: clic derecho > Mostrar / Salir
            let show = MenuItem::with_id(app, "show", "Mostrar", true, None::<&str>)?;
            let tray_quit = MenuItem::with_id(app, "tray-quit", "Salir", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show, &tray_quit])?;
            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("multiLector Bridge")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => show_main(app),
                    "tray-quit" => {
                        kill_child();
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error al ejecutar la aplicación")
        .run(|_app, event| {
            // Tauri puede salir sin volver de run(): matar node aquí igual
            if let tauri::RunEvent::Exit = event {
                kill_child();
            }
        });
    kill_child();
}
