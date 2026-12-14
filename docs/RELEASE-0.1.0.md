# SCYLLA 0.1.0 — Windows test build

**Target:** Windows x64  
**Formats:** MSI and NSIS setup EXE  
**Build:** [Latest successful CI run](https://github.com/AmbrosiaStudio/SCYLLA/actions/workflows/ci.yml)  
**Source:** `main` branch; use the tested commit SHA shown in the linked workflow run.

## Included

- Local-first Tauri 2 desktop application with SQLite storage.
- Projects with multiple conversations and a project-level character library.
- Direct message editing/deletion, message revision records, persistent undo/redo and keyboard shortcuts.
- Dedicated iMessage and X layouts, plus distinct WhatsApp, Telegram, Instagram DM, Messenger, Snapchat and Tinder-style previews.
- Instagram Story and fictional lock-screen notification mockups.
- Local image, GIF, audio and sticker attachments with file type/signature checks and a 20 MB per-file limit.
- PNG/JPG export at 2× scale, including images/stickers and audio placeholders.
- Dedicated 9:16 Story and lock-screen notification export layouts.
- Fictional/mockup disclosures in platform previews.

## Installation

1. Download the `SCYLLA-Windows-Installers` artifact from the linked workflow run.
2. Extract the ZIP.
3. Run **either** `SCYLLA_0.1.0_x64_en-US.msi` **or** `SCYLLA_0.1.0_x64-setup.exe`.
4. Launch SCYLLA from the Start menu.

Do not install both formats at the same time. To roll back, uninstall SCYLLA from Windows Apps / Programs, then install the previous build. The local project database is preserved during uninstall; keep a manual copy of `%APPDATA%\\studio.ambrosia.scylla` before upgrades.

## Verification

The successful CI run completed:
- Frontend component tests.
- TypeScript typecheck.
- Vite production build.
- Rust formatting and unit tests.
- Windows x64 MSI and NSIS packaging.
- MSI and NSIS install, launch and uninstall smoke tests.
- Local SQLite database creation and preservation after uninstall.
- SHA-256 checksum generation for both installers (included in the artifact).

## Known limitations

This is a **test candidate**, not a signed production release:
- Installers are not Authenticode-signed; Windows may show an unknown-publisher warning.
- No automatic in-place updater yet.
- Project rename/duplicate/archive, backup/restore, and versioned schema migrations remain future work.
- Crop/fit/position controls, reusable sticker packs and custom export presets are not included.
- Screenshot-based visual regression and manual review at multiple DPI settings remain outstanding.
- Renderer layouts are platform-inspired fictional mockups, not official apps and not connected to their services.

Use fictional names, avatars and content. Do not use SCYLLA to misrepresent real people, accounts, or actual communications.
