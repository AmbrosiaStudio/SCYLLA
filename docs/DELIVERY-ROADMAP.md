# SCYLLA delivery roadmap

This is an execution checklist, not a claim that the listed work is already implemented. A phase is complete only after its acceptance checks pass on CI and, where relevant, a Windows runner.

## Product and safety invariants
- [x] Every preview renderer visibly identifies fictional content.
- [x] No real account access, posting, messaging, or platform API impersonation.
- [x] Use public/official design references; do not use AI-generated UI or assets.
- [x] Respect third-party trademarks, assets, fonts, and redistribution terms.
- [x] Local-first storage and explicit export.

## Phase 0 — Foundation and data integrity
- [x] Tauri 2 + React + TypeScript + Rust + SQLite scaffold.
- [x] Baseline frontend build, typecheck, Rust formatting and tests in CI.
- [ ] Versioned schema migrations and backup/restore tests.
- [ ] Structured error handling and application logging.
- [ ] Database transaction and corruption-recovery tests.

## Phase 1 — Project and story workspace
- [x] Multiple conversations per project.
- [x] Character library with profiles, handles and bios.
- [ ] Rename, duplicate, archive, delete, ordering and participants.
- [ ] Search, recent items, autosave state and project backup/restore.

## Phase 2 — Editing system
- [x] Direct message editing and deletion.
- [x] Persistent undo/redo across restarts and Ctrl+Z/Ctrl+Y shortcuts.
- [x] Database revision records for message edits/deletions.
- [x] Visible message revision log with previous message content.
- [ ] Selectable canvas elements, reorder, reactions and delivery states.
- [ ] Keyboard navigation, multi-select, context menus and full accessibility review.

## Phase 3 — Platform renderers
- [x] Dedicated iMessage conversation renderer.
- [x] Dedicated X post-feed renderer.
- [x] Separate visual variants for WhatsApp, Telegram, Instagram, Messenger, Snapchat and Tinder.
- [x] Fictional identity disclosures remain visible in previews.
- [ ] Screenshot regression tests for every renderer and platform design review.

## Phase 4 — Media and story elements
- [x] Local image and audio asset storage with a 20 MB per-file limit.
- [x] Explicit sticker attachment type with image-only validation and separate preview treatment.
- [x] Attachments linked to messages and previewed in the editor.
- [x] GIF/WebP/PNG/JPEG and common audio formats.
- [x] Instagram Story and fictional lock-screen notification renderers.\n- [ ] Crop/fit/position controls, reusable sticker packs and notes.
- [ ] Asset cleanup and import/export backup tests.

## Phase 5 — Export and quality
- [x] Deterministic canvas-based PNG/JPEG export at 2× scale, including image/sticker attachments and audio placeholders.
- [x] Long-conversation vertical export with platform-specific color/layout profiles.
- [x] Dedicated 9:16 Story and lock-screen notification export layouts.
- [ ] Export presets, custom dimensions, transparency, crop and quality UI.
- [ ] Visual regression suite, cross-DPI and accessibility checks.

## Phase 6 — Windows delivery
- [x] Windows CI packaging job for MSI and NSIS/EXE artifacts.
- [x] Verify MSI/EXE artifacts exist and generate SHA-256 checksums in CI.
- [x] Install, launch, uninstall and data-retention smoke tests on a clean GitHub-hosted Windows runner.
- [ ] Authenticode signing and in-place update/upgrade tests.
- [x] Version 0.1.0 test release notes and installation/rollback guidance.
- [ ] Full screenshot regression and human visual acceptance on multiple Windows DPI settings.

## Release gate
A release is not ready until all applicable checklist items are complete, CI is green, both installer formats are generated, and a clean Windows VM smoke test passes. Compilation alone is not a release test.
