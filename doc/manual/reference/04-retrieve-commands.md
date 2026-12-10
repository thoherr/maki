# Retrieve Commands

Commands for finding assets, inspecting details, exporting files, and browsing the catalog. Search is the primary discovery mechanism; all other retrieval commands build on it.

| Command | Description |
|---------|-------------|
| [search](#maki-search) | Find assets by text, filters, and metadata |
| [show](#maki-show) | Display full asset details |
| [preview](#maki-preview) | Open asset preview in OS default image viewer |
| [export](#maki-export) | Copy matching files to a directory or ZIP |
| [contact-sheet](#maki-contact-sheet) | Generate PDF contact sheets |
| [duplicates](#maki-duplicates) | Find files with multiple locations |
| [stats](#maki-stats) | Catalog statistics breakdown (types, formats, tags, verification) |
| [status](#maki-status) | Catalog health overview with actionable next steps |
| [backup-status](#maki-backup-status) | Check backup coverage and find at-risk assets |
| [doc](#maki-doc) | Open documentation in the browser |
| [licenses](#maki-licenses) | Show MAKI license and third-party crate licenses |
| [serve](#maki-serve) | Start the web UI |
| [shell](#maki-shell) | Interactive command shell |

---

## maki search

### NAME

maki-search -- search for assets using filters and free-text keywords

### SYNOPSIS

```
maki [GLOBAL FLAGS] search <QUERY> [--format <FMT>] [-q]
maki [GLOBAL FLAGS] search --image <FILE> [QUERY] [--limit <N>] [--format <FMT>] [-q]
```

### DESCRIPTION

Searches the catalog for assets matching the given query. The query string supports both free-text keywords (matched against filenames and metadata) and structured filter prefixes.

**Filter syntax**: `prefix:value`. Values containing spaces must be double-quoted: `tag:"Fools Theater"`.

**Available filters**:

| Filter | Description | Examples |
|--------|-------------|----------|
| `type:` | Asset type | `type:image`, `type:video`, `type:audio` |
| `tag:` | Tag name (hierarchical: matches descendants) | `tag:landscape`, `tag:"golden hour"`, `tag:animals|birds` |
| `format:` | File format | `format:jpg`, `format:nef`, `format:mp4` |
| `rating:` | Star rating (exact, range, OR) | `rating:5`, `rating:3+`, `rating:3-5`, `rating:2,4` |
| `label:` | Color label (`none` = unlabeled, `-label:none` = any label) | `label:Red`, `label:Green`, `label:none` |
| `camera:` | Camera model (partial match) | `camera:fuji`, `camera:"Canon EOS R5"` |
| `lens:` | Lens model (partial match) | `lens:56mm`, `lens:"RF 50mm f/1.2"` |
| `description:` / `desc:` | Description text (partial match) | `description:sunset`, `desc:"colorful flowers"` |
| `iso:` | ISO value or range | `iso:100`, `iso:100-800` |
| `focal:` | Focal length or range (mm) | `focal:50`, `focal:35-70` |
| `f:` | Aperture or range | `f:1.4`, `f:1.4-2.8` |
| `width:` | Width in pixels (exact, minimum, range) | `width:3840`, `width:4000+`, `width:3000-5000` |
| `height:` | Height in pixels (exact, minimum, range) | `height:2160`, `height:2000+`, `height:2000-3000` |
| `meta:` | Source metadata key=value | `meta:Copyright=2026` |
| `path:` | File location path prefix | `path:Capture/2026-02`, `path:/Volumes/Photos/2026` |
| `collection:` | Collection membership | `collection:Favorites`, `collection:"My Picks"` |
| `date:` | Creation date (prefix match) | `date:2026-02-25`, `date:2026-02`, `date:2026` |
| `dateFrom:` | Creation date lower bound (inclusive) | `dateFrom:2026-01-01` |
| `dateUntil:` | Creation date upper bound (inclusive) | `dateUntil:2026-12-31` |
| `copies:` | Number of distinct volumes holding the asset's files | `copies:1`, `copies:2+`, `copies:1-2` |
| `id:` | Asset ID (prefix match) | `id:72a0bb4b` |
| `variants:` | Variant count (exact, minimum, range) | `variants:2`, `variants:2+`, `variants:2-4` |
| `tagcount:` | Number of leaf tags (`0` = untagged) | `tagcount:0`, `tagcount:5+`, `tagcount:2-4` |
| `scattered:` | Files spread over N distinct session roots | `scattered:2+`, `scattered:1` |
| `duration:` | Audio/video duration in seconds | `duration:60`, `duration:30+`, `duration:10-120` |
| `codec:` | Video codec (partial match) | `codec:h264`, `codec:hevc`, `codec:prores` |
| `key:` | Musical key of analyzed audio (exact, case-insensitive) | `key:Am`, `key:F#m` |
| `bpm:` | Tempo of analyzed audio (exact, minimum, range) | `bpm:120`, `bpm:160+`, `bpm:100-140` |
| `orphan:true` | Assets with zero file locations | `orphan:true` |
| `orphan:false` | Assets with at least one file location | `orphan:false` |
| `missing:true` | Assets with files missing on disk | `missing:true` |
| `stale:` | Not verified in N days (or never); `never` = never verified | `stale:30`, `stale:90`, `stale:never` |
| `volume:` | Assets on a specific volume (`none` = no online copy, `-volume:none` = on an online volume) | `volume:Archive`, `volume:none` |
| `stacked:true` | Assets in a stack | `stacked:true` |
| `stacked:false` | Assets not in any stack | `stacked:false` |
| `geo:` | GPS geolocation | `geo:any`, `geo:none`, `geo:52.5,13.4,10` |
| `faces:` | Face count (counts populated by `faces detect`, Pro) | `faces:any`, `faces:none`, `faces:3`, `faces:2+` |
| `person:` | Named person *(Pro)* | `person:Alice`, `person:"John Smith"` |
| `similar:` | Visual similarity *(Pro)* | `similar:72a0bb4b`, `similar:72a0bb4b:50` |
| `min_sim:` | Minimum similarity threshold *(Pro)* | `min_sim:90` |
| `text:` | Semantic text-to-image search *(Pro)* | `text:sunset`, `text:"woman reading"` |
| `embed:` | Embedding status (embeddings created by `embed`, Pro) | `embed:any`, `embed:none` |

Filters can be freely combined. Free-text tokens that do not match a filter prefix are joined as a text search against filenames and metadata.

**Path normalization**: The `path:` filter automatically normalizes paths. `~` expands to `$HOME`, `./` and `../` resolve relative to the current working directory, and absolute paths matching a registered volume's mount point are stripped to volume-relative form with the volume filter implicitly applied (e.g., `path:/Volumes/Photos/Capture/2026` becomes `path:Capture/2026` scoped to the Photos volume).

**Output formats**: The `--format` flag controls output. Presets: `ids` (one UUID per line), `short` (default: abbreviated ID, name, type, format, date), `full` (adds tags and description), `json` (JSON array). Custom templates use `{placeholder}` substitution with escape sequences (`\t`, `\n`).

Available placeholders: `{id}`, `{short_id}` (first 8 characters), `{name}`, `{filename}`, `{type}`, `{format}`, `{date}`, `{tags}`, `{description}`, `{label}`, `{hash}` (best-variant content hash), `{similarity}` (rounded percentage, empty unless the query is a `similar:` or `--image` search; `text:` searches do not fill it), and `{exact}` (the word `exact` for a byte-identical `--image` match, otherwise empty). Unknown placeholders are left in place verbatim.

The trailing result count line (e.g., `42 result(s)`) is suppressed when an explicit `--format` is given.

### ARGUMENTS

**QUERY** (required unless `--image` is given)
: Search query string with optional filter prefixes and free-text keywords.

### OPTIONS

**--format \<FMT\>**
: Output format preset or custom template.

**-q** / **--quiet**
: Shorthand for `--format=ids`. Prints one asset ID per line with no header, ideal for piping.

**--image \<FILE\>**
: Find assets visually similar to a local image file that is not in the catalog (e.g. locate the original behind a preview). A byte-identical copy is matched by content hash first and listed as `100% exact`; otherwise the file is encoded with the SigLIP model and ranked like `similar:`. The flag exists in every build; exact-hash matching works everywhere, while the similarity ranking needs a Pro (AI) build. The optional QUERY narrows the result (AND). See [`--image` in the filter reference](06-search-filters.md#search-by-query-image).

**--limit \<N\>**
: Result-set size for `--image` (default 40, counting the exact match).

`--json` (global flag) is equivalent to `--format json`.

### EXAMPLES

Search by tag and minimum rating:

```bash
maki search "tag:landscape rating:4+"
```

Find all videos:

```bash
maki search "type:video"
```

Search with camera and aperture filters:

```bash
maki search 'camera:"Canon EOS R5" f:1.4-2.8'
```

Get IDs for scripting:

```bash
maki search -q "tag:travel label:Green"
```

Custom format template:

```bash
maki search "rating:5" --format '{id}\t{name}\t{label}'
```

Locate the original behind a preview you were sent (Pro):

```bash
maki search --image ~/Downloads/IMG_4711_preview.jpg
maki search --image scan.tif "min_sim:90" --json
```

Search within a path and pipe to a collection:

```bash
maki search -q "path:Capture/2026-02-22 rating:4+" | xargs maki col add "Feb Selects"
```

Find assets with files missing on disk:

```bash
maki search "missing:true"
```

Find assets with no backup (only one copy):

```bash
maki search "copies:1"
```

Find highly-rated assets with at least two copies:

```bash
maki search "copies:2+ rating:4+"
```

Find orphaned assets (no file locations):

```bash
maki search "orphan:true"
```

Find visually similar assets *(Pro + embeddings)*:

```bash
maki search "similar:72a0bb4b"
maki search "similar:72a0bb4b:50"
maki search "similar:72a0bb4b rating:4+ tag:landscape"
```

### SEE ALSO

[show](#maki-show) -- display full details for a specific asset.
[saved-search](03-organize-commands.md#maki-saved-search-save) -- save and re-run searches.
[CLI Conventions](00-cli-conventions.md) -- output conventions, scripting patterns.

---

## maki show

### NAME

maki-show -- display full details for an asset

### SYNOPSIS

```
maki [GLOBAL FLAGS] show <ASSET_ID> [--locations]
```

### DESCRIPTION

Displays comprehensive details for a single asset, including:

- Asset metadata: ID, name, description, type, tags, rating (as stars), color label, creation date.
- Variants: content hash, role (original/alternate/processed/export/sidecar), format, file size, original filename, file locations (volume + path), source metadata (camera, lens, ISO, etc.), and preview status.
- Recipes: content hash, format (XMP, COS, etc.), original filename, and file locations.

Asset IDs support unique prefix matching (see [CLI Conventions](00-cli-conventions.md#asset-id-matching)).

The display logic for previews picks the best variant: developed image formats (JPEG, PNG, TIFF, WebP) before RAW and other formats, then Export > Processed > Original > Alternate, with file size as a tiebreaker. A `preview_variant` override wins.

### ARGUMENTS

**ASSET_ID** (required)
: The asset ID or a unique prefix of it.

### OPTIONS

**--locations**
: Print only the asset's file locations, one per line as `volume:path` — handy for scripting (`maki show abc123 --locations | xargs ...`).

`--json` outputs an `AssetDetails` object with full asset, variant, and recipe information.

### EXAMPLES

Show an asset by full ID:

```bash
maki show a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

Show an asset by prefix:

```bash
maki show a1b2c
```

Show as JSON and extract variant filenames:

```bash
maki show a1b2c --json | jq '.variants[].original_filename'
```

Show as JSON and list file locations:

```bash
maki show a1b2c --json | jq '.variants[].locations[]'
```

### SEE ALSO

[search](#maki-search) -- find assets to inspect.
[edit](02-ingest-commands.md#maki-edit) -- modify the fields shown here.
[tag](02-ingest-commands.md#maki-tag) -- add or remove tags.

---

## maki preview

### NAME

`maki preview` -- open an asset's preview in the OS default image viewer

### SYNOPSIS

```
maki [GLOBAL FLAGS] preview <ASSET_ID>
```

### DESCRIPTION

Resolves the asset's best preview file (smart preview if available, otherwise the regular preview) and opens it with the operating system's default image viewer (`open` on macOS, `xdg-open` on Linux, `start` on Windows). Useful for quickly inspecting an asset from the CLI without launching a full image browser.

Also available as a shell built-in: `preview <id>`, `preview $var`.

### OPTIONS

- `<ASSET_ID>` -- Asset ID or prefix (required)

### EXAMPLES

Open a preview:
```
maki preview a1b2c3d4
```

In the shell with variable expansion:
```
photos> $picks = search "rating:5 date:2024"
photos [picks=12]> preview $picks
```

### SEE ALSO

[show](#maki-show) -- display full asset metadata.
[search](#maki-search) -- find assets to preview.

---

## maki export

### NAME

maki-export -- copy files matching a search query to a directory or ZIP archive

### SYNOPSIS

```
maki [GLOBAL FLAGS] export <QUERY> <TARGET> [OPTIONS]
```

### DESCRIPTION

Exports files from the catalog to a target directory or ZIP archive. Searches for assets matching the query, resolves their file locations on online volumes, and copies (or symlinks) files to the target. With `--zip`, writes a single ZIP archive instead of individual files.

By default, only the **best variant** per asset is exported (developed image formats before RAW, then Export > Processed > Original > Alternate, file size tiebreaker). Use `--all-variants` to export every variant.

**Layout modes**:

- **`flat`** (default): All files placed in the target root. Filename collisions (different content, same filename) are resolved by appending `_<8-char-hash>` before the extension. Files with identical content hashes reuse the same target path.
- **`mirror`**: Preserves the source volume-relative directory structure. When files span multiple volumes, each volume's files are placed under a `<volume-label>/` prefix to avoid path collisions.

Files are copied with SHA-256 integrity verification. Existing files at the target path are skipped if their content hash matches (use `--overwrite` to force re-copy).

### ARGUMENTS

**QUERY** (required)
: Search query string (same syntax as `maki search`).

**TARGET** (required)
: Target directory path (or ZIP file path with `--zip`). Created automatically if it does not exist (except in `--dry-run` mode).

### OPTIONS

**--layout \<MODE\>**
: File layout mode: `flat` (default) or `mirror`.

**--symlink**
: Create symbolic links instead of copying files. On Unix, uses `std::os::unix::fs::symlink`; on Windows, uses `std::os::windows::fs::symlink_file`.

**--all-variants**
: Export every variant of each matching asset. Default is best variant only.

**--include-sidecars**
: Also copy recipe/sidecar files (`.xmp`, `.cos`, `.cot`, `.cop`, `.pp3`, `.dop`, `.on1`) alongside the exported variants.

**--previews**
: Export the assets' preview images instead of the originals. Previews live in the catalog directory, so this works even when the originals' volumes are offline — handy for handing out web/social-media-sized copies without mounting archive drives. Exported files keep the original filename with the extension swapped to the preview format (`IMG_0042.NEF` → `IMG_0042.jpg`). Assets without a generated preview are reported as skipped; run `maki generate-previews` first for full coverage. Since a preview's bytes differ from the original's, no hash verification is performed for these copies, and `--all-variants` has no useful effect (previews are keyed to the best variant).

**--smart-previews**
: Like `--previews`, but exports the high-resolution smart previews from `<catalog>/smart-previews/`. Assets without a smart preview are skipped (no silent fallback to the standard preview); run `maki generate-previews --smart` first for full coverage. Mutually exclusive with `--previews`.

**--dry-run**
: Report the export plan without writing any files or creating directories.

**--overwrite**
: Re-copy files even if the target already contains a file with a matching content hash. Default behavior skips matching files.

**--zip**
: Write a ZIP archive to the target path instead of copying files to a directory. The archive uses stored (uncompressed) entries since media files are already compressed. The `.zip` extension is appended automatically if not present. Cannot be combined with `--symlink`. Layout and sidecar options work the same as directory export.

`--json` outputs an `ExportResult` object with fields: `dry_run`, `assets_matched`, `files_exported`, `files_skipped`, `sidecars_exported`, `total_bytes`, `errors`.

### EXAMPLES

Export best-of picks to a delivery folder:

```bash
maki export "rating:5 tag:portfolio" /tmp/delivery/
```

Export with directory structure preserved:

```bash
maki export "collection:Print" /Volumes/USB/export --layout mirror
```

Include sidecars for another workstation:

```bash
maki export "tag:client" /tmp/handoff/ --include-sidecars
```

Hand out social-media-sized copies without mounting the archive drives:

```bash
maki export "tag:event|concert rating:4+" ~/for-the-band.zip --zip --smart-previews
```

Create symlinks instead of copies:

```bash
maki export "type:image rating:4+" ~/links/ --symlink
```

Export all variants (RAW + processed):

```bash
maki export "tag:portfolio" /tmp/all/ --all-variants
```

Export as a ZIP archive:

```bash
maki export "tag:client" ~/Desktop/delivery --zip
```

Dry run to see what would be exported:

```bash
maki export "collection:Best" /tmp/test/ --dry-run
```

JSON output for scripting:

```bash
maki --json export "rating:5" /tmp/out/ | jq '.files_exported'
```

### SEE ALSO

[search](#maki-search) -- find assets to export.
[contact-sheet](#maki-contact-sheet) -- generate a PDF contact sheet from search results.
[relocate](05-maintain-commands.md#maki-relocate) -- move/copy asset files between volumes with catalog updates.
[CLI Conventions](00-cli-conventions.md) -- global flags, scripting patterns.

---

## maki contact-sheet

### NAME

maki-contact-sheet -- generate a PDF contact sheet from search results

### SYNOPSIS

```
maki [GLOBAL FLAGS] contact-sheet <QUERY> <OUTPUT> [OPTIONS]
```

### DESCRIPTION

Generates a printable PDF contact sheet with thumbnail grids from assets matching a search query. Pages are composed as images at 300 DPI and wrapped in PDF. Smart previews (2560px) are preferred with automatic fallback to regular previews (800px).

Layout presets control the grid density:

- **dense** (6x8): Maximum thumbnails per page.
- **standard** (4x5): Balanced view (default).
- **large** (3x3): Detailed thumbnails.

Color labels can be rendered as colored borders around cells, small dots next to filenames, or hidden entirely.

### ARGUMENTS

**QUERY** (required)
: Search query (same syntax as `maki search`).

**OUTPUT** (required)
: Output PDF file path.

### OPTIONS

**--layout \<PRESET\>**
: Layout preset: `dense`, `standard`, `large` (default: `standard`).

**--columns \<N\>**
: Number of columns (overrides layout preset).

**--rows \<N\>**
: Number of rows per page (overrides layout preset).

**--paper \<SIZE\>**
: Paper size: `a4`, `letter`, `a3` (default: `a4`).

**--landscape**
: Use landscape orientation.

**--title \<TEXT\>**
: Title printed in page headers.

**--fields \<FIELDS\>**
: Comma-separated metadata fields: `filename`, `name`, `date`, `rating`, `label`, `tags`, `format`, `id`, `dimensions`, `camera`, `lens`.

**--sort \<ORDER\>**
: Sort order: `date` (oldest first), `name` (asset name, else file name; case ignored), `rating` (highest first, unrated last), `filename` (case ignored). Without it, cells keep the search order. Combined with `--group-by`, cells are sorted first and then gathered per group, groups in order of first appearance.

**--no-smart**
: Use regular previews instead of smart previews.

**--group-by \<FIELD\>**
: Group by field with section headers: `date`, `volume`, `collection`, `label`.

**--margin \<MM\>**
: Page margin in millimeters.

**--label-style \<STYLE\>**
: Color label display: `border`, `dot`, `none` (default: `border`).

**--quality \<N\>**
: JPEG quality for page images, 1-100.

**--copyright \<TEXT\>**
: Copyright text in center of page footer.

**--dry-run**
: Report page/asset count without generating.

### EXAMPLES

Basic contact sheet of all 5-star images:

```bash
maki contact-sheet "rating:5" stars.pdf
```

Dense layout on A3 landscape with title:

```bash
maki contact-sheet "tag:landscape" landscapes.pdf --layout dense --paper a3 --landscape --title "Landscapes 2026"
```

Group by date with copyright:

```bash
maki contact-sheet "" all.pdf --group-by date --copyright "© 2026 Thomas Herrmann"
```

Dry run to check page count:

```bash
maki contact-sheet "format:nef" raw.pdf --dry-run
```

### SEE ALSO

[search](#maki-search) -- find assets matching a query.
[export](#maki-export) -- copy files to a directory.
[generate-previews](05-maintain-commands.md#maki-generate-previews) -- generate or upgrade previews.

---

## maki duplicates

### NAME

maki-duplicates -- find files with identical content at multiple locations

### SYNOPSIS

```
maki [GLOBAL FLAGS] duplicates [--format <FMT>] [--same-volume] [--cross-volume] [--volume <LABEL>] [--filter-format <FMT>] [--path <PREFIX>]
```

### DESCRIPTION

Finds variants whose content hash appears at more than one file location. This detects files that exist on multiple volumes or at multiple paths, helping identify redundant copies or verify backup coverage.

Each result shows the content hash, filename, volume count, and all locations where the identical file exists. The `short` and `full` formats annotate locations with the volume's purpose (if set) and flag same-volume duplicate groups. The `full` format additionally shows the last verification timestamp for each location.

**Duplicate modes**:

- **Default** (no flag): All variants with 2+ file locations, regardless of volume layout.
- **`--same-volume`**: Only variants with 2+ locations on the **same** volume. These are likely unwanted copies (e.g., accidentally imported twice from different paths on the same drive).
- **`--cross-volume`**: Only variants with locations on 2+ **different** volumes. These represent intentional backups or copies across drives.

The `--volume`, `--filter-format`, and `--path` flags narrow results via SQL filtering. All filters compose with any mode.

### ARGUMENTS

None.

### OPTIONS

**--format \<FMT\>**
: Output format. Same presets as `maki search`: `ids`, `short` (default), `full`, `json`. The `ids` preset prints content hashes. Custom templates support `{hash}`, `{filename}`, `{format}`, `{size}`, `{name}`, `{locations}` and `{volumes}` (distinct volume count); the other search placeholders are not available. Location strings include the volume purpose in brackets (e.g., `Photos[working]:Capture/photo.jpg`).

**--same-volume**
: Show only same-volume duplicates. Mutually exclusive with `--cross-volume`.

**--cross-volume**
: Show only cross-volume copies. Mutually exclusive with `--same-volume`.

**--volume \<LABEL\>**
: Filter results to entries involving this volume. Combines with any mode.

**--filter-format \<FORMAT\>**
: Filter to entries matching this file format (e.g. `nef`, `jpg`).

**--path \<PREFIX\>**
: Filter to entries with a location under this path prefix.

`--json` outputs an array of `DuplicateEntry` objects (includes `volume_count` and `same_volume_groups` fields).

### EXAMPLES

Find all duplicates:

```bash
maki duplicates
```

Find likely unwanted same-volume duplicates:

```bash
maki duplicates --same-volume
```

Show cross-volume copies (backup verification):

```bash
maki duplicates --cross-volume
```

Filter to duplicates involving a specific volume:

```bash
maki duplicates --volume "Backup Drive"
```

Show full details with verification timestamps:

```bash
maki duplicates --format full
```

List duplicates as JSON:

```bash
maki duplicates --json | jq '.[].locations'
```

Cross-volume copies as JSON for a specific volume:

```bash
maki duplicates --cross-volume --volume Photos --json
```

Custom format showing hash and locations:

```bash
maki duplicates --format '{hash}\t{filename}\t{volumes} volumes\t{locations}'
```

### SEE ALSO

[verify](05-maintain-commands.md#maki-verify) -- verify file integrity on disk.
[cleanup](05-maintain-commands.md#maki-cleanup) -- remove stale location records.
[search](#maki-search) -- use `copies:` filter for location-count-based queries.

---

## maki stats

### NAME

maki-stats -- show catalog statistics

### SYNOPSIS

```
maki [GLOBAL FLAGS] stats [OPTIONS]
```

### DESCRIPTION

Displays summary statistics about the catalog. Without any section flags, shows a compact overview: total assets, variants, recipes, volumes, and total file size.

Additional sections can be enabled with flags to show breakdowns by type, format, volume, tag usage, and verification health. `--all` enables all sections.

### ARGUMENTS

None.

### OPTIONS

**--types**
: Show asset type breakdown (image, video, audio, etc.) and format distribution.

**--volumes**
: Show per-volume details: asset count, total size, directory count, and verification status.

**--tags**
: Show tag usage frequencies (most-used tags first).

**--verified**
: Show verification health: how many files have been verified, when, and how many are overdue.

**--all**
: Enable all sections (equivalent to `--types --volumes --tags --verified`).

**--limit \<N\>**
: Maximum number of entries for top-N lists (default: 20). Applies to format breakdown, tag list, etc.

`--json` outputs a structured JSON object with all requested sections.

### EXAMPLES

Quick overview:

```bash
maki stats
```

Full statistics:

```bash
maki stats --all
```

Show only tag frequencies:

```bash
maki stats --tags --limit 50
```

Show volume details as JSON:

```bash
maki stats --volumes --json | jq '.volumes[] | {label, assets, size}'
```

Show verification health:

```bash
maki stats --verified
```

### SEE ALSO

[search](#maki-search) -- find specific assets matching criteria.
[verify](05-maintain-commands.md#maki-verify) -- run verification checks.
[volume list](01-setup-commands.md#maki-volume-list) -- list volumes with online/offline status.

---

## maki status

### NAME

maki-status -- catalog health overview with actionable next steps

### SYNOPSIS

```
maki [GLOBAL FLAGS] status [--min-copies N]
```

### DESCRIPTION

Read-only survey that aggregates the catalog signals you'd otherwise have to check by running `cleanup --dry-run`, `backup-status`, and `volume list` separately. Designed as a one-shot "what needs attention?" report — every actionable item ends with a `→ command` suggestion so you don't have to consult docs to know the next step.

Sections:

- **Catalog** — schema version (with a migrate hint if stale), asset/variant/recipe/file-location counts, total size, and online/offline volume split.
- **Cleanup** — locationless variants, orphaned assets, and orphaned derived files on disk (previews, smart previews, embeddings, face crops). Each non-zero count points at `maki cleanup --apply`. If everything's clean, prints `✓ no cleanup needed`.
- **Pending work** — every actionable backlog the catalog can detect, each line ending in a `→ <command>` hint:
    - **Pending XMP writebacks**, split by online/offline target volume (hint: `→ maki writeback` regardless of `[writeback] enabled`, since manual flush always works). When the catalog has more than one registered volume, a per-volume breakdown follows the summary line so you can see exactly which drive is holding the queue:

        ```
        ✗ 103176 pending XMP writeback(s) on offline volume(s)  → mount the volumes, then `maki writeback`
            └─ 92596 on MediaBackup-2 (offline)
            └─ 10045 on Media (offline)
            └─   535 on MediaPortable (offline)
        ```

        The breakdown is sorted most-pending first. Single-volume catalogs skip it (the top-level line already names the only volume).
    - **Missing previews** — assets whose `best_variant_hash` has no preview file under `<catalog_root>/previews/` (hint: `→ maki generate-previews`).
    - **Missing smart previews** — same shape for `<catalog_root>/smart-previews/` (hint: `→ maki generate-previews --smart`). Only reported when the smart-previews directory exists; users who haven't opted into smart previews don't see this line.
    - **Assets without an embedding** (AI builds) and **assets unscanned for faces** (AI builds).
- **Backup coverage** — how many assets have fewer than `--min-copies` distinct volume copies. Points at `maki backup-status --at-risk` to drill down.
- **Volumes** — registered volumes sorted online-first with per-volume asset count, size, and purpose tag. `●` = online, `○` = offline.

The orphan-on-disk counts come from the same dry-run scan `maki cleanup` runs without `--apply`; on a large catalog this is the most expensive part of `status` (typically a few seconds for tens of thousands of files). Status is read-only — it never modifies the catalog, sidecars, or filesystem.

### OPTIONS

**\--min-copies N**
: Minimum distinct volume copies for the **Backup coverage** section to consider an asset adequately backed up. Default `2` (matching `maki backup-status`).

### EXAMPLES

Quick health check:

```bash
maki status
```

Treat 3 copies as the floor for backup adequacy:

```bash
maki status --min-copies 3
```

Pipe the structured report into a script:

```bash
maki status --json | jq '.cleanup'
```

### EXIT STATUS

Always returns 0 on success. The presence of action items (`✗` markers) does not change the exit code — `status` is informational, not a check.

### SEE ALSO

[cleanup](05-maintain-commands.md#maki-cleanup) -- act on the cleanup hints surfaced here.
[backup-status](#maki-backup-status) -- detailed backup coverage drill-down.
[stats](#maki-stats) -- in-depth statistical breakdown (asset types, formats, tags, verification).
[writeback](05-maintain-commands.md#maki-writeback) -- act on pending writeback hints.

---

## maki backup-status

### NAME

maki-backup-status -- check backup coverage and find under-backed-up assets

### SYNOPSIS

```
maki [GLOBAL FLAGS] backup-status [QUERY] [OPTIONS]
```

### DESCRIPTION

Answers the question: "Are my important assets safely backed up?"

In **overview mode** (default), displays aggregate statistics about backup coverage:

- **Totals**: asset count, variant count, file location count.
- **Coverage by volume purpose**: how many assets exist on volumes of each purpose (Working, Archive, Backup, Cloud), with percentages.
- **Volume distribution**: histogram of assets by number of distinct volumes they exist on (0, 1, 2, 3+), with "AT RISK" markers for assets below the threshold. Multiple variants or locations on the same volume count as one — what matters for backup safety is how many distinct volumes hold the asset.
- **At-risk summary**: count of assets with fewer than `--min-copies` locations, with hints for listing them.
- **Volume gaps**: per-volume count of missing assets (assets in scope but not on that volume).

In **at-risk listing mode** (`--at-risk`, `-q`, or `--format`), outputs a list of under-backed-up assets using the same output formats as `maki search`. When `--volume` is specified, lists assets missing from that specific volume instead of those with fewer than `--min-copies` locations overall.

An optional positional `QUERY` argument scopes the analysis to matching assets (same syntax as `maki search`).

### ARGUMENTS

**QUERY** (optional)
: Search query to scope the asset universe. Same syntax as `maki search`. When omitted, all catalog assets are analyzed.

### OPTIONS

**--at-risk**
: Switch to listing mode. Output under-backed-up assets instead of the overview.

**--min-copies \<N\>**
: Threshold for "adequately backed up" (default: 2). Assets on fewer than N distinct volumes are considered at-risk.

**--volume \<LABEL\>**
: In overview mode, adds a detailed volume coverage section for this volume. In at-risk listing mode, lists assets missing from this specific volume.

**--format \<FMT\>**
: Output format for at-risk listings. Same presets as `maki search`: `ids`, `short`, `full`, `json`, or a custom template.

**-q** / **--quiet**
: Shorthand for `--format=ids`. Prints one asset ID per line, ideal for piping to other commands.

`--json` (global flag) outputs a structured `BackupStatusResult` object in overview mode, or a JSON array of `SearchRow` objects in at-risk listing mode.

### EXAMPLES

Quick overview of backup coverage:

```bash
maki backup-status
```

Scope to highly-rated images:

```bash
maki backup-status "rating:3+ type:image"
```

Require 3 copies and check coverage:

```bash
maki backup-status --min-copies 3
```

List at-risk asset IDs for scripting:

```bash
maki backup-status --at-risk -q
```

Find assets missing from a specific volume:

```bash
maki backup-status --volume "Master Media" --at-risk -q
```

Pipe at-risk assets to relocate:

```bash
maki backup-status --volume "Master Media" --at-risk -q "rating:3+" \
  | xargs -I{} maki relocate {} "Master Media"
```

Add at-risk assets to a collection for review:

```bash
maki backup-status --at-risk -q | xargs maki collection add "Needs Backup"
```

JSON output for scripting:

```bash
maki --json backup-status | jq '.at_risk_count'
```

### SEE ALSO

[search](#maki-search) -- use `copies:` filter for location-count-based queries.
[duplicates](#maki-duplicates) -- find duplicate files across volumes.
[stats](#maki-stats) -- general catalog statistics.
[verify](05-maintain-commands.md#maki-verify) -- verify file integrity.

---

## maki doc

### NAME

maki-doc -- open documentation in the browser

### SYNOPSIS

    maki [GLOBAL FLAGS] doc [DOCUMENT]

### DESCRIPTION

Opens the specified MAKI documentation PDF in the default browser. The PDFs are served from the latest GitHub release — no local files needed, always up to date.

### ARGUMENTS

**DOCUMENT** (optional, default: `manual`)
: Which document to open. Accepted values:

| Value | Aliases | Document |
|-------|---------|----------|
| `manual` | `man`, `guide` | User Manual |
| `cheatsheet` | `cheat`, `cs` | Cheat Sheet |
| `filters` | `search`, `filter`, `sf` | Search Filter Reference |
| `tagging` | `tags`, `tag` | Tagging Quick Guide |

### EXAMPLES

```bash
maki doc                # open user manual
maki doc cheatsheet     # open cheat sheet
maki doc filters        # open search filter reference
```

---

## maki licenses

### NAME

maki-licenses -- show MAKI license and third-party crate licenses

### SYNOPSIS

    maki [GLOBAL FLAGS] licenses [--summary]

### DESCRIPTION

Prints a summary of MAKI's own license (Apache-2.0), the third-party Rust crates compiled into the binary (all permissive open-source licenses), the AI models downloaded on demand from Hugging Face (Apache-2.0), and the external tools called by MAKI (dcraw, ffmpeg, curl — installed separately).

The full license text for every Rust dependency is in the file `THIRD_PARTY_LICENSES.md`, shipped alongside the `maki` binary in every release archive. It is also available at:

```
https://github.com/thoherr/maki/releases/latest/download/THIRD_PARTY_LICENSES.md
```

### OPTIONS

**--summary**
: Show only the section headers and pointers to the full license text, without the explanatory paragraphs.

`--json` outputs a structured object with the license metadata for scripting.

### EXAMPLES

```bash
maki licenses                # full overview
maki licenses --summary      # short version
maki licenses --json         # machine-readable
```

### SEE ALSO

[Licenses & Acknowledgements](11-licenses.md) -- the manual appendix with the complete licensing breakdown.

---

## maki serve

### NAME

maki-serve -- start the web UI server

### SYNOPSIS

```
maki [GLOBAL FLAGS] serve [--port <PORT>] [--bind <ADDR>] [--read-only]
```

### DESCRIPTION

Starts a local web server that provides a browser-based interface for browsing, searching, and editing assets. The web UI offers a rich interactive experience including:

- **Browse page**: Grid of asset thumbnails with a two-row search bar. Row 1: full-width text input. Row 2: tag filter, star rating filter, color label dots, type/format/volume/collection dropdowns, and path prefix input. All filters auto-search with 300ms debounce on text inputs and immediate trigger on dropdowns, stars, labels, and tags.
- **Asset detail page**: Full preview, editable metadata (inline name, description, star rating, color label, tags), variant list, recipe list, and collection membership chips.
- **Tags page** (`/tags`): Sortable tag list with counts, live text filter, and multi-column layout.
- **Collections page** (`/collections`): List of all collections with creation button.
- **Stacks**: When stack collapsing is enabled (default), stacked assets are collapsed in the browse grid to show only the pick image with a stack count badge. A toggle button in the results bar switches between collapsed and expanded views. The `stacked:true` and `stacked:false` search filters are available in the query input.
- **Batch operations**: Checkbox selection on browse cards with a fixed bottom toolbar for batch tagging, rating, labeling, auto-grouping, stacking, and unstacking. "Stack" creates a new stack from selected assets; "Unstack" removes selected assets from their stacks.
- **Keyboard navigation**: Arrow keys navigate between cards, Enter opens details, Space toggles selection, 1-5 sets rating, 0 clears rating, Alt+1-7 sets label, single letters (r/o/y/g/b/p/u) set label by color initial, x clears label.
- **Saved search chips**: Clickable chips on the browse page load saved searches into the filter UI.
- **Tags page**: Shows a collapsible tree view for hierarchical tags (tags containing `|` as the hierarchy separator; `>` is also accepted on input). Non-hierarchical tags continue to display in the flat multi-column layout.
- **Analytics page** (`/analytics`): Shooting frequency, camera/lens usage, rating distribution, format breakdown, monthly import volume, and storage per volume charts.
- **Drag-and-drop**: Drag browse cards onto the collection dropdown to add to a collection. Drag stack members on the detail page to reorder.
- **Per-stack expand/collapse**: Click the stack badge (⊞ N) on a browse card to expand/collapse just that stack, independent of the global toggle.

The server defaults to `127.0.0.1:8080`. These can be overridden by CLI flags or the `[serve]` section in `maki.toml`. CLI flags take precedence over configuration.

Requests check SQLite connections out of a small pre-opened pool. Previews are served from the catalog directory. Static assets (htmx, Leaflet, style.css, icons) are embedded at compile time.

### ARGUMENTS

None.

### OPTIONS

**--port \<PORT\>**
: Port to listen on. Default: 8080, or the value from `maki.toml` `[serve]` section.

**--bind \<ADDR\>**
: Address to bind to. Default: `127.0.0.1`, or the value from `maki.toml` `[serve]` section.

**--read-only**
: Safe-sharing mode: every request that is not `GET`/`HEAD` — metadata edits, jobs, deletions — is rejected with 403 and the UI hides its edit controls. Combine with `--bind` to let other people or devices browse without write access. Can be made permanent with `[serve] read_only = true`; HTTP Basic auth is available via `[serve] username`/`password` (the password may also come from the `MAKI_SERVE_PASSWORD` environment variable). Binding to a non-loopback address without either protection prints a startup warning.

`--log` (global flag) enables per-request logging to stderr in the format `METHOD /path -> STATUS (duration)`.

### EXAMPLES

Start the web UI with defaults:

```bash
maki serve
# Listening on http://127.0.0.1:8080
```

Start on a custom port:

```bash
maki serve --port 9090
```

Bind to all interfaces (for LAN access):

```bash
maki serve --bind 0.0.0.0 --port 8080
```

Start with request logging:

```bash
maki serve --log
```

Start with all diagnostics:

```bash
maki serve --log --time
```

### SEE ALSO

[search](#maki-search) -- CLI equivalent of the web UI browse page.
[show](#maki-show) -- CLI equivalent of the web UI asset detail page.
[CLI Conventions](00-cli-conventions.md) -- `maki.toml` configuration reference.

---

## maki shell

### NAME

maki-shell -- interactive asset management shell

### SYNOPSIS

```
maki [GLOBAL FLAGS] shell [SCRIPT]
maki [GLOBAL FLAGS] shell -c <COMMAND>
maki [GLOBAL FLAGS] shell [--strict] [SCRIPT | -c <COMMAND>]
```

### DESCRIPTION

Starts an interactive shell that keeps catalog state cached across commands. Commands are entered without the `maki` prefix. The shell provides:

- **Readline editing** with persistent history (stored in `.maki/shell_history`) and tab completion for subcommand names, `--flags`, `$variables`, `tag:` names, and `volume:` labels.
- **Named variables** (`$name`) that store asset ID sets from command results, enabling multi-step workflows.
- **Implicit last result** (`_`) that expands to the asset IDs produced by the most recent command.
- **Session defaults** (`set --flag`) that inject flags into every command for the remainder of the session.
- **Script files** for repeatable workflows — plain text files with one command per line, comments with `#`.
- **Source command** that executes a script file within the current session, sharing variables and defaults.
- **Reload** that re-reads configuration, refreshes tab-completion data, and clears all variables and defaults.

In interactive mode, the prompt shows the catalog directory name and any active variable counts:

```
photos [picks=42 best=5]>
```

Certain commands are blocked inside the shell: `init`, `migrate`, `serve`, and `shell`.

### ARGUMENTS

**SCRIPT**
: Path to a script file to execute. Each non-empty, non-comment line is run as a shell command. The shell exits after the script completes.

### OPTIONS

**-c, --command \<COMMAND\>**
: Execute a single command string and exit. Supports multiple lines (separated by newlines) and variable assignments, just like a script.

**--strict**
: Exit with a non-zero status on the first error. Applies to script and `-c` modes. Without `--strict`, errors are printed but execution continues with the next line.

### SHELL-ONLY COMMANDS

These commands are available only inside the shell (interactive, script, and `-c` modes):

| Command | Description |
|---------|-------------|
| `help` | Show a summary of shell features and syntax |
| `quit` / `exit` | End the session (also Ctrl-D) |
| `vars` | List all named variables with asset counts, plus active session defaults |
| `unset $name` | Remove a named variable |
| `unset --flag` | Remove a session default flag |
| `set --flag` | Add a session default flag. Settable flags: `--json`, `--log`, `--verbose`, `--debug`, `--time` |
| `reload` | Re-read config, refresh completions, clear all variables and defaults |
| `source <file>` | Execute a script file in the current session, sharing variables and defaults. Paths are resolved relative to the catalog root |

### VARIABLE SYNTAX

**Assignment:**

```
$name = <command>
```

Runs `<command>` and stores the resulting asset IDs in `$name`. The count is printed to stderr. Variable names may contain letters, digits, and underscores.

**Expansion:**

`$name` and `_` expand to asset IDs. The shell places the IDs where the command expects them, regardless of where the variable appears in the line. Single-asset commands (`tag`, `edit`, `show`, `split`, `update-location`, `preview`) get the ID right after the command name and are run once per ID, so `tag $picks portfolio` tags every asset in `$picks`. For `export` and `contact-sheet` the IDs become an `id:... id:...` query in the first positional (`export $picks /tmp/best`). All other commands receive the IDs appended at the end of the argument list. Unknown variables are left as-is.

`_` (standalone, not inside a word like `_foo` or `foo_bar`) expands to the asset IDs from the most recent command that produced results.

### QUOTE HANDLING

The shell uses a two-rule quoting model:

- **Token-start quotes** (quotes at the beginning of a token) are stripped. They act as grouping quotes, like in a POSIX shell: `"tag:landscape rating:4+"` becomes a single token `tag:landscape rating:4+`.
- **Mid-token quotes** (quotes appearing after other characters) are preserved. This keeps search filter syntax intact: `text:"woman with glasses"` passes through unchanged as a single token.

### EXAMPLES

Interactive session with variables:

```
$ maki shell
photos> $picks = search "rating:5 date:2024"
  42 assets → $picks
photos [picks=42]> tag $picks portfolio
photos [picks=42]> export $picks /tmp/best
photos [picks=42]> quit
```

Run a script file:

```bash
maki shell workflow.maki
```

One-liner with `-c`:

```bash
maki shell -c 'search "tag:landscape rating:4+" --format ids'
```

Session defaults:

```
photos> set --log
  Session default: --log
  Active defaults: --log
photos> search tag:landscape
# (output includes per-file logging)
photos> unset --log
```

Source a file into the current session:

```
photos> source post-import.maki
```

Strict mode for CI scripts:

```bash
maki shell --strict batch-updates.maki
```

### SEE ALSO

[search](#maki-search) -- primary command for finding assets inside the shell.
[CLI Conventions](00-cli-conventions.md) -- global flags (`--json`, `--log`, `--debug`, `--time`) usable as session defaults.

---

Previous: [Organize Commands](03-organize-commands.md) -- `collection`, `saved-search`, `stack`.
Next: [Maintain Commands](05-maintain-commands.md) -- `verify`, `sync`, `refresh`, `cleanup`, `relocate`, `update-location`, `generate-previews`, `fix-roles`, `fix-dates`, `rebuild-catalog`.
