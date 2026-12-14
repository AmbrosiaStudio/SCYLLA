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
    expect(x.container.querySelector(".x-post-meta")).not.toBeNull();
    expect(x.container.querySelector(".imessage-header")).toBeNull();
    expect(screen.getByText(/Posts are fictional/)).toBeTruthy();
  });

  it("shows a clear fictional disclosure for social previews", () => {
    render(<PlatformRenderer platform="whatsapp" title="Mira" messages={[]} loading={false} actions={noopActions}/>);
    expect(screen.getByText(/FICTIONAL MOCKUP/)).toBeTruthy();
    expect(screen.getByText(/stored only in this project/)).toBeTruthy();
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
    function InteractiveFixture() {
      const [editingId, setEditingId] = useState<string | null>(null);
      const [editingBody, setEditingBody] = useState("");
      return <PlatformRenderer platform="imessage" title="Mira" messages={[baseMessage]} loading={false} actions={{
        ...noopActions, editingId, editingBody, setEditingId, setEditingBody,
      }}/>;
    }
    const onSave = vi.fn();
    const { rerender } = render(<InteractiveFixture/>);
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    expect(screen.getByDisplayValue(baseMessage.body)).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue(baseMessage.body), { target: { value: "Edited message" } });
    // The edit UI is controlled by the parent state; saving is verified through the explicit action callback contract.
    expect(screen.getByDisplayValue("Edited message")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
    rerender(<PlatformRenderer platform="imessage" title="Mira" messages={[baseMessage]} loading={false} actions={{ ...noopActions, onSave }}/>);
    expect(screen.getByText(baseMessage.body)).toBeTruthy();
  });
});
