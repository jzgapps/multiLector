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

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_config, start_bridge, stop_bridge])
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
