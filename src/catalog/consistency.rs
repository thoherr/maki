//! `consistency` section of `Catalog`: the stored state of one asset as
//! `maki doctor` compares it with the sidecar.

use std::collections::{HashMap, HashSet};

use super::*;

/// The columns of one `assets` row that doctor checks, as stored.
#[derive(Debug)]
pub struct StoredAssetRow {
    pub name: Option<String>,
    pub created_at: String,
    pub asset_type: String,
    pub tags_json: String,
    pub description: Option<String>,
    pub rating: Option<i64>,
    pub color_label: Option<String>,
    pub best_variant_hash: Option<String>,
    pub primary_variant_format: Option<String>,
    pub variant_count: i64,
    pub preview_rotation: Option<i64>,
    pub preview_variant: Option<String>,
    pub leaf_tag_count: i64,
    pub face_count: i64,
    pub tag_sources_json: String,
}

impl Catalog {
    /// The stored `assets` row of one asset (an error when it is missing).
    pub fn stored_asset_row(&self, asset_id: &str) -> Result<StoredAssetRow> {
        Ok(self.conn.query_row(
            "SELECT name, created_at, asset_type, tags, description, rating, color_label, \
             best_variant_hash, primary_variant_format, variant_count, preview_rotation, \
             preview_variant, leaf_tag_count, COALESCE(face_count, 0), \
             COALESCE(tag_sources, '{}') \
             FROM assets WHERE id = ?1",
            rusqlite::params![asset_id],
            |r| {
                Ok(StoredAssetRow {
                    name: r.get(0)?,
                    created_at: r.get(1)?,
                    asset_type: r.get(2)?,
                    tags_json: r.get(3)?,
                    description: r.get(4)?,
                    rating: r.get(5)?,
                    color_label: r.get(6)?,
                    best_variant_hash: r.get(7)?,
                    primary_variant_format: r.get(8)?,
                    variant_count: r.get(9)?,
                    preview_rotation: r.get(10)?,
                    preview_variant: r.get(11)?,
                    leaf_tag_count: r.get(12)?,
                    face_count: r.get(13)?,
                    tag_sources_json: r.get(14)?,
                })
            },
        )?)
    }

    /// Number of rows in `faces` for one asset (what `assets.face_count`
    /// denormalizes).
    pub fn count_face_rows(&self, asset_id: &str) -> Result<i64> {
        Ok(self.conn.query_row(
            "SELECT COUNT(*) FROM faces WHERE asset_id = ?1",
            rusqlite::params![asset_id],
            |r| r.get(0),
        )?)
    }

    /// Stored file locations of one asset's variants as
    /// `(content_hash, volume_id, relative_path)`.
    pub fn stored_file_locations(&self, asset_id: &str) -> Result<HashSet<(String, String, String)>> {
        let mut stmt = self.conn.prepare(
            "SELECT fl.content_hash, fl.volume_id, fl.relative_path \
             FROM file_locations fl \
             JOIN variants v ON v.content_hash = fl.content_hash \
             WHERE v.asset_id = ?1",
        )?;
        let rows = stmt.query_map(rusqlite::params![asset_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    /// Stored recipes of one asset's variants: recipe id →
    /// `(content_hash, pending_writeback)`.
    pub fn stored_recipe_states(&self, asset_id: &str) -> Result<HashMap<String, (String, bool)>> {
        let mut stmt = self.conn.prepare(
            "SELECT r.id, r.content_hash, r.pending_writeback \
             FROM recipes r \
             JOIN variants v ON v.content_hash = r.variant_hash \
             WHERE v.asset_id = ?1",
        )?;
        let rows = stmt.query_map(rusqlite::params![asset_id], |r| {
            Ok((r.get::<_, String>(0)?, (r.get::<_, String>(1)?, r.get::<_, i64>(2)? != 0)))
        })?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }
}
