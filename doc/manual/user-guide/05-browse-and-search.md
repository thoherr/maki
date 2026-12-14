# Browsing & Searching

This chapter covers how to find, inspect, and analyze assets in your catalog using the CLI. For the web-based browser interface, see [Web UI](06-web-ui.md).

---

## Searching Assets

The `maki search` command is the primary way to find assets. It accepts free-text keywords and structured filters in a single query string.

**Free-text search** matches against asset names, filenames, descriptions, and source metadata. The free text of a query is matched as one case-insensitive substring, so several words form a phrase rather than independent keywords:

```
maki search "sunset"
maki search "beach vacation"              # the phrase "beach vacation", not "beach" AND "vacation"
```

**Structured filters** use a `key:value` syntax and can be combined freely with free-text:

```
maki search "tag:landscape type:image rating:3+"
maki search "sunset tag:landscape camera:fuji iso:100-800"
maki search "format:nef focal:35-70 f:1.4-2.8"
```

Tokens that don't match a known filter prefix are treated as free-text, wherever they stand in the query. All free-text tokens are joined in order, with single spaces, into that one phrase:

```
maki search "type:image rating:4+ golden hour"    # phrase "golden hour"
maki search "golden type:image hour rating:4+"    # the same search
```

**Values with spaces** are supported using double quotes inside the query:

```
maki search 'tag:"Fools Theater"'
maki search 'camera:"Canon EOS R5" lens:"RF 50mm f/1.2"'
maki search 'collection:"My Favorites"'
maki search 'path:"Photos/Family Trip"'
```

Note the outer single quotes to prevent your shell from stripping the inner double quotes.

**Negation** excludes matching assets by prefixing any filter or free-text term with `-`:

```
maki search "-tag:rejected"               # exclude rejected assets
maki search "landscape -tag:processed"    # landscapes not yet processed
maki search "-format:xmp -type:other"     # exclude XMP files and "other" types
maki search "-sunset"                     # exclude free-text match on "sunset"
```

Negation is available for free text and for `tag:`, `type:`, `format:`, `label:`, `volume:`, `camera:`, `lens:`, `description:`, `path:`, `collection:` and `person:`; on other filters the leading `-` is ignored.

**OR within a filter** matches any of several values using commas:

```
maki search "tag:alice,bob"               # tagged alice OR bob (or both)
maki search "format:nef,cr3"              # NEF or CR3 format
maki search "type:image,video"            # images or videos
maki search "label:Red,Orange"            # Red or Orange labeled
```

**Repeated `tag:` filters = AND**. To require multiple tags, repeat the filter:

```
maki search "tag:landscape tag:sunset"    # BOTH landscape AND sunset tags
```

This AND-on-repeat rule holds for `tag:`, `meta:`, and `person:`. Repeating an equality filter (`type:`, `format:`, `label:`, `volume:`, `camera:`, `lens:`, `description:`, `path:`, `collection:`) ORs the values, exactly like a comma list (`type:image type:video` = `type:image,video`). Numeric, date, and string filters (`rating:`, `iso:`, `date:`, ...) are single-valued: when repeated, only the last one counts.

---

## Search Filters Quick Reference

All filters can be combined in a single query. Remaining tokens become free-text search terms.

