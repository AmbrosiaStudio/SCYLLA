import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  ArrowLeft, ChevronDown, ImagePlus, MoreHorizontal, Paperclip, Send,
  Smile, Plus, X, MessageSquare, Undo2, Redo2, Download, Camera,
  Smartphone, MessageSquareText, UserRound, Pencil, Trash2, Check, XCircle, Twitter,
} from "lucide-react";
import PlatformRenderer from "./PlatformRenderer";
import { downloadBlob, renderConversationImage } from "./export";

type Project = { id: string; name: string; platform: string; createdAt: string; updatedAt: string };
type Message = { id: string; projectId: string; author: string; body: string; direction: "incoming" | "outgoing"; createdAt: string };
type Conversation = { id: string; projectId: string; title: string; platform: string; createdAt: string; updatedAt: string };
type Character = { id: string; projectId: string; displayName: string; handle: string | null; bio: string | null; avatarPath: string | null; createdAt: string; updatedAt: string };
type MediaAsset = { id: string; kind: string; projectId: string; conversationId: string; messageId: string; fileName: string; mimeType: string; sizeBytes: number; createdAt: string };
type MessageMedia = { id: string; url: string; mimeType: string; fileName: string; kind: string };
type PendingFile = { file: File; kind: "attachment" | "sticker" };
type HistoryStatus = { canUndo: boolean; canRedo: boolean; cursor: number; latestSequence: number };
type MessageRevision = { id: string; messageId: string; body: string; author: string; direction: string; operation: string; createdAt: string };
type Props = { project: Project; onBack: () => void; onNavigate?: (view: "messages" | "profile" | "universe") => void };
const platforms = [
  { value: "imessage", label: "iMessage · iOS" },
  { value: "x_ios", label: "X · iOS" }, { value: "x_android", label: "X · Android" },
  { value: "whatsapp_ios", label: "WhatsApp · iOS" }, { value: "whatsapp_android", label: "WhatsApp · Android" },
  { value: "telegram_ios", label: "Telegram · iOS" }, { value: "telegram_android", label: "Telegram · Android" },
  { value: "instagram_ios", label: "Instagram · iOS" }, { value: "instagram_android", label: "Instagram · Android" },
  { value: "kakaotalk_ios", label: "KakaoTalk · iOS" }, { value: "kakaotalk_android", label: "KakaoTalk · Android" },
  { value: "messenger_ios", label: "Messenger · iOS" }, { value: "messenger_android", label: "Messenger · Android" },
  { value: "snapchat_ios", label: "Snapchat · iOS" }, { value: "snapchat_android", label: "Snapchat · Android" },
  { value: "tinder", label: "Tinder · iOS-style" }, { value: "instagram_story", label: "Instagram Story · iOS-style" }, { value: "notification", label: "Notification · iOS-style" },
];
function platformDisplayName(value: string) {
  return platforms.find((item) => item.value === value)?.label
    ?? platforms.find((item) => item.value === value + "_ios")?.label
    ?? value;
}
function platformSelectValue(value: string) {
  if (platforms.some((item) => item.value === value)) return value;
  const legacyIOS = value + "_ios";
  return platforms.some((item) => item.value === legacyIOS) ? legacyIOS : value;
}

