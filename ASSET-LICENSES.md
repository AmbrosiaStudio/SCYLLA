# Asset and dependency licenses

This file tracks third-party components and visual assets shipped by SCYLLA. Update it whenever a dependency, font, icon set, template, or brand asset is added or removed.

## Runtime dependencies

| Package | Purpose | License | Source |
|---|---|---|---|
| Tauri 2 | Desktop runtime and Rust/JS bridge | MIT / Apache-2.0 | https://github.com/tauri-apps/tauri |
| React | UI rendering | MIT | https://github.com/facebook/react |
| Lucide React | Interface icons | ISC | https://github.com/lucide-icons/lucide |
| rusqlite | SQLite access | MIT | https://github.com/rusqlite/rusqlite |
| SQLite | Local database engine | Public domain | https://sqlite.org/copyright.html |

## Fonts and visual assets

- No external font is required by the current UI; it uses system font stacks.
- No third-party brand logo or downloaded platform asset is currently bundled.
- SCYLLA's own wordmark and interface styling are original hand-authored work.

## Review rule

Do not assume that an asset being publicly downloadable means it is licensed for redistribution. Verify the asset-specific license or brand terms before bundling it.
