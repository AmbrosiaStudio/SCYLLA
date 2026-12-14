import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const stylesheet = readFileSync(new URL("../../styles.css", import.meta.url), "utf8");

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

  it("keeps keyboard and touch message actions visible", () => {
    expect(stylesheet).toContain(".message-actions{opacity:1}");
    expect(stylesheet).toContain(".message-actions button:focus-visible");
  });
});
