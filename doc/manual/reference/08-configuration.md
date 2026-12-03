# Configuration Reference (maki.toml)

The `maki.toml` file stores catalog-level configuration. It lives at the root of your catalog directory (the same directory that contains the `metadata/`, `previews/`, and `catalog.db` files).

---

## File Location

`maki.toml` is created automatically by `maki init`. maki locates it by searching the current directory and walking up through parent directories until it finds a directory containing `maki.toml`.

```
my-catalog/
  maki.toml              <-- configuration file
  catalog.db
  metadata/
  previews/
  searches.toml
  collections.yaml
```

All sections and fields are optional. A missing file or an empty file is equivalent to all-defaults. A comment-only file is also valid:

```toml
# maki catalog configuration
```

The web UI's **Settings** entry (top nav, next to Maintain) opens a schema-driven form that edits this file directly — see [Settings Dialog](../user-guide/06-web-ui.md#settings-dialog). The form is generated from the underlying type definitions, so every option below appears as a widget. The previous `maki.toml` is copied to `maki.toml.bak` before each save. Hand-editing the file with a text editor remains fully supported and is the only way to add or rename hashmap-style sub-tables (e.g. `[import.profiles.<name>]`, `[vlm.model_config."<model>"]`).

---

## Top-Level Fields

### default_volume

- **Type:** UUID string (optional)
- **Default:** none

Reserved. The field is parsed and preserved when `maki.toml` is rewritten, but no command currently reads it: `maki import` always determines the volume from the path being imported (the registered volume whose mount point contains it).

```toml
default_volume = "550e8400-e29b-41d4-a716-446655440000"
```

Find your volume UUIDs with `maki volume list --json`.

---

## [preview] Section

Controls how preview thumbnails are generated during import and by `maki generate-previews`.

### max_edge

- **Type:** unsigned integer
- **Default:** `800`
- **Validation:** must be greater than 0

Maximum pixel size of the longest edge for generated thumbnails. The shorter edge is scaled proportionally. Applies to all preview types (standard images, RAW conversions, video frames, and info cards).

### format

- **Type:** string (`"jpeg"` or `"webp"`)
- **Default:** `"jpeg"`

Output format for preview files. JPEG produces lossy compressed thumbnails controlled by the `quality` setting. WebP produces lossless thumbnails via the `image` crate (the `quality` setting is ignored for WebP).

### quality

- **Type:** unsigned integer (1--100)
- **Default:** `85`
- **Validation:** must be between 1 and 100

JPEG compression quality. Higher values produce larger files with better visual quality. Only applies when `format = "jpeg"`. Ignored for WebP.

### smart_max_edge

- **Type:** unsigned integer
- **Default:** `2560`
- **Validation:** must be greater than 0

Maximum pixel size of the longest edge for smart previews. Smart previews are a higher-resolution preview tier (separate from regular thumbnails) that enable zoom and pan in the web UI.

### smart_quality

- **Type:** unsigned integer (1--100)
- **Default:** `85`

JPEG compression quality for smart previews. Only applies when the preview format is JPEG. Values outside 1--100 are rejected when the configuration is loaded.

### generate_on_demand

- **Type:** boolean
- **Default:** `false`

When `true`, the web server generates smart previews automatically on first request. The first load takes a few seconds while the preview is generated; subsequent requests are served from disk. A pulsing "HD" badge in the lightbox and detail page provides visual feedback during generation.

When `false`, smart previews must be generated explicitly via `maki import --smart`, `maki generate-previews --smart`, or the "Regenerate previews" button on the asset detail page.

### Notes

Changing `max_edge` or `format` affects only newly generated previews. Existing previews are not automatically regenerated. Use `maki generate-previews --force` to regenerate all previews with the new settings.

Smart previews are stored in a separate directory (`smart-previews/`) and do not replace regular thumbnails.

```toml
[preview]
max_edge = 1200
format = "jpeg"
quality = 90
smart_max_edge = 2560
smart_quality = 85
generate_on_demand = true
```

---

## [serve] Section

Controls the built-in web UI server started by `maki serve`.

### port

- **Type:** unsigned 16-bit integer
- **Default:** `8080`

TCP port for the web server.

### bind

- **Type:** string (IP address)
- **Default:** `"127.0.0.1"`

Bind address for the web server. Use `"127.0.0.1"` to restrict access to the local machine. Use `"0.0.0.0"` to allow connections from other devices on the network.

### per_page

- **Type:** unsigned 32-bit integer (1--1000)
- **Default:** `60`

Number of results per page in the browse grid. Values outside 1--1000 are rejected when the configuration is loaded.

### stroll_neighbors

- **Type:** unsigned 32-bit integer
- **Default:** `12`

Initial number of neighbor thumbnails shown around the center image on the stroll page. Controls the default position of the neighbor count slider.

### stroll_neighbors_max

- **Type:** unsigned 32-bit integer
- **Default:** `25`

Maximum value for the neighbor count slider on the stroll page.

### stroll_discover_pool

- **Type:** unsigned 32-bit integer
- **Default:** `80`

Candidate pool size for Discover mode on the stroll page. In Discover mode, the server fetches this many nearest neighbors and then randomly samples from the pool to produce the displayed satellites. Larger values increase variety; smaller values keep results closer to the center image.

### stroll_fanout

- **Type:** unsigned 32-bit integer
- **Default:** `5`

Initial fan-out count for L2 transitive neighbors on the stroll page. Controls how many second-level neighbors fan out from a focused satellite. Set to `0` to disable fan-out by default.

### stroll_fanout_max

- **Type:** unsigned 32-bit integer
- **Default:** `10`

Maximum value for the fan-out slider on the stroll page.

### read_only

- **Type:** boolean
- **Default:** `false`

Safe-sharing mode: the server rejects every mutating request (metadata
edits, batch operations, jobs, file-deleting endpoints) with `403
Forbidden`; browsing, search, previews, and the lightbox keep working.
Enforcement is by HTTP method (anything other than GET/HEAD is
rejected), so it covers every current and future write endpoint.

Use this when exposing the catalog to other people or devices, e.g.
"show photos to clients on the iPad":

```bash
maki serve --bind 0.0.0.0 --read-only
```

The `--read-only` flag and the config value are OR-ed — either one
enables the mode.

### username / password

- **Type:** strings
- **Default:** unset (no authentication)

HTTP Basic-Auth credentials. Authentication is enforced on **every**
route (pages, API, previews, static assets) once both values are
non-empty. The password can also be supplied via the
`MAKI_SERVE_PASSWORD` environment variable, which takes precedence
over the config value — useful to keep the password out of
`maki.toml`:

