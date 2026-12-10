# CLI Conventions

This page documents the global flags, output behavior, exit codes, and scripting patterns that apply across all maki commands.


## Global Flags

Five flags are available on every command. They can appear before or after the subcommand name.

### `--json`

Switches output to machine-readable JSON on stdout. Human-readable status messages are sent to stderr so they do not interfere with JSON parsing.

```bash
maki search "rating:5" --json
maki import /path/to/files --json
maki stats --json
```

All data types (`SearchRow`, `AssetDetails`, `ImportResult`, `VerifyResult`, `SyncResult`, `CleanupResult`, `RelocateResult`, `DuplicateEntry`, etc.) implement `serde::Serialize` and produce well-formed JSON.

### `-l` / `--log`

Enables per-file progress logging to stderr. Applies to all multi-file commands: import, verify, sync, sync-metadata, refresh, cleanup, generate-previews, relocate, writeback, dedup, export, delete, fix-roles, fix-dates, fix-recipes, auto-group, describe, and `maki serve` (logs HTTP requests).

Each file prints a status line to stderr in the format `filename -- status (duration)`.

```bash
maki import /Volumes/Photos/2026 --log
maki verify --volume "Archive" --log
maki serve --log
```

### `-v` / `--verbose`

Shows operational decisions and program flow to stderr. Useful for understanding what a command is doing without the low-level detail of `--debug`. Examples of verbose output:

- **import**: number of resolved files, detected volume, exclude patterns, auto-tags
- **describe**: VLM endpoint, model, mode, concurrency, candidate count
- **search**: parsed query, result count
- **preview generation**: source format, generation method (image/RAW/video/info card), max edge size

`--debug` implies `--verbose` — you never need to pass both.

```bash
maki import /Volumes/Photos/2026 --verbose
maki describe "rating:5" --verbose
maki search "tag:landscape" --verbose
```

### `-d` / `--debug`

Shows stderr output from external tools (ffmpeg, dcraw, dcraw_emu) and implies `--verbose`. Useful for diagnosing preview generation issues. Prints both the command line and the tool's stderr via `eprintln`.

```bash
maki generate-previews --force --debug
maki import /path/to/raw-files --debug
```

### `-t` / `--time`

Prints total elapsed wall-clock time after command execution.

```bash
maki import /Volumes/Photos/2026 --time
# ...
# Elapsed: 12.34s
```

Flags can be combined freely:

```bash
maki import /path --json --log --time
```


## Catalog Discovery

MAKI locates the active catalog by searching for a `maki.toml` file:

1. Check the current working directory.
2. Walk up through parent directories until one containing `maki.toml` is found.
3. If the filesystem root is reached without finding one, exit with an error.

```bash
cd ~/Photos
maki stats            # works -- maki.toml is here

cd ~/Photos/metadata
maki stats            # works -- finds maki.toml in parent

cd /tmp
maki stats            # fails -- no maki.toml above /tmp
```

Error message when no catalog is found:

```
Error: no maki catalog found. Run `maki init` to create one.
```


## Asset ID Matching

Most commands that accept an asset ID (e.g. `show`, `edit`, `relocate`, `generate-previews --asset`) support **unique prefix matching**. You do not need to type the full UUID -- any unambiguous prefix is enough.

```bash
# Full UUID
maki show a1b2c3d4-e5f6-7890-abcd-ef1234567890

# Unique prefix (works if only one asset ID starts with "a1b2c")
maki show a1b2c

# Ambiguous prefix (multiple matches) -- maki reports an error
maki show a1
```

This applies to both command arguments and filter values where asset IDs are expected.


## Exit Codes

| Code | Meaning |
|------|---------|
| **0** | Success. Command completed without errors. |
| **1** | General failure: I/O or database errors, `verify` found hash mismatches, `doctor` found issues that were not repaired, or any other command error. |
| **2** | Usage error: invalid arguments, missing subcommand, unknown flag (clap prints usage help to stderr). |
| **3** | Not found: a referenced asset, volume, stack, collection or person does not exist (`no asset found matching '…'`). |
| **4** | Volume offline: the operation needs a volume whose mount point is not present. |

Batch commands that continue past a failing asset (`relocate --target`) still report it: the exit code is 3 or 4 when every failure is of that kind, 1 when they differ.

`doctor` exits 0 when the catalog is consistent and after a `--repair` that fixed everything it found; `--json` output keeps the same exit status, so scripts can check either.


## Output Conventions

maki separates machine output from human messages:

| Stream | Content |
|--------|---------|
| **stdout** | Command results: search results, asset details, JSON output, format-template output |
| **stderr** | Progress messages, per-file logs (`--log`), debug output (`--debug`), timing (`--time`), warnings, and errors |

This separation means you can safely pipe or redirect stdout without capturing status noise:

```bash
maki search -q "tag:landscape" > asset-ids.txt
maki stats --json | jq '.overview.total_size'
```

### Search result count

`maki search` prints a trailing result count line after the results by default (e.g. `42 result(s)`). This line is suppressed when an explicit `--format` is given (including `-q`, which is shorthand for `--format=ids`), keeping output clean for scripting.


## Scripting Patterns

### Get just IDs for piping

```bash
maki search -q "tag:landscape"
```

`-q` is shorthand for `--format=ids` and prints one UUID per line with no header.

### JSON processing with jq

```bash
maki search "rating:5" --json | jq '.[].id'
maki show abc123 --json | jq '.variants[].original_filename'
maki stats --json | jq '{assets: .overview.assets, size: .overview.total_size}'
```