| Filter | Syntax | Example |
|--------|--------|---------|
| Asset type | `type:<type>` | `type:image`, `type:video` |
| Tag | `tag:<name>` | `tag:landscape`, `tag:"Fools Theater"` |
| Format | `format:<ext>` | `format:nef`, `format:jpg` |
| Rating (exact) | `rating:<N>` | `rating:5` |
| Rating (minimum) | `rating:<N>+` | `rating:3+` |
| Rating (range) | `rating:<N>-<M>` | `rating:3-5` |
| Rating (OR) | `rating:<N>,<M>` | `rating:2,4`, `rating:2,4+` |
| Color label | `label:<color>`, `label:none` | `label:Red`, `label:none` |
| Camera | `camera:<text>` | `camera:fuji`, `camera:"Canon EOS R5"` |
| Lens | `lens:<text>` | `lens:56mm`, `lens:"RF 50mm f/1.2"` |
| Description | `description:<text>`, `desc:<text>` | `description:sunset` |
| ISO (exact or range) | `iso:<N>` or `iso:<min>-<max>` | `iso:100`, `iso:100-800` |
| Focal length | `focal:<N>` or `focal:<min>-<max>` | `focal:50`, `focal:35-70` |
| Aperture | `f:<N>` or `f:<min>-<max>` | `f:2.8`, `f:1.4-2.8` |
| Width | `width:<N>`, `width:<N>+`, `width:<min>-<max>` | `width:4000+` |
| Height | `height:<N>`, `height:<N>+` | `height:2160` |
| Source metadata | `meta:<key>=<value>` | `meta:software=CaptureOne` |
| Path prefix | `path:<prefix>` | `path:Capture/2026-02-22` |
| Collection | `collection:<name>` | `collection:Favorites` |
| Date (prefix match) | `date:<prefix>` | `date:2026-02-25`, `date:2026-02`, `date:2026` |
| Date (from) | `dateFrom:<date>` | `dateFrom:2026-01-01` |
| Date (until) | `dateUntil:<date>` | `dateUntil:2026-12-31` |
| Volume | `volume:<label>`, `volume:none` | `volume:Archive`, `volume:none` |
| Asset ID | `id:<prefix>` | `id:72a0bb4b` |
| Copies | `copies:<N>`, `copies:<N>+` | `copies:1`, `copies:2+` |
| Variants | `variants:<N>`, `variants:<N>+` | `variants:2+` |
| Tag count (leaves) | `tagcount:<N>`, `tagcount:<N>+` | `tagcount:0` (untagged), `tagcount:5+` |
| Scattered | `scattered:<N>`, `scattered:<N>+` | `scattered:2+` (files in 2+ session roots) |
| Duration (seconds) | `duration:<N>`, `duration:<N>+`, `duration:<min>-<max>` | `duration:60`, `duration:30+`, `duration:10-120` |
| Codec | `codec:<text>` | `codec:h264`, `codec:hevc`, `codec:prores` |
| Musical key | `key:<key>` | `key:Am`, `key:F#m` |
| Tempo (BPM) | `bpm:<N>`, `bpm:<N>+`, `bpm:<min>-<max>` | `bpm:100-140` |
| GPS (bounding box) | `geo:<south>,<west>,<north>,<east>` | `geo:47.5,11.0,48.5,13.0` |
| GPS (radius) | `geo:<lat>,<lng>,<km>` | `geo:52.52,13.405,5` |
| GPS (any/none) | `geo:any`, `geo:none` | `geo:none` |
| Orphan assets | `orphan:true` or `orphan:false` | `orphan:true` |
| Missing files | `missing:true` | `missing:true` |
| Stale verification | `stale:<days>`, `stale:<days>+`, `stale:never` | `stale:30`, `stale:never` |
| Stacked | `stacked:true` or `stacked:false` | `stacked:true` |
| Face count | `faces:any`, `faces:none`, `faces:N`, `faces:N+` | `faces:2+` |
| Person *(Pro)* | `person:<name>` | `person:Alice`, `person:"John Smith"`, `person:Alice,Bob` (either), `person:Alice person:Bob` (both) |
| Visual similarity *(Pro)* | `similar:<id>` or `similar:<id>:<limit>` | `similar:72a0bb4b`, `similar:72a0bb4b:50` (default 40) |
| Query image *(Pro)* | `maki search --image <file>` | `maki search --image preview.jpg` |
| Similarity threshold *(Pro)* | `min_sim:<percent>` | `min_sim:90` (with `similar:`, `text:`, `--image`) |
| Text search *(Pro)* | `text:<query>`, `text:"<query>":<limit>` | `text:"sunset beach"` (quote multi-word queries) |
| Embedding status | `embed:any`, `embed:none` | `embed:none type:image` |

