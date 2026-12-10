# Maintain Commands

Commands for integrity checks, disk reconciliation, metadata sync, file relocation, preview generation, and catalog housekeeping. Most commands default to report-only mode; add `--apply` to execute changes.

| Command | Description |
|---------|-------------|
| [undo](#maki-undo) | Revert the most recent metadata edit |
| [history](#maki-history) | Show recent metadata edits |
| [doctor](#maki-doctor) | Check YAML-sidecar ↔ SQLite-catalog consistency |
| [verify](#maki-verify) | Check file integrity via SHA-256 |
| [sync](#maki-sync) | Reconcile catalog with moved/modified/missing files |
| [refresh](#maki-refresh) | Re-read metadata from changed recipe files |
| [sync-metadata](#maki-sync-metadata) | Bidirectional XMP sync with conflict detection *(Pro)* |
| [writeback](#maki-writeback) | Write pending metadata to XMP files *(Pro)* |
| [cleanup](#maki-cleanup) | Remove stale records and orphaned files |
| [dedup](#maki-dedup) | Remove same-volume duplicate file locations |
| [trash](#maki-trash) | Inspect, restore, or empty the catalog trash |
| [relocate](#maki-relocate) | Copy or move files between volumes |
| [update-location](#maki-update-location) | Fix catalog path after manual file move |
| [generate-previews](#maki-generate-previews) | Generate or regenerate preview thumbnails |
| [fix-roles](#maki-fix-roles) | Correct variant roles (RAW=Original, non-RAW=Export) |
| [fix-dates](#maki-fix-dates) | Fix asset dates from EXIF metadata |
| [fix-recipes](#maki-fix-recipes) | Re-attach recipe files imported as standalone assets |
| [create-sidecars](#maki-create-sidecars) | Create XMP sidecars for assets without recipes |
| [rebuild-catalog](#maki-rebuild-catalog) | Rebuild SQLite from YAML sidecars |
| [migrate](#maki-migrate) | Run database schema migrations |

---

## maki undo

### NAME

maki-undo -- revert the most recent metadata edit

### SYNOPSIS

```
maki [GLOBAL FLAGS] undo [--dry-run] [--force]
```

### DESCRIPTION

Reverts the newest not-yet-undone operation from the edit-history
journal (`<catalog_root>/history/`), restoring each touched asset's
prior state in both the SQLite catalog and the YAML sidecar.

Undo is **LIFO**: each invocation reverts the most recent surviving
operation, and a reverted operation is moved aside (into
`history/undone/`) so the next `maki undo` walks back to the one
before it.

What undo covers — **field-level metadata edits only**: rating, color
label, description, name, date, and tag add/remove/clear, made either
singly or in a batch. A batch edit (e.g. rating 500 assets at once) is
recorded as **one** operation and undone as one. Undo does **not**
cover `import`, `delete`, or structural operations (group, split,
stack, merge) — those have their own recovery paths (re-import is
idempotent, delete is trash-backed; structural undo is a planned
follow-on).

**Conflict handling.** Before restoring each asset, undo checks that
the asset's *current* state still matches what the operation recorded
as its result. If a later edit has touched the asset since, that asset
is a **conflict**: it is reported and skipped, and the operation is
left in place (not marked undone) so you can decide. Pass `--force` to
restore conflicting assets anyway.

`--dry-run` reports what would be undone and changes nothing.

### NOTES

Undo restores catalog + sidecar state only; it does **not** write to
`.xmp` files live. Any affected `.xmp` recipes are flagged
`pending_writeback`, so if you keep edits mirrored to XMP, run `maki
writeback` afterwards to propagate the restored values to disk. (Most
catalogs run with auto-writeback off — the documented default — so
this is opt-in.)

The history journal is **non-authoritative**: it is neither a sidecar
(source of truth) nor part of `catalog.db` (derived cache). It
survives `rebuild-catalog`, is ignored by `maki doctor`, and may be
deleted at any time — losing only the ability to undo past edits.
Journaling and retention are configured under `[history]` in
`maki.toml` (see the configuration reference).

### SEE ALSO

[history](#maki-history) -- list recorded edit operations.
[writeback](#maki-writeback) -- flush pending metadata changes to XMP files *(Pro)*.

---

## maki history

### NAME

maki-history -- show recent metadata edits

### SYNOPSIS

```
maki [GLOBAL FLAGS] history [<asset>] [--limit N]
```

### DESCRIPTION

Lists operations from the edit-history journal, newest first. Each
line shows a compact timestamp, the command label, a human summary,
and the number of assets the operation touched.

With an `<asset>` argument (resolved by unambiguous id prefix, like
other asset commands), `history` lists only operations that touched
that asset and shows the **field-level change** each one made to it —
e.g. `rating 2 → 4`, `tags +[nature, wildlife]`, `label red → —`.

`--limit N` caps the number of operations shown (default 20). `--json`
emits the full operation records (asset-scoped when an asset is
given).

### ARGUMENTS

`<asset>`
: Optional asset id or unambiguous prefix to scope the history to.

### OPTIONS

`--limit N`
: Maximum number of operations to display (default `20`).

### EXAMPLES

Show the last 20 edits across the catalog:

```
maki history
```

Show the edit history for one asset:

```
maki history a1b2c3d4
```

### SEE ALSO

[undo](#maki-undo) -- revert the most recent edit operation.

---

## maki doctor

### NAME

maki-doctor -- check YAML-sidecar ↔ SQLite-catalog consistency

### SYNOPSIS

```
maki [GLOBAL FLAGS] doctor [--sample N] [--repair]
```

### DESCRIPTION

The YAML sidecars under `metadata/` are the source of truth; the
SQLite catalog is a derived cache. Every write path is supposed to
update both — `doctor` verifies that it actually happened, and can
repair the catalog when it didn't.

Checked per asset:

- **Presence both ways** — sidecars without a catalog row, catalog
  rows without a sidecar (phantom rows), unreadable sidecar files.
- **Metadata fields** — name, date, type, tags, description, rating,
  color label, preview rotation/variant.
- **Denormalized columns** — `best_variant_hash`,
  `primary_variant_format`, `variant_count`, `leaf_tag_count`,
  recomputed from the sidecar with the same helpers the write path
  uses.
- **Variant, file-location, and recipe sets** — including each
  recipe's `content_hash` and `pending_writeback` flag (the exact
  divergence class behind the v4.5.15 stale-pending bug).
- **face_count** against the faces table.
- **tag_sources** — the tag provenance map against the sidecar's.

`--repair` rebuilds the SQLite side from YAML for every flagged
asset (faces, embeddings, and collection/stack memberships are
preserved) and deletes phantom rows. Repair never edits sidecars.

`--sample N` limits the field-by-field comparison to ~N evenly
spaced assets for a fast probabilistic check on large catalogs; the
presence checks always cover everything.

With `--log`, each finding is printed per asset; the default summary
aggregates mismatches by field. `--json` emits the full report.

**Exit code**: 0 when the catalog is consistent, and after a `--repair`
that fixed everything it found; 1 when issues remain (also with
`--json`, so scripts can check either the status or the report).

### NOTES

Doctor checks **store consistency**, not disk integrity — verifying
file content hashes on your volumes is `maki verify`'s job. Run
doctor after interrupted operations, before major reorganisations, or
whenever pending-writeback markers look wrong.

### SEE ALSO

[verify](#maki-verify) -- verify file content hashes on disk.
[rebuild-catalog](#maki-rebuild-catalog) -- full rebuild of the SQLite catalog from sidecars.

---

## maki verify

### NAME

maki-verify -- re-hash files on disk and compare against stored content hashes

### SYNOPSIS

```
maki [GLOBAL FLAGS] verify [PATHS...] [--max-age DAYS] [--force] [OPTIONS]
```

### DESCRIPTION

Verifies file integrity by re-hashing files on disk and comparing the computed SHA-256 hash against the stored content hash in the catalog. Detects corruption, bit rot, or unauthorized modification.

**Catalog mode** (no paths): Verifies all file locations on all online volumes. Checks whether cataloged files are intact, detecting OK, FAILED, MODIFIED, MISSING, and SKIPPED statuses. `--volume` limits to a specific volume; `--asset` limits to a specific asset.

**Path mode** (with paths): Scans files at the given paths on disk and looks them up in the catalog by content hash. In addition to the catalog mode statuses, can report UNTRACKED files — files on disk whose content hash does not match any known variant or recipe.

On successful verification, updates the `verified_at` timestamp on each file location record (persisted to both SQLite catalog and sidecar YAML for variant and recipe locations).

**Incremental verify**: Use `--max-age` to skip files that were verified recently. Only files whose `verified_at` timestamp is older than the given number of days (or never verified) are re-hashed. This enables fast periodic checks on large catalogs. `--force` overrides the skip and re-verifies everything. A default `max_age_days` can be set in `maki.toml` under `[verify]`.

**Result statuses:**

| Status | Description | Mode |
|--------|-------------|------|
| **OK** | File hash matches the catalog record. | Both |
| **FAILED** | Media file hash does not match (corruption or replacement). | Both |
| **MODIFIED** | Recipe file changed externally; hash updated in catalog. | Both |
| **MISSING** | Catalog location exists but file is gone from disk. | Catalog |
| **UNTRACKED** | File on disk not found in catalog. | Path |
| **SKIPPED** | Volume offline, path unreadable, or other error. | Both |
| **RECENT** | Not re-hashed because it was verified within `--max-age` days (shown by `--log`). | Both |

**Exit codes**: Exits with code 1 if any hash mismatches (FAILED) are found. Exits with code 0 for all other statuses, including MODIFIED.

**Recipe handling**: Recipe files (XMP, COS, etc.) that have been modified externally are reported as "modified" rather than "FAILED" and do not trigger exit code 1. Their stored hash is updated to reflect the new content.

Offline volumes are silently skipped.

### ARGUMENTS

**PATHS** (optional)
: One or more file paths or directories to verify. When omitted, verifies all file locations on online volumes.

### OPTIONS

**--volume \<LABEL\>**
: Limit verification to a specific volume.

**--asset \<ID\>**
: Verify only the file locations of a specific asset. Supports prefix matching.

**--max-age \<DAYS\>**
: Skip files verified within the given number of days. Enables incremental verification.

**--force**
: Override `--max-age` and re-verify all files.

**--include \<GROUP\>**
: Include additional file type groups. Can be specified multiple times.

**--skip \<GROUP\>**
: Skip file type groups. Can be specified multiple times.

`--json` outputs a `VerifyResult` with `verified`, `failed`, `modified`, `skipped`, and `skipped_recent` counters plus an `errors` array of messages. There is no separate `missing` counter: a file that cannot be read is counted as `skipped` with its path in `errors` (and shown as `missing` by `--log`).

`--log` prints per-file verification status and timing to stderr.

### EXAMPLES

Verify the entire catalog:

```bash
maki verify
```

Verify a specific volume with progress logging:

```bash
maki verify --volume "Photos" --log --time
```

Verify a single asset:

```bash
maki verify --asset a1b2c3d4
```

Verify a specific directory:

```bash
maki verify /Volumes/Photos/Capture/2026-02-22
```

Incremental verify — skip files checked in the last 30 days:

```bash
maki verify --max-age 30
```

Force re-verify everything, ignoring recent timestamps:

```bash
maki verify --force --max-age 30
```

Verify and check for failures in a script:

```bash
if ! maki verify --volume "Archive"; then
  echo "Integrity check failed!"
fi
```

### SEE ALSO

[sync](#maki-sync) -- reconcile catalog with disk after files are moved or modified.
[cleanup](#maki-cleanup) -- remove stale location records for missing files.
[stats](04-retrieve-commands.md#maki-stats) -- `--verified` shows verification health overview.

---

## maki sync

### NAME

maki-sync -- reconcile catalog with disk changes

### SYNOPSIS

```
maki [GLOBAL FLAGS] sync <PATHS...> [OPTIONS]
```

### DESCRIPTION

Scans paths on disk and reconciles the catalog with the current disk state. Detects files that have been moved, renamed, modified, or deleted by external tools since the last import.

**Detected states**:

| State | Description |
|-------|-------------|
| **Unchanged** | File at expected path with matching hash. |
| **Moved** | Known hash found at a new path; old path is gone. |
| **New** | Unknown hash at a new path (not yet imported). |
| **Modified recipe** | Recipe file at same path but with a different hash. |
| **Missing** | Catalog location points to a file that no longer exists. |

Without `--apply`, runs in **report-only mode** (safe default) and shows what it found without making changes. With `--apply`, updates catalog and sidecar files for moved files and modified recipes. `--remove-stale` (requires `--apply`) removes catalog location records for confirmed-missing files.

New files are reported but not auto-imported -- run `maki import` separately to bring them into the catalog.

### ARGUMENTS

**PATHS** (required)
: One or more file paths or directories to scan.

### OPTIONS

**--volume \<LABEL\>**
: Use a specific volume instead of auto-detecting from the path.

**--apply**
: Apply changes to catalog and sidecar files. Without this flag, only reports what it found.

**--remove-stale**
: Remove catalog location records for missing files. Requires `--apply`. Assets that become locationless (all locations removed) are automatically deleted along with their sidecar files.

`--json` outputs a `SyncResult` with one counter per state (`unchanged`, `moved`, `new_files`, `modified`, `missing`, `stale_removed`, `orphaned_cleaned`, `locationless_after`) and an `errors` array. There are no per-file detail arrays; use `--log` for per-file status.

`--log` prints per-file status to stderr.

`--time` shows elapsed wall-clock time.

### EXAMPLES

Preview what sync would find (report-only):

```bash
maki sync /Volumes/Photos/Capture
```

Apply changes for moved and modified files:

```bash
maki sync /Volumes/Photos --apply --log
```

Apply changes and remove stale location records:

```bash
maki sync /Volumes/Photos --apply --remove-stale
```

Sync a specific volume:

```bash
maki sync /Volumes/Archive --volume "Archive" --apply
```

Sync with full diagnostics:

```bash
maki sync /Volumes/Photos --apply --log --time --json
```

### SEE ALSO

[refresh](#maki-refresh) -- re-read metadata from changed recipe files.
[cleanup](#maki-cleanup) -- remove stale records across all volumes.
[verify](#maki-verify) -- check file integrity without reconciliation.
[import](02-ingest-commands.md#maki-import) -- import new files discovered by sync.

---

## maki refresh

### NAME

maki-refresh -- re-read metadata from changed sidecar and recipe files

### SYNOPSIS

```
maki [GLOBAL FLAGS] refresh [PATHS...] [OPTIONS]
```

### DESCRIPTION

Checks recipe files for changes and re-extracts metadata when modifications are detected. For each recipe, compares the on-disk hash to the stored hash. If the file has changed, re-extracts XMP metadata (keywords, rating, description, color label) and updates catalog and sidecar.

This is useful for picking up changes made by external tools like CaptureOne or Lightroom that modify XMP sidecars outside of maki.

Without arguments, checks all recipe locations on all online volumes. With paths, scans recipe files under given paths. `--volume` limits to a specific volume; `--asset` limits to a specific asset's recipes.

**--media** additionally scans JPEG and TIFF variant files and re-extracts their embedded XMP metadata (keywords, rating, description, label, creator, rights). This is useful for retroactively extracting embedded XMP from files imported before the feature existed, or after external tools edit the embedded metadata.

Non-XMP recipes (COS, pp3, etc.) get their hash updated but no metadata extraction.

### ARGUMENTS

**PATHS** (optional)
: One or more file paths or directories to scan for recipe files. When omitted, checks all recipe locations on online volumes.

### OPTIONS

**--volume \<LABEL\>**
: Limit to a specific volume.

**--asset \<ID\>**
: Refresh only a specific asset's recipes. Supports prefix matching.

**--dry-run**
: Report what would change without applying updates.

**--media**
: Also re-extract embedded XMP from JPEG/TIFF media files (not just recipe files).

**--reimport**
: Clear all asset metadata and re-extract from source files (XMP sidecars, embedded XMP, EXIF). Also fully re-syncs SQLite with the sidecar YAML — deletes and re-inserts all variants, locations, and recipes. Deduplicates recipes and locations. Requires `--asset <ID>` or asset IDs as positional arguments. This is the CLI equivalent of the web UI "Re-import metadata" button.

**--exif-only**
: Re-extract only EXIF/source metadata (camera, lens, ISO, exposure, resolution, date) from media files, WITHOUT clearing tags, description, rating, or color label. Useful for backfilling missing EXIF data on assets whose tags and ratings have been manually curated. Requires `--asset <ID>` or asset IDs as positional arguments.

`--json` outputs a `RefreshResult` with the counters `unchanged`, `refreshed`, `missing`, `skipped` and an `errors` array (no per-file detail arrays).

`--log` prints per-file status to stderr.

`--time` shows elapsed wall-clock time.

### EXAMPLES

Check all recipes for changes without applying them (`refresh` applies changes unless `--dry-run` is given):

```bash
maki refresh --dry-run
```

Refresh all recipes on a specific volume:

```bash
maki refresh --volume "Photos" --log
```

Refresh recipes for a single asset:

```bash
maki refresh --asset a1b2c3d4
```

Refresh recipes and also re-extract embedded XMP from media files:

```bash
maki refresh --media --log --time
```

Refresh a specific directory after editing in CaptureOne:

```bash
maki refresh /Volumes/Photos/Capture/2026-02-22 --log
```

### SEE ALSO

[sync](#maki-sync) -- full reconciliation of catalog with disk.
[sync-metadata](#maki-sync-metadata) -- bidirectional XMP metadata sync.
[verify](#maki-verify) -- integrity checking without metadata re-extraction.
[import](02-ingest-commands.md#maki-import) -- initial import with XMP extraction.

---

## maki sync-metadata *(Pro)* {#maki-sync-metadata}

### NAME

maki-sync-metadata -- bidirectional XMP metadata sync between MAKI and recipe files

### SYNOPSIS

```
maki [GLOBAL FLAGS] sync-metadata [QUERY] [OPTIONS]
```

### DESCRIPTION

Performs bidirectional metadata synchronization between the MAKI catalog and XMP recipe files on disk. Scope can be narrowed with a positional search query, `--asset`, or `--volume`. Runs in three phases:

1. **Inbound (read external changes)**: Detects XMP recipe files that have been modified externally (e.g., by CaptureOne or Lightroom). Re-reads keywords, rating, description, and color label from the changed XMP file and updates the catalog and sidecar YAML.
2. **Outbound (write pending edits)**: Finds recipes marked `pending_writeback` (edits made while the volume was offline) and writes the current MAKI metadata back to the XMP file on disk.
3. **Media (with `--media`)**: Re-extracts embedded XMP metadata from JPEG/TIFF variant files.

When both the disk file and the MAKI catalog have changed (phase 1 detects a change AND `pending_writeback` is set), the recipe is reported as a **conflict**. Conflicts are skipped — resolve manually or re-run with `refresh` or `writeback` as appropriate.

Without `--dry-run`, changes are applied immediately.

### OPTIONS

**\<QUERY\>** (positional, optional)
: Search query to scope which assets are synced (same syntax as `maki search`).

**--volume \<LABEL\>**
: Limit to recipes on a specific volume.

**--asset \<ID\>**
: Limit to recipes belonging to a specific asset (prefix match).

**--dry-run**
: Report what would change without applying.

**--media**
: Also re-extract embedded XMP from JPEG/TIFF variant files (phase 3).

`--json` outputs a `SyncMetadataResult` with per-status counters (`inbound`, `outbound`, `unchanged`, `skipped`, `conflicts`, `media_refreshed`), the `dry_run` flag and an `errors` array. Conflicts are only counted; `--log` shows which recipes are affected.

`--log` prints per-recipe status to stderr.

`--time` shows elapsed wall-clock time.

### EXAMPLES

Sync only assets matching a query:

```bash
maki sync-metadata "volume:Photos date:2024"
```

Preview what sync-metadata would do:

```bash
maki sync-metadata --dry-run
```

Sync a specific volume after reconnecting:

```bash
maki sync-metadata --volume "Photos 2024" --log
```

Full sync including embedded XMP:

```bash
maki sync-metadata --media --log --time
```

### SEE ALSO

[refresh](#maki-refresh) -- one-way inbound metadata re-read.
[writeback](#maki-writeback) -- one-way outbound metadata write.
[sync](#maki-sync) -- file-level reconciliation (moves, renames, missing files).

---

## maki writeback *(Pro)* {#maki-writeback}

### NAME

maki-writeback -- write pending metadata changes to XMP recipe files

### SYNOPSIS

```
maki [GLOBAL FLAGS] writeback [QUERY] [OPTIONS]
```

### DESCRIPTION

Flushes pending metadata writes to XMP recipe files on disk. The pending queue accumulates whenever an edit (rating, label, tags, description) cannot or should not be written to disk inline:

- The recipe lives on an offline volume.
- The XMP file is missing on disk.
- `[writeback] enabled = false` (the safety-net default in `maki.toml`) — every edit is tracked but no `.xmp` file is touched until this command runs.

This command **always works**, regardless of `[writeback] enabled`. The config flag governs only *automatic* writeback on every edit; `maki writeback` is the explicit manual flush, and is the supported way to keep auto-flush off as a safety net while still pushing staged metadata onto disk on demand. See the [`[writeback]` configuration reference](08-configuration.md#writeback-section) for the full split.

Without `--all`, only recipes with `pending_writeback=1` are processed. Each recipe's XMP file is updated with the current asset metadata (rating, label, tags, description), then re-hashed and the pending flag is cleared.

Scope can be narrowed with a positional search query, `--asset`, or `--volume`. Without scope options, all pending recipes across all online volumes are processed.

### OPTIONS

**\<QUERY\>** (positional, optional)
: Search query to scope which assets are written back (same syntax as `maki search`).

**--volume \<LABEL\>**
: Limit to recipes on a specific volume.

**--asset \<ID\>**
: Limit to recipes belonging to a specific asset (prefix match).

**--all**
: Write current metadata to every XMP recipe in the matching set, not just those flagged pending. Useful for an initial sync, for rematerialising catalog metadata onto disk after large catalog-only restructuring (rename, split, rebuild), or for pushing accumulated edits when you've kept auto-flush off and now want a known asset set written through.

**--mirror-tags** (requires `--all`)
: Make XMP keyword lists exactly mirror the catalog. Without this flag, writeback is **additive**: catalog tags get pushed onto the XMP but XMP tags the catalog no longer has are left untouched. Renames, splits, deletions, and `tag fix-unicode` performed in MAKI therefore leave stale entries on disk — invisible drift that compounds across batches. With `--mirror-tags`, the writer reads the existing `dc:subject` and `lr:hierarchicalSubject`, diffs against the asset's catalog tags, and removes the stale entries before writing the current set. Setting `[writeback] mirror_tags = true` in `maki.toml` turns mirror mode on by default for every writeback run (the flag and the config value are OR-ed). Pair with a query (`--mirror-tags --all "tag:NewName"` etc.) to scope a one-shot reconciliation; `--all` is required because the mirror operation is most useful as a broad sweep, not on the narrow pending-only default.

**--force**
: Rebuild the `dc:subject` and `lr:hierarchicalSubject` blocks from catalog state, discarding any pre-existing XMP entry. More aggressive than `--mirror-tags`: where `--mirror-tags` diffs against the catalog and only removes entries the catalog doesn't have, `--force` empties both blocks completely and re-adds the catalog's tags fresh. Use this when stale entries are stuck in a file that `--mirror-tags` doesn't catch — runaway entity-escape leftovers (`Bobby &amp;amp;amp;… the BigTones`), leaf-only entries stranded in `lr:hierarchicalSubject` from years of multi-tool roundtrips, manually corrupted XMP — or as a guaranteed "this file now matches catalog" escape hatch after metadata drift. Unlike `--all`, `--force` keeps the explicit scope (`--asset`, query, or `--volume`) but ignores the pending-flag filter. Combinable with `--all` if you want catalog-wide rebuild.

Recovery workflow for a catalog with accumulated runaway-escape damage across multiple volumes:

```bash
maki writeback --all --force --volume MediaPortable
maki writeback --all --force --volume Media
maki writeback --all --force --volume Archive
```

One pass per volume sweeps every recipe's tag blocks fresh from catalog state.

**--embed**
: Write embedded XMP into the asset's **JPEG variant files** instead of flushing `.xmp` recipe sidecars. `--embed` REPLACES the recipe flush for the run — the `.xmp` sidecars (and their pending flags) are left untouched. Some workflows need metadata inside the image file itself (stock submissions, tools that ignore sidecars); modern tools (Lightroom, Capture One, stock agencies) read embedded XMP, which is why v1 writes the XMP packet rather than IPTC IIM / EXIF IFD fields (both deferred, as is TIFF support — TIFF variants are skipped with a per-file status).

  What happens per asset in scope: every variant with format `jpg`/`jpeg` that has an online file location gets its APP1 XMP segment replaced (or inserted, after the Exif segment) with a packet carrying the catalog's rating, label, description, and tags — `dc:subject` flat components plus `lr:hierarchicalSubject` ancestor paths, with the same `--force` / `--mirror-tags` remove-set semantics as the sidecar flush. The segment splice leaves every other byte of the JPEG untouched. Files whose embedded XMP already matches the catalog count as `already in sync` and are not rewritten.

  Safety ladder per file: the original is first **copied into the catalog trash** (recover with `maki trash list` / `maki trash restore`; disable with `--no-trash`), the rewritten JPEG is written to a temp file, the temp file's embedded XMP is verified against the intended metadata (a mismatch fails the file and leaves the original untouched), then the temp file atomically replaces the original.

  Because the file's bytes change, the variant's **content hash — its identity — changes too**. The hash is re-computed after the write and migrated across the catalog (variants, file locations, recipes, best-variant/preview references), the YAML sidecar, and the preview/smart-preview files on disk, so `maki verify` and `maki doctor` stay clean. Note this means other copies of the same variant on *offline* volumes now hold the pre-rewrite bytes under the new hash — they are reported as skipped (with the volume named); re-run `maki writeback --embed` per volume, or reconcile with `maki sync`, after reconnecting. There is no pending-flag queue for embedded targets.

  Scope selection matches the sidecar flush: by default only assets with staged (pending) recipe changes are considered; `--all`/`--force` widen to every asset in scope. JPEG-only assets have no recipes (so nothing pending) — use `--force` (scoped) or `--all` to reach them. Packets too large for a single APP1 segment (>64 KB, would need ExtendedXMP) fail cleanly.

**--no-trash** (requires `--embed`)
: Skip preserving the original JPEGs in the catalog trash before rewriting them.

**--dry-run**
: Report what would be written without modifying any files.

`--json` outputs a `WritebackResult` with `written`, `already_in_sync`, `skipped`, `failed`, `errors`, `dry_run`, and `skipped_offline_volumes` (present only when an offline volume held a skipped recipe). With `--embed` the result is an `EmbedWritebackResult` with the same fields plus `trashed_originals`.

`--log` prints per-recipe status to stderr.

`--time` shows elapsed wall-clock time.

### EXAMPLES

Process all pending write-backs:

```bash
maki writeback
```

Write back only assets matching a query:

```bash
maki writeback "rating:4+ tag:landscape"
```

Write back to a specific volume after reconnecting:

```bash
maki writeback --volume "Photos 2024" --log
```

Force-write all metadata to XMP (initial sync):

```bash
maki writeback --all --log --time
```

Reconcile XMP keyword lists with the catalog after large tag restructuring (rename / split / delete / fix-unicode performed while auto-flush was off):

```bash
maki writeback --all --mirror-tags
maki writeback --all --mirror-tags "tag:NewName"   # scope to one tag's set
```

Rebuild XMP tag blocks from scratch — when `--mirror-tags` didn't catch some stale entries:

```bash
maki writeback --asset 016cc7dd --force
maki writeback --all --force --volume MediaPortable   # whole-volume cleanup
```

Write metadata into the JPEG files themselves (embedded XMP) — e.g. before a stock-agency export:

```bash
maki writeback --embed --force --asset 016cc7dd        # one asset's JPEGs
maki writeback --embed --all "rating:4+" --log         # all 4-star+ assets
maki writeback --embed --force --no-trash --asset 016cc7dd   # skip trash copies
```

Preview what would be written:

```bash
maki writeback --dry-run
```

Shell variable expansion:

```bash
# In maki shell
writeback $picks
writeback _
```

### SEE ALSO

[sync-metadata](#maki-sync-metadata) -- bidirectional metadata sync (read + write).
[refresh](#maki-refresh) -- one-way inbound metadata re-read.

---

## maki cleanup

### NAME

maki-cleanup -- remove stale location records, orphaned assets, and orphaned derived files

### SYNOPSIS

```
maki [GLOBAL FLAGS] cleanup [OPTIONS]
```

### DESCRIPTION

Scans all file locations and recipes across online volumes, checking for files that no longer exist on disk. Performs eight passes:

1. **Stale locations and recipes**: Removes catalog and sidecar records for files that are missing from disk.
2. **Locationless variants**: Removes variants with zero remaining file locations from assets that still have other located variants. Prevents ghost variants from accumulating after file moves or reimports. Cleans up derived files (previews, smart previews) and updates denormalized columns.
3. **Orphaned assets**: Deletes assets where all variants have zero remaining file locations, along with their recipes, variants, faces, embeddings, previews, smart previews, face crops, embedding binaries, catalog rows, and sidecar YAML files.
4. **Orphaned previews**: Removes preview files whose content hash no longer matches any variant in the catalog.
5. **Orphaned smart previews**: Same as above for the `smart-previews/` directory.
6. **Orphaned SigLIP embeddings**: Removes embedding binary files (`embeddings/<model>/`) whose asset ID no longer exists in the catalog.
7. **Orphaned face crops**: Removes face crop thumbnails (`faces/`) whose face ID no longer exists in the catalog.
8. **Orphaned ArcFace embeddings**: Removes face embedding binaries (`embeddings/arcface/`) whose face ID no longer exists in the catalog.

Without `--apply`, runs in **report-only mode** (safe default) and predicts what would be removed, including orphaned assets and derived files that would result from removing stale locations.

Offline volumes are skipped with a note.

### ARGUMENTS

None.

### OPTIONS

**--volume \<LABEL\>**
: Limit stale-location scanning to a specific volume. When omitted, checks all online volumes. A run scoped with `--volume` or `--path` skips the catalog-wide orphan passes 4-8 (previews, smart previews, embeddings, face files); the JSON result reports this as `skipped_global_passes: true`. Run `maki cleanup` without a scope to cover them.

**--path \<PREFIX\>**
: Limit stale-location scanning to files under this path prefix. Accepts either a relative path on the volume or an absolute path (auto-detects the volume and converts to a relative prefix). Useful for scoping cleanup to a specific subdirectory without scanning the full volume.

**--list**
: Print stale entries to stderr (shows only stale items, unlike `--log` which prints all entries including OK ones).

**--apply**
: Apply changes: remove stale records, delete orphaned assets, and remove all orphaned derived files.

`--json` outputs a `CleanupResult` with counts for stale locations, locationless variants, orphaned assets, orphaned previews, orphaned smart previews, orphaned embeddings, and orphaned face files.

`--log` prints per-file status to stderr (both OK and stale entries).

`--time` shows elapsed wall-clock time.

### EXAMPLES

Preview what cleanup would remove:

```bash
maki cleanup
```

List only the stale entries:

```bash
maki cleanup --list
```

Apply cleanup across all volumes:

```bash
maki cleanup --apply --log
```

Cleanup a specific volume:

```bash
maki cleanup --volume "Photos" --apply
```

Cleanup a specific directory:

```bash
maki cleanup --path "Capture/2026-02" --list
maki cleanup --volume "Photos" --path "Archive/Old" --apply --log
```

Cleanup with JSON output for scripting:

```bash
maki cleanup --apply --json | jq '{stale: .stale, orphans: .orphaned_assets, previews: .orphaned_previews}'
```

### SEE ALSO

[sync](#maki-sync) -- reconcile individual paths (more targeted than cleanup).
[verify](#maki-verify) -- check integrity without removing records.
[search](04-retrieve-commands.md#maki-search) -- `orphan:true` filter finds assets with no file locations.

---

## maki dedup

### NAME

maki-dedup -- remove same-volume duplicate file locations

### SYNOPSIS

```
maki [GLOBAL FLAGS] dedup [OPTIONS]
```

### DESCRIPTION

Identifies variants with 2+ file locations on the **same** volume and removes the redundant copies. This targets accidental duplicates (e.g. files copied into multiple directories on the same drive) while leaving cross-volume copies untouched (those are intentional backups).

For each set of same-volume duplicate locations, a resolution heuristic selects which copy to **keep**:

1. If `--prefer` is given (or set in `[dedup] prefer` config), prefer locations whose relative path **contains** the specified string (substring match, not prefix-only).
2. Prefer more recently verified files (by `verified_at` timestamp; never-verified sorts oldest).
3. Prefer shorter relative paths (closer to the volume root).
4. Tiebreak: first alphabetically (deterministic).

Before removing a location, the command checks that the variant's total location count across **all** volumes won't drop below `--min-copies`.

When a file location is removed, co-located recipe files (XMP sidecars etc.) in the same directory are automatically cleaned up from disk, catalog, and sidecar YAML.

Without `--apply`, runs in **report-only mode** (safe default): shows what would be removed without making any changes. Recipe file counts are included in the dry-run report.

### ARGUMENTS

None.

### OPTIONS

**--volume \<LABEL\>**
: Limit deduplication to a specific volume. When omitted, processes same-volume duplicates on all volumes.

**--prefer \<STRING\>**
: Prefer keeping locations whose relative path contains this string (substring match). Useful for keeping files in a curated directory (e.g. `--prefer Selects`) while removing copies elsewhere. Falls back to the `[dedup] prefer` value in `maki.toml` when not given on the command line.

**--filter-format \<FORMAT\>**
: Filter to a specific file format (e.g. `nef`, `jpg`). Only processes duplicate groups matching this format.

**--path \<PREFIX\>**
: Filter to locations under this path prefix. Only processes duplicates with locations matching the prefix.

**--min-copies \<N\>** (default: 1)
: Minimum total locations to preserve per variant across all volumes. Prevents removing a location if it would leave fewer than N copies total. Set to 2 to ensure at least one backup copy survives.

**--apply**
: Apply changes: delete physical files and co-located recipe files from disk, remove location and recipe records from catalog and sidecar YAML. Deleted files go to `<catalog>/.trash/` (see [trash](#maki-trash)).

**--no-trash**
: Delete files permanently instead of moving them to the catalog trash.

`--json` outputs a `DedupResult` with `duplicates_found`, `locations_to_remove`, `locations_removed`, `files_deleted`, `files_trashed` (how many removed files went to the catalog trash), `recipes_removed`, `bytes_freed`, `dry_run`, and `errors`.

`--log` prints per-location status to stderr (keep, remove, skipped).

`--time` shows elapsed wall-clock time.

### EXAMPLES

Preview what dedup would remove:

```bash
maki dedup
```

Remove same-volume duplicates across all volumes:

```bash
maki dedup --apply --log
```

Dedup a specific volume, preferring files under `Selects/`:

```bash
maki dedup --volume "Photos" --prefer "Selects" --apply
```

Ensure at least 2 copies survive per variant:

```bash
maki dedup --min-copies 2 --apply
```

JSON output for scripting:

```bash
maki --json dedup --apply | jq '{groups: .duplicates_found, removed: .locations_removed, freed: .bytes_freed}'
```

### SEE ALSO

[duplicates](04-retrieve-commands.md#maki-duplicates) -- find duplicates without removing them.
[cleanup](#maki-cleanup) -- remove stale locations for files that no longer exist on disk.
[verify](#maki-verify) -- update `verified_at` timestamps used by the dedup heuristic.
[trash](#maki-trash) -- removed files are recoverable from the trash.

---

## maki trash

### NAME

maki-trash -- inspect, restore, or empty the catalog trash

### SYNOPSIS

```
maki trash list [--json]
maki trash restore <DATE>/<VOLUME>/<RELATIVE-PATH>
maki trash empty [--older-than DAYS | --all] [--dry-run]
```

### DESCRIPTION

File-deleting operations — `maki delete --remove-files`, `maki dedup`,
and the web UI duplicates page — move files into
`<catalog>/.trash/<date>/<volume>/<relative-path>` instead of deleting
them permanently, so a mistaken batch delete is recoverable. Derived
files (previews, embedding binaries, face crops) are exempt: they are
regenerable and never enter the trash.

The mechanism is controlled by the `[trash]` section in `maki.toml`
(`enabled`, default `true`; `retention_days`, default `30`). Every
deleting command also accepts `--no-trash` to delete permanently on a
per-run basis.

**`list`** shows every trashed file with its size and restore key.

**`restore`** moves a file back to its original location on its
original volume (resolved by label; the volume must be online). The
catalog is **not** updated — re-register the restored file with
`maki import <path>` or `maki refresh`.

**`empty`** permanently deletes trashed files older than the cutoff:
`--older-than DAYS` overrides the configured `retention_days`;
`--all` empties everything; `--dry-run` only reports.

### NOTES

The trash lives on the catalog volume. Removing a file from another
(media) volume copies it into the trash before deleting the original —
for very large files this costs one copy, which is the price of
recoverability. When freeing disk space is the whole point, pass
`--no-trash`.

### SEE ALSO

[delete](02-ingest-commands.md#maki-delete) -- delete assets (optionally with files).
[dedup](#maki-dedup) -- remove same-volume duplicate copies.

---

## maki relocate

### NAME

maki-relocate -- copy or move asset files to another volume

### SYNOPSIS

```
maki [GLOBAL FLAGS] relocate <ASSET_ID> <VOLUME> [OPTIONS]
maki [GLOBAL FLAGS] relocate <ASSET_IDS...> --target <VOLUME> [OPTIONS]
maki [GLOBAL FLAGS] relocate --query <QUERY> --target <VOLUME> [OPTIONS]
```

### DESCRIPTION

Copies all files belonging to one or more assets (variants and recipes) to a target volume. After copying, verifies file integrity via SHA-256 comparison. Preserves the relative path structure on the target volume.

Without `--remove-source`, files are copied and the asset gains additional file locations on the target volume. With `--remove-source`, source files are deleted after verified copy, effectively moving the asset.

**Single-asset mode**: `maki relocate <ID> <VOLUME>` — backward-compatible form with two positional arguments.

**Batch mode**: Use `--target` with one of:
- Multiple positional IDs: `maki relocate <ID1> <ID2> ... --target <VOL>`
- Search query: `maki relocate --query "tag:landscape" --target <VOL>`
- Stdin: `maki search -q "rating:5" | maki relocate --target <VOL>`

Asset IDs support unique prefix matching. Batch mode reports per-asset progress with `--log` and a summary at the end.

### ARGUMENTS

**ASSET_IDS** (positional)
: One or more asset IDs or unique prefixes. Reads from stdin when empty and no `--query` is given.

### OPTIONS

**--target \<VOLUME\>**
: Target volume label or UUID. Required for batch mode. In single-asset mode, the volume can be given as the second positional argument instead.

**--query \<QUERY\>**
: Search query to select assets for batch relocate. Uses the same query syntax as `maki search`.

**--remove-source**
: Delete source files after successful copy and SHA-256 verification.

**--create-sidecars**
: After copying, create `.xmp` sidecar files at the destination for variants that have metadata (ratings, tags, labels, descriptions) but no existing XMP recipe on the target volume. The generated XMP files include `dc:subject` (tags), `lr:hierarchicalSubject` (hierarchical tags), `xmp:Rating`, `xmp:Label`, and `dc:description`. Each sidecar is registered as a recipe in the catalog and YAML sidecar. This enables CaptureOne, Lightroom, and other XMP-aware tools to pick up MAKI metadata immediately. File naming follows `[writeback] sidecar_naming` (default `DSC_1234.xmp`; see [create-sidecars](#maki-create-sidecars) for the rules, including the existing-file guard).

**--dry-run**
: Show what would happen without making any changes.

`--json` outputs the same result object for the single-asset and the batch form: `assets`, `copied`, `skipped`, `removed`, `errors`, and `dry_run`.

**Exit codes**: 0 when every asset was relocated or needed nothing. The batch form continues past an asset that fails, prints the summary (or the `--json` object), and then exits 3 when every failure is "not found", 4 when every failure is an offline volume, and 1 otherwise. The single-asset form stops at the error with the same codes.

### EXAMPLES

Copy an asset to an archive volume:

```bash
maki relocate a1b2c3d4 "Archive"
```

Move an asset (copy + delete source):

```bash
maki relocate a1b2c3d4 "Archive" --remove-source
```

Batch relocate by search query:

```bash
maki relocate --query "tag:landscape rating:4+" --target "Archive" --dry-run
maki relocate --query "date:2024" --target "Archive 2024" --remove-source --log
```

Batch relocate via stdin:

```bash
maki search -q "volume:Working date:2023" | maki relocate --target "Cold Storage" --remove-source
```

Multiple IDs:

```bash
maki relocate a1b2c3d4 e5f6g7h8 --target "Backup" --dry-run
```

Relocate with full diagnostics:

```bash
maki relocate a1b2c3d4 "Archive" --remove-source --log --time
```

### SEE ALSO

[update-location](#maki-update-location) -- update path after a manual move.
[verify](#maki-verify) -- verify file integrity after relocation.
[volume list](01-setup-commands.md#maki-volume-list) -- see available volumes.

---

## maki update-location

### NAME

maki-update-location -- update a file's catalog path after it was manually moved on disk

### SYNOPSIS

```
maki [GLOBAL FLAGS] update-location <ASSET_ID> --from <OLD_PATH> --to <NEW_PATH> [--volume <LABEL>]
```

### DESCRIPTION

Updates the catalog to reflect a file that was manually moved on disk (outside of maki). The file at the new path is verified to have the same content hash as the catalog record (safety check against accidental mismatches).

`--from` specifies the old path as recorded in the catalog (absolute or volume-relative). `--to` must be an absolute path to the file's current location on disk.

The volume is auto-detected from `--to` by matching against registered volume mount points, or can be specified explicitly with `--volume`.

Handles both variant file locations and recipe file locations.

Asset IDs support unique prefix matching.

### ARGUMENTS

**ASSET_ID** (required)
: The asset ID or a unique prefix of it.

### OPTIONS

**--from \<OLD_PATH\>** (required)
: The old path where the file was before (absolute or volume-relative).

**--to \<NEW_PATH\>** (required)
: The new absolute path where the file is now.

**--volume \<LABEL\>**
: Volume label or UUID. Auto-detected from `--to` if omitted.

`--json` outputs the updated location details.

### EXAMPLES

Update a file that was moved to a new directory:

```bash
maki update-location a1b2c3d4 \
  --from "Capture/2026-02-22/DSC_001.nef" \
  --to /Volumes/Photos/Processed/2026/DSC_001.nef
```

Update with explicit volume:

```bash
maki update-location a1b2c3d4 \
  --from /Volumes/OldDrive/Photos/IMG_001.jpg \
  --to /Volumes/NewDrive/Photos/IMG_001.jpg \
  --volume "NewDrive"
```

Update a recipe file location:

```bash
maki update-location a1b2c3d4 \
  --from "Capture/2026-02-22/DSC_001.xmp" \
  --to /Volumes/Photos/Processed/2026/DSC_001.xmp
```

### SEE ALSO

[relocate](#maki-relocate) -- copy or move files with maki managing the transfer.
[sync](#maki-sync) -- automatic detection of moved files.

---

## maki generate-previews

### NAME

maki-generate-previews -- generate or regenerate preview thumbnails

### SYNOPSIS

```
maki [GLOBAL FLAGS] generate-previews [PATHS...] [OPTIONS]
```

### DESCRIPTION

Generates preview thumbnails for assets. Standard image formats produce 800px JPEG thumbnails via the `image` crate. RAW files use `dcraw` or `dcraw_emu` (LibRaw). Videos use `ffmpeg`. Non-visual formats (audio, documents) get an info card showing file metadata.

**Without PATHS**: Iterates all catalog assets and generates previews for the best variant of each asset (developed image formats before RAW, then Export > Processed > Original > Alternate, file size tiebreak; a `preview_variant` override wins). Can be filtered with `--asset` or `--volume`.

**With PATHS**: Resolves files on disk and looks up their variants in the catalog, generating previews only for those specific files. Each path must exist; the argument is not a search query (to select by query, pipe `maki search -q` into `generate-previews --asset`).

Previews are stored in `previews/<hash-prefix>/<hash>.jpg`. Preview settings (max edge size, format, quality) are configured in the `[preview]` section of `maki.toml`.

### ARGUMENTS

**PATHS** (optional)
: One or more files or directories to generate previews for.

### OPTIONS

**--volume \<LABEL\>**
: Limit to variants on a specific volume.

**--asset \<ID\>**
: Generate preview only for a specific asset. Supports prefix matching.

**--include \<GROUP\>**
: Include additional file type groups. Can be specified multiple times.

**--skip \<GROUP\>**
: Skip file type groups. Can be specified multiple times.

**--force**
: Regenerate previews even if they already exist. For video assets, also backfills video metadata (duration, codec, resolution, framerate via `ffprobe`) when it is missing — useful for assets imported before video metadata extraction was available.

**--upgrade**
: Regenerate previews for assets where a better variant (export or processed) exists than what the current preview was generated from. Skips assets where the best variant is already the source of the preview.

**--smart**
: Also generate smart previews (high-resolution, 2560px) alongside regular thumbnails. Smart previews enable zoom and pan in the web UI lightbox. Dimensions controlled by `[preview] smart_max_edge` in `maki.toml`. Combines with `--force` to regenerate both preview types.

`--json` outputs a result with generated/skipped/failed counts.

`--log` prints per-file generation status to stderr.

`--debug` shows stderr output from external tools (dcraw, ffmpeg) for diagnosing failures.

### EXAMPLES

Generate all missing previews:

```bash
maki generate-previews
```

Regenerate all previews (force):

```bash
maki generate-previews --force --log --time
```

Regenerate all previews including smart previews:

```bash
maki generate-previews --smart --force --log --time
```

Upgrade previews to use better variants (e.g., after grouping exports with originals):

```bash
maki generate-previews --upgrade --log
```

Generate preview for a single asset:

```bash
maki generate-previews --asset a1b2c3d4
```

Generate previews for files in a specific directory:

```bash
maki generate-previews /Volumes/Photos/Capture/2026-02-22
```

Generate previews with debug output for troubleshooting RAW files:

```bash
maki generate-previews --force --debug --asset a1b2c3d4
```

### SEE ALSO

[import](02-ingest-commands.md#maki-import) -- previews are generated automatically during import.
[serve](04-retrieve-commands.md#maki-serve) -- web UI displays preview thumbnails.

---

## maki fix-roles

### NAME

maki-fix-roles -- fix variant roles in multi-variant assets

### SYNOPSIS

```
maki [GLOBAL FLAGS] fix-roles [PATHS...] [OPTIONS]
```

### DESCRIPTION

Scans assets that contain both RAW and non-RAW variants and re-roles non-RAW variants from `original` to `export`. This corrects role assignments that may have been missed during import or grouping.

In a properly organized asset, only the RAW file should have the `original` role. Non-RAW files (JPEG, TIFF, etc.) in the same asset should be `export` or `processed`.

Without `--apply`, runs in **report-only mode** and shows what roles would change. With `--apply`, updates both YAML sidecar files and the SQLite catalog.

### ARGUMENTS

**PATHS** (optional)
: Files or directories to scope the fix. When omitted, checks all assets.

### OPTIONS

**--volume \<LABEL\>**
: Limit to a specific volume.

**--asset \<ID\>**
: Fix only a specific asset. Supports prefix matching.

**--apply**
: Apply the role changes. Without this flag, only reports what would change.

### EXAMPLES

Preview what roles would change:

```bash
maki fix-roles
```

Apply role fixes:

```bash
maki fix-roles --apply --log
```

Fix roles for a single asset:

```bash
maki fix-roles --asset a1b2c3d4 --apply
```

Fix roles on a specific volume:

```bash
maki fix-roles --volume "Photos" --apply --log --time
```

### SEE ALSO

[group](02-ingest-commands.md#maki-group) -- grouping merges variants and adjusts roles.
[auto-group](02-ingest-commands.md#maki-auto-group) -- automatic grouping with role adjustment.
[show](04-retrieve-commands.md#maki-show) -- inspect current variant roles.

---

## maki fix-dates

### NAME

maki-fix-dates -- fix asset dates from variant EXIF metadata and file modification times

### SYNOPSIS

```
maki [GLOBAL FLAGS] fix-dates [QUERY] [OPTIONS]
```

### DESCRIPTION

Scans assets and corrects their `created_at` date by examining the EXIF DateTimeOriginal metadata and file modification times of their variants. This fixes assets that were imported with the wrong date (e.g., import timestamp instead of capture date). Scope can be narrowed with a positional search query, `--asset`, or `--volume`.

For each asset, the command collects candidate dates from all variants:

1. **Stored EXIF date**: The `date_taken` field in the variant's `source_metadata` (stored since v1.3.1).
2. **Re-extracted EXIF**: For variants imported before `date_taken` was stored, re-reads the file on disk and extracts EXIF DateTimeOriginal. Requires the volume to be online.
3. **File modification time**: The filesystem mtime of the variant file on disk. Requires the volume to be online.

The oldest date found across all variants is used as the corrected `created_at`. A 1-second tolerance is applied when comparing to the current date (to handle rounding).

Without `--apply`, runs in **report-only mode** and shows what dates would change. With `--apply`, updates both YAML sidecar files and the SQLite catalog. When applying, also backfills `date_taken` into variant `source_metadata` so future runs work from metadata alone without needing the volume online.

**Offline volume handling**: Assets whose only file locations are on offline volumes cannot be fixed (no file access for EXIF re-extraction or mtime). These are counted separately as "skipped (volume offline)" and a warning is printed for each offline volume. Mount the volume and re-run to fix these assets.

### OPTIONS

**\<QUERY\>** (positional, optional)
: Search query to scope which assets are checked (same syntax as `maki search`).

**--volume \<LABEL\>**
: Limit to assets with locations on a specific volume.

**--asset \<ID\>**
: Fix only a specific asset. Supports prefix matching.

**--apply**
: Apply date corrections. Without this flag, only reports what would change.

`--json` outputs a `FixDatesResult` with `checked`, `fixed`, `already_correct`, `no_date`, `skipped_offline` counters and `offline_volumes` list.

`--log` prints per-asset status to stderr.

`--time` shows elapsed wall-clock time.

### EXAMPLES

Preview what dates would be corrected:

```bash
maki fix-dates
```

Preview with per-asset detail:

```bash
maki fix-dates --log
```

Apply date corrections:

```bash
maki fix-dates --apply --log
```

Fix dates for a specific volume:

```bash
maki fix-dates --volume "Photos 2024" --apply --log
```

Fix a single asset:

```bash
maki fix-dates --asset a1b2c3d4 --apply
```

### SEE ALSO

[fix-roles](#maki-fix-roles) -- fix variant roles in multi-variant assets.
[fix-recipes](#maki-fix-recipes) -- re-attach recipe files imported as standalone assets.
[refresh](#maki-refresh) -- re-read metadata from changed recipe files.
[import](02-ingest-commands.md#maki-import) -- import now uses EXIF date → file mtime → current time fallback chain.

---

## maki fix-recipes

### NAME

maki-fix-recipes -- re-attach recipe files that were imported as standalone assets

### SYNOPSIS

```
maki [GLOBAL FLAGS] fix-recipes [QUERY] [OPTIONS]
```

### DESCRIPTION

Finds assets that consist of a single variant with a recipe-type extension (xmp, cos, cot, cop, pp3, dop, on1) and `asset_type = other`, then tries to re-attach them as recipe records on a matching parent variant. Scope can be narrowed with a positional search query, `--asset`, or `--volume`.

This fixes a situation where recipe files were imported before their corresponding media files, or when a media format wasn't recognized at import time (e.g., NRW before extension support was added). In both cases, the recipe file ends up as a standalone asset instead of being attached to the media asset.

**Matching logic**: For each standalone recipe asset, the command extracts the filename stem and directory from the recipe's file location, then searches for a media variant with the same stem in the same directory on the same volume. Compound extensions are handled: if `DSC_001.NRW.xmp` doesn't match directly (stem = `DSC_001.NRW`), the last extension is stripped and `DSC_001` is tried as the stem.

When a parent is found and `--apply` is specified:

1. A `Recipe` record is created on the parent variant.
2. For XMP files, metadata (keywords, rating, description, color label) is extracted and applied to the parent asset.
3. The parent asset's denormalized columns are updated.
4. The standalone recipe asset is fully deleted (recipes, file locations, variants, asset row, and sidecar YAML).

Without `--apply`, runs in **report-only mode** and shows what would change.

### OPTIONS

**\<QUERY\>** (positional, optional)
: Search query to scope which assets are checked (same syntax as `maki search`).

**--volume \<LABEL\>**
: Limit to assets with locations on a specific volume.

**--asset \<ID\>**
: Fix only a specific asset. Supports prefix matching.

**--apply**
: Apply the changes. Without this flag, only reports what would change.

`--json` outputs a `FixRecipesResult` with `checked`, `reattached`, `no_parent`, `skipped` counters.

`--log` prints per-asset status to stderr.

`--time` shows elapsed wall-clock time.

### EXAMPLES

Preview what would be reattached:

```bash
maki fix-recipes
```

Preview with per-asset detail:

```bash
maki fix-recipes --log
```

Apply the fixes:

```bash
maki fix-recipes --apply --log
```

Fix a specific asset:

```bash
maki fix-recipes --asset a1b2c3d4 --apply
```

Fix recipes on a specific volume:

```bash
maki fix-recipes --volume "Photos" --apply --log --time
```

### SEE ALSO

[fix-roles](#maki-fix-roles) -- fix variant roles in multi-variant assets.
[fix-dates](#maki-fix-dates) -- fix asset dates from EXIF metadata.
[refresh](#maki-refresh) -- re-read metadata from changed recipe files.
[import](02-ingest-commands.md#maki-import) -- import with recipe attachment logic.

---

## maki create-sidecars

### NAME

maki-create-sidecars -- create XMP sidecar files for assets with metadata but no existing recipe

### SYNOPSIS

    maki [GLOBAL FLAGS] create-sidecars [QUERY] [--volume <LABEL>] [--asset <ID>] [--apply]

### DESCRIPTION

Scans assets for variants that have metadata (ratings, tags, labels, descriptions) but no XMP sidecar recipe, and creates `.xmp` files alongside the variant files on disk. Each generated sidecar includes `dc:subject` (flat tags), `lr:hierarchicalSubject` (hierarchical tags), `xmp:Rating`, `xmp:Label`, and `dc:description`.

This enables CaptureOne, Lightroom, and other XMP-aware tools to pick up MAKI metadata for files that were imported without XMP sidecars. Unlike `maki writeback` (which updates *existing* XMP files), this command *creates new* XMP files where none exist. Importing never creates sidecars; run this once before the first Capture One or Lightroom session on a freshly imported shoot, or set `[writeback] create_sidecars = true` to have the first edit create them automatically.

**File naming** follows `[writeback] sidecar_naming`: the default `stem` writes `DSC_1234.xmp` next to `DSC_1234.NEF` (the Capture One / Lightroom convention); `full` writes `DSC_1234.NEF.xmp` (darktable). Under `stem`, a RAW+JPEG pair in one asset gets a single shared sidecar.

**Skipped locations.** A variant that already has an `.xmp` recipe on that volume is skipped, as is a sidecar path already registered for the asset. A file that exists at the sidecar path but is not in the catalog (typically written by Capture One after the import) is never overwritten; it is counted separately and reported with a hint to run `maki import`. Only online volumes are considered.

Without `--apply`, runs in report-only mode showing what would be created.

### OPTIONS

**QUERY** (optional)
: Search query to select assets. Same syntax as `maki search`.

**--volume \<LABEL\>**
: Only create sidecars for variant locations on this volume.

**--asset \<ID\>**
: Only create sidecars for a specific asset.

**--apply**
: Create XMP files on disk and register them as recipes. Without this flag, only reports what would be created.

### OUTPUT

    Create-sidecars: 120 checked, 118 created, 340 skipped (no metadata), 2 existing on disk but not imported (run `maki import`)

`--log` prints one line per sidecar (`created`, `would create`, or `exists on disk but is not imported`). `--json` emits `dry_run`, `checked`, `created`, `exists_unregistered`, `skipped_no_metadata`, and the effective `sidecar_naming`.

### EXAMPLES

Preview what sidecars would be created:

```bash
maki create-sidecars
```

Create sidecars for all assets on the working drive:

```bash
maki create-sidecars --volume "Work SSD" --apply --log
```

Create sidecars for rated images only:

```bash
maki create-sidecars "rating:1+" --apply --log
```

Create sidecars for a specific asset:

```bash
maki create-sidecars --asset a1b2c3d4 --apply
```

### SEE ALSO

[relocate](#maki-relocate) -- `--create-sidecars` flag creates sidecars as part of a relocate operation.
[writeback](05-maintain-commands.md#maki-writeback) -- updates *existing* XMP files with MAKI metadata (does not create new ones).

---

## maki rebuild-catalog

### NAME

maki-rebuild-catalog -- rebuild the SQLite catalog from YAML sidecar files

### SYNOPSIS

```
maki [GLOBAL FLAGS] rebuild-catalog [--asset <ID>]
```

### DESCRIPTION

Rebuilds the SQLite catalog database from the YAML sidecar files. The sidecar files are the source of truth; the SQLite database is a derived cache.

**Full rebuild** (no flags): wipes all SQLite data rows and rebuilds from all sidecar files. Also restores collections, stacks, faces, people, and embeddings. For large catalogs (200k+ assets), this can take over an hour.

**Per-asset rebuild** (`--asset <ID>`): deletes and re-inserts a single asset's SQLite rows (variants, locations, recipes, embeddings, faces) from its sidecar. Takes seconds. Use this to fix sync mismatches on individual assets without a full rebuild.

### OPTIONS

**--asset \<ID\>**
: Rebuild only a specific asset by ID or prefix. Deletes all SQLite rows for the asset and re-inserts from the sidecar YAML, including embeddings and faces.

### EXAMPLES

Full rebuild:

```bash
maki rebuild-catalog
```

Rebuild a single asset:

```bash
maki rebuild-catalog --asset a1b2c3d4
```

Rebuild with timing:

```bash
maki rebuild-catalog --time
```

Watch the full rebuild progress sidecar by sidecar:

```bash
maki rebuild-catalog --log --time
```

With the global `--log` flag, the full rebuild prints one line per sidecar to stderr as it is inserted (`  <asset-id>  <name>`), which is the only way to see progress during a multi-hour rebuild. Without it, only the summary is printed when finished (or JSON with `--json`). `--log` has no effect on `--asset` rebuilds.

### SEE ALSO

[init](01-setup-commands.md#maki-init) -- initial catalog creation.
[stats](04-retrieve-commands.md#maki-stats) -- verify catalog statistics after rebuild.
[verify](#maki-verify) -- verify file integrity after rebuild.

---

## maki migrate

### NAME

maki-migrate -- run database schema migrations

### SYNOPSIS

```
maki [GLOBAL FLAGS] migrate
```

### DESCRIPTION

Runs all pending database schema migrations. Migrations are idempotent (safe to run repeatedly) and add new columns, indexes, and tables needed by newer versions of maki.

A `schema_version` table tracks the current schema version. Migrations never run implicitly: every command except `init` and `migrate` checks the stored version at startup with a single query and exits with an error (`catalog schema is outdated ... Run maki migrate to update.`) if the catalog is older than the binary expects. Run `maki migrate` once after upgrading MAKI; `maki init` and `maki rebuild-catalog` also apply all migrations.

Each schema version migrates in its own transaction and records its version number inside that transaction. If a step fails, `maki migrate` prints which one (for example `schema migration v12: backfill assets_tags_fts`), the catalog stays at the previous version, and the command can simply be re-run after the cause is fixed.

On a catalog that is already up to date the command changes nothing, so it is also safe to use in scripts and to verify that the schema is current.

**Rating repair**: The migration includes a `MicrosoftPhoto:Rating` normalization pass. Windows Photo Gallery and some other tools write a percentage-based rating scale (1/13/25/50/75/99) into `MicrosoftPhoto:Rating` instead of the standard `xmp:Rating` (1–5). The `normalize_rating()` function maps these values to the 1–5 scale. The migration fixes affected ratings in both the SQLite catalog and YAML sidecar files.

### EXAMPLES

Run migrations:

```bash
maki migrate
```

Verify with JSON:

```bash
maki migrate --json
```

### SEE ALSO

[rebuild-catalog](#maki-rebuild-catalog) -- full catalog rebuild from sidecar files.

---

Previous: [Retrieve Commands](04-retrieve-commands.md) -- `search`, `show`, `preview`, `export`, `contact-sheet`, `duplicates`, `stats`, `backup-status`, `serve`, `shell`.
