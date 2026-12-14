# Ingest Commands

Commands for importing files, applying metadata, and merging asset variants. Import brings files into the catalog without copying them. Metadata commands (tag, edit, describe) modify asset properties. Grouping commands (group, split, auto-group) manage variant relationships.

| Command | Description |
|---------|-------------|
| [import](#maki-import) | Import files into the catalog |
| [watch](#maki-watch) | Watch directories and auto-import new files (poll-based) |
| [delete](#maki-delete) | Remove assets from the catalog |
| [tag](#maki-tag) | Add or remove tags |
| [tag rename](#maki-tag-rename) | Rename a tag across all assets |
| [tag split](#maki-tag-split) | Split one tag into multiple tags across all assets |
| [tag delete](#maki-tag-delete) | Delete a tag (and descendants) from every asset that has it |
| [tag clear](#maki-tag-clear) | Remove all tags from an asset |
| [tag fix-unicode](#maki-tag-fix-unicode) | Normalise tag values to Unicode NFC catalog-wide |
| [tag scan](#maki-tag-scan) | Find assets with malformed tags (whitespace, stray pipes, NFD, …) |
| [tag expand-ancestors](#maki-tag-expand-ancestors) | Expand hierarchical tags to include ancestor paths |
| [tag export-vocabulary](#maki-tag-export-vocabulary) | Export tag tree as a vocabulary.yaml file |
| [edit](#maki-edit) | Edit metadata (name, rating, label, description, date) |
| [group](#maki-group) | Merge variants into one asset |
| [split](#maki-split) | Extract variants into standalone assets |
| [auto-group](#maki-auto-group) | Auto-group by filename stem |
| [auto-tag](#maki-auto-tag) | AI-powered tag suggestions *(Pro)* |
| [embed](#maki-embed) | Generate image embeddings *(Pro)* |
| [ai export-vocabulary](#maki-ai-export-vocabulary) | Export the AI label vocabulary as YAML *(Pro)* |
| [audio analyze](#maki-audio-analyze) | Detect musical key and tempo of audio assets |
| [describe](#maki-describe) | Generate VLM descriptions *(Pro)* |

---

## maki import

### NAME

maki-import -- import files into the catalog

### SYNOPSIS

```
maki [GLOBAL FLAGS] import [OPTIONS] <PATHS...>
```

### DESCRIPTION

Imports files and directories into the catalog. Each file is hashed (SHA-256), and its metadata is extracted from EXIF data and XMP sidecars. Preview thumbnails are generated during import.

**Stem-based auto-grouping**: Files sharing the same filename stem in the same directory are grouped into one asset. RAW files take priority as the primary variant (defining the asset's identity and EXIF data). Additional media files become extra variants on the same asset.

**Recipe handling**: Processing sidecar files (`.xmp`, `.cos`, `.cot`, `.cop`, `.pp3`, `.dop`, `.on1`) are attached as recipe records to the primary variant rather than imported as standalone assets. Re-importing after external edits updates recipes in place. Identical copies of an already-known recipe (same content hash, e.g. from a backup volume) are recorded for location tracking but do not re-merge metadata — this keeps your curated tags and ratings intact when importing backups.

**XMP metadata extraction**: When an `.xmp` sidecar is attached, its contents are parsed. Keywords become asset tags, `dc:description` sets the asset description, `xmp:Rating` becomes the asset rating, and `xmp:Label` becomes the color label. EXIF data takes precedence over XMP for overlapping fields.

**Embedded XMP**: JPEG and TIFF files have their embedded XMP metadata extracted automatically (keywords, ratings, descriptions, labels).

**Duplicate handling**: When a file's content hash already exists, the new file location is added to the existing variant. Only truly skips when the exact same location (volume + path) is already recorded.

**Preview generation**: Standard images get 800px JPEG thumbnails via the `image` crate. RAW files use `dcraw`/`dcraw_emu` (LibRaw). Videos use `ffmpeg`. Non-visual formats get an info card. Preview failure never blocks import.

The volume is auto-detected from the first path by matching against registered volume mount points. Use `--volume` to override.

### ARGUMENTS

**PATHS** (required)
: One or more file paths or directory paths to import. Directories are scanned recursively.

### OPTIONS

**--volume \<LABEL\>**
: Use a specific volume instead of auto-detecting from the path. Useful when auto-detection picks the wrong volume.

**--include \<GROUP\>**
: Include additional file type groups that are not imported by default. Can be specified multiple times. Example groups: `captureone`, `documents`.

**--skip \<GROUP\>**
: Skip file type groups that would normally be imported. Can be specified multiple times. Example groups: `audio`, `xmp`.

**--add-tag \<TAG\>**
: Add a tag to every imported asset. Can be specified multiple times. Merged with `[import] auto_tags` from `maki.toml` and XMP-extracted tags, deduplicated.

**--smart**
: Generate smart previews (high-resolution, 2560px) alongside regular thumbnails during import. Smart previews enable zoom and pan in the web UI. Can be enabled permanently via `[import] smart_previews = true` in `maki.toml`. Smart preview dimensions are controlled by `[preview] smart_max_edge`.

**--embed** *(Pro)*
: Generate SigLIP image embeddings for visual similarity search during import. Embeddings enable `maki auto-tag --similar` and the web UI "Find similar" button. Runs as a post-import phase using preview images (smart preview preferred, then regular preview). Silently skips if the AI model is not downloaded -- run `maki auto-tag --download` first. Can be enabled permanently via `[import] embeddings = true` in `maki.toml`. Non-image assets are skipped. Uses the model configured in `[ai] model`.

**--describe** *(Pro)*
: Generate VLM descriptions for newly imported assets as a post-import phase. Requires a running Ollama instance (or compatible VLM endpoint configured in `[vlm]`). Runs after the embed phase if both are enabled. Uses the VLM model, prompt, and parameters from `[vlm]` config (including per-model overrides). Concurrency is controlled by `[vlm] concurrency`. Can be enabled permanently via `[import] descriptions = true` in `maki.toml`. Non-image assets are skipped.

**--dry-run**
: Show what would be imported without writing to catalog, sidecar, or disk. Files are still hashed to detect duplicates. Reports the same counters as a real import (imported, skipped, locations added, recipes attached/updated).

**--profile \<NAME\>**
: Use a named import profile from `[import.profiles.<name>]` in `maki.toml`. The profile overrides the base `[import]` config — unset profile fields inherit from the base. CLI flags (`--smart`, `--add-tag`, etc.) override both the profile and base config. The profile can also specify `include` and `skip` file type groups. See the [Configuration Reference](08-configuration.md#profiles) for profile syntax.

**--auto-group**
: After importing, automatically group newly imported assets with nearby catalog assets by filename stem. "Nearby" means assets on the same volume under the same *session root* as the imported files. The session root of each imported directory is the deepest path component matching `[group] session_root_pattern` (default: a directory starting with `YYYY-MM`), wherever it sits — above or below the directory you imported. Without a match, the directory given to `maki import` is the session, so a whole client folder imported at once groups across all its subfolders; when the imported directory itself holds the files (you imported just `Output/`), the scope is one level up so the sibling `Capture/` is seen. This handles the common CaptureOne/Lightroom pattern where RAW originals live in `Capture/` and exports in `Output/` (or deeper, `Output/Final/Web/`) under a shared session folder. Uses the same fuzzy prefix matching and the same session partitioning as `maki auto-group`. When combined with `--dry-run`, the auto-group phase also runs in dry-run mode.

: Undated archives: importing a tree of several undated shoots with `--auto-group` makes the whole tree one session, so a camera counter that restarted between shoots can produce false groups. Set a `session_root_pattern` that matches your shoot folders, or import one shoot at a time; `--dry-run` previews the groups.

`--json` outputs an `ImportResult` object with `imported`, `skipped`, `locations_added`, `recipes_attached`, `recipes_location_added`, `recipes_updated`, `previews_generated`, `smart_previews_generated`, `sidecars_created` (sidecars written by `[writeback] create_sidecars`) counters and a `dry_run` boolean. When `--auto-group` produces matches, an `auto_group` key is added with the full `AutoGroupResult`. When `--embed` generates embeddings, `embeddings_generated` and `embeddings_skipped` keys are added. When `--describe` generates descriptions, `descriptions_generated` and `descriptions_skipped` keys are added, plus `describe_tags_applied` when the VLM tag mode applied at least one tag.

### EXAMPLES

Import a directory of photos:

```bash
maki import /Volumes/Photos/Capture/2026-02-22
```

Import with explicit volume and progress logging:

```bash
maki import --volume "Archive" /Volumes/NAS/Photos/2025 --log --time
```

Preview what would be imported without making changes:

```bash
maki import --dry-run /Volumes/SD-Card/DCIM
```

Import only image files, skipping audio and XMP sidecars:

```bash
maki import --skip audio --skip xmp /Volumes/Photos/Mixed
```

Import with smart previews for high-resolution browsing:

```bash
maki import --smart /Volumes/Photos/Capture/2026-02-22
```

Import with embedding generation for visual similarity search *(Pro)*:

```bash
maki import --embed /Volumes/Photos/Capture/2026-02-22
```

Import with both smart previews and embeddings:

```bash
maki import --smart --embed /Volumes/Photos/Capture/2026-02-22
```

Tag assets during import:

```bash
maki import --add-tag landscape --add-tag "2026" /Volumes/Photos/Landscapes
```

Import a CaptureOne session and auto-group RAW+exports:

```bash
maki import --auto-group /Volumes/Photos/2026-02-22/Capture /Volumes/Photos/2026-02-22/Output
```

Import with JSON output for scripting:

```bash
maki import /Volumes/Photos/NewShoot --json | jq '.imported'
```

### SEE ALSO

[tag](#maki-tag) -- add or remove tags after import.
[edit](#maki-edit) -- set name, description, rating, or label.
[auto-group](#maki-auto-group) -- group related assets by filename stem.
[generate-previews](05-maintain-commands.md#maki-generate-previews) -- regenerate or upgrade previews.
[CLI Conventions](00-cli-conventions.md) -- `--log`, `--json`, `--time` behavior.

---

## maki watch

### NAME

maki-watch -- watch directories and auto-import new files (poll-based)

### SYNOPSIS

```
maki [GLOBAL FLAGS] watch [OPTIONS] [PATHS...]
```

### DESCRIPTION

Watches directories for filesystem changes and feeds them into the catalog automatically. After a CaptureOne session (or any tethered/copy workflow), new files appear in the catalog without a manual `maki import`.

With no PATHS, the mount points of all online registered volumes are watched (or just the volume named by `--volume`). Explicit PATHS must lie inside registered volumes — the same requirement (and error message) as `maki import`.

**Polling, not events**: the watched roots are re-scanned every N seconds (default 30, configurable via `[watch] poll_seconds` or `--interval`). Poll-based watching behaves identically on macOS, Linux, and Windows and needs no OS-specific event APIs.

**Stability debounce**: a new or changed file is acted on only once its size and modification time are identical on two consecutive scans. Files still being copied — for example during a tethered capture session — stay "pending" until they stop growing and are never half-imported.

**Actions per tick**:

- *New stable files* go through the regular import pipeline (per owning volume). All `[import]` config applies: `auto_tags`, `smart_previews`, `embeddings`, `descriptions`, and `exclude` patterns. Import is content-addressed and idempotent, so a re-offered known file is cheap and harmless.
- *Changed stable `.xmp` recipe files* that already belong to the catalog go through the refresh pipeline, scoped to just those files — the owning asset's tags, rating, label, and description are re-read from the sidecar.
- *Deletions* are ignored (logged with `--verbose` only). Removing catalog records stays an explicit decision — run `maki cleanup`.
- *Changed media files* are ignored too (use `maki sync` to reconcile in-place edits).

**Baseline**: the initial scan establishes a baseline; files already present when the watch starts are NOT imported — watch means "from now on". Run `maki import` once for the backlog. A one-line startup summary reports the watched roots, poll interval, and baseline file count.

The catalog's own derived directories (`previews/`, `smart-previews/`, `metadata/`, `embeddings/`, `faces/`, `.trash/`) are never tracked, so a catalog living inside a watched volume does not import its own thumbnails.

Runs as a foreground process like `maki serve`. Quiet ticks print nothing; a tick that did something prints a one-line summary to stderr. Ctrl-C exits cleanly.

### ARGUMENTS

**PATHS** (optional)
: Directories (or files) to watch. Each must lie inside a registered volume. Default: the mount points of all online registered volumes.

### OPTIONS

**--volume \<LABEL\>**
: Watch a specific volume's mount point. When PATHS are also given, each must lie on that volume.

**--interval \<SECONDS\>**
: Poll interval between scans. Minimum 2 (lower values are clamped). Defaults to `[watch] poll_seconds` from `maki.toml` (30).

**--once**
: Run exactly one cycle and exit: scan, wait ~1 second, re-scan for stability, act, print the summary. Unlike the continuous loop (whose baseline is "what was on disk when the watch started"), `--once` diffs against the *catalog*: stable files not yet tracked are imported, and tracked `.xmp` recipes whose content changed are refreshed. Designed for scripting and cron-style invocation.

`--log` prints a per-file line for every import/refresh action. `--verbose` additionally logs quiet ticks, deletions, and ignored media changes. `--json` emits a machine-readable summary per active tick (a single pretty-printed object with `--once`).

### EXAMPLES

Watch all online volumes with the default 30s interval:

```bash
maki watch
```

Watch a CaptureOne session folder, polling every 10 seconds:

```bash
maki watch --interval 10 /Volumes/Photos/2026-06-11-shoot
```

Watch one volume with per-file logging:

```bash
maki watch --volume "Archive" --log
```

One-shot cycle for a cron job or script:

```bash
maki watch --once --json | jq '.imported'
```

### NOTES

Excludes are additive: `[import] exclude` and `[watch] exclude` patterns are both applied (glob match against file and directory names, same matching as import). Hidden files and directories are always skipped.

The stability window equals one poll interval in continuous mode (~1 second with `--once`). A file must therefore be unchanged for at least one full interval before it is imported.

### SEE ALSO

[import](#maki-import) -- one-shot import for backlogs and explicit ingestion.
[refresh](05-maintain-commands.md#maki-refresh) -- re-read metadata from changed sidecar files.
[sync](05-maintain-commands.md#maki-sync) -- reconcile moved/modified/missing files.
[Configuration Reference](08-configuration.md#watch-section) -- `[watch]` section options.

---

## maki delete

### NAME

maki-delete -- remove assets from the catalog

### SYNOPSIS

```
maki [GLOBAL FLAGS] delete [OPTIONS] [ASSET_IDS...]
```

### DESCRIPTION

Removes assets from the catalog. By default runs in **report-only mode** -- shows what would be deleted without making changes. Use `--apply` to execute the deletion.

When `--apply` is set, the following data is removed for each asset:

- The asset row from the SQLite catalog
- All variants belonging to the asset
- All file location records for those variants
- All recipe records attached to those variants
- All preview and smart preview files
- The YAML sidecar file
- Collection memberships (the asset is removed from all collections)
- Stack membership (the stack auto-dissolves if only one member remains)

With `--remove-files` (which requires `--apply`), physical media files and recipe files are also deleted from disk on online volumes. Files on offline volumes are skipped with a warning.

Asset IDs support unique prefix matching (see [CLI Conventions](00-cli-conventions.md#asset-id-matching)).

When no asset IDs are given on the command line, IDs are read from stdin (one per line). This enables piping from `maki search -q`:

```bash
maki search -q "orphan:true" | maki delete --apply
```

### ARGUMENTS

**ASSET_IDS** (optional)
: One or more asset IDs or unique prefixes. If omitted, reads from stdin.

### OPTIONS

**--apply**
: Execute the deletion. Without this flag, the command only reports what it would do.

**--remove-files**
: Also delete physical files (variant media and recipe files) from disk. Requires `--apply`. Skips files on offline volumes with a warning. Files go to `<catalog>/.trash/` (recoverable via `maki trash restore`) unless trash is disabled.

**--no-trash**
: With `--remove-files`, delete permanently instead of moving files to the catalog trash.

`--json` outputs a `DeleteResult` with `deleted`, `not_found`, `files_removed`, `files_trashed` (how many of `files_removed` went to the catalog trash), `previews_removed`, `dry_run`, and `errors`.

`--log` prints per-asset status to stderr.

### EXAMPLES

Preview what would be deleted (report-only):

```bash
maki delete a1b2c3d4
```

Delete an asset:

```bash
maki delete --apply a1b2c3d4
```

Delete multiple assets at once:

```bash
maki delete --apply a1b2c3d4 e5f6a7b8
```

Delete an asset and its files from disk:

```bash
maki delete --apply --remove-files a1b2c3d4
```

Delete all orphaned assets (no file locations):

```bash
maki search -q "orphan:true" | maki delete --apply
```

Delete with JSON output for scripting:

```bash
maki delete --apply a1b2c3d4 --json | jq '.deleted'
```

Use a short ID prefix:

```bash
maki delete --apply a1b2
```

### SEE ALSO

[cleanup](05-maintain-commands.md#maki-cleanup) -- remove stale location records and orphaned assets automatically.
[search](04-retrieve-commands.md#maki-search) -- find assets to delete (`orphan:true`, `missing:true`).
[show](04-retrieve-commands.md#maki-show) -- inspect an asset before deleting it.

---

## maki tag

### NAME

maki-tag -- add or remove tags on an asset

### SYNOPSIS

```
maki [GLOBAL FLAGS] tag <ASSET_ID> [--remove] <TAGS...>
```

### DESCRIPTION

Adds or removes tags on an asset. Tags are free-form text strings stored on the asset record. They are persisted in both the YAML sidecar file and the SQLite catalog.

When tags are changed, MAKI automatically writes the changes back to any `.xmp` recipe files associated with the asset. Tag write-back uses operation-level deltas: added tags are inserted into the XMP `dc:subject` / `rdf:Bag` block, and removed tags are deleted -- tags added independently in external tools like CaptureOne are preserved.

Tags are deduplicated: adding a tag that already exists does not add it again. If the existing tag was added by a machine source (XMP import, auto-tag, VLM), adding it yourself marks it and its ancestors as your own tag -- see [tag clear](#maki-tag-clear) for what the source is used for. The command reports this as `Now your tags (were machine-added): ...`.

Asset IDs support unique prefix matching (see [CLI Conventions](00-cli-conventions.md#asset-id-matching)).

### ARGUMENTS

**ASSET_ID** (required)
: The asset ID or a unique prefix of it.

**TAGS** (required)
: One or more tags to add or remove.

### OPTIONS

**--remove**
: Remove the specified tags instead of adding them.

`--json` outputs `{"changed": [...], "promoted": [...], "tags": [...]}`: the tags actually added or removed, the existing machine-added tags that an explicit add promoted to `user` (empty otherwise), and the full tag list after the operation (`maki tag clear --json` outputs `{"changed": [...], "tags": [...]}`, without `promoted`).

### EXAMPLES

Add tags to an asset:

```bash
maki tag a1b2c3d4 landscape mountains "golden hour"
```

Remove a tag:

```bash
maki tag a1b2c3d4 --remove landscape
```

Add a multi-word tag:

```bash
maki tag a1b2c "Fools Theater"
```

Tag assets in bulk via search:

```bash
for id in $(maki search -q "path:Capture/2026-02-22"); do
  maki tag "$id" "February 2026"
done
```

### SEE ALSO

[edit](#maki-edit) -- set asset name, description, rating, or label.
[search](04-retrieve-commands.md#maki-search) -- `tag:` filter for finding tagged assets.
[stats](04-retrieve-commands.md#maki-stats) -- `--tags` shows tag usage frequencies.

---

## maki tag rename

### NAME

maki-tag-rename -- rename a tag across all assets that have it

### SYNOPSIS

    maki [GLOBAL FLAGS] tag rename <OLD_TAG> <NEW_TAG> [--apply]

### DESCRIPTION

Finds all assets tagged with OLD_TAG and replaces that tag with NEW_TAG. This is an atomic bulk operation — every affected asset is updated in the catalog, YAML sidecar, and XMP recipe files (if writeback is enabled) in a single pass.

By default, matching is **case-insensitive** and **cascades to descendant tags**, consistent with the default `tag:` search filter behavior. `maki tag rename "Concert" "concert"` finds and renames "Concert", "CONCERT", and "concert" variants. The stored result uses the exact case specified in NEW_TAG.

**Prefix markers** for OLD_TAG mirror the `tag:` search syntax. The markers can be combined in any order:

| OLD_TAG syntax | Behavior |
|----------------|----------|
| `Foo` | Case-insensitive, includes descendants (default) |
| `=Foo` | Whole path only — does NOT touch `Foo|child` tags or other Foo occurrences |
| `/Foo` | Same as `=Foo` in rename context (both mean exact value match) |
| `^Foo` | Case-sensitive — `Foo` and `foo` are different tags |
| `=^Foo` or `^=Foo` | Both: whole path AND case-sensitive |

In rename, `=` and `/` collapse to the same behavior because the underlying SQL uses equality on each individual tag value (which is whole-path by construction). The descendant-skip logic on top makes `=` behave correctly as "rename this exact tag, leave its children alone."

NEW_TAG is always taken literally (no prefix parsing) and is stored with the exact case given.

**Ancestor expansion:** When renaming a flat tag to a hierarchical one (e.g., "Munich" to "location|Germany|Bavaria|Munich"), all ancestor paths are automatically added (`location`, `location|Germany`, `location|Germany|Bavaria`). This matches the CaptureOne/Lightroom convention. The rename cascades to descendant tags by default — renaming a parent renames all children — unless you use the `=` whole-path marker.

If an asset already has NEW_TAG (in any case variant), the old tag is simply removed without creating a duplicate.

Without `--apply`, runs in report-only mode showing which assets would be affected.

### ARGUMENTS

**OLD_TAG** (required)
: The tag to rename. Uses the same input conventions as `maki tag`: `|` (or `>`) for hierarchy. Default matching is case-insensitive and includes descendants. Optional `=` and/or `^` prefix markers tighten matching as described above.

**NEW_TAG** (required)
: The replacement tag. Always taken literally and stored with the exact case given.

### OPTIONS

**--apply**
: Execute the rename. Without this flag, only reports what would change.

### EXAMPLES

Rename a flat tag to a hierarchical one (also removes standalone "Germany" and "Bavaria"):

```bash
maki tag rename "Munich" "location|Germany|Bavaria|Munich" --apply
```

Normalize casing across all variants:

```bash
maki tag rename "Concert" "concert" --apply
```

Rename only the capitalized variant, leaving the lowercase one alone (e.g., when cleaning up case duplicates):

```bash
maki tag rename "^Landscape" "Landscape" --apply
```

Rename only the exact tag, not its descendants (e.g., promote `Animals` to `Wildlife` without touching `Animals|Cats`):

```bash
maki tag rename "=Animals" "Wildlife" --apply
```

Combined: rename only the exact-case, exact-level tag:

```bash
maki tag rename "=^Birds" "Aves" --apply
```

Move a branch deeper in the hierarchy (all descendants follow — `letter|a` → `abstract|letter|a`, etc.):

```bash
maki tag rename "subject|letter" "subject|abstract|letter" --apply
```

Move an entire subtree to a new root:

```bash
maki tag rename "animals" "nature|animals" --apply
# animals|birds|eagles → nature|animals|birds|eagles
```

Flatten a deep hierarchy into a single tag:

```bash
maki tag rename "location|Germany|Bayern|München" "München" --apply
```

Consolidate synonyms across languages (assets that already have the target tag just get the old one removed):

```bash
maki tag rename "Konzert" "performing arts|concert" --apply
```

Fix a typo:

```bash
maki tag rename "lanscape" "landscape" --apply
```

Preview what would change (dry run, no `--apply`):

```bash
maki tag rename "old-tag" "new-tag"
```

Preview with per-asset detail:

```bash
maki tag rename "old-tag" "new-tag" --log
```

### SEE ALSO

[tag](#maki-tag) -- add or remove tags on a single asset.
[tag split](#maki-tag-split) -- replace one tag with multiple tags (or add alongside with `--keep`).
[tag clear](#maki-tag-clear) -- remove all tags from an asset.
[search](04-retrieve-commands.md#maki-search) -- `tag:` filter for finding tagged assets, with the same `=` and `^` prefix markers.

---

## maki tag split {#maki-tag-split}

### NAME

maki-tag-split -- split one tag into multiple tags across all assets

### SYNOPSIS

    maki [GLOBAL FLAGS] tag split <OLD_TAG> <NEW_TAG>... [--keep] [--apply]

### DESCRIPTION

Replaces OLD_TAG with every tag in NEW_TAG... across all matching assets. Useful for structural restructuring (`"concert-jane-2024"` → both `"subject|performing arts|concert"` and `"event|concert-jane-2024"`) and for separating combined tags (`"A & B"` → `"A"` and `"B"`).

Split is **exact-tag-only**: it acts on assets where OLD_TAG appears as a leaf (no descendants on that asset). Assets where OLD_TAG has descendants (e.g. the asset also carries `OLD_TAG|foo`) are skipped — splitting a non-leaf tag has ambiguous semantics. Use [`tag rename`](#maki-tag-rename) for structural renames that should cascade into descendants.

New tags are expanded to include all ancestor paths (same as regular `tag`), so `tag split foo subject|nature|landscape` automatically adds `subject` and `subject|nature` alongside the leaf.

With **`--keep`**, OLD_TAG is preserved and the new tags are added alongside — an additive / copy operation rather than a replace. This is the right tool when you want to supplement existing tags rather than replace them.

If writeback is enabled, all tag changes are also written back to XMP recipe files on disk.

### ARGUMENTS

**OLD_TAG** (required)
: Source tag name. Accepts the same optional markers as `tag rename`: `=foo` / `/foo` (redundant no-ops — split is already exact-only), `^foo` (case-sensitive). The `|foo` prefix-anchor marker is rejected (split operates on one tag at a time).

**NEW_TAG...** (required, one or more)
: Target tag names. Always taken literally (no prefix parsing). `|` denotes hierarchy as usual.

### OPTIONS

**--keep**
: Keep OLD_TAG in place and add the new tags alongside. Without this flag, OLD_TAG is removed (the replace / split semantics).

**--apply**
: Apply changes (default: report-only dry run).

### EXAMPLES

Split a combined tag into its parts:

```bash
maki tag split "A & B" "A" "B" --apply
```

Restructure an event tag into the canonical pair (scene-type + specific-occasion):

```bash
maki tag split "concert-jane-2024" \
    "subject|performing arts|concert" \
    "event|concert-jane-2024" \
    --apply
```

Add a broader tag to everything currently carrying a specific tag (additive — keeps the source):

```bash
maki tag split "sunset" "color|warm" --keep --apply
```

Preview what a split would do (dry run, no `--apply`):

```bash
maki tag split "A & B" "A" "B"
```

### SEE ALSO

[tag](#maki-tag) -- add or remove tags on a single asset.
[tag rename](#maki-tag-rename) -- rename a single tag (cascades to descendants).
[tag expand-ancestors](#maki-tag-expand-ancestors) -- add ancestor paths for existing hierarchical tags.

---

## maki tag delete {#maki-tag-delete}

### NAME

maki-tag-delete -- remove a tag (and, by default, its descendants) from every asset that has it

### SYNOPSIS

    maki [GLOBAL FLAGS] tag delete <TAG> [--apply]

### DESCRIPTION

Catalog-wide tag deletion: removes `TAG` from every asset that carries it. Mirrors the safety pattern of [`tag rename`](#maki-tag-rename) and [`tag split`](#maki-tag-split) — runs as a dry-run by default and only modifies the catalog when `--apply` is passed. Same hierarchy semantics as `tag rename`:

- **Default cascade**: `maki tag delete event|wedding-jane-2025` removes `event|wedding-jane-2025` *and* every descendant (e.g. `event|wedding-jane-2025|ceremony`) from every asset that has them. The entire branch goes.
- **Leaf-only**: prefix the tag with `=` or `/` to opt out of the cascade. `maki tag delete =event|wedding-jane-2025` removes the exact tag value only, *and skips* assets where it has descendants — auto-expansion would re-add the parent on the next write anyway, so removing the parent without descendants would be incoherent.
- **Case-sensitive**: prefix with `^` for an exact-case match (`maki tag delete ^Landscape` won't touch `landscape` or `LANDSCAPE`).

After deletion, any **ancestor path that loses its last surviving descendant** on an asset is also cleaned up — same coherence rule that `maki tag <ASSET> --remove` uses (and the same `orphaned_ancestors` helper). This keeps the auto-expanded storage model coherent: a leaf delete won't leave an unused branch hanging on the asset's tag list.

The `|`-prefix anchor marker (used in search to mean "any tag whose path component starts with…") is rejected for delete — it would collapse distinct tags into one operation, which is rarely what you want. Use `maki search 'tag:|foo' --format ids` to find matching tags first, then run a targeted delete for each.

### OPTIONS

**\<TAG\>**
: Tag to delete. Use `>` or `|` as the hierarchy separator (CaptureOne / Lightroom convention). Optional markers: `=` / `/` for leaf-only, `^` for case-sensitive. Markers are order-insensitive (`=^foo` and `^=foo` behave the same).

**--apply**
: Apply the deletion. Without this flag, the command counts matches and prints the summary without modifying the catalog or any sidecars.

### EXAMPLES

Drop a typo'd tag everywhere:

```bash
maki tag delete "lansdcape" --apply
```

Remove an entire event branch (cascade default):

```bash
maki tag delete "event|wedding-jane-2025" --apply
```

Remove just the parent node `subject|nature` *only* on assets where it isn't already split into descendants:

```bash
maki tag delete "=subject|nature" --apply
```

Preview before committing:

```bash
maki tag delete "old|legacy|tag"          # dry run, prints count
maki tag delete "old|legacy|tag" --apply  # actually deletes
```

### XMP WRITEBACK

When the catalog is configured with `[writeback] enabled = true`, removed tags are written back to each asset's XMP recipe(s) on next online-volume access. Until writeback runs, the catalog and sidecars reflect the deletion immediately but XMP files on disk still carry the old tags. See [maki writeback](05-maintain-commands.md#maki-writeback).

### SEE ALSO

[tag rename](#maki-tag-rename) -- rename instead of delete.
[tag split](#maki-tag-split) -- replace one tag with multiple alternatives.
[tag](#maki-tag) -- add or remove tags on a single asset.

---

## maki tag clear

### NAME

maki-tag-clear -- remove all tags from an asset

### SYNOPSIS

    maki [GLOBAL FLAGS] tag clear <ASSET_ID> [--source <SOURCE>]

### DESCRIPTION

Removes all tags from the specified asset. This is equivalent to running `maki tag <id> --remove` with every tag the asset currently has, but without having to list them.

With `--source`, only tags with the given provenance are removed. Every tag records where it came from: `user` (manual edits, configured import auto_tags), `xmp-import` (XMP keywords absorbed at import/reimport), `auto-tag` (SigLIP auto-tagger), or `vlm` (VLM describe). Tags created before provenance tracking count as `user`. A tag has exactly one source, and the first one wins: a tag you set at import (`--add-tag`, a profile, `[import] auto_tags`) stays `user` even when the XMP file contains the same keyword, and a machine pipeline never changes the source of a tag that is already there. The one exception is deliberate: adding a tag yourself (`maki tag`, the tag field on the detail page, batch tagging) that the asset already has from a machine source turns it -- and its ancestors -- into a `user` tag, so a source-filtered clear keeps it. This makes it easy to wipe machine-applied tags — for example before re-running auto-tag with a better model — without touching human curation. `maki show` annotates machine tags (`(auto-tag)`, `(vlm)`, `(xmp)`) so you can preview what a source-filtered clear would remove.

If writeback is enabled, the tag removal is written back to XMP recipe files on disk.

### ARGUMENTS

**ASSET_ID** (required)
: Asset ID or unique prefix.

### OPTIONS

**--source** SOURCE
: Only clear tags with this provenance source: `user`, `xmp-import`, `auto-tag`, or `vlm`. Without the flag, all tags are cleared.

### EXAMPLES

```bash
maki tag clear a1b2c3d4
maki tag clear a1b2c3d4 --source auto-tag   # drop machine tags, keep human curation
```

### SEE ALSO

[tag](#maki-tag) -- add or remove individual tags.
[tag rename](#maki-tag-rename) -- rename a tag across all assets.

---

## maki tag fix-unicode {#maki-tag-fix-unicode}

### NAME

maki-tag-fix-unicode -- normalise tag values to Unicode NFC across the catalog

### SYNOPSIS

    maki [GLOBAL FLAGS] tag fix-unicode [--apply]

### DESCRIPTION

One-shot migration that walks every asset in the catalog and rewrites its tag values to Unicode NFC (canonical composition). Background: external tools roundtrip through different normalisation forms — macOS path APIs lean **NFD** (decomposed: `O` + combining diaeresis), most XMP writers produce **NFC** (precomposed: single `Ö` code point). The two encodings render identically but are different byte strings, which means a single logical tag like `Ö-HA` can end up as two distinct catalog entries that sort to different positions on the tags page and don't collapse on the facet sidebar.

After this command runs:

- All tag values are NFC-normalised on disk (sidecar YAML and SQLite).
- Per-asset duplicates (where the same tag was present in both encodings) are collapsed to one.
- The tags page shows one row per logical tag instead of two.
- New tags going through MAKI's input pipeline are NFC-normalised at the chokepoint, so the catalog stays canonical without further intervention.

The command is idempotent — running it again on a normalised catalog reports `0 fixed`.

### OPTIONS

**\--apply**
: Apply the normalisation. Without this flag, the command counts what would change without modifying the catalog or any sidecars.

### EXAMPLES

Preview impact:

```bash
maki tag fix-unicode
```

Sample output:

```
Tag fix-unicode: 12847 scanned, 23 would be fixed, 47 tag value(s) normalised, 8 with merged duplicates
  Run with --apply to normalise tags.
```

Apply:

```bash
maki tag fix-unicode --apply
```

Per-asset progress:

```bash
maki tag fix-unicode --apply --log
```

### XMP WRITEBACK

When `[writeback] enabled = true`, removed encoding-variants are written back to each asset's XMP recipe(s) as tag deletions. The kept (NFC) form is identical to what was already there modulo encoding, so XMP semantics are unchanged for those values. Until writeback runs, sidecars and SQLite reflect the normalisation immediately but XMP files on disk still carry the old encodings. See [maki writeback](05-maintain-commands.md#maki-writeback).

### NOTES ON SORT ORDER

After NFC normalisation, accented characters such as `Ö` are stored as a single precomposed code point (U+00D6). Under SQLite's default byte-comparison sort, that code point is greater than `Z`, so umlauted tags appear at the **end** of the alphabetical tag list rather than next to their base letter. The decomposed (NFD) form happens to land near the base letter under the same collation, but only as an accident of byte ordering — Swedish/Finnish dictionaries place `Ö` after `Z` deliberately, German DIN 5007-1 places it next to `O`, and there is no single correct answer at the byte level.

NFC is still the right storage form: it matches the W3C/IETF recommendation, modern filesystems, XMP, and every external keyword tool MAKI rounds-trips through (Lightroom, Capture One, etc.). Locale-aware ordering on the tags page is a separate, presentation-layer concern and is not currently applied.

### SEE ALSO

[tag expand-ancestors](#maki-tag-expand-ancestors) -- the other tag-data-cleanup migration; both are typically run once after major imports from external tools.
[tag rename](#maki-tag-rename), [tag delete](#maki-tag-delete) -- targeted edits.

---

## maki tag scan {#maki-tag-scan}

### NAME

maki-tag-scan -- find assets whose tags don't pass the canonical normalisation

### SYNOPSIS

    maki [GLOBAL FLAGS] tag scan [--json]

### DESCRIPTION

Read-only scan that walks every asset's tag list and reports any tag value that wouldn't survive a round-trip through `normalize_tag_for_storage` (the same filter every `maki tag` write site applies). Catches tags that bypassed normalisation at some prior ingestion point — typically an XMP keyword from Lightroom / CaptureOne / a manual `.xmp` edit that landed in `asset.tags` verbatim before the normaliser was applied to those code paths.

The check covers:

- Leading or trailing whitespace, including ASCII space, tab, and the various Unicode whitespace forms (non-breaking space U+00A0, zero-width space U+200B, ogham space U+1680, narrow no-break space U+202F, etc.).
- Leading or trailing `|` separators (`|foo`, `foo|` — semantically meaningless and break the `|`-prefix-anchor search syntax).
- Empty middle segments (`foo||bar`).
- Whitespace around `|` separators (`foo | bar`).
- Control characters.
- NFD-vs-NFC byte sequences for the same logical string (also fixable via `maki tag fix-unicode --apply`).
- Comma- or semicolon-joined "tags" that should have been split (`red, gold, white`).

For each offender, the output names the asset, dumps the raw tag with both its display form and its raw byte sequence in hex (so you can see which whitespace flavour actually snuck in), and shows the canonical form the normaliser would produce. Use it to find single problematic assets you can fix by hand, or to feed the IDs into `maki tag rename` / `maki tag delete --apply`.

### OPTIONS

**\--json**
: Emit JSON instead of human-readable lines. The result is `{scanned, malformed, assets: [{asset_id, name, tags: [{raw, raw_bytes_hex, normalised}]}]}`.

### EXAMPLES

Default output:

```
maki tag scan
```

```
b6598546-2eb6-4126-b3e7-a6dbad5faee1  (unnamed)
    raw:  " |München"
    hex:  20 7c 4d c3 bc 6e 63 68 65 6e
    fix:  "München"
Tag scan: 12847 scanned, 1 with malformed tag(s).
```

JSON for tooling:

```bash
maki tag scan --json | jq '.assets[] | .asset_id'
```

### SEE ALSO

[tag fix-unicode](#maki-tag-fix-unicode) -- auto-fix the NFC/NFD subset of what `scan` reports.
[tag rename](#maki-tag-rename), [tag delete](#maki-tag-delete) -- targeted fixes once you know which asset and tag to address.

---

## maki tag expand-ancestors {#maki-tag-expand-ancestors}

### NAME

maki-tag-expand-ancestors -- expand hierarchical tags to include all ancestor paths

### SYNOPSIS

    maki [GLOBAL FLAGS] tag expand-ancestors [QUERY] [--asset <ID>] [--apply]

### DESCRIPTION

Scans assets and adds missing ancestor paths for hierarchical tags. For example, if an asset has `subject|nature|landscape` but is missing `subject` and `subject|nature`, this command adds them.

This is a one-time cleanup for tags created before ancestor expansion was implemented. New tags added via `maki tag` already expand ancestors automatically.

### ARGUMENTS

**QUERY** (optional)
: Optional search query (same syntax as `maki search`) selecting the assets to scan. Without a query and without `--asset`, all assets are scanned.

### OPTIONS

**--asset \<ID\>**
: Limit the scan to a single asset (full or short ID).

**--apply**
: Execute changes. Without this flag, only reports what would change.

### EXAMPLES

```bash
maki tag expand-ancestors              # preview
maki tag expand-ancestors --apply --log
```

---

## maki tag export-vocabulary {#maki-tag-export-vocabulary}

### NAME

maki-tag-export-vocabulary -- export the current tag tree as a vocabulary file

### SYNOPSIS

    maki [GLOBAL FLAGS] tag export-vocabulary [--output <FILE>] [--format yaml|text|json] [--prune] [--default] [--counts]

### DESCRIPTION

Generates a vocabulary file by merging the current catalog's tags with any existing vocabulary entries. Tags are grouped into a nested hierarchy.

Three output formats are supported:

- **yaml** (default): MAKI's native `vocabulary.yaml` — used by the catalog itself for autocomplete of planned tags.
- **text**: tab-indented keyword list compatible with Adobe Lightroom's *Import Keywords* and Capture One's *Import Keywords* (Keyword Text File). Use this to share your curated tag hierarchy with other tools so new ingest sessions there can autocomplete and tag against the same vocabulary.
- **json**: nested object suitable for programmatic consumption (UIs, dashboards, integration scripts). Every node has a `count` field; non-leaf nodes have a `children` map keyed by child segment name. Asset counts are always included regardless of `--counts`.

By default, planned-but-unused entries from the existing `vocabulary.yaml` are preserved in the export — the command adds new tags from usage without destroying your planned structure. Use `--prune` to remove unused entries and keep only tags that exist on at least one asset. Use `--default` to export only the built-in default vocabulary, ignoring both catalog tags and the existing vocabulary file.

### OPTIONS

**--output \<FILE\>**
: Output file path. Defaults to `vocabulary.yaml`, `vocabulary.txt`, or `vocabulary.json` in the catalog root, depending on `--format`.

**--format \<FORMAT\>**
: Output format: `yaml` (default), `text`, or `json`. See *DESCRIPTION* for what each format is suited to.

**--prune**
: Remove vocabulary entries that have no assets. Only keep tags from actual usage.

**--default**
: Export only the built-in default vocabulary. Ignores catalog tags and existing `vocabulary.yaml`. Useful when the default vocabulary is updated (e.g. after a MAKI upgrade adds new categories) and you want to inspect or merge the changes without overwriting your curated file.

**--counts**
: Annotate each tag with its asset count. In **yaml**, counts appear as a trailing `# N assets` comment on every entry — still valid YAML; MAKI's autocomplete loader ignores comments. In **json**, every node has a `count` field already, so the flag is implied. In **text** (Lightroom / Capture One), comments aren't supported; the flag is silently ignored to keep the file importable.

### EXAMPLES

```bash
maki tag export-vocabulary                                  # merge: keep planned + add used
maki tag export-vocabulary --prune                          # only used tags
maki tag export-vocabulary --output ~/my-vocab.yaml         # custom path
maki tag export-vocabulary --counts                         # YAML with `# N assets` trailing comments
maki tag export-vocabulary --default                        # built-in defaults only
maki tag export-vocabulary --default --output defaults.yaml # compare with your vocabulary

# Share the curated vocabulary with Lightroom / Capture One:
maki tag export-vocabulary --format text                    # vocabulary.txt in catalog root
maki tag export-vocabulary --format text --prune \
    --output ~/Desktop/maki-keywords.txt                    # used tags only, for import

# JSON for scripts / dashboards (always carries asset counts):
maki tag export-vocabulary --format json --prune > tags.json

# Lightroom:     Metadata → Import Keywords… → select maki-keywords.txt
# Capture One:   Image → Keywords → Import Keywords → Keyword Text File
```

#### YAML output with `--counts`

```yaml
subject:  # 5 assets
  nature:  # 3 assets
    - landscape  # 2 assets
    - bird  # 1 asset
- legoland  # 1 asset
```

#### JSON output

```json
{
  "subject": {
    "count": 5,
    "children": {
      "nature": {
        "count": 3,
        "children": {
          "landscape": {"count": 2},
          "bird": {"count": 1}
        }
      }
    }
  },
  "legoland": {"count": 1}
}
```

### SEE ALSO

[Tagging Guide](../user-guide/11-tagging-guide.md#the-vocabulary-file) -- vocabulary file format and design recommendations.

---

## maki edit

### NAME

maki-edit -- edit asset metadata (name, description, rating, color label, date, variant role)

### SYNOPSIS

```
maki [GLOBAL FLAGS] edit <ASSET_ID> [OPTIONS]
```

### DESCRIPTION

Sets or clears an asset's name, description, rating, color label, and creation date from the CLI. Can also change the role of a specific variant. At least one option must be provided.

Changes are written to both the YAML sidecar file (source of truth) and the SQLite catalog. Rating, description, and color label changes also trigger XMP write-back to any associated `.xmp` recipe files.

**Rating** is an integer from 1 to 5. Clearing it removes the rating entirely.

**Color label** accepts one of seven colors (case-insensitive): Red, Orange, Yellow, Green, Blue, Pink, Purple. The value is stored in canonical title-case. Clearing it removes the label.

**Name** is a custom display name for the asset. When set, it appears instead of the original filename in search results and the web UI.

**Description** is free-form text. Passing an empty string (`--description ""`) is equivalent to `--clear-description`.

**Date** accepts an ISO date string (e.g. `2024-12-25` or `2024-12-25T14:30:00`). This overrides the asset's `created_at` timestamp. Clearing it is not recommended since the field is always populated at import time.

**Variant role** (`--role` + `--variant`) changes the role of a specific variant within a multi-variant asset. Valid roles: `original`, `alternate`, `processed`, `export`, `sidecar`. This is useful when import or `fix-roles` assigns an incorrect role (e.g. marking a re-exported JPEG as "alternate" when it should be "export"). Role changes update both sidecar YAML and SQLite catalog, and recompute denormalized columns (best preview variant, primary format).

Asset IDs support unique prefix matching (see [CLI Conventions](00-cli-conventions.md#asset-id-matching)).

### ARGUMENTS

**ASSET_ID** (required)
: The asset ID or a unique prefix of it.

### OPTIONS

**--name \<TEXT\>**
: Set the asset's display name.

**--clear-name**
: Remove the asset's display name (reverts to showing the original filename).

**--description \<TEXT\>**
: Set the asset's description. An empty string clears it.

**--clear-description**
: Remove the asset's description.

**--rating \<1-5\>**
: Set the asset's star rating (1 through 5).

**--clear-rating**
: Remove the asset's star rating.

**--label \<COLOR\>**
: Set the asset's color label. Accepts: Red, Orange, Yellow, Green, Blue, Pink, Purple (case-insensitive).

**--clear-label**
: Remove the asset's color label.

**--clear-tags**
: Remove all tags from the asset. Useful for cleaning up merged tags after splitting mis-grouped assets.

**--date \<YYYY-MM-DD\>**
: Set the asset's creation date. Accepts `YYYY`, `YYYY-MM`, `YYYY-MM-DD`, or an ISO 8601 datetime; a missing month or day defaults to the first.

**--clear-date**
: Reset the asset's creation date to the current time. The date is a required field, so it cannot be removed entirely; use `--date` to set a specific value.

**--role \<ROLE\>**
: Change a variant's role. Must be used with `--variant`. Accepts: original, alternate, processed, export, sidecar.

**--variant \<HASH\>**
: The content hash of the variant whose role should be changed. Must be used with `--role`. Use `maki show <id>` to find variant hashes.

`--json` outputs an `EditResult` with the asset's state after the edit: always all of `asset_id`, `name`, `description`, `rating`, `color_label` (unset fields are `null`), and `created_at`, not only the fields that were changed.

### EXAMPLES

Set a rating and description:

```bash
maki edit a1b2c3d4 --rating 5 --description "Best shot from the wedding ceremony"
```

Set a color label:

```bash
maki edit a1b2c --label Red
```

Give an asset a display name:

```bash
maki edit a1b2c3d4 --name "Sunset over Lake Constance"
```

Clear the rating and label:

```bash
maki edit a1b2c3d4 --clear-rating --clear-label
```

Correct an asset's date:

```bash
maki edit a1b2c3d4 --date "2024-12-25"
```

Clear the description (two equivalent forms):

```bash
maki edit a1b2c3d4 --clear-description
maki edit a1b2c3d4 --description ""
```

Remove all tags (e.g. after splitting a mis-grouped asset):

```bash
maki edit a1b2c3d4 --clear-tags
```

Change a variant's role from alternate to export:

```bash
maki edit a1b2c3d4 --role export --variant sha256:abcdef1234567890...
```

### SEE ALSO

[tag](#maki-tag) -- add or remove tags.
[show](04-retrieve-commands.md#maki-show) -- display full asset details including edited fields.
[search](04-retrieve-commands.md#maki-search) -- `rating:`, `label:` filters for finding assets.
[fix-roles](05-maintain-commands.md#maki-fix-roles) -- batch re-role non-RAW variants in RAW+non-RAW groups.

---

## maki group

### NAME

maki-group -- merge variants into a single asset

### SYNOPSIS

```
maki [GLOBAL FLAGS] group <VARIANT_HASHES...>
```

### DESCRIPTION

Merges multiple variants (identified by their content hashes) into a single asset. This is used to combine files that belong together but were imported as separate assets -- for example, a RAW file and its exported TIFF, or multiple processing versions of the same shot.

The target asset is the oldest by creation date among the variants' current assets. All other ("donor") assets have their variants, tags, and recipes merged into the target.

Donor variants that have the role `original` are re-roled to avoid multiple originals on the same asset: a non-RAW donor variant merged into a target that has a RAW variant becomes `export`, any other becomes `alternate`. This role change is applied in both the YAML sidecar and the SQLite catalog.

After merging, donor assets are deleted (their sidecar YAML files and catalog rows are removed). The target asset's denormalized columns (best variant hash, primary format, variant count) are updated.

### ARGUMENTS

**VARIANT_HASHES** (required)
: Two or more content hashes (SHA-256 hex strings) of variants to group. Each hash must correspond to an existing variant in the catalog.

### OPTIONS

This command only accepts [global flags](00-cli-conventions.md#global-flags).

### EXAMPLES

Group a RAW file and its export:

```bash
maki group abc123def456... 789012fed345...
```

Find variant hashes from asset details and group them:

```bash
maki show a1b2c --json | jq -r '.variants[].content_hash'
# Use the hashes from two different assets:
maki group <hash1> <hash2>
```

Group three variants (RAW, processed TIFF, final JPEG):

```bash
maki group abc123... def456... 789abc...
```

### SEE ALSO

[split](#maki-split) -- the inverse operation: extract variants into standalone assets.
[auto-group](#maki-auto-group) -- automatically group assets by filename stem.
[show](04-retrieve-commands.md#maki-show) -- display variant hashes for an asset.
[fix-roles](05-maintain-commands.md#maki-fix-roles) -- fix variant roles after grouping.

---

## maki split

### NAME

maki-split -- extract variants from an asset into new standalone assets

### SYNOPSIS

```
maki [GLOBAL FLAGS] split <ASSET_ID> <VARIANT_HASHES...>
```

### DESCRIPTION

Splits one or more variants out of an existing asset, creating a new standalone asset for each extracted variant. This is the inverse of `maki group`.

Each extracted variant:

- Becomes the sole variant of a new asset with role `original`.
- Inherits tags, rating, color label, and description from the source asset.
- Takes associated recipes with it.
- Gets a deterministic UUID derived from its content hash.

The source asset retains all non-extracted variants. At least one variant must remain in the source asset. The **identity variant** (the one whose content hash generated the asset's UUID) cannot be split off — attempting to do so produces an error. Split the other variants instead.

### ARGUMENTS

**ASSET_ID** (required)
: Asset ID (or unique prefix) to split.

**VARIANT_HASHES** (required)
: Content hashes of variants to extract.

### OPTIONS

Standard global flags (`--json`, `--log`, `--time`).

### EXAMPLES

Show variants of an asset:

```bash
maki show abc12345
```

Extract a specific variant into its own asset:

```bash
maki split abc12345 sha256:def456...
```

Extract multiple variants (each becomes a separate asset):

```bash
maki split abc12345 sha256:aaa... sha256:bbb...
```

JSON output for scripting:

```bash
maki --json split abc12345 sha256:def456...
```

### SEE ALSO

[group](#maki-group) -- the inverse operation: merge variants into a single asset.
[auto-group](#maki-auto-group) -- automatically group assets by filename stem.
[show](04-retrieve-commands.md#maki-show) -- display variant hashes for an asset.

---

## maki auto-group

### NAME

maki-auto-group -- automatically group assets by filename stem

### SYNOPSIS

```
maki [GLOBAL FLAGS] auto-group [QUERY] [--apply]
```

### DESCRIPTION

Groups assets by filename stem using fuzzy prefix matching. This handles the common case where export tools (CaptureOne, Lightroom, Photoshop) append suffixes to the original filename: `Z91_8561.ARW` matches `Z91_8561-1-HighRes.tif` because `Z91_8561` is a prefix of `Z91_8561-1-HighRes` and the next character (`-`) is non-alphanumeric (a separator).

**Directory-local grouping**: By default, stem matching is restricted to assets within the same session root. A session root is the deepest directory component whose name matches the `[group] session_root_pattern` regex (default: `^\d{4}-\d{2}`, i.e. directories starting with a date like `2024-10-05-wedding`). Everything below a session root — `Capture/`, `Selects/`, `Output/` and their subdirectories — belongs to the same session. If no component matches, auto-group falls back to the parent directory (`maki import --auto-group` uses the imported directory instead, see [`--auto-group`](#maki-import)). This prevents `DSC_0001` from a 2019 shoot being grouped with `DSC_0001` from a 2024 shoot. Use `--global` to match across all directories (dangerous — only for carefully scoped queries). See the [group configuration](08-configuration.md#group-section) for customizing the session root pattern.

**Fuzzy prefix matching rules**:
- Two stems match if the shorter is a prefix of the longer and the character immediately after the prefix in the longer string is non-alphanumeric (e.g., `-`, `_`, ` `, `(`).
- This prevents false positives: `DSC_001` does not match `DSC_0010` because `0` is alphanumeric.
- Stems are compared case-insensitively.

**Chain resolution**: When stems form a chain (e.g., `Z91_8561`, `Z91_8561-1`, `Z91_8561-1-HighRes`), all resolve to the shortest root (`Z91_8561`).

**Target selection** within each group: (1) prefer the asset that has a RAW variant, then (2) the oldest asset by creation date.

Without `--apply`, runs in report-only mode (dry run) and shows what would be grouped. With `--apply`, performs the merging: donor variants are moved to the target asset with their role set to `export` (for non-RAW in mixed RAW+non-RAW groups), tags and recipes are merged, and donor assets are deleted.

With `--log`, each stem group is printed as it's found during processing (real-time progress).

An optional search query scopes which assets are considered. Only assets matching the query participate in grouping.

### ARGUMENTS

**QUERY** (optional)
: A search query (same syntax as `maki search`) to limit which assets participate in grouping.

### OPTIONS

**--apply**
: Actually perform the grouping. Without this flag, the command only reports what it would do.

**--global**
: Match stems across all directories instead of restricting to the same directory neighborhood. **Dangerous**: may merge unrelated assets with the same camera-generated filename across different shoots. Only use with a carefully scoped query.

`--json` outputs an `AutoGroupResult` with `groups` (array of group details), `total_donors_merged`, `total_variants_moved`, and `dry_run` boolean.

`--log` prints per-group details to stderr.

### EXAMPLES

Preview what auto-group would merge across the entire catalog:

```bash
maki auto-group
```

Auto-group only assets from a specific import path:

```bash
maki auto-group "path:Capture/2026-02-22"
```

Apply grouping after reviewing the dry-run report:

```bash
maki auto-group --apply
```

Auto-group assets with a specific tag:

```bash
maki auto-group "tag:wedding" --apply --log
```

Auto-group with JSON output for scripting:

```bash
maki auto-group --apply --json | jq '{merged: .total_donors_merged, moved: .total_variants_moved}'
```

### SEE ALSO

[group](#maki-group) -- manually group specific variants by content hash.
[fix-roles](05-maintain-commands.md#maki-fix-roles) -- fix variant roles after grouping.
[search](04-retrieve-commands.md#maki-search) -- query syntax for scoping auto-group.

---

## maki auto-tag *(Pro)* {#maki-auto-tag}

### NAME

maki-auto-tag -- suggest or apply tags to images using AI (SigLIP zero-shot classification, multi-model)

### SYNOPSIS

```
maki [GLOBAL FLAGS] auto-tag [QUERY] [OPTIONS]
maki [GLOBAL FLAGS] auto-tag [OPTIONS] --asset <ID>
maki [GLOBAL FLAGS] auto-tag [OPTIONS] --volume <LABEL>
maki [GLOBAL FLAGS] auto-tag --download [<MODEL_ID> | --model <ID>]
maki [GLOBAL FLAGS] auto-tag --remove-model [<MODEL_ID> | --model <ID>]
maki [GLOBAL FLAGS] auto-tag --list-models
maki [GLOBAL FLAGS] auto-tag --list-labels
maki [GLOBAL FLAGS] auto-tag --similar <ASSET_ID>
```

### DESCRIPTION

Uses SigLIP vision-language models to classify images against a configurable tag vocabulary via zero-shot classification. Each image is encoded into an embedding, scored against all label embeddings using sigmoid scoring, and labels above the confidence threshold are suggested as tags.

Four models are available:

| Model ID | Embedding | Size | Languages | Notes |
|----------|-----------|------|-----------|-------|
| `siglip-vit-b16-256` | 768-dim | ~207 MB | English only | Default, good balance |
| `siglip-vit-l16-256` | 1024-dim | ~670 MB | English only | Higher accuracy, slower |
| `siglip2-base-256-multi` | 768-dim | ~410 MB | **Multilingual** | German, French, Spanish, Italian, Japanese, Chinese, etc. |
| `siglip2-large-256-multi` | 1024-dim | ~920 MB | **Multilingual** | Same languages, higher accuracy, slower |

Select with `--model <id>` or set `[ai] model` in `maki.toml`. The default is `siglip-vit-b16-256`. For non-English `text:` queries, use one of the multilingual SigLIP 2 variants — see [Switching models](../user-guide/02-setup.md#switching-models) in the setup guide.

By default runs in **report-only mode** -- shows suggested tags without applying them. Use `--apply` to write suggested tags to assets.

**Scope required**: at least one scope (positional query, `--asset`, or `--volume`) must be specified to prevent accidental full-catalog processing. Use `""` (empty query) to process all assets.

Model files are downloaded from HuggingFace on first use. Use `--download` to pre-download, `--remove-model` to delete cached files, and `--list-models` to show all known models with download status, size, and active indicator.

**Image selection**: For each asset, the command looks for the best available image in this order: smart preview (2560px) → regular preview (800px) → original file on an online volume. Non-image assets (video, audio, documents) are skipped.

**Embedding storage**: Image embeddings are stored in the SQLite catalog (`embeddings` table) per model. Switching models does not corrupt existing embeddings; each model's embeddings are stored separately. The `--similar` flag uses stored embeddings from the active model to find visually similar assets via an in-memory index (dot product on L2-normalized vectors). Embeddings are also stored opportunistically by the web UI "Suggest tags", batch "Auto-tag", and "Review tags…" endpoints. Use `maki embed` to batch-generate embeddings without tagging.

**Web UI review flow**: For curated batches where false positives are costly (vacation sets, wedding shoots), the browse-page **Review tags…** button replaces unconditional `--apply` with a per-tag candidate-review UI. MAKI computes suggestions for the assets in scope, then opens a two-pane modal where each suggested tag is reviewed against its candidate set — uncheck false positives, drag the confidence slider, then Apply commits via the existing batch tag endpoint. See [Tagging Guide → Reviewing suggestions](../user-guide/11-tagging-guide.md#reviewing-suggestions-before-committing-web-ui) for the full workflow.

**Default labels**: ~100 photography categories are built in (landscape, portrait, architecture, animals, food, etc.). Override with a custom labels file via `--labels`.

**Prompt template**: Each label is wrapped with a prompt template (default: `"a photograph of {}"`) before text encoding. Configurable via `[ai] prompt` in `maki.toml`.

### OPTIONS

**\<QUERY\>** (positional, optional)
: Filter which assets to process using the same search syntax as `maki search`.

**--asset \<ID\>**
: Process a single asset by ID (supports prefix matching).

**--volume \<LABEL\>**
: Process only assets on a specific volume.

**--model \<ID\>**
: Select which SigLIP model to use. Available: `siglip-vit-b16-256` (default), `siglip-vit-l16-256`, `siglip2-base-256-multi`, `siglip2-large-256-multi`. Overrides `[ai] model` in `maki.toml`. Also applies to `--download` and `--remove-model`. For convenience, `--download` and `--remove-model` also accept the model id as a positional argument: `maki auto-tag --download siglip2-base-256-multi`.

**--threshold \<FLOAT\>**
: Minimum confidence score to suggest a tag (default: 0.1). Range: 0.0 to 1.0. Higher values produce fewer but more confident suggestions.

**--labels \<FILE\>**
: Path to a custom vocabulary file: YAML mapping labels to hierarchical tags (see [`maki ai export-vocabulary`](#maki-ai-export-vocabulary)), or a plain `.txt` list with one label per line. Overrides `[ai] labels` and the built-in default vocabulary.

**--apply**
: Write suggested tags to assets. Without this flag, tags are only reported.

**--download**
: Download model files from HuggingFace if not already present. Returns early after download.

**--remove-model**
: Delete cached model files from disk. Returns early.

**--list-models**
: Show model download status and file sizes. Returns early.

**--list-labels**
: Print the active label list (one per line) and exit. Shows the built-in defaults, or the labels from `--labels` / `[ai] labels` config if set. Works without a catalog when using defaults. Pipe to a file for a flat `.txt` label list: `maki auto-tag --list-labels > my-labels.txt` (for a YAML vocabulary with tag mappings use `maki ai export-vocabulary`). Supports `--json` (outputs a JSON array).

**--similar \<ASSET_ID\>**
: Find the 20 most visually similar assets to the given asset, using stored embeddings. If the target asset has no stored embedding, it is encoded on-the-fly. Other assets must have been previously processed by `auto-tag` or `maki embed`.

`--json` outputs an `AutoTagResult` with `assets_processed`, `assets_skipped`, `tags_suggested`, `tags_applied`, `errors`, `dry_run`, and per-asset `suggestions`.

`--log` prints per-asset status to stderr.

### EXAMPLES

Download the default model (first-time setup):

```bash
maki auto-tag --download
```

Download the larger model for higher accuracy:

```bash
maki auto-tag --download --model siglip-vit-l16-256
```

Preview suggested tags for all images (report-only):

```bash
maki auto-tag ""
```

Auto-tag a specific asset and apply the tags:

```bash
maki auto-tag --asset a1b2c3d4 --apply
```

Auto-tag images matching a search query with a higher threshold:

```bash
maki auto-tag "type:image rating:4+" --threshold 0.4 --apply
```

Use the larger model for a specific query:

```bash
maki auto-tag "tag:unreviewed" --model siglip-vit-l16-256 --apply
```

Use a custom vocabulary file:

```bash
maki auto-tag --labels my-labels.yaml "" --apply
```

Find visually similar images:

```bash
maki auto-tag --similar a1b2c3d4
```

Export the default vocabulary as a blueprint for customization:

```bash
maki ai export-vocabulary --default > my-labels.yaml
# Edit the file, then use it:
maki auto-tag --labels my-labels.yaml "" --apply
```

Show model status:

```bash
maki auto-tag --list-models
```

Auto-tag with JSON output for scripting:

```bash
maki auto-tag "tag:unreviewed" --json | jq '.suggestions[] | {asset: .asset_id, tags: [.suggested_tags[].tag]}'
```

### SEE ALSO

[embed](#maki-embed) -- batch-generate embeddings for similarity search.
[tag](#maki-tag) -- manually add or remove tags.
[search](04-retrieve-commands.md#maki-search) -- `tag:` filter for finding tagged assets.
[Configuration](08-configuration.md#ai-section) -- `[ai]` section for default threshold, labels, and prompt template.

---

## maki embed *(Pro)* {#maki-embed}

### NAME

maki-embed -- batch-generate image embeddings for visual similarity search

### SYNOPSIS

```
maki [GLOBAL FLAGS] embed [QUERY] [OPTIONS]
maki [GLOBAL FLAGS] embed --asset <ID> [OPTIONS]
maki [GLOBAL FLAGS] embed --volume <LABEL> [OPTIONS]
maki [GLOBAL FLAGS] embed --export
```

### DESCRIPTION

Pre-computes image embeddings for visual similarity search (`maki auto-tag --similar` and the web UI "Find similar" button) without applying any tags. This is useful for building up the similarity search index across your catalog.

For each matching asset, the command finds the best available image (smart preview → regular preview → original file on an online volume), encodes it with SigLIP, and stores the embedding in the SQLite catalog's `embeddings` table and as a binary file under `embeddings/<model>/<prefix>/<asset_id>.bin`.

By default, assets that already have a stored embedding **for the active model** are skipped. Embeddings are keyed by `(asset_id, model_id)`, so switching to a different model and running `maki embed ''` will generate embeddings for the new model only — existing embeddings for other models are untouched and the run is restart-safe (resumes after Ctrl-C). See [Switching models](../user-guide/02-setup.md#switching-models) in the setup guide.

Use `--force` only when you want to **regenerate** embeddings that already exist for the active model — for example, after replacing the on-disk model file with a corrected version. For a model switch, do NOT use `--force`; it would re-embed everything and waste hours of compute.

**Scope required**: at least one scope (positional query, `--asset`, or `--volume`) must be specified to prevent accidental full-catalog processing. Use `""` (empty query) to process all assets.

**Non-destructive**: embedding generation does not modify any asset metadata, tags, or files. It only writes to the `embeddings` table.

### OPTIONS

**\<QUERY\>** (positional, optional)
: Filter which assets to process using the same search syntax as `maki search`.

**--asset \<ID\>**
: Process a single asset by ID (supports prefix matching).

**--volume \<LABEL\>**
: Process only assets on a specific volume.

**--model \<ID\>**
: Select which SigLIP model to use. Available: `siglip-vit-b16-256` (default), `siglip-vit-l16-256`, `siglip2-base-256-multi`, `siglip2-large-256-multi`. Overrides `[ai] model` in `maki.toml`.

**--force**
: Re-generate embeddings even if they already exist for the active model. **Not needed when switching models** — embeddings are stored per `(asset_id, model_id)`, so a new model starts with an empty store and `maki embed ''` (without `--force`) generates the missing embeddings only.

**--export**
: Export all existing embeddings from SQLite to binary files. No scope filter required. Useful as a one-time migration to populate the file-based persistence layer from existing data.

`--json` outputs `{embedded, skipped, errors, model, force}`.

`--log` prints per-asset status to stderr.

### EXAMPLES

Generate embeddings for all assets:

```bash
maki embed ""
```

Generate embeddings for a single asset:

```bash
maki embed --asset a1b2c3d4
```

Generate embeddings for a specific volume:

```bash
maki embed --volume "Photos 2024"
```

Switch to a different model and generate the missing embeddings (no `--force` — only assets without an embedding for the new model are processed):

```bash
maki embed "" --model siglip-vit-l16-256
```

Force re-generation of all embeddings for the active model (only when you really want to rebuild from scratch — takes hours on large catalogs):

```bash
maki embed "" --force
```

Generate embeddings for untagged images only:

```bash
maki embed "tagcount:0 type:image"
```

Check progress with JSON output:

```bash
maki embed "" --json | jq '{embedded, skipped}'
```

Export all embeddings to binary files (one-time migration):

```bash
maki embed --export
```

### SEE ALSO

[auto-tag](#maki-auto-tag) -- AI tag suggestion and visual similarity search.
[Configuration](08-configuration.md#ai-section) -- `[ai]` section for model and model directory settings.

---

## maki ai export-vocabulary *(Pro)* {#maki-ai-export-vocabulary}

### NAME

maki-ai-export-vocabulary -- export the AI label vocabulary (labels + hierarchical mapping) as YAML

### SYNOPSIS

```
maki [GLOBAL FLAGS] ai export-vocabulary [--output <FILE>] [--default]
```

### DESCRIPTION

Writes the vocabulary that `auto-tag` and "Suggest tags" score against — the flat SigLIP labels and their mapping to hierarchical MAKI tags — as a YAML file you can edit and point `[ai] labels` at.

Without flags, emits the *active* vocabulary: whatever `[ai] labels` in `maki.toml` points to, or the built-in default when no labels file is configured. With `--default`, always emits the built-in default regardless of config. When the active vocabulary is a legacy `.txt` flat-list file, the export converts it to YAML with identity mappings (`label: null`) so you can start adding hierarchy without reordering anything.

Typical use: `maki ai export-vocabulary --default > my-labels.yaml`, edit the right-hand sides into your own taxonomy, set `[ai] labels = "my-labels.yaml"`, and every suggestion then lands on your hierarchy. See the [Tagging Guide](../user-guide/11-tagging-guide.md) for the workflow. (Not to be confused with [`tag export-vocabulary`](#maki-tag-export-vocabulary), which exports the tags *in the catalog*.)

### OPTIONS

**-o, --output \<FILE\>**
: Output file. Default: stdout (use shell redirection to save).

**--default**
: Emit the built-in default vocabulary instead of the active one.

**--json** (global)
: Emit a JSON object on stdout instead of the raw YAML. With `--output FILE`: `{"source": "...", "bytes": N, "output": "FILE"}`. Without `--output`: `{"source": "...", "bytes": N, "output": null, "yaml": "<the YAML document>"}`. `source` is `builtin-default`, `config-yaml` (the `[ai] labels` file was YAML and is passed through verbatim), or `config-txt` (a legacy flat list converted to YAML).

### EXAMPLES

```bash
maki ai export-vocabulary --default > my-labels.yaml     # built-in default, raw YAML
maki ai export-vocabulary --output vocab.yaml            # active vocabulary to a file
maki ai export-vocabulary --json | jq -r .yaml           # same YAML, via the JSON wrapper
maki ai export-vocabulary --output vocab.yaml --json     # {"source":"config-yaml","bytes":2311,"output":"vocab.yaml"}
```

### SEE ALSO

[auto-tag](#maki-auto-tag) -- apply the vocabulary to assets.
[tag export-vocabulary](#maki-tag-export-vocabulary) -- export the catalog's tag vocabulary.

---

## maki audio analyze {#maki-audio-analyze}

### NAME

maki-audio-analyze -- detect musical key and tempo of audio assets via external tools

### SYNOPSIS

```
maki [GLOBAL FLAGS] audio analyze [QUERY] [OPTIONS]
```

### DESCRIPTION

Runs external analyzers on audio assets and stores the results as searchable metadata: the musical key (via the configured `[audio] key_command`, default [keyfinder-cli](https://github.com/evanpurkhiser/keyfinder-cli)) and the tempo in BPM (via `[audio] bpm_command`, default [beat_this](https://github.com/CPJKU/beat_this); MAKI derives BPM from the median inter-beat interval of the tracker's beat timestamps, which is robust against occasional missed or extra beats).

Results are written to the analyzed variant's `source_metadata` (`audio_key` / `audio_bpm`) — sidecar first, catalog second — and denormalized into typed columns, so the [`key:`](06-search-filters.md#key) and [`bpm:`](06-search-filters.md#bpm) search filters pick them up immediately. The values also appear as badges on the web asset detail page.

Analysis is **explicitly opt-in** rather than part of import: key detection is only trustworthy on full mixes — running it on voice memos or single-instrument practice recordings produces confident-looking nonsense. Scope the query to the material where the answer means something (`path:BackingTracks`, `tag:genre|…`).

MAKI never processes audio itself — it records what the tools report. Missing tools are warned about and that half of the analysis is skipped; whichever analyzer exists still runs. Assets that already carry both fields are skipped (use `--force` to re-analyze); assets whose volumes are offline are reported and skipped.

### ARGUMENTS

**QUERY** (optional)
: Search query to scope the analysis (same syntax as `maki search`). `type:audio` is always implied. Empty analyzes all audio assets.

### OPTIONS

**--force**
: Re-analyze assets that already have key/BPM values.

**--dry-run**
: Report what would be analyzed without running the tools.

`--json` outputs an `AudioAnalyzeResult` object with fields: `assets_matched`, `analyzed`, `skipped_existing`, `skipped_offline`, `failed`, `keys_set`, `bpms_set`, `key_tool_available`, `bpm_tool_available`, `errors`.

### EXAMPLES

Analyze all backing tracks:

```bash
maki audio analyze "path:BackingTracks" --log
```

Re-analyze a single asset after replacing the file:

```bash
maki audio analyze "id:6ba7b810" --force
```

Then search by the results:

```bash
maki search "key:am bpm:100-140"
```

### SEE ALSO

[Search filters](06-search-filters.md#key) -- `key:` and `bpm:` filter reference.
[Configuration](08-configuration.md#audio-section) -- `[audio]` section for analyzer commands.

---

## maki describe *(Pro)* {#maki-describe}

### NAME

maki-describe -- generate image descriptions using a vision-language model (VLM)

### SYNOPSIS

```
maki [GLOBAL FLAGS] describe [QUERY] [OPTIONS]
```

### DESCRIPTION

Sends preview images to a VLM server and generates natural language descriptions and/or tags. The command uses the OpenAI-compatible chat completions API, which is implemented by Ollama, LM Studio, vLLM, and most local inference servers.

Three modes are available via `--mode` (default from `[vlm] mode` in `maki.toml`, or `describe`):

- **describe** — generates a natural language description for each asset.
- **tags** — asks the VLM to suggest tags, returned as a JSON array. Tags are deduplicated (case-insensitive) and existing asset tags are preserved.
- **both** — runs describe and tags as two separate VLM calls per asset, combining the results. This is equivalent to running `--mode describe` and `--mode tags` independently, so each call uses its optimal prompt.

By default, the command runs in **report-only mode**: results are generated and displayed but not saved. Use `--apply` to write descriptions/tags to assets. Use `--dry-run` to see what would be processed without calling the VLM at all.

The command requires at least one scope (positional query, `--asset`, or `--volume`) to prevent accidental processing of the entire catalog.

For each asset, the command:
1. Checks if a description already exists (skips unless `--force` is set; tags mode always runs)
2. Finds the best available image (smart preview > regular preview > original on an online volume)
3. Base64-encodes the image and sends it to the VLM endpoint
4. Parses the response and optionally saves descriptions/tags to the asset

### OPTIONS

**\<QUERY\>** (positional, optional)
: Search query to scope which assets are described. Same syntax as `maki search`.

**--asset \<ID\>**
: Process a single asset (ID or unique prefix).

**--volume \<LABEL\>**
: Limit to assets on a specific volume.

**--model \<NAME\>**
: VLM model name. Default from `[vlm] model` in `maki.toml`, or `qwen3.5:4b`.

**--endpoint \<URL\>**
: VLM server base URL. Default from `[vlm] endpoint` in `maki.toml`, or `http://localhost:11434`.

**--prompt \<TEXT\>**
: Custom prompt sent to the VLM. Default from `[vlm] prompt` in `maki.toml`, or a built-in photography-focused prompt. Applies in `--mode describe` and to the description call of `--mode both`; it has no effect in `--mode tags` (the tags call always uses the built-in tags prompt).

**--max-tokens \<N\>**
: Maximum tokens in the VLM response. Default from `[vlm] max_tokens` in `maki.toml`, or `500`.

**--timeout \<SECONDS\>**
: Timeout for each VLM request. Default from `[vlm] timeout` in `maki.toml`, or `300`. Increase for larger models or first-time model loading.

**--mode \<MODE\>**
: Output mode: `describe`, `tags`, or `both`. Default from `[vlm] mode` in `maki.toml`, or `describe`. In `both` mode, two VLM calls are made per asset — one for description, one for tags.

**--temperature \<FLOAT\>**
: Sampling temperature controlling randomness. `0.0` = deterministic (always picks the most likely token), `0.7` = balanced (default), `1.0+` = more creative. Lower values produce more consistent but potentially blander output. Default from `[vlm] temperature` in `maki.toml`, or `0.7`.

**--num-ctx \<N\>**
: Context window size passed to the VLM server (Ollama `num_ctx`). When non-zero, overrides the model's default context length. Useful for models that benefit from a larger context (e.g., `--num-ctx 4096`). Default: `0` (server default).

**--top-p \<FLOAT\>**
: Nucleus sampling threshold. Only tokens whose cumulative probability exceeds this value are considered. Lower values produce more focused output. Default: `0.0` (server default).

**--top-k \<N\>**
: Top-k sampling: limit token selection to the k most likely candidates. Lower values produce more deterministic output. Default: `0` (server default).

**--repeat-penalty \<FLOAT\>**
: Repetition penalty factor. Values above `1.0` discourage the model from repeating tokens. Default: `0.0` (server default).

**--apply**
: Write descriptions and/or tags to assets. Without this flag, results are generated and displayed but not saved.

**--force**
: Overwrite existing descriptions. By default, assets that already have a description are skipped.

**--dry-run**
: Show what would be processed without calling the VLM. No network requests are made.

**--check**
: Test connectivity to the VLM endpoint. Prints the server status and available models, then exits. Does not process any assets.

### EXAMPLES

Check that Ollama is running and see available models:

```bash
maki describe --check
```

Preview descriptions for images (report-only). Assets that already have a description are skipped unless `--force` is given:

```bash
maki describe "type:image"
```

Generate and apply descriptions to a specific volume:

```bash
maki describe --volume "Photos 2024" --apply
```

Describe a single asset:

```bash
maki describe --asset a1b2c3d4 --apply
```

Use a faster model for batch processing:

```bash
maki describe "date:2024-06" --model moondream --apply
```

Use a remote server or larger model:

```bash
maki describe "" --endpoint http://gpu-server:11434 --model qwen2.5vl:7b --apply
```

Generate tags only:

```bash
maki describe --mode tags "tagcount:0" --apply
```

Generate both descriptions and tags in one pass (two VLM calls per asset):

```bash
maki describe --mode both --asset a1b2c3d4 --apply
```

Custom prompt for architectural photography:

```bash
maki describe --prompt "Describe the architectural style, materials, and features." "tag:architecture" --apply
```

Deterministic output (temperature 0) for reproducible batch tagging:

```bash
maki describe --mode tags --temperature 0 "date:2024-06" --apply
```

Increase timeout for a large model's first load:

```bash
maki describe --model qwen2.5vl:7b --timeout 300 --asset a1b2c3d4
```

Use a larger context window and nucleus sampling with a specific model:

```bash
maki describe "rating:4+" --model qwen3-vl:4b --num-ctx 4096 --top-p 0.9 --apply
```

Overwrite existing descriptions with a better model:

```bash
maki describe "rating:4+" --model qwen2.5vl:7b --force --apply
```

Dry run with JSON output:

```bash
maki describe "rating:4+" --dry-run --json
```

Use a cloud API (OpenAI-compatible endpoint; pass `--endpoint` or set `[vlm] endpoint`). MAKI sends no authentication header, so an endpoint that needs an API key must be reached through a local proxy:

```bash
maki describe "" --endpoint https://api.example.com --model <model-id>
```

### SEE ALSO

[edit](#maki-edit) -- manually set or clear an asset's description.
[VLM Model Guide](10-vlm-models.md) -- tested models, backends, hardware guide, and quality comparison.
[Configuration](08-configuration.md#vlm-section) -- `[vlm]` section for endpoint, model, and prompt settings.
[VLM Setup (User Guide)](../user-guide/03-ingest.md#vlm-image-descriptions) -- how to set up a local VLM server.

---

Previous: [Setup Commands](01-setup-commands.md) -- `init`, `volume add`, `volume list`.
Next: [Organize Commands](03-organize-commands.md) -- `collection`, `saved-search`.