```toml
[serve]
username = "thomas"
# password via: MAKI_SERVE_PASSWORD=… maki serve
```

Combine with `read_only` for sharing, or use alone for full-access
remote use. When binding to a non-loopback address with neither
`read_only` nor authentication enabled, `maki serve` prints a warning
at startup.

### CLI Override

The `--port`, `--bind`, and `--read-only` flags on `maki serve` override the values from `maki.toml` (`per_page` has no CLI flag; set it in the config file):

```bash
maki serve --port 9090 --bind 0.0.0.0
```

```toml
[serve]
port = 8080
bind = "127.0.0.1"
per_page = 100
stroll_neighbors = 12
stroll_neighbors_max = 25
stroll_fanout = 5
stroll_fanout_max = 10
stroll_discover_pool = 80
read_only = false
# username = "thomas"
# password = "…"   # prefer MAKI_SERVE_PASSWORD env var
```

---

## [import] Section

Controls import behavior for `maki import`.

### exclude

- **Type:** array of glob pattern strings
- **Default:** `[]` (empty, nothing excluded)

Glob patterns matched against the name of each entry (not full paths). Files matching any pattern are skipped during import; a directory whose name matches is pruned with everything below it. Independently of this list, entries whose name starts with a dot (`.DS_Store`, `.git`, ...) are always skipped when a directory is walked. Useful for excluding OS-generated files, temporary files, and other non-media clutter.

Pattern matching uses the `glob-match` crate with standard glob syntax: `*` matches any sequence of characters, `?` matches a single character.

```toml
[import]
exclude = [
    "Thumbs.db",
    ".DS_Store",
    "*.tmp",
    "*.bak",
    "desktop.ini",
]
```

### auto_tags

- **Type:** array of tag strings
- **Default:** `[]` (empty, no auto-tags)

Tags automatically applied to every newly imported asset. These are merged with any tags extracted from XMP metadata, CLI `--add-tag` values, and deduplicated (no duplicate tags are created).

Useful for marking import batches or applying a default workflow status:

```toml
[import]
auto_tags = ["inbox", "unreviewed"]
```

### smart_previews

- **Type:** boolean
- **Default:** `false`

When `true`, import automatically generates smart previews (high-resolution, 2560px) alongside regular thumbnails. Equivalent to passing `--smart` on every `maki import` command. Smart preview dimensions are controlled by `[preview] smart_max_edge`. Also sets the initial checked-state of the "Smart previews" checkbox in the web UI import dialog.

```toml
[import]
smart_previews = true
```

### embeddings

*(Pro)*

- **Type:** boolean
- **Default:** `false`

When `true`, import automatically generates SigLIP image embeddings for visual similarity search alongside previews. Equivalent to passing `--embed` on every `maki import` command. Embeddings enable `maki auto-tag --similar` and the web UI "Find similar" button.

Uses the model configured in `[ai] model`. Silently skips if the model is not downloaded. Non-image assets are skipped. Also sets the initial checked-state of the "Generate embeddings" checkbox in the web UI import dialog (`descriptions` does the same for the VLM "Generate descriptions" checkbox). The web defaults are read at server startup, so a `maki serve` restart is needed to pick up a config change.

```toml
[import]
embeddings = true
```

### descriptions

- **Type:** boolean
- **Default:** `false`

When `true`, import automatically generates VLM descriptions for newly imported assets as a post-import phase. Equivalent to passing `--describe` on every `maki import` command.

Uses the VLM configured in `[vlm]` (endpoint, model, prompt, mode, temperature). Silently skips if the VLM endpoint is not available. Assets that already have descriptions are skipped. Works with all `[vlm] mode` settings (describe, tags, both).

```toml
[import]
descriptions = true
```

### profiles

- **Type:** table of named profiles
- **Default:** (none)

Named preset configurations for different import scenarios. Each profile is a sub-table under `[import.profiles]` that overrides the base `[import]` config. Unset fields inherit from the base. CLI flags override both the profile and base config.

Profile fields (all optional):

| Field | Type | Description |
|-------|------|-------------|
| `exclude` | string array | Override exclude patterns |
| `auto_tags` | string array | Override auto-tags (replaces base, not merged) |
| `smart_previews` | boolean | Override smart preview generation |
| `embeddings` | boolean | Override embedding generation |
| `descriptions` | boolean | Override VLM description generation |
| `include` | string array | File type groups to include (e.g. `captureone`) |
| `skip` | string array | File type groups to skip (e.g. `audio`) |

```toml
[import]
exclude = [".DS_Store", "Thumbs.db"]
auto_tags = ["inbox"]

[import.profiles.card]
auto_tags = ["from-card"]
smart_previews = true

[import.profiles.studio]
auto_tags = ["studio"]
smart_previews = true
embeddings = true
descriptions = true
include = ["captureone"]
skip = ["audio"]
```

Usage: `maki import --profile card /Volumes/CARD/DCIM`

---

## [dedup] Section

Controls dedup behavior for `maki dedup` and the web UI's auto-resolve action.

### prefer

- **Type:** string (optional)
- **Default:** none

Default path substring for the `--prefer` flag. When set, dedup prefers keeping file locations whose relative path contains this string. Useful for always keeping files in a curated directory (e.g. `Selects`) while removing copies elsewhere.

The CLI `--prefer` flag overrides this value. The web UI duplicates page pre-populates its "Prefer keeping" input from this setting.

```toml
[dedup]
prefer = "Selects"
```

---

## [verify] Section

Controls incremental verify behavior for `maki verify`.

### max_age_days

- **Type:** integer (optional)
- **Default:** none

Default value for the `--max-age` flag. When set, `maki verify` skips files verified within the given number of days. The CLI `--max-age` flag overrides this value. `--force` overrides both.

```toml
[verify]
max_age_days = 30
```

---

## [watch] Section {#watch-section}

Controls `maki watch`, the poll-based auto-import loop.

### poll_seconds

- **Type:** integer
- **Default:** `30`

Seconds between filesystem scans of the watched roots. Minimum 2 — lower values are clamped at runtime. The `--interval` CLI flag overrides this value. Because a new or changed file must show an identical (size, mtime) signature on two consecutive scans before it is acted on, the poll interval is also the minimum time a file must be stable before import.

### exclude

- **Type:** array of strings (glob patterns)
- **Default:** `[]`

Additional exclude patterns applied during watch scans, on top of `[import] exclude`. Same matching as import: glob patterns matched against file and directory names (`*.tmp`, `Thumbs.db`, `CaptureOne`). Hidden files and directories (leading `.`) are always skipped.

