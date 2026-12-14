import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderPlatformExport } from "./platform-export";
import type { RenderMessage } from "./PlatformRenderer";

const gradient = { addColorStop: vi.fn() } as unknown as CanvasGradient;
const context = {
  fillStyle: "", strokeStyle: "", font: "", direction: "ltr", textAlign: "left", lineWidth: 1,
  createLinearGradient: vi.fn(() => gradient), scale: vi.fn(), fillRect: vi.fn(),
  beginPath: vi.fn(), roundRect: vi.fn(), fill: vi.fn(), stroke: vi.fn(),
  fillText: vi.fn(), measureText: vi.fn((value: string) => ({ width: value.length * 12 }) as TextMetrics),
} as unknown as CanvasRenderingContext2D;

const message: RenderMessage = {
  id: "visual-1", author: "Mira", body: "A distinct platform export preview", direction: "outgoing",
  createdAt: "2026-12-14T09:00:00.000Z",
};
let originalToBlob: PropertyDescriptor | undefined;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
  originalToBlob = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "toBlob");
  Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", {
    configurable: true,
    value: (callback: BlobCallback, type?: string) => callback(new Blob(["mock"], { type: type || "image/png" })),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  if (originalToBlob) Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", originalToBlob);
  else delete (HTMLCanvasElement.prototype as unknown as { toBlob?: unknown }).toBlob;
});

describe("platform-specific export regression", () => {
  it.each(["imessage", "x", "whatsapp", "telegram", "instagram", "messenger", "snapchat"])(
    "%s produces a high-resolution export with the fictional-content disclosure",
    async platform => {
      vi.clearAllMocks();
      const blob = await renderPlatformExport({
        platform, title: "Mira", messages: [message], format: "png", scale: 3, quality: 0.94,
      });
      expect(blob.type).toBe("image/png");
      expect(context.fillText).toHaveBeenCalledWith(
        "SCYLLA · Fictional mockup · Not affiliated with or sent through this platform",
        540, expect.any(Number),
      );
      expect(context.fillText).toHaveBeenCalledWith("Mira", expect.any(Number), expect.any(Number));
    },
  );

  it("uses an X DM conversation layout instead of public post cards", async () => {
    vi.clearAllMocks();
    await renderPlatformExport({ platform: "x", title: "Mira", messages: [message], format: "png", scale: 2, quality: 0.9 });
    expect(context.fillText).toHaveBeenCalledWith("@mira · Direct Messages", 128, 112);
    expect(context.fillText).toHaveBeenCalledWith(message.body, expect.any(Number), expect.any(Number));
    expect(context.roundRect).toHaveBeenCalled();
  });

  it.each(["ios", "android"] as const)("renders %s system chrome in the export", async os => {
    vi.clearAllMocks();
    await renderPlatformExport({ platform: "telegram", os, title: "Mira", messages: [message], format: "png", scale: 2, quality: 0.9 });
    expect(context.fillText).toHaveBeenCalledWith("9:41", 32, 24);
    expect(context.fillText).toHaveBeenCalledWith(os === "ios" ? "●●●  Wi-Fi  ▰" : "▴  Wi-Fi  ▰", 1050, 24);
  });

  it("uses platform-specific shapes and accents for chat exports", async () => {
    vi.clearAllMocks();
    await renderPlatformExport({ platform: "snapchat", title: "Mira", messages: [message], format: "png", scale: 2, quality: 0.9 });
    expect(context.fillRect).toHaveBeenCalled();
    expect(context.roundRect).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number), 9);
  });
});
