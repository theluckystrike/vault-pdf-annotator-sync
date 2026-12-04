# Vault PDF Annotator Sync

Vault PDF Annotator Sync is a local-first PDF highlight and annotation sync engine for your vault. It converts exported PDF highlights and notes into structured Markdown callouts with clickable page jump links, writes Obsidian Bases bibliography frontmatter rows, and merges new highlights without creating duplicates. Every conversion runs locally in memory with zero cloud uploads and zero telemetry.

<img src="https://raw.githubusercontent.com/theluckystrike/vault-pdf-annotator-sync/HEAD/docs/vault-pdf-annotator-sync.gif" alt="Vault PDF Annotator Sync converting PDF highlights into Markdown callout notes, Bases bibliography rows, and BibTeX exports" width="720">

## Features

### Structured Markdown callouts with clickable page jump links

<img src="https://raw.githubusercontent.com/theluckystrike/vault-pdf-annotator-sync/HEAD/docs/pdf-callout-sync.png" alt="Vault PDF Annotator Sync workbench converting yellow, green, and red PDF highlights into Markdown callouts with page jump anchors" width="720">

Reading research papers across a PDF viewer and a Markdown vault breaks your focus when quotes stay trapped inside PDF sidecars. Copying passages by hand loses page numbers, highlight colors, and margin notes.

Vault PDF Annotator Sync reads JSON annotation arrays or plain `[p. N] (color) "quote"` lines and formats each highlight into a clean Markdown callout block. Every callout includes a wikilink page anchor like `[[Papers/Smith2026.pdf#page=12|p. 12]]` plus an optional `obsidian://open` page jump URI so one click returns you to the exact page.

The Free MIT core supports single-PDF annotation sync, up to 150 highlights per run, default color mapping for yellow, red, and green highlights, duplicate-free incremental merges that keep your handwritten notes intact, live `pdf-annotations-index` code block tables, and one-click Markdown copy.

### Obsidian Bases bibliography frontmatter and live index tables

<img src="https://raw.githubusercontent.com/theluckystrike/vault-pdf-annotator-sync/HEAD/docs/pdf-bases-bibliography.png" alt="Vault PDF Annotator Sync generating Obsidian Bases bibliography rows with title, author, year, highlight count, and page coverage" width="720">

Once you annotate twenty or thirty papers, finding which source covered a specific topic turns into slow full-text search. Flat folders do not show author names, publication years, or highlight counts at a glance.

Every synced note receives standardized YAML frontmatter containing `type: pdf-annotations`, `title`, `author`, `year`, `pdf_path`, `highlight_count`, `pages_covered`, `synced_at`, and `tags`. That structure plugs straight into Obsidian Bases tables so you can sort papers by year, filter by author, or spot heavily annotated sources immediately.

You can also embed a `pdf-annotations-index` fenced code block in any project note to render a live bibliography summary table across your synced PDF notes.

### Pro batch-folder sync, custom color routing, and BibTeX export

<img src="https://raw.githubusercontent.com/theluckystrike/vault-pdf-annotator-sync/HEAD/docs/pdf-batch-export.png" alt="Vault PDF Annotator Sync running batch folder sync across 48 PDFs and exporting BibTeX and CSV bibliography files" width="720">

Syncing an entire literature folder one PDF at a time slows down thesis writing and team research reviews. Researchers who color-code quotes across five or six highlight colors also want each color routed to its own callout type.

NoteMods Pro unlocks batch-folder sync for up to 500 PDFs and 5,000 highlights in one pass. Pro also adds custom color-to-callout routing such as `blue=info`, `purple=abstract`, and `orange=important`, writes and refreshes a ready-to-use `PDF-Bibliography.base` view file in your vault, and exports clean BibTeX `.bib` and RFC-4180 `.csv` citation files directly into your notes folder.

## Install

Install from Obsidian Community plugins by opening Settings, choosing Community plugins, selecting Browse, searching for Vault PDF Annotator Sync, and enabling it.

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release. Copy those files into `<vault>/.obsidian/plugins/vault-pdf-annotator-sync/` and enable the plugin in Settings.

## Usage

