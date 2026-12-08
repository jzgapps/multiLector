use axum::{http::StatusCode, routing::post, Json, Router};
use serde::Deserialize;
use std::time::Duration;
use tokio::io::AsyncWriteExt;
use tower_http::services::ServeDir;

// El navegador no puede abrir sockets TCP crudos: el frontend manda el texto
// a este endpoint y el servidor Rust lo escribe al IP/puerto configurados.
#[derive(Deserialize)]
struct TcpPayload {
    ip: String,
    port: u16,
    data: String,
}

async fn write_tcp(addr: &str, data: &str) -> std::io::Result<usize> {
    let mut stream = tokio::net::TcpStream::connect(addr).await?;
    stream.write_all(data.as_bytes()).await?;
    stream.flush().await?;
    Ok(data.len())
}

async fn send_tcp(Json(p): Json<TcpPayload>) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    if p.ip.trim().is_empty() {
        return Err((StatusCode::BAD_REQUEST, "IP vacia".into()));
    }
    let addr = format!("{}:{}", p.ip.trim(), p.port);
    match tokio::time::timeout(Duration::from_secs(5), write_tcp(&addr, &p.data)).await {
        Ok(Ok(n)) => Ok(Json(serde_json::json!({ "sent": n }))),
        Ok(Err(e)) => Err((
            StatusCode::BAD_GATEWAY,
            format!("No se pudo conectar a {addr}: {e}"),
        )),
        Err(_) => Err((
            StatusCode::GATEWAY_TIMEOUT,
            format!("Tiempo de espera agotado al conectar a {addr}"),
        )),
    }
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8080);

    let app = Router::new()
        .route("/api/tcp", post(send_tcp))
        .fallback_service(ServeDir::new("static").append_index_html_on_directories(true));

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port))
        .await
        .expect("no se pudo abrir el puerto");
    println!("multiLector escuchando en http://0.0.0.0:{port}");
    axum::serve(listener, app).await.expect("servidor detenido");
}
