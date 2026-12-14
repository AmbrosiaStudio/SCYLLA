import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const stylesheet = readFileSync("src/styles.css", "utf8");

describe("platform visual system regression", () => {
  it.each([
    [".imessage-device", "#1687f8"],
    [".x-device", "#000"],
    [".wa-device", "#075e54"],
    [".tg-device", "#527da3"],
    [".ig-device", "#d62976"],
    [".ms-device", "#0866ff"],
    [".snap-device", "#fffc00"],
  ])("%s retains its own platform treatment", (selector, token) => {
    expect(stylesheet).toContain(selector);
    expect(stylesheet).toContain(token);
  });

  it("keeps device previews responsive at desktop and mobile breakpoints", () => {
    expect(stylesheet).toMatch(/@media\(max-width:900px\)[\s\S]*?\.imessage-device/);
    expect(stylesheet).toMatch(/@media\(max-width:700px\)[\s\S]*?\.imessage-device/);
    expect(stylesheet).toContain("width:min(390px,calc(100vw - 28px))");
    expect(stylesheet).toContain("max-height:none");
  });

  it("provides distinct iOS and Android system chrome", () => {
    expect(stylesheet).toContain(".platform-system-status");
    expect(stylesheet).toContain(".platform-system-navigation");
    expect(stylesheet).toContain('.platform-os-preview[data-os="ios"]');
    expect(stylesheet).toContain('.platform-os-preview[data-os="android"]');
    expect(stylesheet).toContain('.platform-os-preview[data-platform="whatsapp"][data-os="ios"]');
    expect(stylesheet).toContain('.platform-os-preview[data-platform="whatsapp"][data-os="android"]');
    expect(stylesheet).toContain('.platform-os-preview[data-platform="telegram"][data-os="ios"]');
    expect(stylesheet).toContain('.platform-os-preview[data-platform="telegram"][data-os="android"]');
    expect(stylesheet).toContain('.platform-os-preview[data-platform="snapchat"][data-os="ios"]');
    expect(stylesheet).toContain('.platform-os-preview[data-platform="snapchat"][data-os="android"]');
  });

  it("keeps the message composer pinned while the preview scrolls on short Windows windows", () => {
    expect(stylesheet).toContain(".editor-shell{height:100dvh;min-height:0;overflow:hidden}");
    expect(stylesheet).toContain("grid-template-rows:auto minmax(0,1fr) auto");
    expect(stylesheet).toContain(".message-composer{min-height:0;max-height:38dvh;overflow-y:auto");
    expect(stylesheet).toContain(".conversation-canvas,.platform-canvas");
  });

  it("supports direction-aware X message wrapping and styled editor controls", () => {
    expect(stylesheet).toContain("unicode-bidi:plaintext");
    expect(stylesheet).toContain(".x-dm-row .message-bubble");
    expect(stylesheet).toContain(".export-button.capture");
    expect(stylesheet).toContain(".select-field");
    expect(stylesheet).toContain(".conversation-management");
  });

  it("keeps keyboard and touch message actions visible", () => {
    expect(stylesheet).toContain(".message-actions{opacity:1}");
    expect(stylesheet).toContain(".message-actions button:focus-visible");
  });
});