### Pipe search results into a collection

```bash
maki search -q "rating:5 tag:travel" | xargs maki col add "Travel Best"
```

### Batch operations via shell loop

```bash
for id in $(maki search -q "type:video"); do
  maki edit "$id" --label Blue
done
```

### Dry-run before applying

Several commands default to report-only mode and require `--apply` to make changes:

```bash
# Preview what would be imported
maki import --dry-run /path/to/files

# See what auto-group would merge (no --apply = dry-run)
maki auto-group "tag:landscape"
maki auto-group "tag:landscape" --apply    # actually merge

# See what sync would update (no --apply = report-only)
maki sync /Volumes/Photos
maki sync /Volumes/Photos --apply          # actually update

# See what cleanup would remove (no --apply = report-only)
maki cleanup
maki cleanup --apply                       # actually remove stale records
```

### Combining flags for verbose dry-runs

```bash
maki import --dry-run /path/to/files --log --time --json
maki sync /Volumes/Photos --log --json
```


## Safe Defaults

Commands that modify or delete data use conservative defaults:

| Command | Default behavior | Flag to commit changes |
|---------|-----------------|----------------------|
| `delete` | Report-only (no changes) | `--apply` |
| `auto-group`, `auto-tag`, `auto-stack` | Report-only (no changes) | `--apply` |
| `describe` | Report-only (`--dry-run` previews without contacting the VLM) | `--apply` |
| `tag rename`, `tag split`, `tag delete`, `tag fix-unicode`, `tag expand-ancestors` | Report-only (no changes) | `--apply` |
| `sync`, `cleanup`, `dedup` | Report-only (no changes) | `--apply` |
| `fix-roles`, `fix-dates`, `fix-recipes`, `create-sidecars` | Report-only (no changes) | `--apply` |
| `volume remove`, `volume combine`, `volume split` | Report-only (no changes) | `--apply` |
| `stack from-tag` | Report-only (no changes) | `--apply` |
| `faces detect`, `faces cluster`, `faces clean` | Report-only (no changes) | `--apply` |
| `import` | Imports immediately | `--dry-run` to preview |
| `relocate` | Copies immediately | `--dry-run` to preview |
| `export`, `contact-sheet` | Writes immediately | `--dry-run` to preview |
| `refresh`, `sync-metadata`, `writeback` | Writes immediately | `--dry-run` to preview |
| `undo` | Reverts immediately | `--dry-run` to preview |
| `audio analyze` | Analyzes immediately | `--dry-run` to preview |
| `trash empty` | Deletes immediately | `--dry-run` to preview |

The pattern is consistent: commands that scan and potentially alter many records default to showing you what they *would* do. You opt in to changes with `--apply`. Commands that operate on explicitly named files (import, relocate) run immediately but offer `--dry-run` for previewing.


## Command Categories

Quick reference of all maki commands, organized by workflow stage:

| Category | Commands | Purpose |
|----------|----------|---------|
| **Setup** | `init`, `volume` (`add`, `list`, `combine`, `split`, `rename`, `remove`, `set-purpose`) | Create catalog, register and manage storage volumes |
| **Ingest & Edit** | `import`, `watch`, `delete`, `tag` (`rename`, `split`, `delete`, `clear`, `scan`, `expand-ancestors`, `fix-unicode`, `export-vocabulary`), `edit`, `group`, `split`, `auto-group`, `audio analyze`, `describe` *(Pro)*, `auto-tag` *(Pro)*, `auto-stack` *(Pro)*, `embed` *(Pro)*, `faces` *(Pro)* (`detect`, `download`, `status`, `cluster`, `clean`, `similarity`, `dump-aligned`, `people`, `name`, `merge`, `delete-person`, `unassign`, `export`), `ai export-vocabulary` *(Pro)* | Bring files in, apply metadata, merge variants, AI enrichment |
| **Organize** | `collection` (`col`: `create`, `list`, `show`, `add`, `remove`, `delete`), `saved-search` (`ss`: `save`, `list`, `run`, `delete`), `stack` (`st`: `create`, `add`, `remove`, `pick`, `dissolve`, `list`, `show`, `from-tag`) | Curate static and smart albums, scene stacks |
| **Retrieve** | `search`, `show`, `preview`, `export`, `contact-sheet`, `duplicates`, `stats`, `status`, `backup-status`, `doc`, `licenses` | Find assets, inspect details, export files, catalog health at a glance |
| **Maintain** | `undo`, `history`, `doctor`, `verify`, `sync`, `refresh`, `sync-metadata` *(Pro)*, `writeback` *(Pro)*, `cleanup`, `dedup`, `trash` (`list`, `restore`, `empty`), `relocate`, `update-location`, `generate-previews`, `fix-roles`, `fix-dates`, `fix-recipes`, `create-sidecars`, `rebuild-catalog`, `migrate` | Reversibility, integrity checks, disk reconciliation, housekeeping |
| **Interactive** | `serve`, `shell` | Web UI, interactive shell with variables and tab completion |

Commands with aliases are shown with the alias in parentheses. For example, `maki col add` is equivalent to `maki collection add`, and `maki ss run` is equivalent to `maki saved-search run`.

---

Next: [Setup Commands](01-setup-commands.md) -- `init`, `volume add`, `volume list`, `volume combine`, `volume split`, `volume rename`, `volume remove`, `volume set-purpose`.
