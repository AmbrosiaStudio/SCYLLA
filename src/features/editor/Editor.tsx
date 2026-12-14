import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ArrowLeft, ChevronDown, ImagePlus, MoreHorizontal, Paperclip, Send, Smile, Users } from "lucide-react";

type Project = { id: string; name: string; platform: string; createdAt: string; updatedAt: string };
type Message = { id: string; projectId: string; author: string; body: string; direction: "incoming" | "outgoing"; createdAt: string };
type Props = { project: Project; onBack: () => void };

export default function Editor({ project, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [direction, setDirection] = useState<"incoming" | "outgoing">("outgoing");
  const [author, setAuthor] = useState("You");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function loadMessages() {
    try {
      const rows = await invoke<Message[]>("list_messages", { projectId: project.id });
      setMessages(rows);
      setError("");
    } catch (cause) {
      setError(String(cause));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadMessages(); }, [project.id]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const message = await invoke<Message>("add_message", {
        projectId: project.id,
        author: author.trim() || (direction === "outgoing" ? "You" : "Character"),
        body,
        direction,
      });
      setMessages((current) => [...current, message]);
      setDraft("");
      setError("");
    } catch (cause) {
      setError(String(cause));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="editor-shell">
      <header className="editor-topbar">
        <button className="editor-back" onClick={onBack}><ArrowLeft size={17}/> Projects</button>
        <div className="editor-project-title"><strong>{project.name}</strong><span>Changes are stored locally</span></div>
        <div className="editor-top-actions"><span className="fiction-pill">FICTIONAL PROJECT</span><button className="icon-button" aria-label="More project options"><MoreHorizontal size={18}/></button></div>
      </header>
      <div className="editor-layout">
        <aside className="editor-left-panel">
          <div className="panel-heading"><span>STORY STRUCTURE</span><button className="icon-button tiny" aria-label="More"><MoreHorizontal size={16}/></button></div>
          <div className="editor-nav-selected"><span className="nav-selected-icon">•••</span><span><strong>Conversation 1</strong><small>Chat · {messages.length} messages</small></span></div>
          <button className="editor-add-item"><Users size={15}/> Characters <span>+</span></button>
          <button className="editor-add-item"><ImagePlus size={15}/> Media library <span>+</span></button>
          <div className="panel-bottom-note">More formats and story tools are being built.</div>
        </aside>
        <main className="conversation-workspace">
          <div className="conversation-toolbar"><div className="conversation-heading"><div className="conversation-avatar">A</div><div><strong>Alex Morgan</strong><small>iMessage-style conversation</small></div><span className="fiction-chip">MOCKUP</span></div><div className="toolbar-controls"><button className="toolbar-select">iMessage <ChevronDown size={14}/></button><button className="icon-button" aria-label="More options"><MoreHorizontal size={18}/></button></div></div>
          <div className="conversation-canvas">
            <div className="canvas-caption">LIVE PREVIEW <span>·</span> FICTIONAL CHAT</div>
            <div className="phone-frame">
              <div className="phone-status"><span>9:41</span><span>●●● ▰</span></div>
              <div className="phone-contact"><div className="phone-contact-avatar">A</div><strong>Alex Morgan</strong><small>iMessage</small></div>
              <div className="message-stream">
                {loading && <div className="message-empty">Loading conversation…</div>}
                {!loading && messages.length === 0 && <div className="message-empty">Your conversation begins here.<br/>Add the first message below.</div>}
                {messages.map((message) => <div className={"message-row " + message.direction} key={message.id}><div className="message-bubble">{message.body}</div><span className="message-author">{message.author}</span></div>)}
                <div ref={bottomRef}/>
              </div>
              <div className="phone-compose-preview"><span>iMessage</span><span>＋</span></div>
              <div className="phone-home-indicator"/>
            </div>
          </div>
          <form className="message-composer" onSubmit={sendMessage}>
            <div className="composer-topline"><strong>Message editor</strong><span>Enter to send · Shift + Enter for a new line</span></div>
            <div className="composer-controls"><label>Speaker <select value={direction} onChange={(e) => { const value = e.target.value as "incoming" | "outgoing"; setDirection(value); setAuthor(value === "outgoing" ? "You" : "Alex"); }}><option value="outgoing">You · outgoing</option><option value="incoming">Alex · incoming</option></select></label><label>Name <input value={author} maxLength={80} onChange={(e) => setAuthor(e.target.value)}/></label></div>
            <div className="composer-input-row"><button type="button" className="composer-icon" aria-label="Attach file" title="Media attachments are coming next"><Paperclip size={17}/></button><textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" rows={2} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(e as unknown as FormEvent); } }}/><button type="button" className="composer-icon" aria-label="Emoji picker" title="Emoji picker coming next"><Smile size={17}/></button><button className="send-button" type="submit" disabled={!draft.trim() || sending} aria-label="Send message"><Send size={17}/></button></div>
            {error && <p className="editor-error">{error}</p>}
          </form>
        </main>
        <aside className="editor-right-panel">
          <div className="panel-heading"><span>PROPERTIES</span><button className="icon-button tiny" aria-label="Collapse properties"><ChevronDown size={15}/></button></div>
          <div className="property-section"><span className="property-label">PROJECT</span><strong>{project.name}</strong><small>Local project</small></div>
          <div className="property-section"><span className="property-label">FORMAT</span><button className="property-select">iMessage <ChevronDown size={14}/></button></div>
          <div className="property-section"><span className="property-label">MESSAGE STYLE</span><div className="style-swatch-row"><span className="style-swatch blue"/> <span className="style-swatch gray"/> <span className="style-swatch green"/></div></div>
          <div className="property-section"><span className="property-label">EXPORT</span><button className="property-disabled" disabled>Export image <span>Coming soon</span></button></div>
          <div className="panel-bottom-note">Select an element in the preview to edit its properties. Direct canvas editing is in progress.</div>
        </aside>
      </div>
    </div>
  );
}