export default function Editor({ project, onBack, onNavigate }: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [mediaByMessage, setMediaByMessage] = useState<Record<string, MessageMedia[]>>({});
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const stickerInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaUrlsRef = useRef<string[]>([]);
  const [draft, setDraft] = useState("");
  const [direction, setDirection] = useState<"incoming" | "outgoing">("outgoing");
  const [author, setAuthor] = useState("You");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [showConversationForm, setShowConversationForm] = useState(false);
  const [conversationTitle, setConversationTitle] = useState("");
  const [conversationPlatform, setConversationPlatform] = useState("imessage");
  const [showCharacterForm, setShowCharacterForm] = useState(false);
  const [characterName, setCharacterName] = useState("");
  const [characterHandle, setCharacterHandle] = useState("");
  const [characterBio, setCharacterBio] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("All changes are saved locally.");
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [revisionMessageId, setRevisionMessageId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<MessageRevision[]>([]);
  const [renamingConversation, setRenamingConversation] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);

  function commitMessages(update: (current: Message[]) => Message[]) {
    setMessages(update);
  }

  const loadHistoryStatus = useCallback(async (conversationId: string) => {
    const status = await invoke<HistoryStatus>("history_status", { conversationId });
    setCanUndo(status.canUndo);
    setCanRedo(status.canRedo);
  }, []);

  async function showRevisions(message: { id: string }) {
    try {
      const rows = await invoke<MessageRevision[]>("list_message_revisions", { messageId: message.id });
      setRevisionMessageId(message.id);
      setRevisions(rows);
    } catch (cause) { setError(String(cause)); }
  }

  async function undo() {
    if (!activeConversation || !canUndo || saving) return;
    try {
      const status = await invoke<HistoryStatus>("undo_message_action", { conversationId: activeConversation.id });
      setCanUndo(status.canUndo); setCanRedo(status.canRedo);
      await Promise.all([loadMessages(activeConversation.id), loadMedia(activeConversation.id)]);
      setNotice("Last change undone. This history is saved with the project.");
    } catch (cause) { setError(String(cause)); }
  }

  async function redo() {
    if (!activeConversation || !canRedo || saving) return;
    try {
      const status = await invoke<HistoryStatus>("redo_message_action", { conversationId: activeConversation.id });
      setCanUndo(status.canUndo); setCanRedo(status.canRedo);
      await Promise.all([loadMessages(activeConversation.id), loadMedia(activeConversation.id)]);
      setNotice("Last change restored from project history.");
    } catch (cause) { setError(String(cause)); }
  }

  async function exportImage(format: "png" | "jpeg") {
    if (!activeConversation || exporting) return;
    setExporting(true);
    setError("");
    try {
      const blob = await renderConversationImage({
        platform: activeConversation.platform, title: activeConversation.title,
        messages, format, scale: 2, quality: 0.94,
      });
      const safeName = (activeConversation.title || "conversation").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "conversation";
      downloadBlob(blob, `${safeName}-scylla.${format === "png" ? "png" : "jpg"}`);
      setNotice(`${format.toUpperCase()} export created.`);
    } catch (cause) { setError(String(cause)); }
    finally { setExporting(false); }
  }

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select, [contenteditable=true]")) return;
      if (event.key.toLowerCase() === "z" && !event.shiftKey) { event.preventDefault(); undo(); }
      else if (event.key.toLowerCase() === "y" || (event.key.toLowerCase() === "z" && event.shiftKey)) { event.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMedia = useCallback(async (conversationId: string) => {
    const assets = await invoke<MediaAsset[]>("list_media", { conversationId });
    const next: Record<string, MessageMedia[]> = {};
    const urls: string[] = [];
    for (const asset of assets) {
      const encoded = await invoke<string>("read_media", { assetId: asset.id });
      const binary = atob(encoded);
      const decoded = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) decoded[index] = binary.charCodeAt(index);
      const blob = new Blob([decoded.buffer as ArrayBuffer], { type: asset.mimeType });
      const url = URL.createObjectURL(blob);
      urls.push(url);
      (next[asset.messageId] ??= []).push({ id: asset.id, url, mimeType: asset.mimeType, fileName: asset.fileName, kind: asset.kind });
    }
    mediaUrlsRef.current.forEach(URL.revokeObjectURL);
    mediaUrlsRef.current = urls;
    setMediaByMessage(next);
  }, []);

  useEffect(() => () => mediaUrlsRef.current.forEach(URL.revokeObjectURL), []);

  const loadMessages = useCallback(async (conversationId: string) => {
    const rows = await invoke<Message[]>("list_conversation_messages", {
      projectId: project.id, conversationId,
    });
    setMessages(rows);
  }, [project.id]);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, people] = await Promise.all([
        invoke<Conversation[]>("list_conversations", { projectId: project.id }),
        invoke<Character[]>("list_characters", { projectId: project.id }),
      ]);
      let items = rows;
      if (items.length === 0) {
        const first = await invoke<Conversation>("create_conversation", {
          projectId: project.id, title: "Conversation 1", platform: "imessage",
        });
        items = [first];
      }
      setConversations(items);
      setCharacters(people);
      setActiveConversation(items[0]);
      await Promise.all([loadMessages(items[0].id), loadMedia(items[0].id), loadHistoryStatus(items[0].id)]);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setLoading(false);
    }
  }, [project.id, loadMessages, loadMedia, loadHistoryStatus]);

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  async function selectConversation(item: Conversation) {
    if (item.id === activeConversation?.id) return;
    setActiveConversation(item);
    setEditingId(null);
    setLoading(true);
    try {
      await Promise.all([loadMessages(item.id), loadMedia(item.id), loadHistoryStatus(item.id)]);
      setError("");
    } catch (cause) {
      setError(String(cause));
    } finally {
      setLoading(false);
    }
  }

  async function createConversation(event: FormEvent) {
    event.preventDefault();
    const title = conversationTitle.trim();
    if (!title || saving) return;
    setSaving(true);
    try {
      const item = await invoke<Conversation>("create_conversation", {
        projectId: project.id, title, platform: conversationPlatform,
      });
      setConversations((current) => [item, ...current]);
      setConversationTitle("");
      setShowConversationForm(false);
      await selectConversation(item);
      setNotice("Conversation created.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  async function renameConversation(event: FormEvent) {
    event.preventDefault();
    if (!activeConversation || !renameDraft.trim() || saving) return;
    setSaving(true);
    try {
      const updated = await invoke<Conversation>("update_conversation_title", {
        conversationId: activeConversation.id, title: renameDraft.trim(),
      });
      setActiveConversation(updated);
      setConversations((current) => current.map((item) => item.id === updated.id ? updated : item));
      setRenamingConversation(false);
      setNotice("Conversation renamed.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  async function removeConversation() {
    const current = activeConversation;
    if (!current || saving) return;
    if (!window.confirm("Delete this conversation and all its messages and attachments? This cannot be undone.")) return;
    setSaving(true);
    try {
      await invoke("delete_conversation", { conversationId: current.id });
      const remaining = conversations.filter((item) => item.id !== current.id);
      setEditingId(null);
      setRevisionMessageId(null);
      setPendingFiles([]);
      setDraft("");
      if (remaining.length > 0) {
        setConversations(remaining);
        setActiveConversation(remaining[0]);
        await Promise.all([loadMessages(remaining[0].id), loadMedia(remaining[0].id), loadHistoryStatus(remaining[0].id)]);
      } else {
        const replacement = await invoke<Conversation>("create_conversation", {
          projectId: project.id, title: "Conversation 1", platform: "imessage",
        });
        setConversations([replacement]);
        setActiveConversation(replacement);
        await Promise.all([loadMessages(replacement.id), loadMedia(replacement.id), loadHistoryStatus(replacement.id)]);
      }
      setRenamingConversation(false);
      setNotice("Conversation deleted. A clean workspace is ready.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  async function changePlatform(platform: string) {
    if (!activeConversation || saving || activeConversation.platform === platform) return;
    setSaving(true);
    try {
      await invoke("update_conversation_platform", { conversationId: activeConversation.id, platform });
      const updated = { ...activeConversation, platform, updatedAt: new Date().toISOString() };
      setActiveConversation(updated);
      setConversations((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice("Device target updated and saved.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  async function createCharacter(event: FormEvent) {
    event.preventDefault();
    const displayName = characterName.trim();
    if (!displayName || saving) return;
    setSaving(true);
    try {
      const item = await invoke<Character>("create_character", {
        projectId: project.id, displayName,
        handle: characterHandle.trim() || null, bio: characterBio.trim() || null,
      });
      setCharacters((current) => [...current, item].sort((a, b) => a.displayName.localeCompare(b.displayName)));
      setCharacterName(""); setCharacterHandle(""); setCharacterBio("");
      setShowCharacterForm(false);
      setNotice("Character saved to this project.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if ((!body && pendingFiles.length === 0) || !activeConversation || saving) return;
    setSaving(true);
    try {
      const message = await invoke<Message>("add_conversation_message", {
        projectId: project.id, conversationId: activeConversation.id,
        author: author.trim() || (direction === "outgoing" ? "You" : "Character"),
        body: body || "Attachment", direction,
      });
      commitMessages((current) => [...current, message]);
      for (const pending of pendingFiles) {
        const bytes = Array.from(new Uint8Array(await pending.file.arrayBuffer()));
        await invoke<MediaAsset>("save_media", {
          projectId: project.id, conversationId: activeConversation.id, messageId: message.id,
          fileName: pending.file.name, mimeType: pending.file.type, mediaKind: pending.kind, bytes,
        });
      }
      if (pendingFiles.length) await loadMedia(activeConversation.id);
      await loadHistoryStatus(activeConversation.id);
      setPendingFiles([]);
      setDraft("");
      setError("");
      setNotice("Message saved.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  async function saveMessage(message: Message) {
    const body = editingBody.trim();
    if (!body || saving) return;
    setSaving(true);
    try {
      await invoke("update_message", {
        messageId: message.id, author: message.author, body, direction: message.direction,
      });
      commitMessages((current) => current.map((item) => item.id === message.id ? { ...item, body } : item));
      if (activeConversation) await loadHistoryStatus(activeConversation.id);
      setEditingId(null);
      setNotice("Message updated. Previous content is retained in revision history.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  async function removeMessage(message: Message) {
    if (!window.confirm("Delete this message? Its previous content will remain in the project revision history.")) return;
    setSaving(true);
    try {
      await invoke("delete_message", { messageId: message.id });
      commitMessages((current) => current.filter((item) => item.id !== message.id));
      if (activeConversation) await loadHistoryStatus(activeConversation.id);
      setNotice("Message deleted. A recovery revision was retained.");
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  }

  function handleComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(event as unknown as FormEvent);
    }
  }

  const platformLabel = platformDisplayName(activeConversation?.platform ?? "imessage");
  const renderedMessages = messages.map((message) => ({ ...message, media: mediaByMessage[message.id] ?? [] }));

  return (
    <div className="editor-shell">
      <header className="editor-topbar">
        <button className="editor-back" onClick={onBack}><ArrowLeft size={17}/> Projects</button>
        <div className="editor-project-title"><strong>{project.name}</strong><span>{notice}</span></div>
        <div className="editor-top-actions"><span className="fiction-pill">FICTIONAL PROJECT</span><div className="editor-project-menu-wrap"><button className="icon-button" aria-label="More project options" aria-expanded={projectMenuOpen} onClick={() => setProjectMenuOpen((value) => !value)}><MoreHorizontal size={18}/></button>{projectMenuOpen && <div className="editor-project-menu"><button onClick={() => { setProjectMenuOpen(false); onNavigate?.("universe"); }}><UserRound size={14}/> Character Universe</button><button onClick={() => { setProjectMenuOpen(false); onNavigate?.("profile"); }}><Twitter size={14}/> X Profile Maker</button><button onClick={() => { setProjectMenuOpen(false); onBack(); }}><ArrowLeft size={14}/> Project library</button></div>}</div></div>
      </header>
      <div className="editor-layout">
        <aside className="editor-left-panel">
          <div className="panel-heading"><span>STORY STRUCTURE</span><button className="icon-button tiny" aria-label="More"><MoreHorizontal size={16}/></button></div>
          <div className="workspace-list-heading"><span>CONVERSATIONS</span><button className="icon-button tiny" aria-label="Add conversation" onClick={() => setShowConversationForm((v) => !v)}><Plus size={15}/></button></div>
          {conversations.map((item) => <button key={item.id} className={activeConversation?.id === item.id ? "conversation-list-item active" : "conversation-list-item"} onClick={() => void selectConversation(item)}>
            <MessageSquare size={15}/><span><strong>{item.title}</strong><small>{platformDisplayName(item.platform)}</small></span>
          </button>)}
          {showConversationForm && <form className="inline-create-form" onSubmit={createConversation}>
            <label><span className="form-field-title"><MessageSquareText size={13}/> Conversation name</span><input autoFocus maxLength={120} value={conversationTitle} onChange={(e) => setConversationTitle(e.target.value)} placeholder="e.g. Group chat"/></label>
            <label><span className="form-field-title"><Smartphone size={13}/> Platform</span><div className="select-field"><select value={conversationPlatform} onChange={(e) => setConversationPlatform(e.target.value)}>{platforms.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select><ChevronDown size={13}/></div></label>
            <div><button type="button" className="button-secondary" onClick={() => setShowConversationForm(false)}>Cancel</button><button className="button-primary" disabled={!conversationTitle.trim() || saving}>Create</button></div>
          </form>}
          <div className="workspace-list-heading character-heading"><span>CHARACTERS · {characters.length}</span><button className="icon-button tiny" aria-label="Add character" onClick={() => setShowCharacterForm((v) => !v)}><Plus size={15}/></button></div>
          <div className="character-list" aria-label="Project characters">{characters.map((person) => <button type="button" className={author === person.displayName ? "character-list-item active" : "character-list-item"} key={person.id} onClick={() => { setAuthor(person.displayName); setDirection("incoming"); }} title={"Use " + person.displayName + " as the message speaker"}><span className="character-avatar">{person.displayName.slice(0, 1).toUpperCase()}</span><span><strong>{person.displayName}</strong><small>{person.handle ? "@" + person.handle : "Character"}</small></span></button>)}{characters.length === 0 && <span className="character-list-empty">No characters yet — use + to add one.</span>}</div>
          {showCharacterForm && <form className="inline-create-form" onSubmit={createCharacter}>
            <label><span className="form-field-title"><UserRound size={13}/> Display name</span><input autoFocus maxLength={80} value={characterName} onChange={(e) => setCharacterName(e.target.value)} placeholder="Character name"/></label>
            <label><span className="form-field-title"><MessageSquare size={13}/> Username</span><input maxLength={64} value={characterHandle} onChange={(e) => setCharacterHandle(e.target.value)} placeholder="@username"/></label>
            <label><span className="form-field-title"><MessageSquareText size={13}/> Bio</span><textarea rows={2} maxLength={500} value={characterBio} onChange={(e) => setCharacterBio(e.target.value)} placeholder="Short character bio"/></label>
            <div><button type="button" className="button-secondary" onClick={() => setShowCharacterForm(false)}>Cancel</button><button className="button-primary" disabled={!characterName.trim() || saving}>Save</button></div>
          </form>}
          <button className="editor-add-item" onClick={() => fileInputRef.current?.click()}><ImagePlus size={15}/> Import media <span>+</span></button>
          <div className="panel-bottom-note">Projects and characters are stored locally. Platform previews are fictional recreations.</div>
        </aside>
        <main className="conversation-workspace">
          <div className="conversation-toolbar"><div className="conversation-heading"><div className="conversation-avatar">{(activeConversation?.title ?? "C").slice(0, 1).toUpperCase()}</div>{renamingConversation ? <form className="rename-conversation-form" onSubmit={renameConversation}><input aria-label="Conversation name" autoFocus maxLength={120} value={renameDraft} onChange={(event) => setRenameDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setRenamingConversation(false); }}/><button type="submit" disabled={!renameDraft.trim() || saving} aria-label="Save conversation name"><Check size={14}/></button><button type="button" aria-label="Cancel rename" onClick={() => setRenamingConversation(false)}><XCircle size={14}/></button></form> : <div className="conversation-heading-copy"><strong>{activeConversation?.title ?? "Conversation"}</strong><small>{platformLabel} · fictional conversation</small></div>}<div className="conversation-management"><button className="icon-button" aria-label="Rename conversation" title="Rename conversation" disabled={!activeConversation || saving} onClick={() => { setRenameDraft(activeConversation?.title ?? ""); setRenamingConversation(true); }}><Pencil size={14}/></button><button className="icon-button danger" aria-label="Delete conversation" title="Delete conversation" disabled={!activeConversation || saving} onClick={() => void removeConversation()}><Trash2 size={14}/></button></div><span className="fiction-chip">MOCKUP</span></div><div className="toolbar-controls"><label className="device-target-select"><Smartphone size={13}/><span>DEVICE</span><div className="select-field"><select aria-label="Preview device target" value={platformSelectValue(activeConversation?.platform ?? "imessage")} disabled={!activeConversation || saving} onChange={(event) => void changePlatform(event.target.value)}>{platforms.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={12}/></div></label><button className="icon-button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo}><Undo2 size={16}/></button><button className="icon-button" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={redo}><Redo2 size={16}/></button><button className="export-button capture" aria-label="Capture screenshot as PNG" title="Capture full conversation · high-resolution PNG" disabled={exporting || !activeConversation} onClick={() => void exportImage("png")}><Camera size={15}/><span>{exporting ? "Capturing…" : "Screenshot · PNG"}</span></button><button className="export-button secondary" aria-label="Export JPG" title="Export compressed JPG" disabled={exporting || !activeConversation} onClick={() => void exportImage("jpeg")}><Download size={14}/><span>JPG</span></button></div></div>
          <div className="conversation-canvas platform-canvas">
            <div className="canvas-caption">LIVE PREVIEW <span>·</span> FICTIONAL MOCKUP</div>
            <PlatformRenderer
              platform={activeConversation?.platform ?? "imessage"}
              title={activeConversation?.title ?? "Conversation"}
              messages={renderedMessages}
              loading={loading}
              actions={{
                editingId, editingBody, setEditingId, setEditingBody,
                onSave: (message) => { void saveMessage(message as Message); },
                onDelete: (message) => { void removeMessage(message as Message); },
                onHistory: (message) => { void showRevisions(message); },
                saving,
              }}
            />
            {revisionMessageId && <section className="revision-panel" aria-label="Message version history">
              <header><strong>Version history</strong><button type="button" onClick={() => setRevisionMessageId(null)} aria-label="Close history">×</button></header>
              {revisions.length === 0 ? <p>No earlier revisions are recorded for this message.</p> : revisions.map((revision) => <article key={revision.id}>
                <div><strong>{revision.operation === "delete" ? "Deleted version" : "Previous version"}</strong><small>{new Date(revision.createdAt).toLocaleString()}</small></div>
                <p>{revision.body}</p><small>{revision.author} · {revision.direction}</small>
              </article>)}
            </section>}
          </div>
          <form className="message-composer" onSubmit={sendMessage}>
            <div className="composer-topline"><strong><MessageSquareText size={14}/> Message editor</strong><span>Enter to send · Shift + Enter for a new line</span></div>
            <div className="composer-controls"><label><span><MessageSquare size={12}/> Speaker</span><div className="select-field"><select value={direction} onChange={(e) => { const value = e.target.value as "incoming" | "outgoing"; setDirection(value); setAuthor(value === "outgoing" ? "You" : "Character"); }}><option value="outgoing">You · outgoing</option><option value="incoming">Character · incoming</option></select><ChevronDown size={12}/></div></label><label><span><UserRound size={12}/> Name</span><input value={author} maxLength={80} onChange={(e) => setAuthor(e.target.value)}/></label></div>
            <div className="composer-input-row"><button type="button" className="composer-icon" aria-label="Attach image or voice" title="Attach image or voice" onClick={() => fileInputRef.current?.click()}><Paperclip size={17}/></button>
              <button type="button" className="composer-icon" aria-label="Add sticker" title="Add sticker" onClick={() => stickerInputRef.current?.click()}><Smile size={17}/></button><textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" rows={2} maxLength={10000} onKeyDown={handleComposerKey}/><button type="button" className="composer-icon" aria-label="Insert emoji" title="Insert a quick emoji" onClick={() => setDraft((value) => value + "🙂")}><Smile size={17}/></button><button className="send-button" type="submit" disabled={(!draft.trim() && pendingFiles.length === 0) || saving || !activeConversation} aria-label="Send message"><Send size={17}/></button></div>
            {pendingFiles.length > 0 && <div className="pending-files">{pendingFiles.map((pending, index) => <span key={pending.file.name + index}>{pending.kind === "sticker" ? "Sticker · " : ""}{pending.file.name}<button type="button" onClick={() => setPendingFiles((items) => items.filter((_, i) => i !== index))} aria-label={"Remove " + pending.file.name}>×</button></span>)}</div>}
            <input ref={fileInputRef} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif,audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm" multiple onChange={(event) => {
              const selected = Array.from(event.target.files ?? []);
              const valid = selected.filter((file) => file.size > 0 && file.size <= 20 * 1024 * 1024);
              if (valid.length !== selected.length) setError("Each media file must be smaller than 20 MB.");
              setPendingFiles((current) => [...current, ...valid.map((file) => ({file, kind:"attachment" as const}))].slice(0, 5));
              event.target.value = "";
            }}/>
            <input ref={stickerInputRef} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file && file.size > 0 && file.size <= 20 * 1024 * 1024) setPendingFiles((current) => [...current, {file, kind:"sticker" as const}].slice(0, 5));
              else if (file) setError("Sticker must be smaller than 20 MB.");
              event.target.value = "";
            }}/>
            {error && <p className="editor-error" role="alert">{error}</p>}
          </form>
        </main>
        <aside className="editor-right-panel">
          <div className="panel-heading"><span>PROPERTIES</span><button className="icon-button tiny" aria-label="Collapse properties"><ChevronDown size={15}/></button></div>
          <div className="property-section"><span className="property-label">PROJECT</span><strong>{project.name}</strong><small>Local project</small></div>
          <div className="property-section"><span className="property-label">CONVERSATION</span><strong>{activeConversation?.title ?? "—"}</strong><small>{messages.length} messages · {characters.length} characters</small></div>
          <div className="property-section"><span className="property-label">FORMAT</span><strong>{platformLabel}</strong><small>Independent platform-inspired layout preview.</small></div>
          <div className="property-section"><span className="property-label">EXPORT</span><strong>PNG · JPG</strong><small>2× image export is available in the toolbar above.</small></div>
          <div className="panel-bottom-note">Choose a message to edit it. Every edit and deletion keeps a revision record.</div>
        </aside>
      </div>
      {error && <div className="editor-global-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={14}/></button></div>}
    </div>
  );
}
