# SCYLLA

SCYLLA is a Windows-first fiction and social conversation studio for creating clearly fictional chat, post, profile, and notification mockups.

## Principles
- Local-first: projects and assets stay on the user's device.
- No AI-generated designs, assets, or UI.
- Platform-inspired renderers with clear fictional/mockup labeling.
- Non-destructive editing, autosave, and reliable export.
- Respect platform trademarks, brand rules, and third-party licenses.

## Stack
- Tauri 2 + Rust
- React + TypeScript + Vite
- SQLite for project metadata
- Hand-authored CSS and Lucide icons

## Development
Prerequisites: Node.js LTS, Rust stable, and the Windows build prerequisites for Tauri 2.

```bash
npm install
npm run tauri dev
```

## Quality checks
```bash
npm run typecheck
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

The repository is under active development. Features are not considered complete until their tests and Windows packaging checks pass.
