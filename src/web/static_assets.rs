//! Embedded static assets — CSS, JS, fonts, icons compiled into the
//! binary via `include_bytes!` so `maki serve` works without an external
//! asset directory.

use axum::http::header;
use axum::response::{IntoResponse, Response};

use axum::extract::{Path, RawQuery};
use axum::http::StatusCode;

/// Browse-page script modules (`src/web/static/browse/*.js`), served at
/// `/static/browse/<name>`: the sections of the former inline script of
/// `browse.html`, one file each (architecture audit F22.3).
pub(crate) const BROWSE_MODULES: &[(&str, &str)] = &[
    ("form.js", include_str!("static/browse/form.js")),
    ("page-state.js", include_str!("static/browse/page-state.js")),
    ("batch.js", include_str!("static/browse/batch.js")),
    ("grid.js", include_str!("static/browse/grid.js")),
    ("stacks.js", include_str!("static/browse/stacks.js")),
    ("dragdrop.js", include_str!("static/browse/dragdrop.js")),
    ("lightbox-bridge.js", include_str!("static/browse/lightbox-bridge.js")),
    ("keyboard.js", include_str!("static/browse/keyboard.js")),
    ("calendar.js", include_str!("static/browse/calendar.js")),
    ("map.js", include_str!("static/browse/map.js")),
    ("facets.js", include_str!("static/browse/facets.js")),
    ("restore-filter.js", include_str!("static/browse/restore-filter.js")),
    ("browse-context.js", include_str!("static/browse/browse-context.js")),
    ("shortcuts.js", include_str!("static/browse/shortcuts.js")),
];

/// URL of a browse module with a content fingerprint as its query, so the
/// response can be cached forever and a new binary is never paired with
/// a cached script of the old one. Unknown names get no fingerprint (and
/// a 404 when fetched); `every_browse_module_is_served` guards the list.
pub(crate) fn browse_module_url(name: &str) -> String {
    match BROWSE_MODULES.iter().find(|(n, _)| *n == name) {
        Some((_, source)) => format!("/static/browse/{name}?v={}", fingerprint(source)),
        None => format!("/static/browse/{name}"),
    }
}

/// Twelve hex digits of the content's SHA-256: the `?v=` of a static URL.
fn fingerprint(source: &str) -> String {
    use sha2::{Digest, Sha256};
    Sha256::digest(source.as_bytes())[..6].iter().map(|b| format!("{b:02x}")).collect()
}

/// URL of the stylesheet, fingerprinted like the browse modules, so a new
/// binary's pages never render with a cached stylesheet of the old one.
pub(crate) fn style_css_url() -> String {
    format!("/static/style.css?v={}", fingerprint(STYLE_CSS))
}

pub async fn browse_module(Path(name): Path<String>) -> Response {
    match BROWSE_MODULES.iter().find(|(n, _)| *n == name) {
        Some((_, source)) => (
            [
                (header::CONTENT_TYPE, "application/javascript; charset=utf-8"),
                (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
            ],
            *source,
        )
            .into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

const HTMX_JS: &[u8] = include_bytes!("static/htmx.min.js");
const STYLE_CSS: &str = include_str!("static/style.css");

// Leaflet + MarkerCluster
const LEAFLET_JS: &[u8] = include_bytes!("static/leaflet.min.js");
const LEAFLET_CSS: &str = include_str!("static/leaflet.css");
const MARKERCLUSTER_JS: &[u8] = include_bytes!("static/leaflet.markercluster.min.js");
const MARKERCLUSTER_CSS: &str = include_str!("static/MarkerCluster.css");
const MARKERCLUSTER_DEFAULT_CSS: &str = include_str!("static/MarkerCluster.Default.css");

// Brand assets
const FAVICON_ICO: &[u8] = include_bytes!("static/favicon.ico");
const MAKI_ICON_SVG: &[u8] = include_bytes!("static/maki-icon.svg");

// Leaflet marker images
const MARKER_ICON: &[u8] = include_bytes!("static/leaflet-images/marker-icon.png");
const MARKER_ICON_2X: &[u8] = include_bytes!("static/leaflet-images/marker-icon-2x.png");
const MARKER_SHADOW: &[u8] = include_bytes!("static/leaflet-images/marker-shadow.png");
const LAYERS_PNG: &[u8] = include_bytes!("static/leaflet-images/layers.png");
const LAYERS_2X: &[u8] = include_bytes!("static/leaflet-images/layers-2x.png");

pub async fn htmx_js() -> Response {
    (
        [
            (header::CONTENT_TYPE, "application/javascript"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        HTMX_JS,
    )
        .into_response()
}

/// The stylesheet. Requested through `style_css_url` (with `?v=`) it is
/// cached forever; a bare `/static/style.css` is revalidated every time,
/// since nothing in that URL changes when the content does.
pub async fn style_css(RawQuery(query): RawQuery) -> Response {
    let fingerprinted = query.is_some_and(|q| q.starts_with("v="));
    let cache = if fingerprinted { "public, max-age=31536000, immutable" } else { "no-cache" };
    ([(header::CONTENT_TYPE, "text/css"), (header::CACHE_CONTROL, cache)], STYLE_CSS).into_response()
}

pub async fn leaflet_js() -> Response {
    (
        [
            (header::CONTENT_TYPE, "application/javascript"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        LEAFLET_JS,
    )
        .into_response()
}

pub async fn leaflet_css() -> Response {
    (
        [
            (header::CONTENT_TYPE, "text/css"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        LEAFLET_CSS,
    )
        .into_response()
}

pub async fn markercluster_js() -> Response {
    (
        [
            (header::CONTENT_TYPE, "application/javascript"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        MARKERCLUSTER_JS,
    )
        .into_response()
}

pub async fn markercluster_css() -> Response {
    (
        [
            (header::CONTENT_TYPE, "text/css"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        MARKERCLUSTER_CSS,
    )
        .into_response()
}

pub async fn markercluster_default_css() -> Response {
    (
        [
            (header::CONTENT_TYPE, "text/css"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        MARKERCLUSTER_DEFAULT_CSS,
    )
        .into_response()
}

pub async fn favicon() -> Response {
    (
        [
            (header::CONTENT_TYPE, "image/x-icon"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        FAVICON_ICO,
    )
        .into_response()
}

pub async fn maki_icon() -> Response {
    (
        [
            (header::CONTENT_TYPE, "image/svg+xml"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        MAKI_ICON_SVG,
    )
        .into_response()
}

pub async fn marker_icon() -> Response {
    (
        [
            (header::CONTENT_TYPE, "image/png"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        MARKER_ICON,
    )
        .into_response()
}

pub async fn marker_icon_2x() -> Response {
    (
        [
            (header::CONTENT_TYPE, "image/png"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        MARKER_ICON_2X,
    )
        .into_response()
}

pub async fn marker_shadow() -> Response {
    (
        [
            (header::CONTENT_TYPE, "image/png"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        MARKER_SHADOW,
    )
        .into_response()
}

pub async fn layers_png() -> Response {
    (
        [
            (header::CONTENT_TYPE, "image/png"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        LAYERS_PNG,
    )
        .into_response()
}

pub async fn layers_2x() -> Response {
    (
        [
            (header::CONTENT_TYPE, "image/png"),
            (header::CACHE_CONTROL, "public, max-age=31536000, immutable"),
        ],
        LAYERS_2X,
    )
        .into_response()
}
