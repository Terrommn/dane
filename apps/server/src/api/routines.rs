//! Rutina de mañana: plantillas iniciales copiadas a hábitos propios, nunca perfiles compartidos.
use super::{
    audit,
    habits::{today, user_ctx},
};
use crate::{
    auth::AuthUser,
    error::{ApiError, ApiResult},
    state::AppState,
};
use axum::{
    Json,
    extract::{Path, State},
};
use persistence::{
    RepoError,
    repos::{
        habits,
        routines::{self as repo, MorningRoutine, RoutineItem},
    },
};
use rust_decimal::Decimal;
use serde::Deserialize;
use utoipa::ToSchema;
use utoipa_axum::{router::OpenApiRouter, routes};

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(get_routine, put_routine))
        .routes(routes!(apply_template))
}
#[utoipa::path(get, path = "/morning-routine", tag = "routines", responses((status = 200, body = MorningRoutine)))]
async fn get_routine(State(s): State<AppState>, auth: AuthUser) -> ApiResult<Json<MorningRoutine>> {
    Ok(Json(repo::get(&s.pool, auth.user_id).await?))
}
#[derive(Deserialize, ToSchema)]
pub struct RoutineBody {
    pub name: String,
    pub version: i32,
    pub items: Vec<RoutineItem>,
}
#[utoipa::path(put, path = "/morning-routine", tag = "routines", request_body = RoutineBody,
    responses((status = 200, body = MorningRoutine), (status = 409, body = crate::error::ErrorBody)))]
async fn put_routine(
    State(s): State<AppState>,
    auth: AuthUser,
    Json(b): Json<RoutineBody>,
) -> ApiResult<Json<MorningRoutine>> {
    let name = domain::text::required("name", &b.name, 100)?;
    if b.items.len() > 50 {
        return Err(ApiError::validation("items", "máximo 50 hábitos"));
    }
    let mut seen = std::collections::HashSet::new();
    let mut tx = s.pool.begin().await?;
    for item in &b.items {
        if !seen.insert(item.habit_id) {
            return Err(ApiError::validation("items", "no repitas un hábito"));
        }
        let h = habits::get(&mut *tx, auth.user_id, item.habit_id).await?;
        if h.archived_at.is_some() {
            return Err(ApiError::validation("items", "elige hábitos activos"));
        }
        if !["checkbox", "value", "counter"].contains(&item.input_mode.as_str()) {
            return Err(ApiError::validation("input_mode", "checkbox, value o counter"));
        }
        if item.input_mode != "checkbox" && h.unit.as_deref().is_none_or(|u| u.trim().is_empty()) {
            return Err(ApiError::validation(
                "unit",
                "el hábito necesita una unidad para registrar cantidades",
            ));
        }
        if (item.input_mode == "counter") != item.increment.is_some()
            || item
                .increment
                .is_some_and(|n| n <= Decimal::ZERO || n.scale() > 3 || n >= Decimal::from(10_000_000))
        {
            return Err(ApiError::validation(
                "increment",
                "solo el contador lleva un incremento positivo, con hasta 3 decimales y menor a 10000000",
            ));
        }
    }
    if !repo::replace(&mut tx, auth.user_id, &name, b.version, &b.items).await? {
        tx.rollback().await?;
        return Err(RepoError::Conflict(
            serde_json::to_value(repo::get(&s.pool, auth.user_id).await?).unwrap_or_default(),
        )
        .into());
    }
    tx.commit().await?;
    audit(
        &s,
        auth.user_id,
        "routine",
        None,
        "update",
        serde_json::json!({"items":b.items.len()}),
    )
    .await;
    Ok(Json(repo::get(&s.pool, auth.user_id).await?))
}
#[derive(Deserialize, ToSchema)]
pub struct RoutineTemplateBody {
    pub version: i32,
}

/// Las plantillas son puntos de partida explícitos; no reemplazan rutinas ya configuradas.
#[utoipa::path(post, path = "/morning-routine/templates/{key}", tag = "routines", request_body = RoutineTemplateBody,
    responses((status = 200, body = MorningRoutine), (status = 409, body = crate::error::ErrorBody)))]
async fn apply_template(
    State(s): State<AppState>,
    auth: AuthUser,
    Path(key): Path<String>,
    Json(b): Json<RoutineTemplateBody>,
) -> ApiResult<Json<MorningRoutine>> {
    let specs: Vec<(&str, Option<&str>, &str, Option<Decimal>)> = match key.as_str() {
        "blank" => vec![],
        "minimal" => vec![
            ("Preparar mi espacio", None, "checkbox", None),
            ("Revisar mi día", None, "checkbox", None),
        ],
        "quantities" => vec![
            ("Preparar mi espacio", None, "checkbox", None),
            ("Moverme", Some("min"), "value", None),
            ("Leer", Some("páginas"), "counter", Some(Decimal::ONE)),
        ],
        _ => return Err(ApiError::validation("key", "plantilla inexistente")),
    };
    let (tz, _) = user_ctx(&s.pool, auth.user_id).await?;
    let date = today(&s, tz);
    let mut tx = s.pool.begin().await?;
    if b.version != 0 || !repo::replace(&mut tx, auth.user_id, "Mi mañana", 0, &[]).await? {
        tx.rollback().await?;
        return Err(RepoError::Conflict(
            serde_json::to_value(repo::get(&s.pool, auth.user_id).await?).unwrap_or_default(),
        )
        .into());
    }
    let mut items = vec![];
    for (position, (name, unit, mode, increment)) in specs.into_iter().enumerate() {
        let h = habits::create(
            &mut tx,
            auth.user_id,
            &habits::NewHabit {
                name,
                kind: "custom",
                fixed_key: None,
                goal_id: None,
                area_id: None,
                unit,
                description: "",
                position: position as i32,
                created_on: date,
            },
            &habits::NewVersion {
                valid_from: date,
                valid_to: None,
                frequency: "daily",
                weekdays: None,
                times_per_week: None,
                target_quantity: None,
            },
        )
        .await?;
        items.push(RoutineItem {
            habit_id: h.id,
            input_mode: mode.into(),
            increment,
        });
    }
    repo::replace(&mut tx, auth.user_id, "Mi mañana", 1, &items).await?;
    tx.commit().await?;
    audit(
        &s,
        auth.user_id,
        "routine",
        None,
        "apply_template",
        serde_json::json!({"template":key}),
    )
    .await;
    Ok(Json(repo::get(&s.pool, auth.user_id).await?))
}

/// La obligación del dato se comprueba también fuera de la pantalla de rutina.
pub async fn validate_quantity(
    pool: &sqlx::PgPool,
    user: uuid::Uuid,
    habit: uuid::Uuid,
    status: domain::habits::EntryStatus,
    quantity: Option<Decimal>,
) -> ApiResult<()> {
    if quantity.is_some_and(|q| q.scale() > 3 || q >= Decimal::from(100_000_000_000_i64)) {
        return Err(ApiError::validation(
            "quantity",
            "máximo 3 decimales y cantidad menor a 100000000000",
        ));
    }
    if status == domain::habits::EntryStatus::Done {
        let needs_value: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM morning_routine_items WHERE user_id=$1 AND habit_id=$2 AND input_mode IN ('value','counter'))")
            .bind(user).bind(habit).fetch_one(pool).await?;
        if needs_value && quantity.is_none() {
            return Err(ApiError::validation(
                "quantity",
                "este hábito requiere una cantidad al marcarlo",
            ));
        }
    }
    Ok(())
}