**Hierarchical tag matching**: The `tag:` filter matches hierarchically. Searching for `tag:animals` finds assets tagged `animals`, `animals|birds`, `animals|birds|eagles`, and any other descendant of `animals` — and a full path like `tag:animals|birds` still includes its descendants. To match one tag value and nothing else, use the whole-path marker: `tag:=animals|birds`. Three more leading markers exist: `tag:/x` (leaf only — the tag with no deeper child on the asset), `tag:^x` (case-sensitive), and `tag:|x` (prefix anchor: any component starting with `x`). They combine, e.g. `tag:=^Legoland`. See [tag](../reference/06-search-filters.md#tag) in the reference.

**Pro filters on a standard build**: when MAKI was built without the `ai` feature, a search using `similar:`, `text:` or `--image` fails with an error (for example ``the similar: filter requires a build with the `ai` feature``) instead of returning unfiltered results. `min_sim:` on its own has no effect, and `person:` matches nothing there.

**Multilingual `text:` search** *(Pro)*: The default AI model is English-only. To search in German, French, Spanish, etc., switch to the multilingual model in `maki.toml` and re-embed: see [AI Models](02-setup.md#ai-models-pro) in the setup guide.

For the complete filter reference with detailed syntax and behavior, see [Search Filters](../reference/06-search-filters.md).

---

## Path Prefix Filter

The `path:` filter restricts results to assets whose file locations start with a given prefix. This is useful for finding everything imported from a particular directory:

```
maki search "path:Capture/2026-02-22"
maki search "path:Events/Wedding"
```

**Automatic path normalization** in the CLI handles several convenience cases:

- `~` expands to your home directory
- `./` and `../` resolve relative to your current working directory
- Absolute paths that match a registered volume's mount point are automatically stripped to volume-relative, and the corresponding volume filter is applied

For example, if you have a volume mounted at `/Volumes/Photos`:

```
maki search "path:/Volumes/Photos/Capture/2026"
# Equivalent to: maki search "path:Capture/2026" on the Photos volume
```

An explicit `volume:` filter in the same query takes precedence over the auto-detected volume.

---

## Output Formats

Control how search results are displayed with `--format` or `-q`.

### Preset Formats

**Default (short)** -- one line per result with a result count:

```
$ maki search "sunset"
a1b2c3d4  IMG_1234 [image] (jpg) — 2026-01-15T10:30:00+00:00
e5f6a7b8  DSC_5678 [image] (nef) — 2026-01-14T16:45:00+00:00

2 result(s)
```

**IDs only** (`--format ids` or `-q`) -- one UUID per line, ideal for scripting:

```
$ maki search -q "tag:landscape"
a1b2c3d4-5678-9abc-def0-123456789abc
e5f6a7b8-1234-5678-9abc-def012345678
```

**Full** (`--format full`) -- includes tags and description:

```
$ maki search "sunset" --format full
a1b2c3d4  IMG_1234 [image] (jpg) — 2026-01-15T10:30:00+00:00 tags:sunset,landscape A golden sunset over the mountains
```

**JSON** (`--format json` or `--json`) -- structured JSON array:

```
$ maki search "sunset" --json
[
  {
    "asset_id": "a1b2c3d4-5678-9abc-def0-123456789abc",
    "name": "IMG_1234",
    "asset_type": "image",
    "created_at": "2026-01-15T10:30:00+00:00",
    "original_filename": "IMG_1234.jpg",
    "format": "jpg",
    ...
  }
]
```

### Custom Templates

Build your own output format using `{placeholder}` syntax:

```
maki search "sunset" --format '{id}\t{name}\t{tags}'
maki search "type:image" --format '{short_id} {filename} [{format}] {label}'
maki search "rating:5" --format '{name}\n  {description}\n'
```

**Available placeholders:**

| Placeholder | Content |
|-------------|---------|
| `{id}` | Full asset UUID |
| `{short_id}` | First 8 characters of the UUID |
| `{name}` | Asset name (falls back to filename) |
| `{filename}` | Original filename |
| `{type}` | Asset type (image, video, audio, etc.) |
| `{format}` | File format, lowercase (jpg, nef, mov, etc.) |
| `{date}` | Creation date |
| `{tags}` | Comma-separated tags |
| `{description}` | Asset description |
| `{hash}` | Content hash of the best variant |
| `{label}` | Color label (Red, Blue, etc.) |
| `{similarity}` | Similarity score in percent (0-100) on `similar:` and `--image` searches; empty otherwise |
| `{exact}` | `exact` for the byte-identical match of an `--image` search; empty otherwise |

**Escape sequences:** `\t` (tab), `\n` (newline), `\\` (literal backslash).

When `--format` is explicitly provided, the result count line at the end is suppressed, keeping the output clean for piping and parsing.

For the complete format reference, see [Format Templates](../reference/07-format-templates.md).

---

## Sort Options

The web UI provides inline sort toggle buttons (Name, Date, Size, and Similarity on a similarity view) with ascending/descending direction indicators. In the CLI, sort order is available when saving searches:

```
maki saved-search save "landscapes" "tag:landscape" --sort name_asc
```

Available sort values:

| Sort | Description |
|------|-------------|
| `date_desc` | Newest first (default) |
| `date_asc` | Oldest first |
| `name_asc` | Alphabetical A-Z (by name, falling back to filename) |
| `name_desc` | Alphabetical Z-A |
| `size_asc` | Smallest first |
| `size_desc` | Largest first |
| `similarity_desc` | Most similar first *(Pro; the default for `similar:` and query-image views)* |
| `similarity_asc` | Least similar first *(Pro)* |

`maki search` itself has no `--sort` flag: output is newest first, except that `similar:` and `--image` searches come back ordered by similarity score.

---

## Scripting with maki

The `-q` flag and format options make `maki` composable with standard Unix tools.

**Loop over search results:**

```bash
for id in $(maki search -q "tag:landscape"); do
    maki show "$id"
done
```

**Pipe results into collection commands:**

```bash
maki search -q "rating:5" | xargs maki col add "Best"
```

**Extract specific fields with jq:**

```bash
maki search "sunset" --json | jq '.[].asset_id'
maki search "type:video" --json | jq '.[] | {name: .original_filename, date: .created_at}'
```

**Count results:**

```bash
maki search -q "format:nef" | wc -l
```

**Tab-separated output for spreadsheets:**

```bash
maki search "type:image" --format '{name}\t{format}\t{date}\t{tags}'
```

**Combine with other maki commands:**

```bash
# Tag all 5-star images as "portfolio"
maki search -q "rating:5 type:image" | xargs -I{} maki tag {} portfolio

# Generate previews for a specific path
maki search -q "path:Capture/2026-02" | xargs -I{} maki generate-previews --asset {}
```

Scripts can also branch on the exit code: `maki` returns 3 when an asset, volume or collection is not found and 4 when a volume is offline, besides 1 for general failures and 2 for usage errors (a search that matches nothing is not an error and exits 0). See [Scripting](08-scripting.md#tips) for the full list and an example.

---

## Showing Asset Details

The `maki show` command displays comprehensive information about a single asset.

```
maki show a1b2c3d4
```

Asset ID prefix matching is supported -- you only need to type enough characters to uniquely identify the asset:

```
maki show a1b2     # Works if "a1b2" is a unique prefix
```

### Output

The human-readable output includes:

```
Asset: a1b2c3d4-5678-9abc-def0-123456789abc
Name:  Golden Sunset
Type:  image
Date:  2026-01-15T10:30:00+00:00
Tags:  sunset, landscape, mountains
Rating: ★★★★★ (5/5)
Label: Red
Description: A golden sunset over the mountain range
Preview: /path/to/catalog/previews/a1/a1b2c3d4...jpg

Variants:
  [original] DSC_1234.NEF (nef, 48.2 MB)
    Hash: sha256:abc123def456...
    Location: Photos → Capture/2026-01-15/DSC_1234.NEF
    camera_make: NIKON CORPORATION
    camera_model: NIKON Z 9
    focal_length: 70.0
    f_number: 8.0
    iso: 200
  [export] DSC_1234-Edit.tif (tif, 120.5 MB)
    Hash: sha256:def789abc012...
    Location: Photos → Export/2026-01-15/DSC_1234-Edit.tif

Recipes:
  [sidecar] Adobe/CaptureOne → …def45678 (sha256:e4f5a6b7c8...)
    Location: Photos:Capture/2026-01-15/DSC_1234.xmp
```

Each recipe line shows the recipe type, the software family, the last eight characters of the hash of the variant it belongs to, and the recipe file's own content hash.

For structured output, use the `--json` flag:

```
maki show a1b2c3d4 --json
```

This returns a full `AssetDetails` JSON object with all variants, locations, recipes, and source metadata.

### Quick location check

Use `--locations` to see just where an asset's files live, without the full detail output:

```
$ maki show a1b2c3d4 --locations
Photos:Capture/2026-01-15/DSC_1234.NEF
Backup:Capture/2026-01-15/DSC_1234.NEF
```

This is handy before relocating or deleting an asset, to confirm which volumes hold copies.

---

## Finding Duplicates

Files with identical content can exist in multiple locations for very different reasons. A file copied twice into different folders on the same drive is probably an accident. The same file on your working drive *and* your backup drive is exactly what you want. The `maki duplicates` command helps you distinguish between these two situations.

### Same-volume duplicates: finding unwanted copies

Files that appear more than once on the **same** volume are almost always accidental -- imported twice from different paths, copied into a staging folder and forgotten, or left behind after a reorganization:

```bash
$ maki duplicates --same-volume
DSC_0042 (nef, 48.2 MB)
  Hash: sha256:abc123def456...
    Photos [working] → Capture/2026-01-15/DSC_0042.NEF
    Photos [working] → Import/Unsorted/DSC_0042.NEF
  ⚠ same-volume duplicates on: Photos

1 same-volume duplicate(s)
```

These are candidates for cleanup with `maki dedup` (see [Maintenance](07-maintenance.md#storage-hygiene)).

### Cross-volume copies: verifying backups

Files that exist on **different** volumes represent your backup strategy at work. Use `--cross-volume` to verify that important files actually have copies on your archive or backup drives:

```bash
$ maki duplicates --cross-volume
DSC_0042 (nef, 48.2 MB) [2 volumes]
  Hash: sha256:abc123def456...
    Photos [working] → Capture/2026-01-15/DSC_0042.NEF
    Backup [backup] → Capture/2026-01-15/DSC_0042.NEF

1 file(s) with cross-volume copies
```

Cross-volume copies are healthy -- they mean your backups are working. If you see *fewer* cross-volume copies than expected, that is a signal to check backup coverage with `maki backup-status`.

### All duplicates (default)

Without flags, the command shows all files with 2+ locations regardless of volume layout:

```bash
$ maki duplicates
```

This gives the full picture but mixes wanted backups with unwanted copies, so the filtered modes are usually more actionable.

### Related tools

- **`copies:` search filter**: Find assets by their total copy count. `maki search "copies:1"` shows single-copy assets at risk of data loss.
- **`maki backup-status`**: Reports which assets lack copies on archive or backup volumes. Works best when volumes have a [purpose](02-setup.md#volume-purposes) assigned.
- **`maki dedup`**: Removes same-volume duplicates automatically. See [Storage Hygiene](07-maintenance.md#storage-hygiene).

### Duplicate output formats

The `--format` flag supports the same presets as search, plus `{locations}` and `{volumes}` placeholders for templates:

```bash
maki duplicates --format ids
maki duplicates --format full
maki duplicates --format json
maki duplicates --format '{filename}\t{format}\t{volumes} volumes\t{locations}'
```

Additional filtering narrows results to a specific volume, format, or path:

```bash
maki duplicates --same-volume --volume "Photos" --filter-format nef
maki duplicates --cross-volume --path "Capture/2026"
```

---

## Catalog Statistics

The `maki stats` command provides an overview of your catalog's contents and health.

### Overview (Default)

```
$ maki stats
Catalog Overview
  Assets:    12847
  Variants:  18203
  Recipes:   9614
  Volumes:   3 (2 online, 1 offline)
  Total size: 1.8 TB
```

### Asset Types and Formats

```
$ maki stats --types
Catalog Overview
  ...

Asset Types
  image         11204  (87.2%)
  video          1412  (11.0%)
  audio           231  (1.8%)

Variant Formats
  nef            8100
  jpg            6543
  tif            2104
  mov            1412

Recipe Formats
  xmp            7200
  cos            2414
```

### Per-Volume Details

```
$ maki stats --volumes
Catalog Overview
  ...

Volumes
  Photos [online]
    Assets: 10234  Variants: 14567  Recipes: 7890
    Size: 1.2 TB  Directories: 342
    Formats: nef, jpg, tif, mov
    Verified: 14200/14567 (97.5%)
    Oldest verification: 2026-01-01T08:00:00.412345+00:00
  Backup [offline]
    Assets: 8412  Variants: 12100  Recipes: 5200
    Size: 980.4 GB  Directories: 298
    Formats: nef, jpg, tif
    Verified: 12100/12100 (100.0%)
    Oldest verification: 2025-12-15T14:30:00.108733+00:00
```

### Tag Statistics

```
$ maki stats --tags
Catalog Overview
  ...

Tags
  Unique tags:     145
  Tagged assets:   9876
  Untagged assets: 2971

  Top Tags
    landscape            1234
    portrait              987
    street                654
    ...
```

### Verification Health

```
$ maki stats --verified
Catalog Overview
  ...

Verification
  Total locations:    26667
  Verified:           26300
  Unverified:         367
  Coverage:           98.6%
  Oldest verified:    2025-12-15T14:30:00.108733+00:00
  Newest verified:    2026-02-22T19:00:00.957210+00:00

  Per Volume
    Photos [online]: 14200/14567 (97.5%)
    Backup [offline]: 12100/12100 (100.0%)
```

### Combined and Tuned Output

Use `--all` to show every section at once:

```
maki stats --all
```

Control the number of entries in top-N lists (default is 20):

```
maki stats --tags --limit 50
```

For structured output:

```
maki stats --all --json
```

---

## Catalog Health

Where `maki stats` answers *what's in the catalog*, `maki status` answers *what needs attention*. It's a read-only survey that aggregates signals from cleanup, backup-status, and the AI/embedding stores into one prioritized report — every actionable line ends with a `→ command` suggestion so you don't have to consult docs to know the next step.

```
$ maki status
Gathering catalog status (scanning derived files; may take a moment)...
MAKI catalog status — /Users/you/.maki

Catalog
  Schema:   v13 (current)
  Counts:   12847 assets · 18203 variants · 9614 recipes · 21118 file locations
  Storage:  1843.2 GB across 3 volume(s) (2 online, 1 offline)

Cleanup
  ✗ 5 locationless variant(s)  → maki cleanup --apply
  ✗ 47 orphaned embedding file(s) on disk  → maki cleanup --apply

Pending work
  ✗ 28 pending XMP writeback(s) on offline volume(s)  → mount the volumes, then `maki writeback`
      └─    28 on Travel-2026 (offline)
  ✗ 142 asset(s) without an embedding  → maki embed

Backup coverage
  ✗ 124 of 12847 asset(s) (1.0%) have fewer than 2 copies  → maki backup-status --at-risk

Volumes
  ● Photos             /Volumes/Photos              10234 asset(s), 1228.8 GB [media]
  ● Backup-A           /Volumes/Backup-A            10234 asset(s), 1228.8 GB [backup]
  ○ Travel-2026        /Volumes/Travel              810 asset(s), 35.0 GB [working] (offline)
```

Run it as part of a routine maintenance pass. The orphan-on-disk scan is the slow part (the same pass `maki cleanup` runs); on a 12k-asset catalog expect ~30 seconds. The command is informational only — exit code is always 0 even when action items are present.

`--min-copies N` raises the backup-coverage floor; `--json` produces a structured `StatusReport` for scripting.

---

## Exporting Files

The `maki export` command copies files matching a search query to a target directory — useful for client deliveries, sharing, or copying to external media.

### Basic Export

Export the best variant of each matching asset:

```
maki export "rating:5 tag:portfolio" /tmp/delivery/
```

### Layout Modes

**Flat** (default) — all files in one directory. Best for client deliveries where folder structure doesn't matter:

```bash
maki export "collection:Selects" /tmp/flat/
```

Filename collisions from different assets are resolved by appending a hash suffix (e.g., `DSC_001_a1b2c3d4.jpg`).

**Mirror** — preserves source directory structure. Best for handoff to other tools, archival exports, or when folder organization carries meaning:

```bash
maki export "tag:landscape" /Volumes/USB/export --layout mirror
```

When assets span multiple volumes, each volume's files are placed under a `<volume-label>/` prefix.

### ZIP export

For email or upload delivery, export directly to a ZIP archive instead of a directory:

```bash
maki export 'collection:"Wedding Selects"' delivery.zip --zip
```

This creates a single file that's easy to share. Combines with all other options (`--all-variants`, `--include-sidecars`, etc.).

### Common export scenarios

**Client delivery** — flat layout, best variants only:

```bash
maki export "collection:Selects" /tmp/delivery/
```

**Handoff to CaptureOne/Lightroom** — mirror layout with sidecar files, so the other tool picks up your folder structure and XMP metadata:

```bash
maki export "tag:project-x" /Volumes/USB/handoff --layout mirror --include-sidecars
```

**Temporary working folder** — symlinks instead of copies, useful when you want to open files in Photoshop or another tool without copying gigabytes:

```bash
maki export "tag:retouch" ~/Desktop/retouch-batch/ --symlink
```

The symlinks point to the original files on your volumes. Delete the symlink folder when you're done — the originals are untouched.

**Full archive export** — all variants (RAW + processed + exports) with sidecars:

```bash
maki export "date:2025" /Volumes/USB/archive-2025 --layout mirror --all-variants --include-sidecars
```

### Other options

Preview without writing files:

```bash
maki export "rating:4+" /tmp/test/ --dry-run
```

Re-running an export skips files that already exist with matching content. Use `--overwrite` to force re-copy.

For the full command reference, see [export](../reference/04-retrieve-commands.md#maki-export).

---

## Visual Similarity *(Pro)*

With image embeddings generated (via `maki embed` or `maki import --embed`), you can find visually similar assets:

```
maki search "similar:72a0bb4b"              # top 40 similar assets (source first)
maki search "similar:72a0bb4b:50"           # top 50 similar
maki search "similar:72a0bb4b rating:4+"    # similar AND 4+ stars
maki search "similar:72a0bb4b min_sim:85"   # only close matches
maki search --image ~/Downloads/preview.jpg # similar to a file that is NOT in the catalog
```

The `similar:` filter uses SigLIP image embeddings for fast dot-product similarity search. It composes with all other filters, results are ordered by score, and `min_sim:` floors the score. `--image` does the same for a local file (a byte-identical copy in the catalog is pinned first as `100% exact`); see [Finding the Original Behind a Preview](12-visual-discovery.md#finding-the-original-behind-a-preview).

For an interactive visual exploration experience, the web UI offers a **Stroll page** (`/stroll`) where you can navigate through your collection by clicking visually similar neighbors arranged around a center image. A fan-out slider (0--10) controls L2 transitive neighbor discovery: when fan-out is greater than 0, hovering or arrow-keying to a satellite reveals its own nearest neighbors fanning out behind it -- useful for exploring broader visual themes. See [Web UI -- Stroll Page](06-web-ui.md#stroll-page) for details.

---

## Contact Sheets

The `maki contact-sheet` command generates a PDF with thumbnail grids of your assets — useful for client proofing, archival reference, portfolio review, or simply getting an overview of a shoot on paper.

### Basic usage

Generate a contact sheet from any search query:

```bash
maki contact-sheet "tag:wedding date:2026-03" wedding-proofs.pdf
```

This produces an A4 PDF with the standard layout (4 columns, 5 rows per page) using smart previews when available.

### Client proofing

When preparing proofs for a client, add a title, copyright notice, and metadata fields below each thumbnail:

```bash
maki contact-sheet "tag:wedding rating:3+" proofs.pdf \
  --title "Johnson Wedding — March 2026" \
  --copyright "Jane Doe Photography" \
  --fields "filename,rating"
```

The `--fields` option accepts a comma-separated list: `filename`, `name`, `date`, `rating`, `label`, `tags`, `format`, `id`, `dimensions`, `camera`, `lens`.

### Shoot overview

For a quick visual overview of a multi-day shoot, group by date and use the dense layout:

```bash
maki contact-sheet "path:Capture/2026-03" march-overview.pdf \
  --group-by date --landscape --layout dense
```

Grouping options: `date` (by shooting day), `volume`, `collection`, `label` (by color label). Each group gets a section header in the PDF.

### Layout presets and paper sizes

Three built-in layout presets control thumbnail density:

| Preset | Columns | Rows | Best for |
|--------|---------|------|----------|
| `dense` | 6 | 8 | Index prints, archival reference |
| `standard` | 4 | 5 | Client proofing (default) |
| `large` | 3 | 3 | Portfolio review, detail inspection |

Override columns and rows individually with `--columns` and `--rows`. Paper sizes: `a4` (default), `letter`, `a3`.

```bash
# Large thumbnails on A3 landscape for portfolio review
maki contact-sheet "rating:5" portfolio.pdf \
  --layout large --paper a3 --landscape

# Dense index of an entire archive volume
maki contact-sheet "volume:Archive" archive-index.pdf \
  --layout dense --fields "filename,date,format" --group-by date
```

### Color labels and sorting

The `--label-style` option controls how color labels appear: `border` (colored border around thumbnail), `dot` (small colored circle), or `none`.

```bash
maki contact-sheet "label:Green,Blue" selects.pdf \
  --label-style border
```

Thumbnails appear in search order (newest first). The `--sort` option (`date`, `name`, `rating`, `filename`) is accepted but currently has no effect on the order.

### Dry run

Preview page count and asset count before generating:

```bash
maki contact-sheet "tag:landscape" test.pdf --dry-run
```

For the full command reference, see [contact-sheet](../reference/04-retrieve-commands.md#maki-contact-sheet).

---

## Related Topics

- [Organizing Assets](04-organize.md) -- tags, editing, collections, and saved searches
- [Web UI](06-web-ui.md) -- browser-based search with interactive filters, sort controls, and batch operations
- [Search Filters Reference](../reference/06-search-filters.md) -- complete filter syntax documentation
- [Format Templates Reference](../reference/07-format-templates.md) -- all placeholders and template syntax
- [CLI Conventions](../reference/00-cli-conventions.md) -- global flags (`--json`, `--log`, `--time`)
