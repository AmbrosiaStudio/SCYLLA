# SCYLLA delivery roadmap

This is an execution checklist, not a claim that the listed work is already implemented. A phase is complete only after its acceptance checks pass on CI and, where relevant, a Windows runner.

## Product and safety invariants
- [ ] Every platform workspace is visibly marked as a fictional mockup.
- [ ] No real account access, posting, messaging, or platform API impersonation.
- [ ] Use public/official design references; do not use AI-generated UI or assets.
- [ ] Respect third-party trademarks, assets, fonts, and redistribution terms.
- [ ] Local-first storage, explicit export, recoverable edits, and predictable file handling.

## Phase 0 — Foundation and data integrity
- [x] Tauri 2 + React + TypeScript + Rust + SQLite scaffold.
- [x] Baseline frontend build, typecheck, Rust formatting and tests in CI.
- [ ] Versioned schema migrations and backup/restore tests.
- [ ] Structured error handling and application logging.
- [ ] Database transaction and corruption-recovery tests.

## Phase 1 — Project and story workspace
- [ ] Project rename, duplicate, archive, delete with confirmation and recovery.
- [ ] Multiple conversations per project, ordering, rename and delete.
- [ ] Character library with profiles, handles, bios and local avatars.
- [ ] Conversation participants and sender-to-character relationships.
- [ ] Search, recent items, autosave state, project backup/restore.

## Phase 2 — Editing system
- [ ] Selectable canvas elements and inspector properties.
- [ ] Direct message editing, reorder, delete, reactions and delivery states.
- [ ] Undo/redo command history with bounded, persistent history.
- [ ] Version snapshots, restore points and crash recovery.
- [ ] Keyboard shortcuts, multi-select, context menus and accessible focus.

## Phase 3 — Platform renderers
- [ ] iMessage renderer with layout-specific typography, spacing, status/header and bubble variants.
- [ ] X profile, post, reply/thread, quote/repost and notification renderers.
- [ ] WhatsApp, Telegram, Instagram, Messenger, Snapchat and other renderers as independent layouts.
- [ ] Deterministic fixtures and screenshot regression tests per renderer.
- [ ] Fictional identity markers that remain visible in previews and exports.

## Phase 4 — Media and story elements
- [ ] Image attachments with crop/fit/position controls and local asset management.
- [ ] Audio/voice-note cards with waveform, duration and playback-state mockups.
- [ ] Stickers, emoji/reactions, stories, notes and notifications.
- [ ] Asset import validation, size limits, safe file names and cleanup.
- [ ] No external upload without explicit user action.

## Phase 5 — Export and quality
- [ ] Deterministic PNG/JPEG renderer with exact dimensions and scale.
- [ ] Export presets, transparent/solid backgrounds, crop and quality controls.
- [ ] Long conversation stitching and multi-post/thread export.
- [ ] Visual regression suite and cross-DPI checks.
- [ ] Accessibility, localization, keyboard-only and reduced-motion review.

## Phase 6 — Windows delivery
- [ ] MSI and NSIS/EXE builds on Windows CI.
- [ ] Install, launch, update, uninstall and data-retention smoke tests.
- [ ] Code-signing readiness and unsigned-build warning.
- [ ] Release notes, checksums, artifact retention and rollback instructions.

## Release gate
A release is not ready until all applicable checklist items are complete, CI is green, both installer formats are generated, and a clean Windows VM smoke test passes. Never report a phase complete based only on compilation.
