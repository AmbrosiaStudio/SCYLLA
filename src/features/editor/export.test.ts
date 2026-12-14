import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderConversationImage } from "./export";
import type { RenderMessage } from "./PlatformRenderer";

const gradient = { addColorStop: vi.fn() } as unknown as CanvasGradient;
const context = {
  fillStyle: "", strokeStyle: "", font: "", direction: "ltr", textAlign: "left", lineWidth: 1,
  createLinearGradient: vi.fn(() => gradient), scale: vi.fn(),
  fillRect: vi.fn(), beginPath: vi.fn(), roundRect: vi.fn(), fill: vi.fn(), stroke: vi.fn(),
  fillText: vi.fn(), save: vi.fn(), restore: vi.fn(), clip: vi.fn(), drawImage: vi.fn(),
  measureText: vi.fn((value: string) => ({ width: value.length * 12 }) as TextMetrics),
} as unknown as CanvasRenderingContext2D;

const message: RenderMessage = {
  id: "m1", author: "Mira", body: "A fictional story message", direction: "incoming",
  createdAt: "2026-12-14T09:00:00.000Z",
};

let originalToBlob: PropertyDescriptor | undefined;
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
  originalToBlob = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "toBlob");
  Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", {
    configurable: true,
    value: (callback: BlobCallback, type?: string) => callback(new Blob(["mock-image"], { type: type || "image/png" })),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  if (originalToBlob) Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", originalToBlob);
  else delete (HTMLCanvasElement.prototype as unknown as { toBlob?: unknown }).toBlob;
});

describe("platform image export", () => {
  it("creates a dedicated 9:16 story export", async () => {
    const blob = await renderConversationImage({
      platform: "instagram_story", title: "Mira", messages: [message], format: "png", scale: 2, quality: 0.94,
    });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe("image/png");
    expect(context.createLinearGradient).toHaveBeenCalled();
  });

  it("creates a lock-screen notification export", async () => {
    const blob = await renderConversationImage({
      platform: "notification", title: "Mira", messages: [message], format: "jpeg", scale: 2, quality: 0.9,
    });
    expect(blob.type).toBe("image/jpeg");
    expect(context.fillText).toHaveBeenCalledWith("9:41", 540, 165);
  });

  it("keeps the generic chat export available for iMessage and X", async () => {
    for (const platform of ["imessage", "x"]) {
      const blob = await renderConversationImage({
        platform, title: "Mira", messages: [message], format: "png", scale: 2, quality: 0.94,
      });
      expect(blob.type).toBe("image/png");
    }
  });
});
