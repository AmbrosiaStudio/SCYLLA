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

## Windows test build (0.1.0)

The latest successful Windows workflow produces two x64 installers:
- MSI: managed Windows Installer package.
- NSIS EXE: standalone setup wizard.

Download the `SCYLLA-Windows-Installers` artifact from the [latest successful CI run](https://github.com/AmbrosiaStudio/SCYLLA/actions/workflows/ci.yml). Choose one installer format; do not install both over each other. The CI runner has verified install, launch, uninstall and preservation of the local SQLite database.

User data is stored under `%APPDATA%\\studio.ambrosia.scylla`. Uninstalling SCYLLA intentionally does not delete project data. Back up this folder manually before major upgrades until the built-in backup/restore workflow is completed.

**Important:** this test build is not Authenticode-signed. Windows SmartScreen or Defender may show an unknown-publisher warning. Verify the SHA-256 checksum in the workflow artifact before running an installer. Do not download installers from third-party mirrors.

See [0.1.0 release notes](docs/RELEASE-0.1.0.md) for implemented features and known limitations.

## Development
Prerequisites: Node.js LTS, Rust stable, and the Windows build prerequisites for Tauri 2.

```bash
npm install
npm run tauri dev
```

## Quality checks
```bash
npm run test
npm run typecheck
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

The repository is under active development. Features are not considered complete until their tests and Windows packaging checks pass.
