import { Heart, MessageCircle, MoreHorizontal, Repeat2, Send, Share2 } from "lucide-react";

export type RenderMessage = {
  id: string; author: string; body: string; direction: "incoming" | "outgoing";
  createdAt: string; media?: Array<{ id: string; url: string; mimeType: string; fileName: string }>;
};
type Actions = { editingId: string | null; editingBody: string; setEditingId: (id: string | null) => void;
  setEditingBody: (value: string) => void; onSave: (message: RenderMessage) => void;
  onDelete: (message: RenderMessage) => void; onHistory: (message: RenderMessage) => void; saving: boolean };
type Props = { platform: string; title: string; messages: RenderMessage[]; loading: boolean; actions: Actions };

function MessageActions({ message, actions }: { message: RenderMessage; actions: Actions }) {
  return <div className="message-actions">
    <button aria-label="Edit message" title="Edit message" onClick={() => { actions.setEditingId(message.id); actions.setEditingBody(message.body); }}>✎</button>
    <button aria-label="Delete message" title="Delete message" onClick={() => actions.onDelete(message)}>×</button><button aria-label="View version history" title="Version history" onClick={() => actions.onHistory(message)}>↶</button>
  </div>;
}
function EditableBody({ message, actions }: { message: RenderMessage; actions: Actions }) {
  if (actions.editingId === message.id) return <div className="message-edit-inline">
    <textarea autoFocus rows={3} maxLength={10000} value={actions.editingBody} onChange={e => actions.setEditingBody(e.target.value)}/>
    <div><button type="button" onClick={() => actions.setEditingId(null)}>Cancel</button><button type="button" disabled={!actions.editingBody.trim() || actions.saving} onClick={() => actions.onSave(message)}>Save</button></div>
  </div>;
  return <>{message.body && <div className="message-bubble">{message.body}</div>}
    {message.media?.map(item => item.mimeType.startsWith("image/") ? <img className="message-media-image" key={item.id} src={item.url} alt={item.fileName}/> :
      <div className="message-audio-card" key={item.id}><span>♫</span><div><strong>{item.fileName}</strong><small>Audio attachment · fictional media</small></div><audio controls preload="metadata" src={item.url}/></div>)}</>;
}
function IMessageRenderer({title,messages,loading,actions}:Props) {
  return <div className="imessage-device">
    <div className="imessage-status"><span>9:41</span><span>●●● ▰</span></div>
    <header className="imessage-header"><div className="imessage-avatar">{title.slice(0,1).toUpperCase()}</div><strong>{title}</strong><small>iMessage · Fictional conversation</small></header>
    <div className="imessage-thread">
      {loading && <div className="renderer-empty">Loading conversation…</div>}
      {!loading && !messages.length && <div className="renderer-empty">Your conversation begins here.</div>}
      {messages.map(message => <article className={"imessage-row "+message.direction} key={message.id}>
        <EditableBody message={message} actions={actions}/>
        <small>{message.author} · {new Date(message.createdAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small>
        <MessageActions message={message} actions={actions}/>
      </article>)}
    </div>
    <footer className="imessage-compose"><span>＋</span><span>iMessage</span><b>↑</b></footer>
    <div className="device-home"/>
  </div>;
}
function XRenderer({title,messages,loading,actions}:Props) {
  return <div className="x-device">
    <header className="x-topbar"><strong>𝕏</strong><span>{title}</span><MoreHorizontal size={18}/></header>
    <div className="x-feed">
      <div className="x-fiction-banner">SCYLLA · FICTIONAL MOCKUP</div>
      {loading && <div className="renderer-empty">Loading posts…</div>}
      {!loading && !messages.length && <div className="renderer-empty">Your first post will appear here.</div>}
      {messages.map((message,index) => <article className="x-post" key={message.id}>
        <div className="x-post-avatar">{message.author.slice(0,1).toUpperCase()}</div>
        <div className="x-post-content"><div className="x-post-meta"><strong>{message.author}</strong><span>@{message.author.toLowerCase().replace(/[^a-z0-9_]/g,"") || "fictional"}</span><span>· {index+1}m</span><MoreHorizontal size={16}/></div>
          {message.body && <p>{message.body}</p>}
          {message.media?.map(item => item.mimeType.startsWith("image/") ? <img className="x-media" key={item.id} src={item.url} alt={item.fileName}/> : <div className="x-audio" key={item.id}>♫ {item.fileName}</div>)}
          <div className="x-engagement"><span><MessageCircle size={14}/> {index+2}</span><span><Repeat2 size={14}/> {index}</span><span><Heart size={14}/> {index*3+1}</span><span><Share2 size={14}/></span></div>
          <MessageActions message={message} actions={actions}/>
        </div>
      </article>)}
    </div>
    <footer className="x-compose-note">Posts are fictional and are not published to X.</footer>
  </div>;
}
function SocialRenderer({platform,title,messages,loading,actions}:Props) {
  const names:Record<string,string>={whatsapp:"WhatsApp",telegram:"Telegram",instagram:"Instagram",messenger:"Messenger",snapchat:"Snapchat",tinder:"Tinder"};
  const label=names[platform] ?? "Social";
  const className="social-device social-"+platform;
  return <div className={className}>
    <header className="social-header"><div className="social-avatar">{title.slice(0,1).toUpperCase()}</div><div><strong>{title}</strong><small>{label} · fictional account</small></div><MoreHorizontal size={17}/></header>
    <div className="social-thread">
      <div className="social-fiction-tag">FICTIONAL MOCKUP · NOT CONNECTED</div>
      {loading && <div className="renderer-empty">Loading conversation…</div>}
      {!loading && !messages.length && <div className="renderer-empty">Add a message to preview this layout.</div>}
      {messages.map(message => <article className={"social-message "+message.direction} key={message.id}>
        {platform==="instagram" && <div className="social-message-author">{message.author}</div>}
        <EditableBody message={message} actions={actions}/>
        <small>{message.author} · {new Date(message.createdAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small>
        <MessageActions message={message} actions={actions}/>
      </article>)}
    </div>
    <footer className="social-compose"><span>＋</span><span>Message…</span><Send size={16}/></footer>
  </div>;
}

function StoryRenderer({title,messages,loading,actions}:Props) {
  const latest=messages[messages.length-1];
  const image=latest?.media?.find(item=>item.mimeType.startsWith("image/"));
  return <div className="story-device">
    <div className="story-progress"><i/></div>
    <header><div className="social-avatar">{title.slice(0,1).toUpperCase()}</div><strong>{title}</strong><span>· 2h</span><MoreHorizontal size={17}/></header>
    <div className="story-stage">
      {image && <img src={image.url} alt={image.fileName}/>}
      <div className="story-copy">{latest?.body || "Your story begins here."}</div>
      <span className="story-disclosure">SCYLLA · FICTIONAL STORY</span>
    </div>
    <footer>Reply to story… <span>♡</span></footer>
    {latest && <div className="story-actions"><MessageActions message={latest} actions={actions}/></div>}
    {loading && <div className="story-loading">Loading story…</div>}
  </div>;
}
function NotificationRenderer({title,messages,loading,actions}:Props) {
  return <div className="notification-device">
    <div className="notification-wallpaper"><div className="notification-clock">9:41</div><div className="notification-date">Monday, December 14</div></div>
    <div className="notification-stack">
      <div className="notification-disclosure">FICTIONAL NOTIFICATION MOCKUP</div>
      {loading && <div className="renderer-empty">Loading notifications…</div>}
      {!loading && !messages.length && <div className="renderer-empty">No notifications yet.</div>}
      {messages.map((message,index)=><article className="notification-card" key={message.id}>
        <div className="notification-app-icon">{title.slice(0,1).toUpperCase()}</div>
        <div className="notification-copy"><div><strong>{title}</strong><small>{index+1}m ago</small></div><p>{message.body}</p><span>{message.author}</span></div>
        <MessageActions message={message} actions={actions}/>
      </article>)}
    </div>
    <footer>SCYLLA · Notifications are fictional and are not sent to any device.</footer>
  </div>;
}
\nexport default function PlatformRenderer(props:Props) {
  if (props.platform === "imessage") return <IMessageRenderer {...props}/>;
  if (props.platform === "x") return <XRenderer {...props}/>;\n  if (props.platform === "instagram_story") return <StoryRenderer {...props}/>;\n  if (props.platform === "notification") return <NotificationRenderer {...props}/>;
  return <SocialRenderer {...props}/>;
}