```toml
[watch]
poll_seconds = 10
exclude = ["*.tmp", "*.partial"]
```

---

## [group] Section

Controls how `maki auto-group` identifies session boundaries (shoot/event roots) when partitioning assets into directory neighborhoods.

### session_root_pattern

- **Type:** string (regex)
- **Default:** `^\d{4}-\d{2}`

A regular expression matched against each directory component in a variant's path. The deepest (rightmost) matching component becomes the session root — all files below that directory are considered part of the same session and eligible for stem matching.

The default pattern matches directory names starting with `YYYY-MM` (e.g., `2024-10`, `2024-10-05-wedding`, `2025-05-09-event`), which works for the common `year/year-month/year-month-day-event/` hierarchy.

Set to an empty string to disable session root detection entirely; auto-group then falls back to parent-directory grouping (each immediate parent directory is its own group scope). `maki import --auto-group` uses the directory handed to `import` as the session instead, falling back to the parent only when the files sit directly in that directory -- see [`--auto-group`](02-ingest-commands.md#maki-import).

```toml
[group]
# Default: date-prefixed directories
session_root_pattern = '^\d{4}-\d{2}'

# Match directories starting with "shoot-" or "project-"
# session_root_pattern = '^(shoot|project)-'

# Disable session root detection (parent-directory fallback)
# session_root_pattern = ''
```

---

## [contact_sheet] Section

Default settings for `maki contact-sheet`. All fields are optional; CLI flags override these values.

| Key | Type | Default | Description |
|---|---|---|---|
| `layout` | string | `"standard"` | Layout preset: `dense`, `standard`, `large` |
| `paper` | string | `"a4"` | Paper size: `a4`, `letter`, `a3` |
| `fields` | string | `"filename,date,rating"` | Comma-separated metadata fields |
| `margin` | float | `10.0` | Page margin in mm |
| `quality` | integer | `90` | JPEG quality for page images (1--100) |
| `label_style` | string | `"border"` | Color label display: `border`, `dot`, `none` |
| `copyright` | string | unset | Copyright text for page footer. Optional -- omitted from the file when not set (no footer). |

```toml
[contact_sheet]
layout = "dense"
paper = "a3"
label_style = "dot"
copyright = "© 2026 Thomas Herrmann"
```

---

## [ai] Section *(Pro)* {#ai-section}

Controls AI auto-tagging behavior for `maki auto-tag`.

### model

- **Type:** string
- **Default:** `"siglip-vit-b16-256"`

Which SigLIP model to use. Available models:

| Model ID | Size | Embedding dim | Notes |
|----------|------|---------------|-------|
| `siglip-vit-b16-256` | ~207 MB | 768 | English-only, good balance (default) |
| `siglip-vit-l16-256` | ~670 MB | 1024 | English-only, higher accuracy |
| `siglip2-base-256-multi` | ~410 MB | 768 | **Multilingual** (German, French, Spanish, Italian, Japanese, Chinese, etc.) |
| `siglip2-large-256-multi` | ~920 MB | 1024 | **Multilingual**, higher accuracy, slower |

The CLI `--model` flag overrides this value. Embeddings are stored per `(asset_id, model_id)`, so switching models doesn't corrupt existing data — the old model's embeddings stay intact. After switching, run `maki embed ''` (without `--force`) to generate embeddings for the new model: it processes only assets that don't yet have an embedding for the active model, and is restart-safe. See [Switching models](../user-guide/02-setup.md#switching-models) in the setup guide for the full workflow.

**Multilingual model**: `siglip2-base-256-multi` is Google's SigLIP 2 base, trained on the WebLI dataset across many languages. Use this if you want to type `text:` queries in German or any non-English language. It uses the Gemma SentencePiece tokenizer (vocab 256k) and is a drop-in replacement for `siglip-vit-b16-256` in dimensions and image resolution.

> **Note:** earlier releases scored the SigLIP 2 models with SigLIP 1's calibration constants, which inflated auto-tag confidence values. The constants now match the released SigLIP 2 weights, so confidences are lower (and honest) — if you tuned `threshold` upward specifically for a SigLIP 2 model, re-tune it after upgrading. Similarity search and `text:` ranking are unaffected.

### threshold

- **Type:** float (0.0--1.0)
- **Default:** `0.1`
- **Validation:** must be between 0.0 and 1.0

Minimum confidence score for a tag to be suggested. Higher values produce fewer but more confident suggestions. Lower values produce more suggestions with more noise.

### labels

- **Type:** string (file path, optional)
- **Default:** none (uses built-in ~100 photography categories)

Path to a custom labels file (one label per line). When set, overrides the built-in default labels. The CLI `--labels` flag overrides this value.

### model_dir

- **Type:** string (directory path)
- **Default:** `"~/.maki/models"`

Where to cache downloaded model files. The `~` prefix is expanded to the user's home directory.

### prompt

- **Type:** string
- **Default:** `"a photograph of {}"`

Text encoder prompt template. The `{}` placeholder is replaced with each label name before encoding. Adjusting the prompt can improve classification accuracy for specific use cases (e.g., `"a photo of a {}"` or `"a professional photograph of {}"`).

### execution_provider

- **Type:** string (`"auto"`, `"cpu"`, `"coreml"`)
- **Default:** `"auto"`

> GPU providers require the macOS Pro build (which includes CoreML support). On other platforms, all values fall back to CPU.

Selects the ONNX Runtime execution provider for AI inference (SigLIP, YuNet, ArcFace). `"auto"` uses CoreML when available on macOS (Neural Engine on Apple Silicon, Metal on Intel), falling back to CPU. `"cpu"` forces CPU-only inference. `"coreml"` explicitly requests CoreML; if it is unavailable, inference falls back to CPU (visible with `--debug`).

### face_cluster_threshold

- **Type:** float (0.0--1.0)
- **Default:** `0.35`

Minimum average cosine similarity for two face clusters to be merged during agglomerative clustering. Tuned for the aligned FP32 ArcFace pipeline where intra-person similarity typically falls in 0.5–0.9 and inter-person similarity is near zero or slightly negative.

Higher values produce tighter, more conservative clusters (more singletons, less risk of mixing people). Lower values produce bigger clusters at the risk of merging similar-looking different people. Use `maki faces similarity` to inspect your data's actual distribution before picking a value far from the default.

### face_min_confidence

- **Type:** float (0.0--1.0)
- **Default:** `0.7`

Default value for the `--min-confidence` flag on `maki faces cluster` — face detections below this confidence are dropped before clustering (blurry, profile, or partial faces produce noisy embeddings that hurt cluster purity). Can also be passed per-invocation to override.

### text_limit

- **Type:** unsigned integer
- **Default:** `50`

Maximum number of results returned by `text:` semantic search queries. This is the default limit used when no inline limit is specified in the query. Can be overridden per-query with the `text:"query":limit` syntax.

```toml
[ai]
threshold = 0.3
labels = "my-labels.txt"
model_dir = "~/.maki/models"
prompt = "a photograph of {}"
execution_provider = "auto"
face_cluster_threshold = 0.35
face_min_confidence = 0.7
text_limit = 50
```

---

## [vlm] Section *(Pro)* {#vlm-section}

Controls the VLM (vision-language model) integration for `maki describe`.

### endpoint

- **Type:** string (URL)
- **Default:** `"http://localhost:11434"`

Base URL of the VLM server. Any server implementing the OpenAI-compatible `/v1/chat/completions` endpoint works. Ollama also supports its native `/api/generate` endpoint as an automatic fallback.

**Local servers:**
- [Ollama](https://ollama.com) -- `http://localhost:11434` (default)
- [LM Studio](https://lmstudio.ai) -- `http://localhost:1234`
- [llama.cpp server](https://github.com/ggerganov/llama.cpp) -- `http://localhost:8080`

**Cloud APIs** (OpenAI-compatible; they require an API key, see the note below):
- OpenAI -- `https://api.openai.com` (model: `gpt-6.2-astra`)
- Groq -- `https://api.groq.com/openai`
- Together AI -- `https://api.together.xyz`

Cloud model rosters rotate quickly (OpenAI is retiring `gpt-4o` and the original `gpt-5` models around the end of 2026, and
the Llama vision previews formerly listed here are gone) -- check the
provider's current vision-model list for the exact identifier.

> **Note:** Cloud APIs charge per request. maki does not set authentication headers -- if your endpoint requires an API key, you may need to use a local proxy or set the key via the server's own configuration.

### model

- **Type:** string
- **Default:** `"qwen2.5vl:3b"`

Model name passed to the VLM server. For Ollama, this is the model tag (e.g., `moondream`, `qwen2.5vl:3b`, `qwen3.5:4b`). For cloud APIs, this is the model identifier (e.g., `gpt-6-astra`).

**Recommended models for photography** (tested with Ollama on Apple Silicon):

| Model | Size | RAM | Speed (M3 Pro) | Quality |
|-------|------|-----|-----------------|---------|
| Moondream 2B | 1.7 GB | ~2 GB | ~3--5s | Good, fast for batch |
| Qwen2.5-VL 3B | 2.0 GB | ~3 GB | ~8--12s | Very good (default) |
| Qwen3-VL 4B | 2.8 GB | ~4 GB | ~10--15s | Very good |
| Gemma 3 4B | 3.3 GB | ~4 GB | ~10--15s | Very good |
| Qwen3-VL 8B | 5.2 GB | ~6 GB | ~15--20s | Excellent |
| Qwen2.5-VL 7B | 4.7 GB | ~6 GB | ~20--36s | Excellent |

The table above lists the long-tested baseline models. See the [VLM Model Guide](10-vlm-models.md) for the current generations — Qwen3.5 (`qwen3.5:4b`/`:9b`) and Gemma 4 (`gemma4:e4b`) — plus backend setup instructions and hardware recommendations.

### max_tokens

- **Type:** unsigned 32-bit integer
- **Default:** `500`

Maximum number of tokens in the VLM response. 500 tokens is typically 3--5 sentences, leaving headroom for models that use internal reasoning tokens.

### prompt

- **Type:** string (optional)
- **Default:** none (uses built-in photography-focused prompt)

Custom system prompt sent to the VLM. When not set, uses a built-in prompt appropriate for the mode (describe or tags). A custom prompt applies in `--mode describe` and to the description call of `--mode both`. It has no effect in `--mode tags`, and the tags call of `both` likewise always uses the built-in tags prompt.

Override for specialized workflows:

```toml
[vlm]
prompt = "Describe the architectural style, materials, and notable design features."
```

### mode

- **Type:** string
- **Default:** `"describe"`

Default output mode for every VLM pass: `maki describe` (when `--mode` is not given), the description phase of `maki import --describe` (and the web import dialog's "Generate descriptions"), and the web UI's Describe button and batch Describe. One of: `describe` (natural language description), `tags` (JSON tag suggestions, applied with `vlm` tag provenance), `both` (two separate VLM calls: one for description, one for tags).

Precedence for `maki describe` is CLI `--mode` > `[vlm] mode` > `describe`. The web UI reads this value at server startup (restart `maki serve` after changing it); a per-request `mode` in the JSON body of `/api/asset/{id}/vlm-describe` or `/api/batch/describe` still overrides it.

### temperature

- **Type:** float
- **Default:** `0.7`

Sampling temperature controlling randomness in VLM output. `0.0` = deterministic (same input always produces the same output), `0.7` = balanced (default), `1.0+` = more creative/varied. Lower values give more consistent results; higher values give more diverse but potentially less accurate output.

### timeout

- **Type:** unsigned 32-bit integer (seconds)
- **Default:** `300`

Maximum time to wait for a VLM response. Larger models on CPU may need higher timeouts. Assets that time out are reported as errors and skipped.

### concurrency

- **Type:** unsigned 32-bit integer
- **Default:** `1`

Number of concurrent VLM requests. When greater than 1, `maki describe`, `maki import --describe`, and web UI batch describe process multiple assets in parallel. Each batch of `concurrency` assets sends VLM HTTP calls concurrently using scoped threads; preparation (skip checks, image lookup) and result application (catalog writes) remain sequential. Set to the number of simultaneous requests your VLM server can handle efficiently — for local Ollama this depends on available VRAM and model size.

### models

- **Type:** array of strings (optional)
- **Default:** `[]` (empty — only the default model is shown)

List of VLM model names to offer in the web UI model selector dropdown on the asset detail page. When configured with two or more models (including the default `model`), a dropdown appears next to the "Describe" button letting you choose which model to use per request. The first entry is pre-selected. Models not in this list are not offered in the web UI (useful when your Ollama server has many models loaded but only some are suitable for image description).

```toml
[vlm]
model = "moondream"
models = ["moondream", "qwen3-vl:4b"]
```

The CLI `maki describe --model` flag is unaffected by this setting — it accepts any model name regardless of the `models` list.

### max_image_edge

- **Type:** unsigned 32-bit integer
- **Default:** `0` (no resizing)

Maximum pixel size of the longest edge for images sent to the VLM. Larger images are downscaled before encoding, which cuts upload size and inference time on models that internally tile or resize anyway. `0` sends the source image (smart preview or original) unchanged. Overridable per model (see [Per-Model Configuration](#per-model-configuration)).

### num_ctx

- **Type:** unsigned 32-bit integer
- **Default:** `0` (not set — use server default)

Context window size passed to the VLM server. When non-zero, overrides the model's default context length. Useful for models that benefit from a larger context (e.g., `num_ctx = 4096` for Qwen models). A value of `0` means "not set" — the server uses its own default.

### top_p

- **Type:** float
- **Default:** `0.0` (not set — use server default)

Nucleus sampling parameter. When non-zero, only tokens whose cumulative probability exceeds `top_p` are considered. Lower values produce more focused output. A value of `0.0` means "not set" — the server uses its own default.

### top_k

- **Type:** unsigned 32-bit integer
- **Default:** `0` (not set — use server default)

Top-K sampling parameter. When non-zero, limits token selection to the K most probable candidates. A value of `0` means "not set" — the server uses its own default.

### repeat_penalty

- **Type:** float
- **Default:** `0.0` (not set — use server default)

Repetition penalty applied to tokens that have already appeared. Values above `1.0` discourage repetition; `1.0` disables the penalty. A value of `0.0` means "not set" — the server uses its own default.

### Per-Model Configuration

You can override the generation settings (listed below) for specific models using `[vlm.model_config."model-name"]` sections. When `maki describe` runs with a given model (via `--model` or `[vlm] model`), any matching per-model section is merged on top of the global `[vlm]` settings. CLI flags always win over both.

This is useful when different models need different timeouts, context sizes, or sampling parameters:

```toml
[vlm]
model = "qwen2.5vl:3b"
timeout = 300

[vlm.model_config."qwen3-vl:4b"]
max_image_edge = 384
timeout = 300
num_ctx = 4096

[vlm.model_config."moondream:latest"]
max_tokens = 200
temperature = 0.1
```

When running `maki describe --model qwen3-vl:4b`, the per-model overrides apply: `timeout` becomes 300, `num_ctx` becomes 4096, and `max_image_edge` becomes 384. All other settings fall through from the global `[vlm]` section.

Per-model sections support exactly these fields: `max_tokens`, `temperature`, `timeout`, `max_image_edge`, `num_ctx`, `top_p`, `top_k`, `repeat_penalty`, and `prompt`. The connection-level settings (`endpoint`, `mode`, `concurrency`) and `model`/`models`/`model_config` itself are global only.

### CLI Override

The `--endpoint`, `--model`, `--prompt`, `--max-tokens`, `--timeout`, `--temperature`, `--mode`, `--num-ctx`, `--top-p`, `--top-k`, and `--repeat-penalty` flags on `maki describe` override the values from `maki.toml` (including per-model overrides).

```toml
[vlm]
endpoint = "http://localhost:11434"
model = "qwen2.5vl:3b"
max_tokens = 500
timeout = 300
temperature = 0.7
mode = "describe"
concurrency = 1
num_ctx = 0
top_p = 0.0
top_k = 0
repeat_penalty = 0.0
# models = ["qwen2.5vl:3b", "moondream"]
# prompt = "Custom prompt here."

# Per-model overrides (optional)
# [vlm.model_config."qwen3-vl:4b"]
# timeout = 300
# num_ctx = 4096
```

---

## [browse] Section

Controls default browsing behavior for both the CLI `maki search` and the web UI.

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `default_filter` | string | *(none)* | Search filter applied to all browse, search, and stroll views. Uses the same syntax as the search bar. |
| `slideshow_seconds` | integer | `5` | Initial advance interval (seconds) for the lightbox slideshow. The user can bump it at runtime with `+`/`-` while the slideshow is running (range clamped to 1–60). |
| `slideshow_loop` | bool | `true` | Initial loop-after-last state of the lightbox slideshow. When `true`, the slideshow wraps from the last visible asset back to the first; when `false`, it stops at the last asset. Toggle button in the lightbox toolbar overrides this per-session. |
| `remember_latest_filter` | bool | `true` | When `true`, the browse page persists the most-recently-viewed filter (filter + sort + page + visible asset IDs) to `localStorage` and restores it on a bare-`/` visit. A "Restored from last session" pill appears with a Clear button so the state is visible and dismissable. Page is recomputed by finding the first remembered asset still in the (possibly-changed) result set — survives intervening retags and deletions without landing on a stale page. Set `false` to disable persistence entirely. |

The default filter is AND'd with whatever the user types — it acts as a persistent base filter. In the web UI, a toggle next to the search bar lets you temporarily disable it.

**Scope**: Applied to browse, search results, stroll, analytics, and map views. NOT applied to operational commands (`export`, `describe`, `contact-sheet`, `auto-tag`, etc.) where you pass your own explicit query.

### Examples

```toml
# Only show rated assets (hide unreviewed and unrated)
[browse]
default_filter = "rating:1+"

# Hide assets tagged "rest" (recommended for most users)
[browse]
default_filter = "-tag:rest"

# Combine multiple conditions
[browse]
default_filter = "-tag:rest -tag:rejected"

# Show only images
[browse]
default_filter = "type:image"

# Slideshow — start at 8-second cadence, stop at end instead of looping
[browse]
slideshow_seconds = 8
slideshow_loop = false
```

### Slideshow

The web UI's lightbox has a slideshow mode. Two buttons in the lightbox toolbar:

- **▶ / ▌▌** — start / pause. Keyboard shortcut: **Space**.
- **↻ / →** — loop after last asset (toggle). When `↻` (loop on), the slideshow wraps to the first asset; when `→` (loop off), it stops at the last asset.

While the slideshow is running:

- **`+`** / **`-`** bump the cadence by one second (clamped to 1–60). The current value flashes briefly next to the play button.
- Clicking **Prev** / **Next**, changing the **rating** or **label**, or pressing **Esc** auto-pauses the slideshow so deliberate user actions take precedence over auto-advance.
- Closing the lightbox stops the slideshow.

The defaults come from `slideshow_seconds` and `slideshow_loop` in `[browse]`; runtime changes apply for the current session only.

---

## [trash] Section

Controls the trash/quarantine for destructive file operations. When
enabled (the default), `maki delete --remove-files`, `maki dedup`, and
the web duplicates page move files into `<catalog>/.trash/` instead of
deleting them permanently — recoverable via `maki trash list` /
`maki trash restore`.

### enabled

- **Type:** boolean
- **Default:** `true`

Set to `false` to delete files permanently everywhere (equivalent to
passing `--no-trash` on every deleting command). Derived files
(previews, embedding binaries, face crops) are never trashed — they
are regenerable.

### retention_days

- **Type:** unsigned 32-bit integer
- **Default:** `30`

Default age cutoff for `maki trash empty`: files trashed less than
this many days ago are kept unless `--all` is passed.

```toml
[trash]
enabled = true
retention_days = 30
```

Note: the trash lives on the catalog volume. Removing a file from
another (media) volume copies it into the trash before deleting the
original, which costs one copy for large files — `--no-trash` is the
escape hatch when freeing space is the whole point.

---

## [history] Section

Controls the edit-history journal that backs `maki undo` and `maki
history`. When enabled (the default), field-level metadata edits
(rating, label, description, name, date, tag add/remove/clear — single
and batch) are recorded as undoable operations in
`<catalog_root>/history/`.

The journal is **non-authoritative**: it is neither a sidecar (source
of truth) nor part of `catalog.db` (derived cache). It survives
`rebuild-catalog`, is ignored by `maki doctor`, and may be deleted at
any time — losing only the ability to undo past edits.

### enabled

- **Type:** boolean
- **Default:** `true`

Set to `false` to disable journaling entirely. No operations are
written, and `maki undo` then has nothing to revert.

### max_operations

- **Type:** unsigned integer
- **Default:** `200`

How many operations to keep. After each recorded operation the journal
is pruned to the newest `max_operations` files; older ones (and any
undone counterparts) are deleted. Each operation stores the full
before/after state of every asset it touched, so on very large batch
edits the files are correspondingly larger — lower this if disk use
matters more than deep undo history.

```toml
[history]
enabled = true
max_operations = 200
```

---

## [writeback] Section

Controls whether metadata edits flow into the `.xmp` recipe files on your storage volumes **automatically** on every change.

### enabled

- **Type:** boolean
- **Default:** `false`

This flag governs *automatic* (a.k.a. inline) writeback. It does **not** disable manual writeback — `maki writeback` always works regardless of this setting and is the supported way to keep auto-flush off as a safety net while still pushing staged metadata onto disk on demand.

| `enabled` | What happens on rating/label/description/tag edits |
|-----------|----------------------------------------------------|
| `false` *(default)* | Edit lands in YAML sidecar + SQLite catalog. The recipe is flagged `pending_writeback = true`. The `.xmp` file on disk is **not** touched. Run `maki writeback` to flush staged changes whenever you want. |
| `true` | Edit lands in YAML/SQLite **and** is written to the recipe's `.xmp` immediately (or queued as `pending_writeback` if the recipe lives on an offline volume). |

> **Note:** Edits are always tracked. Even with `enabled = false`, the catalog and the recipe's `pending_writeback` flag mark exactly which assets have staged edits — `maki status` surfaces the count, and `maki writeback` (optionally narrowed by query/volume) flushes them. The flag is purely "should every keystroke touch disk, or do I want a single explicit flush button?"

```toml
[writeback]
enabled = true   # auto-flush on every edit
```

To rematerialise the catalog metadata onto disk for a specific asset set without changing the config, use `maki writeback --all <query>`. That writes every XMP in the matching set whether or not it's flagged pending — useful right after a large catalog-only restructuring (rename, split, rebuild).

### mirror_tags

- **Type:** boolean
- **Default:** `false`

When `true`, every `maki writeback` and every web Maintain → Writeback run defaults to **mirror mode**: the XMP's `dc:subject` and `lr:hierarchicalSubject` keyword lists are diffed against the asset's catalog tags and any stale entries are removed. Equivalent to passing `--mirror-tags` on the CLI for every invocation, but without the `--all` requirement (config-driven mirror mode applies to pending recipes only; CLI `--mirror-tags` still requires `--all` for explicit one-off cleanups).

This matters when catalog-only tag changes accumulate (renames, splits, deletions, fix-unicode) before the next flush. The default additive behaviour writes the new tags but leaves the old keywords stranded on disk — a subsequent re-import would absorb them back into the catalog and silently undo the rename. With `mirror_tags = true`, every flush keeps the XMP in lock-step with the catalog.

| `mirror_tags` | What `maki writeback` does to XMP keywords |
|---------------|--------------------------------------------|
| `false` *(default)* | Additive: catalog tags are written, XMP keywords from other sources are preserved. Safe for mixed-tool workflows where Lightroom / CaptureOne / Bridge may add their own keywords MAKI shouldn't strip. |
| `true` | Mirror: catalog is the source of truth — XMP keywords not in the catalog are removed alongside the new tag write. Recommended when MAKI is the only writer of keywords on the affected files. |

```toml
[writeback]
mirror_tags = true   # every writeback strips stale XMP keywords
```

The CLI `--mirror-tags` flag and this config flag are OR'd. A user with `mirror_tags = true` doesn't need the CLI flag; a user with the config off can still trigger a one-off destructive cleanup via `maki writeback --all --mirror-tags`.

### sidecar_naming

- **Type:** string (`"stem"` or `"full"`)
- **Default:** `"stem"`

How MAKI names the `.xmp` files it *creates* -- `maki create-sidecars`, `maki relocate --create-sidecars`, and the `create_sidecars` auto-create path below. It does not rename anything that already exists, and import accepts both forms regardless of this setting.

| `sidecar_naming` | File next to `DSC_1234.NEF` | Read by |
|------------------|-----------------------------|---------|
| `"stem"` *(default)* | `DSC_1234.xmp` | Capture One, Lightroom, Bridge, Photo Mechanic |
| `"full"` | `DSC_1234.NEF.xmp` | darktable (and MAKI before v4.11) |

With `"stem"`, a RAW+JPEG pair in one asset shares a single `DSC_1234.xmp`, which is also how Capture One and Lightroom treat the pair. Choose `"full"` only when darktable is the tool that will read the sidecars.

```toml
[writeback]
sidecar_naming = "full"   # darktable-style DSC_1234.NEF.xmp
```

### create_sidecars

- **Type:** boolean
- **Default:** `false`

When `true` **and** `enabled = true`, MAKI creates the `.xmp` sidecar itself whenever an asset ends up with metadata but no XMP recipe:

- **At import** (`maki import`, `maki watch`, the web import dialog): an asset that leaves the import with metadata — tags from `--add-tag`, the dialog's tag field, or `[import] auto_tags`; keywords or a rating from embedded XMP — gets its sidecar in the same run. The import summary reports `N sidecar(s) created`. An `.xmp` imported alongside the file in the same run counts as the recipe, so nothing is created for it.
- **On edit** (rating, label, description, tags, from CLI, shell or web): the first edit of a sidecar-less asset creates the file on the spot.

The new file carries the asset's complete current metadata and is registered as a recipe. From then on it behaves like any imported sidecar: later edits flow into it, `maki refresh` reads changes made by other tools.

This closes the gap where auto-writeback silently had nothing to write to: RAW files imported without sidecars gained tags and ratings in the catalog only. Only variant locations on online volumes are covered. A sidecar that already exists on disk but has not been imported (typically one Capture One wrote after the MAKI import) is left untouched -- run `maki import` on it first.

Has no effect while `enabled = false`: there would be nothing to write into the new file. For a one-off pass over the existing catalog use `maki create-sidecars --apply`.

```toml
[writeback]
enabled = true
create_sidecars = true   # new sidecar at import or on first edit of a sidecar-less asset
```

---

## [cli] Section

Default global flags. Values are OR'd with command-line flags — setting `log = true` here is equivalent to always passing `--log`.

### log

- **Type:** boolean
- **Default:** `false`

Enable per-file progress logging (`--log`) by default on all commands.

### time

- **Type:** boolean
- **Default:** `false`

Show elapsed time (`--time`) by default after every command.

### verbose

- **Type:** boolean
- **Default:** `false`

Enable verbose output (`--verbose`) by default.

```toml
[cli]
log = true
time = true
```

---

## [audio] Section

External analyzers for `maki audio analyze` (musical key and tempo detection). The tools are shelled out per file — same policy as dcraw/ffmpeg: probed at run time, warned about when missing, never bundled. Commands are configurable so venv-installed tools or substitutes work.

### key_command

- **Type:** string
- **Default:** `keyfinder-cli`

Command that prints an audio file's musical key to stdout, invoked as `<command> <file>`. The default, [keyfinder-cli](https://github.com/evanpurkhiser/keyfinder-cli), emits standard notation (`Am`, `Eb`, …); empty output with exit 0 is treated as "no key detected" (silence), not an error. Any substitute with the same contract works.

### bpm_command

- **Type:** string
- **Default:** `beat_this`

Command that writes beat timestamps for an audio file, invoked as `<command> <file> -o <output-dir>`. The default, [beat_this](https://github.com/CPJKU/beat_this), writes `.beats` files with one `<seconds> <beat-number>` line per beat. MAKI derives BPM from the median inter-beat interval, so occasional missed or extra beats don't skew the result. Any beat tracker with the same output contract works.

```toml
[audio]
# Point at a venv installation
key_command = "keyfinder-cli"
bpm_command = "/Users/me/.venvs/beats/bin/beat_this"
```

---

## Full Example

A complete `maki.toml` with all options set and annotated:

```toml
# Reserved: parsed and preserved, but no command currently reads it.
# Find volume UUIDs with: maki volume list --json
default_volume = "550e8400-e29b-41d4-a716-446655440000"

[preview]
# Maximum pixel size of the longest edge for thumbnails.
max_edge = 1200
# Output format: "jpeg" (lossy) or "webp" (lossless).
format = "jpeg"
# JPEG quality (1-100). Ignored for WebP.
quality = 90
# Smart preview: maximum pixel size of the longest edge.
smart_max_edge = 2560
# Smart preview: JPEG quality (1-100).
smart_quality = 85
# Generate smart previews on first web request.
generate_on_demand = true

[serve]
# Web UI port. Override with: maki serve --port 9090
port = 8080
# Bind address. Use "0.0.0.0" to allow network access.
bind = "127.0.0.1"
# Assets per browse-grid page.
per_page = 60
# Safe-sharing mode: reject every mutating request (also: maki serve --read-only).
read_only = false
# HTTP Basic Auth — enforced only when both are set. Prefer the
# MAKI_SERVE_PASSWORD environment variable over a password in this file.
# username = "thomas"
# password = "secret"
# Stroll page: initial neighbor count and slider maximum.
stroll_neighbors = 12
stroll_neighbors_max = 25
# Stroll page: initial fan-out count and slider maximum.
stroll_fanout = 5
stroll_fanout_max = 10
# Stroll page: candidate pool size for Discover mode.
stroll_discover_pool = 80

[import]
# Glob patterns to exclude during import (matched against filenames).
exclude = [
    "Thumbs.db",
    ".DS_Store",
    "*.tmp",
    "*.bak",
    "desktop.ini",
]
# Tags automatically applied to every new asset.
auto_tags = ["inbox", "unreviewed"]
# Generate smart previews during import.
smart_previews = true
# Generate embeddings for visual similarity search during import (Pro).
embeddings = true
# Generate VLM descriptions during import (requires running Ollama or compatible endpoint).
descriptions = true

# Named import profiles (maki import --profile <name>); unset fields inherit from [import].
[import.profiles.cards]
auto_tags = ["inbox"]
smart_previews = false
# File-type groups, not globs: images, video, audio, xmp, documents,
# captureone, rawtherapee, dxo, on1 (see [import.profiles.<name>] above).
include = ["captureone"]
skip = ["audio", "documents"]

[dedup]
# Default path substring for --prefer (keep files whose path contains this).
prefer = "Selects"

[verify]
# Skip files verified within this many days (incremental verify).
max_age_days = 30

[contact_sheet]
# Layout preset: "dense", "standard", "large".
layout = "standard"
# Paper size: "a4", "letter", "a3".
paper = "a4"
# Comma-separated metadata fields below each thumbnail.
fields = "filename,date,rating"
# Page margin in mm.
margin = 10.0
# JPEG quality for page images (1-100).
quality = 90
# Color label display: "border", "dot", "none".
label_style = "border"
# Copyright text for page footer (optional; omit for no footer).
copyright = "© 2026 Thomas Herrmann"

# AI auto-tagging settings (Pro).
[ai]
model = "siglip-vit-b16-256"
threshold = 0.3
# labels = "my-labels.txt"
model_dir = "~/.maki/models"
prompt = "a photograph of {}"
# GPU acceleration (included automatically on macOS Pro builds).
# execution_provider = "auto"
# Face recognition: clustering similarity threshold and minimum detection confidence.
face_cluster_threshold = 0.35
face_min_confidence = 0.7
# Default result count for the text: search filter.
text_limit = 50

# XMP writeback: disabled by default for safety.
# Enable to write rating/tags/label/description back to .xmp files on disk.
[writeback]
enabled = false
# Reconcile XMP keyword lists against the catalog on every writeback
# (removes stale keywords; default is additive only).
mirror_tags = false
# Name for sidecars MAKI creates: "stem" = DSC_1234.xmp (Capture One,
# Lightroom), "full" = DSC_1234.NEF.xmp (darktable).
sidecar_naming = "stem"
# With enabled = true: create the sidecar at import or on first edit of
# an asset that has none yet (otherwise run `maki create-sidecars --apply`).
create_sidecars = false

# VLM image description settings (Pro).
[vlm]
endpoint = "http://localhost:11434"
model = "qwen2.5vl:3b"
max_tokens = 500
timeout = 300
temperature = 0.7
mode = "describe"
# Concurrent requests (for servers that handle parallelism).
concurrency = 1
# Downscale images to this longest edge before sending (0 = no resizing).
max_image_edge = 0
# Models offered in web UI dropdown (empty = only default model, no dropdown).
# models = ["qwen2.5vl:3b", "moondream"]
# prompt = "Describe this photograph concisely."
# Sampling parameters (0 = not set, use server default).
# num_ctx = 4096
# top_p = 0.9
# top_k = 40
# repeat_penalty = 1.1

# Per-model VLM overrides (optional).
# [vlm.model_config."moondream:latest"]
# max_tokens = 200
# temperature = 0.1

[browse]
# Default filter applied to browse/search/stroll views (standard search syntax).
# default_filter = "-tag:rejected"
# Lightbox slideshow: seconds per image, and wrap around at the end.
slideshow_seconds = 5
slideshow_loop = true
# Restore the last browse filter on a bare "/" visit.
remember_latest_filter = true

[trash]
# Move deleted files into <catalog>/.trash/ instead of unlinking them.
enabled = true
# Default age cutoff (days) for `maki trash empty`.
retention_days = 30

[history]
# Journal metadata edits under <catalog>/history/ for `maki undo` / `maki history`.
enabled = true
# Keep the newest N operations.
max_operations = 200

[cli]
# Default global flags (OR'd with the command line).
log = false
time = false
verbose = false

[group]
# Regex identifying session-root directories for auto-group and the scattered: filter.
session_root_pattern = '^\d{4}-\d{2}'

[watch]
# Poll interval in seconds for `maki watch` (minimum 2).
poll_seconds = 30
# Extra exclude globs on top of [import] exclude.
exclude = ["*.partial"]

[audio]
# External analyzers for `maki audio analyze`.
key_command = "keyfinder-cli"
bpm_command = "beat_this"
```

---

## Minimal Examples

### Preview-only: larger thumbnails in WebP

```toml
[preview]
max_edge = 1600
format = "webp"
```

### Import-only: exclude system files and auto-tag

```toml
[import]
exclude = [".DS_Store", "Thumbs.db", "*.tmp"]
auto_tags = ["2026-import"]
```

### Serve-only: custom port for LAN access

```toml
[serve]
port = 9090
bind = "0.0.0.0"
```

---

## Defaults Summary

When a field is absent from `maki.toml`, these defaults apply:

| Field | Default |
|-------|---------|
| `default_volume` | none |
| `preview.max_edge` | `800` |
| `preview.format` | `"jpeg"` |
| `preview.quality` | `85` |
| `preview.smart_max_edge` | `2560` |
| `preview.smart_quality` | `85` |
| `preview.generate_on_demand` | `false` |
| `serve.port` | `8080` |
| `serve.bind` | `"127.0.0.1"` |
| `serve.per_page` | `60` |
| `serve.stroll_neighbors` | `12` |
| `serve.stroll_neighbors_max` | `25` |
| `serve.stroll_fanout` | `5` |
| `serve.stroll_fanout_max` | `10` |
| `serve.stroll_discover_pool` | `80` |
| `serve.read_only` | `false` |
| `serve.username` / `serve.password` | none (no auth) |
| `import.exclude` | `[]` |
| `import.auto_tags` | `[]` |
| `import.smart_previews` | `false` |
| `import.embeddings` | `false` |
| `import.descriptions` | `false` |
| `import.profiles` | none |
| `dedup.prefer` | none |
| `verify.max_age_days` | none |
| `contact_sheet.layout` | `"standard"` |
| `contact_sheet.paper` | `"a4"` |
| `contact_sheet.fields` | `"filename,date,rating"` |
| `contact_sheet.margin` | `10.0` |
| `contact_sheet.quality` | `90` |
| `contact_sheet.label_style` | `"border"` |
| `contact_sheet.copyright` | none |
| `ai.model` | `"siglip-vit-b16-256"` |
| `ai.threshold` | `0.1` |
| `ai.labels` | none |
| `ai.model_dir` | `"~/.maki/models"` |
| `ai.prompt` | `"a photograph of {}"` |
| `ai.execution_provider` | `"auto"` |
| `ai.face_cluster_threshold` | `0.35` |
| `ai.face_min_confidence` | `0.7` |
| `ai.text_limit` | `50` |
| `vlm.endpoint` | `"http://localhost:11434"` |
| `vlm.model` | `"qwen2.5vl:3b"` |
| `vlm.max_tokens` | `500` |
| `vlm.prompt` | none (built-in) |
| `vlm.mode` | `"describe"` |
| `vlm.temperature` | `0.7` |
| `vlm.timeout` | `300` |
| `vlm.concurrency` | `1` |
| `vlm.max_image_edge` | `0` (no resizing) |
| `vlm.models` | `[]` (empty) |
| `vlm.num_ctx` | `0` (server default) |
| `vlm.top_p` | `0.0` (server default) |
| `vlm.top_k` | `0` (server default) |
| `vlm.repeat_penalty` | `0.0` (server default) |
| `vlm.model_config` | none |
| `writeback.enabled` | `false` |
| `writeback.mirror_tags` | `false` |
| `writeback.sidecar_naming` | `"stem"` |
| `writeback.create_sidecars` | `false` |
| `browse.default_filter` | none |
| `browse.slideshow_seconds` | `5` |
| `browse.slideshow_loop` | `true` |
| `browse.remember_latest_filter` | `true` |
| `trash.enabled` | `true` |
| `trash.retention_days` | `30` |
| `history.enabled` | `true` |
| `history.max_operations` | `200` |
| `cli.log` / `cli.time` / `cli.verbose` | `false` |
| `group.session_root_pattern` | `'^\d{4}-\d{2}'` |
| `watch.poll_seconds` | `30` |
| `watch.exclude` | `[]` |
| `audio.key_command` | `"keyfinder-cli"` |
| `audio.bpm_command` | `"beat_this"` |

---

## Related Topics

- [Setup (User Guide)](../user-guide/02-setup.md) -- creating a catalog with `maki init`
- [CLI Conventions](00-cli-conventions.md) -- global flags and catalog discovery
- [Search Filters Reference](06-search-filters.md) -- search query syntax
