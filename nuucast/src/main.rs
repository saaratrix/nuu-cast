mod explorer;
mod uploader;
mod io;
mod file_fetcher;
mod html;
mod deleter;
mod converters;
mod api;
mod renamer;

use std::collections::HashMap;
use axum::{Form, Router};
use axum::extract::{DefaultBodyLimit, Path};
use axum::http::{Method, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, delete, put, post, patch};
use local_ip_address::local_ip;
use tower_http::cors::CorsLayer;
use tower_http::services::ServeDir;
use crate::io::file_utility::create_required_folders;

#[tokio::main]
async fn main() {
    let upload_max_size = 100 * 1024 * 1024 * 1024;

    let _ = create_required_folders();

    let origins = if let Some(url) = std::env::var("NUUWATCH_API_URL")
        .ok()
        .filter(|url| !url.is_empty())
    {
        vec![url]
    } else {
        let ip = local_ip().expect("Failed to determine local IP");

        let origins = vec![
            "http://localhost:3001".to_string(),
            format!("http://{}:3001", ip),
        ];

        println!(
            "NUUWATCH_API_URL not configured, allowing CORS origins: {:?}",
            origins
        );

        origins
    };

    let cors = CorsLayer::new()
        .allow_origin(
            origins
                .iter()
                .map(|origin| origin.parse::<axum::http::HeaderValue>().unwrap())
                .collect::<Vec<_>>()
        )
        .allow_methods([Method::GET]);

    let app = Router::new()
        .nest_service("/static", ServeDir::new("static"))
        .route("/stream/{*path}", get(file_fetcher::stream_file))
        .route("/file/{*path}", get(file_fetcher::get_file))
        .route("/{*path}", get(explorer::explore_path_wildcard))
        .route("/{*path}", put(uploader::handle_upload).layer(DefaultBodyLimit::max(upload_max_size)))
        .route("/{*path}", delete(deleter::delete_path))
        .route("/{*path}", patch(renamer::rename_path))
        .route("/delete_path/{*path}", post(delete_form_method_override))
        .route("/", get(explorer::explore_path_root))
        // Api routes:
        .route("/api/files/{*path}", get(api::get_files))
        .layer(cors);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn delete_form_method_override(
    axum_path: Path<String>,
    Form(form): Form<HashMap<String, String>>,
) -> impl IntoResponse {
    if form.get("_method") == Some(&"DELETE".to_string()) {
        deleter::delete_path(axum_path).await.into_response()
    } else {
        StatusCode::METHOD_NOT_ALLOWED.into_response()
    }
}