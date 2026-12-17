import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import PlatformRenderer, { type RenderMessage } from "./PlatformRenderer";

afterEach(cleanup);

const baseMessage: RenderMessage = {
  id: "message-1",
  author: "Mira",
  body: "A fictional test message",
  direction: "incoming",
  createdAt: "2026-12-14T09:00:00.000Z",
};
const noopActions = {
  editingId: null,
  editingBody: "",
  setEditingId: vi.fn(),
  setEditingBody: vi.fn(),
  onSave: vi.fn(),
  onDelete: vi.fn(),
  onHistory: vi.fn(),
  saving: false,
};

const renderers = [
  ["imessage", ".imessage-device"],
  ["x", ".x-device"],
  ["whatsapp", ".wa-device"],
  ["telegram", ".tg-device"],
  ["instagram", ".ig-device"],
  ["kakaotalk_ios", ".kakao-device"],
  ["messenger", ".ms-device"],
  ["snapchat", ".snap-device"],
  ["tinder", ".td-device"],
  ["instagram_story", ".story-device"],
  ["notification", ".notification-device"],
] as const;

describe("platform-specific renderers", () => {
  it.each(renderers)("%s uses its own layout", (platform, selector) => {
    const { container } = render(
      <PlatformRenderer platform={platform} title="Mira" messages={[baseMessage]} loading={false} actions={noopActions}/>
    );
    expect(container.querySelector(selector)).not.toBeNull();
    expect(screen.getByText("A fictional test message")).toBeTruthy();
  });

  it("keeps iMessage and X structurally distinct", () => {
    const imessage = render(<PlatformRenderer platform="imessage" title="Mira" messages={[baseMessage]} loading={false} actions={noopActions}/>);
    expect(imessage.container.querySelector(".imessage-header")).not.toBeNull();
    expect(imessage.container.querySelector(".x-post")).toBeNull();
    imessage.unmount();

    const x = render(<PlatformRenderer platform="x" title="Mira" messages={[baseMessage]} loading={false} actions={noopActions}/>);
    expect(x.container.querySelector(".x-dm-header")).not.toBeNull();
    expect(x.container.querySelector(".x-dm-row")).not.toBeNull();
    expect(x.container.querySelector(".x-post-meta")).toBeNull();
    expect(x.container.querySelector(".imessage-header")).toBeNull();
    expect(screen.queryByText(/Messages are fictional/)).toBeNull();
  });

  it.each([
    ["x_ios", "x", "ios"], ["x_android", "x", "android"],
    ["whatsapp_ios", "whatsapp", "ios"], ["whatsapp_android", "whatsapp", "android"],
    ["telegram_ios", "telegram", "ios"], ["telegram_android", "telegram", "android"],
    ["instagram_ios", "instagram", "ios"], ["instagram_android", "instagram", "android"],
    ["messenger_ios", "messenger", "ios"], ["messenger_android", "messenger", "android"],
    ["snapchat_ios", "snapchat", "ios"], ["snapchat_android", "snapchat", "android"],
    ["imessage", "imessage", "ios"],
  ])("%s selects the right platform and OS shell", (value, platform, os) => {
    const { container } = render(<PlatformRenderer platform={value} title="Mira" messages={[baseMessage]} loading={false} actions={noopActions}/>);
    const shell = container.querySelector(".platform-os-preview");
    expect(shell?.getAttribute("data-platform")).toBe(platform);
    expect(shell?.getAttribute("data-os")).toBe(os);
    expect(container.querySelector(".platform-system-status")).not.toBeNull();
    expect(container.querySelector(".platform-system-navigation")).not.toBeNull();
  });

  it("keeps mockup disclosure outside the native WhatsApp chat surface", () => {
    render(<PlatformRenderer platform="whatsapp" title="Mira" messages={[]} loading={false} actions={noopActions}/>);
    expect(screen.getByText(/end-to-end encrypted/i)).toBeTruthy();
    expect(screen.queryByText(/FICTIONAL MOCKUP/)).toBeNull();
    expect(screen.queryByText(/stored only in this project/)).toBeNull();
  });

  it("keeps Persian and mixed-direction text aligned inside X DM bubbles", () => {
    const persian = { ...baseMessage, body: "سلام Amir، پیام آزمایشی SCYLLA" };
    const { container } = render(<PlatformRenderer platform="x_android" title="Mira" messages={[persian]} loading={false} actions={noopActions}/>);
    const bubble = screen.getByText(persian.body);
    expect(bubble.getAttribute("dir")).toBe("auto");
    expect(bubble.closest(".x-dm-message-content")).not.toBeNull();
    expect(container.querySelector(".x-dm-row")).not.toBeNull();
  });

  it("renders sticker assets separately from ordinary images", () => {
    const message = {
      ...baseMessage,
      media: [{ id: "sticker-1", url: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=", mimeType: "image/gif", fileName: "smile.gif", kind: "sticker" }],
    };
    const { container } = render(<PlatformRenderer platform="imessage" title="Mira" messages={[message]} loading={false} actions={noopActions}/>);
    expect(container.querySelector(".message-sticker")).not.toBeNull();
    expect(screen.getByText("Sticker · fictional asset")).toBeTruthy();
  });

  it("exposes edit, delete and history actions with accessible names", () => {
    render(<PlatformRenderer platform="imessage" title="Mira" messages={[baseMessage]} loading={false} actions={noopActions}/>);
    expect(screen.getByRole("button", { name: "Edit message" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete message" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View version history" })).toBeTruthy();
  });

  it("passes the selected message to the edit action", () => {
    const onSave = vi.fn();
    function InteractiveFixture() {
      const [editingId, setEditingId] = useState<string | null>(null);
      const [editingBody, setEditingBody] = useState("");
      return <PlatformRenderer platform="imessage" title="Mira" messages={[baseMessage]} loading={false} actions={{
        ...noopActions, editingId, editingBody, setEditingId, setEditingBody, onSave,
      }}/>;
    }
    render(<InteractiveFixture/>);
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    fireEvent.change(screen.getByDisplayValue(baseMessage.body), { target: { value: "Edited message" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(baseMessage);
  });
});