Open the command palette and run `Open PDF annotation sync workbench`, or click the document icon in the left ribbon. When a `.pdf` file is open in your active tab, the workbench pre-fills its vault path automatically.

Paste either a JSON annotation array or plain highlight lines into the input box.

```text
[p. 4] (yellow) "Local-first tools keep notes readable as plain Markdown." // Core principle
[p. 12] (green) "Page jump links open the exact PDF page in one click."
```

Click `Sync note to vault` to create the structured callout note inside your configured output folder. If the note already exists, the engine checks each highlight's stable hash comment and appends only new highlights without touching your own headings or commentary.

Embed a live bibliography summary inside any Markdown note with a `pdf-annotations-index` code block.

```pdf-annotations-index
```

Pro users can run `Batch sync PDF annotation folder` to process every sidecar `.json` file in the configured PDF folder, run `Write Bases PDF bibliography index` to refresh the `.base` view, or click `Export BibTeX and CSV (Pro)` inside the workbench.

## Settings

Open Settings and select Vault PDF Annotator Sync to configure folders, page jump URIs, and callout mappings.

| Setting | Default | Description |
| --- | --- | --- |
| PDF source folder | `Papers` | Vault folder scanned for PDFs and sidecar JSON annotation exports |
| Notes output folder | `PDF Notes` | Destination folder where structured Markdown callout notes are saved |
| Bases bibliography file | `PDF-Bibliography.base` | Vault path for the Pro Obsidian Bases bibliography view |
| Custom color callouts | Empty | Pro comma-separated `color=callout` rules such as `blue=info, purple=abstract` |
| Include page jump URIs | On | Append `obsidian://open` page jump URIs beside wikilink page anchors |
| Default annotation tag | `pdf-annotations` | Frontmatter tag added to each synced annotation note |

## FAQ

### Will re-syncing a PDF overwrite my handwritten notes

No. Every highlight carries a hidden `<!-- pdf-hl:HASH -->` marker. When you sync again, the incremental merge skips existing hashes and appends only genuinely new highlights at the end of the file while preserving everything you wrote.

### Does the plugin upload my PDFs or highlights to any server

No. Parsing, hashing, Markdown formatting, Bases index generation, and BibTeX export all run locally inside Obsidian. The plugin never sends vault files over the network.

### Which annotation input formats are supported

You can paste JSON arrays with `page`, `quote` or `text`, `comment` or `note`, and `color` fields, wrapped `{ "annotations": [...] }` JSON objects, or plain `[p. N] (color) "quote" // comment` lines.

### How do I view my synced papers in Obsidian Bases

Run `Write Bases PDF bibliography index` in Pro or create a `.base` view filtering on `type == "pdf-annotations"`. Every synced note already includes `title`, `author`, `year`, `pdf_path`, `highlight_count`, `pages_covered`, and `synced_at` in frontmatter.

## NoteMods Pro

One sponsorship activates Pro in this plugin and across every NoteMods plugin. After 150 licenses sold, the $29 founding tier is closed. The current Tier 2 price is $29 once on [GitHub Sponsors one-time tier](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565), before the next tier moves to $49 and the final tier reaches $79. You can also choose the [$9 a month tier](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564).

| Plan | Price | Included |
| --- | --- | --- |
| Free | $0 | Single-PDF sync, 150 highlights, 3 color callouts, page jump URIs, incremental merges, and Bases frontmatter |
| NoteMods Pro | $29 once (Tier 2, next $49, final $79) or $9 a month | Batch-folder sync (500 PDFs, 5,000 highlights), custom color callouts, Bases `.base` view, BibTeX and CSV export, and all NoteMods plugins |

Explore the [NoteMods starter vault](https://notemods.com/starter-vault/) or follow the [quick install guide](https://notemods.com/install-now/) to try more local-first tools.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://github.com/sponsors/theluckystrike?frequency=one-time&metadata_source=vault-pdf-annotator-sync. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Vault PDF Annotator Sync makes no network requests. Sign in uses the GitHub device flow. Vault PDF Annotator Sync sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Vault PDF Annotator Sync sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request features in the GitHub issues tab at https://github.com/theluckystrike/vault-pdf-annotator-sync/issues. Documentation and guides live at https://notemods.com/docs/vault-pdf-annotator-sync/.
