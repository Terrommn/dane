//! Rutinas por cuenta: copia de plantilla, edición, cantidades y aislamiento.
mod common;
use axum::http::StatusCode;
use common::TestApp;
use serde_json::{Value, json};
use sqlx::PgPool;

#[sqlx::test(migrator = "persistence::MIGRATOR")]
async fn templates_are_independent_and_retries_do_not_duplicate_habits(pool: PgPool) {
    let t = TestApp::new(pool);
    let a = t.login(111).await;
    let b = t.login(222).await;
    let (_, initial) = a.get("/morning-routine").await;
    assert_eq!(initial["version"], 0);
    let (st, first) = a
        .post("/morning-routine/templates/quantities", json!({"version":0}))
        .await;
    assert_eq!(st, StatusCode::OK, "{first}");
    let (st, second) = b
        .post("/morning-routine/templates/minimal", json!({"version":0}))
        .await;
    assert_eq!(st, StatusCode::OK, "{second}");
    assert_eq!(first["items"].as_array().unwrap().len(), 3);
    assert_eq!(second["items"].as_array().unwrap().len(), 2);
    let (st, _) = a
        .post("/morning-routine/templates/quantities", json!({"version":0}))
        .await;
    assert_eq!(st, StatusCode::CONFLICT);
    let (_, habits) = a.get("/habits").await;
    assert_eq!(habits.as_array().unwrap().len(), 3);
    let mut items = first["items"].as_array().unwrap().clone();
    items.reverse();
    let (st, saved) = a
        .put(
            "/morning-routine",
            json!({"version":first["version"], "name":"Mi lista", "items":items}),
        )
        .await;
    assert_eq!(st, StatusCode::OK, "{saved}");
    let (_, reloaded) = a.get("/morning-routine").await;
    assert_eq!(reloaded, saved);
    assert_eq!(reloaded["items"][0], first["items"][2]);
    let (_, untouched) = b.get("/morning-routine").await;
    assert_eq!(untouched, second);
    let (st, _) = a
        .put(
            "/morning-routine",
            json!({"version":first["version"], "name":"Obsoleta", "items":[]}),
        )
        .await;
    assert_eq!(st, StatusCode::CONFLICT);
    let (st, _) = b
        .put(
            "/morning-routine",
            json!({"version":second["version"], "name":"Otra", "items":first["items"]}),
        )
        .await;
    assert_eq!(st, StatusCode::NOT_FOUND);
    let (_, view) = a.get("/checkins/2026-11-12/view").await;
    assert_eq!(view["morning_routine"], saved);
}

#[sqlx::test(migrator = "persistence::MIGRATOR")]
async fn required_values_are_checked_in_both_entry_paths_and_accounts_remain_separate(pool: PgPool) {
    let t = TestApp::new(pool);
    let a = t.login(111).await;
    let b = t.login(222).await;
    let (_, routine) = a
        .post("/morning-routine/templates/quantities", json!({"version":0}))
        .await;
    let id = routine["items"][1]["habit_id"].as_str().unwrap();
    let path = format!("/habits/{id}/entries/2026-11-12");
    let (st, _) = a.put(&path, json!({"status":"done"})).await;
    assert_eq!(st, StatusCode::UNPROCESSABLE_ENTITY);
    let (st, _) = a
        .put(
            "/checkins/2026-11-12",
            json!({"version":0,"habits":[{"habit_id":id,"status":"done"}]}),
        )
        .await;
    assert_eq!(st, StatusCode::UNPROCESSABLE_ENTITY);
    let (st, saved) = a.put("/checkins/2026-11-12", json!({"version":0,"morning_done":true,"habits":[{"habit_id":id,"status":"done","quantity":"15"}]})).await;
    assert_eq!(st, StatusCode::OK, "{saved}");
    assert!(saved["checkin"]["morning_done_at"].is_string());
    assert_eq!(saved["habit_entries"][0]["quantity"], "15.000");
    let (_, view) = a.get("/checkins/2026-11-12/view").await;
    assert_eq!(view["habit_entries"][0]["quantity"], "15.000");
    let counter = routine["items"][2]["habit_id"].as_str().unwrap();
    let (st, precise) = a
        .put(
            &format!("/habits/{counter}/entries/2026-11-12"),
            json!({"status":"done", "quantity":"0.125"}),
        )
        .await;
    assert_eq!(st, StatusCode::OK, "{precise}");
    assert_eq!(precise["quantity"], "0.125");
    let (_, other) = b.get("/checkins/2026-11-12/view").await;
    assert!(other["habit_entries"].as_array().unwrap().is_empty());
    assert_eq!(other["morning_routine"]["version"], 0);
    // Un vínculo automático no puede saltarse la obligación de registrar una cantidad.
    let (st, _) = a
        .put("/habit-links/weight_logged", json!({"habit_id":counter}))
        .await;
    assert_eq!(st, StatusCode::OK);
    let (st, _) = a
        .put("/checkins/2026-11-11", json!({"version":0,"weight_kg":"70"}))
        .await;
    assert_eq!(st, StatusCode::OK);
    let (_, prior) = a.get("/checkins/2026-11-11/view").await;
    assert!(prior["habit_entries"].as_array().unwrap().is_empty());
    let (st, _) = b.put(&path, json!({"status":"done","quantity":"20"})).await;
    assert_eq!(st, StatusCode::NOT_FOUND);
}

#[sqlx::test(migrator = "persistence::MIGRATOR")]
async fn invalid_configuration_is_atomic(pool: PgPool) {
    let t = TestApp::new(pool);
    let a = t.login(111).await;
    let (_, routine) = a
        .post("/morning-routine/templates/quantities", json!({"version":0}))
        .await;
    let mut items: Vec<Value> = routine["items"].as_array().unwrap().clone();
    items[2]["increment"] = json!("0");
    let (st, _) = a
        .put(
            "/morning-routine",
            json!({"name":"Cambio inválido","version":routine["version"],"items":items}),
        )
        .await;
    assert_eq!(st, StatusCode::UNPROCESSABLE_ENTITY);
    let (_, current) = a.get("/morning-routine").await;
    assert_eq!(current, routine);
    items = routine["items"].as_array().unwrap().clone();
    items.push(items[0].clone());
    let (st, _) = a
        .put(
            "/morning-routine",
            json!({"name":"Duplicada","version":routine["version"],"items":items}),
        )
        .await;
    assert_eq!(st, StatusCode::UNPROCESSABLE_ENTITY);
    let (st, _) = a
        .post("/morning-routine/templates/missing", json!({"version":0}))
        .await;
    assert_eq!(st, StatusCode::UNPROCESSABLE_ENTITY);
}
