//! Configuración de la mañana, aislada por usuario y con control optimista.
use crate::{RepoResult, Tx};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgExecutor};
use utoipa::ToSchema;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema, FromRow)]
pub struct RoutineItem {
    pub habit_id: Uuid,
    /// checkbox | value (dato obligatorio) | counter (suma rápida).
    pub input_mode: String,
    #[schema(value_type = Option<String>)]
    pub increment: Option<Decimal>,
}
#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct MorningRoutine {
    pub name: String,
    /// Cero indica que todavía no se ha configurado.
    pub version: i32,
    pub items: Vec<RoutineItem>,
}

pub async fn get(db: &sqlx::PgPool, user_id: Uuid) -> RepoResult<MorningRoutine> {
    let mut tx = db.begin().await?;
    // Cabecera y elementos deben pertenecer al mismo guardado.
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
        .execute(&mut *tx)
        .await?;
    let row: Option<(String, i32)> =
        sqlx::query_as("SELECT name, version FROM morning_routines WHERE user_id = $1")
            .bind(user_id)
            .fetch_optional(&mut *tx)
            .await?;
    let (name, version) = row.unwrap_or(("Mi mañana".into(), 0));
    let items = items(&mut *tx, user_id).await?;
    tx.commit().await?;
    Ok(MorningRoutine { name, version, items })
}
pub async fn items(db: impl PgExecutor<'_>, user_id: Uuid) -> RepoResult<Vec<RoutineItem>> {
    Ok(sqlx::query_as("SELECT habit_id, input_mode, increment FROM morning_routine_items WHERE user_id = $1 ORDER BY position")
        .bind(user_id).fetch_all(db).await?)
}
pub async fn replace(
    tx: &mut Tx<'_>,
    user_id: Uuid,
    name: &str,
    version: i32,
    items: &[RoutineItem],
) -> RepoResult<bool> {
    let changed = if version == 0 {
        sqlx::query("INSERT INTO morning_routines (user_id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING")
            .bind(user_id)
            .bind(name)
            .execute(&mut **tx)
            .await?
            .rows_affected()
    } else {
        sqlx::query("UPDATE morning_routines SET name = $2, version = version + 1 WHERE user_id = $1 AND version = $3")
            .bind(user_id).bind(name).bind(version).execute(&mut **tx).await?.rows_affected()
    };
    if changed == 0 {
        return Ok(false);
    }
    sqlx::query("DELETE FROM morning_routine_items WHERE user_id = $1")
        .bind(user_id)
        .execute(&mut **tx)
        .await?;
    for (position, item) in items.iter().enumerate() {
        sqlx::query("INSERT INTO morning_routine_items (user_id, habit_id, position, input_mode, increment) VALUES ($1,$2,$3,$4,$5)")
            .bind(user_id).bind(item.habit_id).bind(position as i32).bind(&item.input_mode).bind(item.increment)
            .execute(&mut **tx).await?;
    }
    Ok(true)
}
