# Design principles and platform references

SCYLLA's UI is hand-authored. AI-generated mockups, AI-generated components, and AI-generated brand assets are not part of the design or implementation workflow.

## Product-wide interaction principles

The desktop workspace follows these established usability principles:

- **Visibility of system status:** saving, loading, export, errors, and destructive actions must have explicit feedback.
- **Match between system and the real world:** use the vocabulary and interaction patterns people already understand from editors and messaging apps.
- **User control and freedom:** provide undo, redo, cancel, back, and safe recovery paths.
- **Consistency and standards:** controls, keyboard behavior, spacing, and terminology remain consistent across the workspace.
- **Error prevention:** validate before committing, confirm destructive actions, and prevent accidental data loss.
- **Recognition over recall:** show available actions, current speaker, selected platform, and object properties in context.
- **Flexibility and efficiency:** keyboard shortcuts, direct manipulation, multi-select, and reusable characters/templates.
- **Aesthetic and minimalist design:** remove decoration that competes with the story; preserve hierarchy and breathing room.
- **Accessible interaction:** visible focus, keyboard access, sufficient contrast, meaningful labels, reduced-motion support, and scalable layouts.
- **Forgiveness:** undo/redo, autosave, version history, and recovery after interruption.

The visual system also applies Gestalt grouping (proximity, similarity, continuity), clear typographic hierarchy, consistent alignment, Fitts's Law for frequently used targets, Hick-Hyman Law for choice complexity, and progressive disclosure for advanced controls.

## Platform reference policy

We reproduce interaction and visual conventions as fictional editorial mockups, not as official apps or connected accounts. Every renderer must be independently reviewed against current public references before it is considered complete.

### Apple Messages / iMessage
- Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/
- Apple Design Resources: https://developer.apple.com/design/resources/
- Messages framework overview: https://developer.apple.com/documentation/messages
- Apple specifically advises that displayed conversations in promotional screenshots must not contain real people/accounts or phone numbers. SCYLLA therefore uses fictional names and generated local demo content only.

### X
- X Brand Toolkit: https://about.x.com/en/who-we-are/brand-toolkit
- X's toolkit includes logo assets, handle lockups, post templates, and usage/legal guidance. It states that actual posts used with its official post templates must remain unaltered. SCYLLA will not take real posts and modify them; its post renderer uses fictional user-authored content and a distinct mockup/fictional disclosure.

### Other services
For WhatsApp, Telegram, Instagram, Messenger, Snapchat, Tinder, and LINE:
- Use current public product screenshots and official public brand/press resources only as research references.
- Do not bundle logos, fonts, illustrations, or templates unless their license or brand terms explicitly allow redistribution.
- Do not scrape private assets, reverse engineer proprietary source code, or present SCYLLA as endorsed by any platform.
- Keep platform-specific renderers visually distinct; do not merely recolor one generic chat component.

## Asset and licensing rules

- Prefer hand-authored CSS/SVG and permissively licensed open-source components.
- Record each third-party asset, package, font, license, source URL, and version in `ASSET-LICENSES.md`.
- Do not ship an asset until its license and redistribution terms are reviewed.
- Do not fetch fonts or UI assets at runtime. Bundle only fonts/assets with redistribution rights.
- The app must remain usable offline after installation.

## Acceptance checklist for each renderer

1. Current reference screenshots have been reviewed.
2. Layout, type scale, spacing, iconography, colors, and interaction states are documented.
3. Content is fictional and visibly identified as a mockup.
4. No unlicensed logos, fonts, or brand files are included.
5. Rendering is deterministic at supported export sizes.
6. Preview and exported output match.
7. Keyboard navigation, contrast, and reduced motion are tested.
8. Visual regression cases cover empty, normal, long-text, media, and edge states.
