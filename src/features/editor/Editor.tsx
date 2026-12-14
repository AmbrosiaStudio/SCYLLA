import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  ArrowLeft, ChevronDown, ImagePlus, MoreHorizontal, Paperclip, Send,
  Smile, Users, Plus, Pencil, Trash2, Check, X, MessageSquare,
} from "lucide-react";

type Project = { id: string; name: string; platform: string; createdAt: string; updatedAt: string };
type Message = { id: string; projectId: string; author: string; body: string; direction: "incoming" | "outgoing"; createdAt: string };
type Conversation = { id: string; projectId: string; title: string; platform: string; createdAt: string; updatedAt: string };
type Character = { id: string; projectId: string; displayName: string; handle: string | null; bio: string | null; avatarPath: string | null; createdAt: string; updatedAt: string };
type Props = { project: Project; onBack: () => void };
const platforms = [
  { value: "imessage", label: "iMessage" }, { value: "x", label: "X" },
  { value: "whatsapp", label: "WhatsApp" }, { value: "telegram", label: "Telegram" },
  { value: "instagram", label: "Instagram" }, { value: "messenger", label: "Messenger" },
  { value: "snapchat", label: "Snapchat" }, { value: "tinder", label: "Tinder" },
];

export default function Editor({ project, onBack }: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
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
  const bottomRef = useRef<HTMLDivElement>(null);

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
      await loadMessages(items[0].id);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setLoading(false);
    }
  }, [project.id, loadMessages]);

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  async function selectConversation(item: Conversation) {
    if (item.id === activeConversation?.id) return;
    setActiveConversation(item);
    setEditingId(null);
    setLoading(true);
    try {
      await loadMessages(item.id);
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
    if (!body || !activeConversation || saving) return;
    setSaving(true);
    try {
      const message = await invoke<Message>("add_conversation_message", {
        projectId: project.id, conversationId: activeConversation.id,
        author: author.trim() || (direction === "outgoing" ? "You" : "Character"),
        body, direction,
      });
      setMessages((current) => [...current, message]);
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
      setMessages((current) => current.map((item) => item.id === message.id ? { ...item, body } : item));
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
      setMessages((current) => current.filter((item) => item.id !== message.id));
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

  const platformLabel = platforms.find((item) => item.value === activeConversation?.platform)?.label ?? "iMessage";

  return (
    <div className="editor-shell">
      <header className="editor-topbar">
        <button className="editor-back" onClick={onBack}><ArrowLeft size={17}/> Projects</button>
        <div className="editor-project-title"><strong>{project.name}</strong><span>{notice}</span></div>
        <div className="editor-top-actions"><span className="fiction-pill">FICTIONAL PROJECT</span><button className="icon-button" aria-label="More project options"><MoreHorizontal size={18}/></button></div>
      </header>
      <div className="editor-layout">
        <aside className="editor-left-panel">
          <div className="panel-heading"><span>STORY STRUCTURE</span><button className="icon-button tiny" aria-label="More"><MoreHorizontal size={16}/></button></div>
          <div className="workspace-list-heading"><span>CONVERSATIONS</span><button className="icon-button tiny" aria-label="Add conversation" onClick={() => setShowConversationForm((v) => !v)}><Plus size={15}/></button></div>
          {conversations.map((item) => <button key={item.id} className={activeConversation?.id === item.id ? "conversation-list-item active" : "conversation-list-item"} onClick={() => void selectConversation(item)}>
            <MessageSquare size={15}/><span><strong>{item.title}</strong><small>{platforms.find((p) => p.value === item.platform)?.label ?? item.platform}</small></span>
          </button>)}
          {showConversationForm && <form className="inline-create-form" onSubmit={createConversation}>
            <label>Conversation name<input autoFocus maxLength={120} value={conversationTitle} onChange={(e) => setConversationTitle(e.target.value)} placeholder="e.g. Group chat"/></label>
            <label>Platform<select value={conversationPlatform} onChange={(e) => setConversationPlatform(e.target.value)}>{platforms.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></label>
            <div><button type="button" className="button-secondary" onClick={() => setShowConversationForm(false)}>Cancel</button><button className="button-primary" disabled={!conversationTitle.trim() || saving}>Create</button></div>
          </form>}
          <div className="workspace-list-heading character-heading"><span>CHARACTERS · {characters.length}</span><button className="icon-button tiny" aria-label="Add character" onClick={() => setShowCharacterForm((v) => !v)}><Plus size={15}/></button></div>
          <div className="character-list">{characters.map((person) => <div className="character-list-item" key={person.id}><span className="character-avatar">{person.displayName.slice(0, 1).toUpperCase()}</span><span><strong>{person.displayName}</strong><small>{person.handle ? "@" + person.handle : "Character"}</small></span></div>)}</div>
          {showCharacterForm && <form className="inline-create-form" onSubmit={createCharacter}>
            <label>Display name<input autoFocus maxLength={80} value={characterName} onChange={(e) => setCharacterName(e.target.value)} placeholder="Character name"/></label>
            <label>Username<input maxLength={64} value={characterHandle} onChange={(e) => setCharacterHandle(e.target.value)} placeholder="@username"/></label>
            <label>Bio<textarea rows={2} maxLength={500} value={characterBio} onChange={(e) => setCharacterBio(e.target.value)} placeholder="Short character bio"/></label>
            <div><button type="button" className="button-secondary" onClick={() => setShowCharacterForm(false)}>Cancel</button><button className="button-primary" disabled={!characterName.trim() || saving}>Save</button></div>
          </form>}
          <button className="editor-add-item" title="Media attachments are planned for the media phase"><ImagePlus size={15}/> Media library <span>+</span></button>
          <div className="panel-bottom-note">Projects and characters are stored locally. Platform previews are fictional recreations.</div>
        </aside>
        <main className="conversation-workspace">
          <div className="conversation-toolbar"><div className="conversation-heading"><div className="conversation-avatar">{(activeConversation?.title ?? "C").slice(0, 1).toUpperCase()}</div><div><strong>{activeConversation?.title ?? "Conversation"}</strong><small>{platformLabel} · fictional conversation</small></div><span className="fiction-chip">MOCKUP</span></div><div className="toolbar-controls"><span className="toolbar-select">{platformLabel} <ChevronDown size={14}/></span><button className="icon-button" aria-label="More options"><MoreHorizontal size={18}/></button></div></div>
          <div className="conversation-canvas">
            <div className="canvas-caption">LIVE PREVIEW <span>·</span> FICTIONAL CHAT</div>
            <div className="phone-frame">
              <div className="phone-status"><span>9:41</span><span>●●● ▰</span></div>
              <div className="phone-contact"><div className="phone-contact-avatar">{(activeConversation?.title ?? "C").slice(0, 1).toUpperCase()}</div><strong>{activeConversation?.title ?? "Conversation"}</strong><small>{platformLabel}</small></div>
              <div className="message-stream">
                {loading && <div className="message-empty">Loading conversation…</div>}
                {!loading && messages.length === 0 && <div className="message-empty">Your conversation begins here.<br/>Add the first message below.</div>}
                {messages.map((message) => <div className={"message-row " + message.direction} key={message.id}>
                  {editingId === message.id ? <div className="message-edit-inline"><textarea autoFocus rows={3} value={editingBody} onChange={(e) => setEditingBody(e.target.value)} maxLength={10000}/><div><button type="button" aria-label="Cancel edit" onClick={() => setEditingId(null)}><X size={13}/></button><button type="button" aria-label="Save edit" onClick={() => void saveMessage(message)} disabled={!editingBody.trim() || saving}><Check size={13}/></button></div></div> : <div className="message-bubble">{message.body}</div>}
                  <span className="message-author">{message.author}</span>
                  <div className="message-actions"><button aria-label="Edit message" title="Edit message" onClick={() => { setEditingId(message.id); setEditingBody(message.body); }}><Pencil size={12}/></button><button aria-label="Delete message" title="Delete message" onClick={() => void removeMessage(message)}><Trash2 size={12}/></button></div>
                </div>)}
                <div ref={bottomRef}/>
              </div>
              <div className="phone-compose-preview"><span>Message</span><span>＋</span></div>
              <div className="phone-home-indicator"/>
            </div>
          </div>
          <form className="message-composer" onSubmit={sendMessage}>
            <div className="composer-topline"><strong>Message editor</strong><span>Enter to send · Shift + Enter for a new line</span></div>
            <div className="composer-controls"><label>Speaker <select value={direction} onChange={(e) => { const value = e.target.value as "incoming" | "outgoing"; setDirection(value); setAuthor(value === "outgoing" ? "You" : "Character"); }}><option value="outgoing">You · outgoing</option><option value="incoming">Character · incoming</option></select></label><label>Name <input value={author} maxLength={80} onChange={(e) => setAuthor(e.target.value)}/></label></div>
            <div className="composer-input-row"><button type="button" className="composer-icon" aria-label="Attach file" title="Media attachments are planned for a later phase"><Paperclip size={17}/></button><textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" rows={2} maxLength={10000} onKeyDown={handleComposerKey}/><button type="button" className="composer-icon" aria-label="Emoji picker" title="Emoji picker is planned for a later phase"><Smile size={17}/></button><button className="send-button" type="submit" disabled={!draft.trim() || saving || !activeConversation} aria-label="Send message"><Send size={17}/></button></div>
            {error && <p className="editor-error" role="alert">{error}</p>}
          </form>
        </main>
        <aside className="editor-right-panel">
          <div className="panel-heading"><span>PROPERTIES</span><button className="icon-button tiny" aria-label="Collapse properties"><ChevronDown size={15}/></button></div>
          <div className="property-section"><span className="property-label">PROJECT</span><strong>{project.name}</strong><small>Local project</small></div>
          <div className="property-section"><span className="property-label">CONVERSATION</span><strong>{activeConversation?.title ?? "—"}</strong><small>{messages.length} messages · {characters.length} characters</small></div>
          <div className="property-section"><span className="property-label">FORMAT</span><strong>{platformLabel}</strong><small>Platform-specific renderer is being built separately.</small></div>
          <div className="property-section"><span className="property-label">EXPORT</span><button className="property-disabled" disabled>Export image <span>In progress</span></button></div>
          <div className="panel-bottom-note">Choose a message to edit it. Every edit and deletion keeps a revision record.</div>
        </aside>
      </div>
      {error && <div className="editor-global-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={14}/></button></div>}
    </div>
  );
}
