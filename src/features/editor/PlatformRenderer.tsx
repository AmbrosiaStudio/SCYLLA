import { Heart, MoreHorizontal, Send, Phone, Video, Info, CheckCheck, Paperclip, Camera, Mic, Smile, Image, Pencil, Trash2, History, Search } from "lucide-react";

export type RenderMessage = {
  id: string; author: string; body: string; direction: "incoming" | "outgoing";
  createdAt: string; media?: Array<{ id: string; url: string; mimeType: string; fileName: string; kind?: string }>;
};
type Actions = { editingId: string | null; editingBody: string; setEditingId: (id: string | null) => void;
  setEditingBody: (value: string) => void; onSave: (message: RenderMessage) => void;
  onDelete: (message: RenderMessage) => void; onHistory: (message: RenderMessage) => void; saving: boolean };
type Props = { platform: string; title: string; messages: RenderMessage[]; loading: boolean; actions: Actions };

function MessageActions({ message, actions }: { message: RenderMessage; actions: Actions }) {
  return <div className="message-actions">
    <button type="button" aria-label="Edit message" title="Edit message" disabled={actions.saving} onClick={() => { actions.setEditingId(message.id); actions.setEditingBody(message.body); }}><Pencil size={12}/></button>
    <button type="button" aria-label="Delete message" title="Delete message" disabled={actions.saving} onClick={() => actions.onDelete(message)}><Trash2 size={12}/></button>
    <button type="button" aria-label="View version history" title="Version history" disabled={actions.saving} onClick={() => actions.onHistory(message)}><History size={12}/></button>
  </div>;
}
function EditableBody({ message, actions }: { message: RenderMessage; actions: Actions }) {
  if (actions.editingId === message.id) return <div className="message-edit-inline">
    <textarea aria-label="Edit message text" autoFocus rows={3} maxLength={10000} value={actions.editingBody} onChange={e => actions.setEditingBody(e.target.value)}/>
    <div><button type="button" onClick={() => actions.setEditingId(null)}>Cancel</button><button type="button" disabled={!actions.editingBody.trim() || actions.saving} onClick={() => actions.onSave(message)}>Save</button></div>
  </div>;
  return <>{message.body && <div className="message-bubble" dir="auto">{message.body}</div>}
    {message.media?.map(item => item.mimeType.startsWith("image/") ?
      <figure className={item.kind === "sticker" ? "message-sticker" : "message-media-figure"} key={item.id}><img className="message-media-image" src={item.url} alt={item.fileName}/>{item.kind === "sticker" && <figcaption>Sticker · fictional asset</figcaption>}</figure> :
      <div className="message-audio-card" key={item.id}><span>♫</span><div><strong>{item.fileName}</strong><small>Voice / audio attachment</small></div><audio controls preload="metadata" src={item.url}/></div>)}</>;
}
function dateLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"});
}
function Empty({loading, label="conversation"}:{loading:boolean;label?:string}) {
  return <div className="renderer-empty">{loading ? "Loading "+label+"…" : "Nothing here yet. Add the first item below."}</div>;
}

function IMessageRenderer({title,messages,loading,actions}:Props) {
  return <div className="imessage-device">
    <header className="imessage-header"><span className="imessage-back">‹ <small>Messages</small></span><div className="imessage-contact"><div className="imessage-avatar">{title.slice(0,1).toUpperCase()}</div><strong>{title}</strong><small>Contact info</small></div><span className="imessage-facetime"><Video size={19}/></span></header>
    <div className="imessage-thread">
      {messages.length > 0 && <div className="imessage-date">{dateLabel(messages[0].createdAt)}</div>}
      {loading && <Empty loading label="messages"/>}
      {!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message => <article className={"imessage-row "+message.direction} key={message.id}>
        <EditableBody message={message} actions={actions}/>
        <small>{new Date(message.createdAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small>
        {message.direction === "outgoing" && <span className="imessage-delivery">Delivered</span>}
        <MessageActions message={message} actions={actions}/>
      </article>)}
    </div>
    <footer className="imessage-compose"><span>＋</span><span>iMessage</span><Mic size={17}/></footer>
  </div>;
}

function XRenderer({title,messages,loading,actions}:Props) {
  const handle=title.toLowerCase().replace(/[^a-z0-9_]/g,"") || "fictional";
  return <div className="x-device">
    <header className="x-dm-header">
      <span className="x-dm-back" aria-hidden="true">‹</span>
      <div className="x-dm-avatar">{title.slice(0,1).toUpperCase()}</div>
      <div className="x-dm-contact"><strong>{title}</strong><small>@{handle}</small></div>
      <span className="x-dm-icon" aria-hidden="true"><Info size={19}/></span>
    </header>
    <div className="x-dm-thread">
      {messages.length === 0 && <div className="x-dm-profile"><div className="x-dm-large-avatar">{title.slice(0,1).toUpperCase()}</div><strong>{title}</strong><span>@{handle}</span></div>}
      {loading && <Empty loading label="messages"/>}
      {!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message => <article className={"x-dm-row "+message.direction} key={message.id}>
        {message.direction === "incoming" && <div className="x-dm-message-avatar">{message.author.slice(0,1).toUpperCase()}</div>}
        <div className="x-dm-message-content">
          <EditableBody message={message} actions={actions}/>
          <small>{new Date(message.createdAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small>
          <MessageActions message={message} actions={actions}/>
        </div>
      </article>)}
    </div>
    <footer className="x-dm-compose"><span className="x-dm-tool" aria-hidden="true"><Paperclip size={17}/></span><span className="x-dm-input-placeholder">Start a message</span><span className="x-dm-tool" aria-hidden="true"><Camera size={17}/></span><span className="x-dm-tool x-dm-gif" aria-hidden="true">GIF</span><span className="x-dm-tool" aria-hidden="true">☺</span><span className="x-dm-tool" aria-hidden="true"><Send size={17}/></span></footer>
  </div>;
}

function WhatsAppRenderer({title,messages,loading,actions}:Props) {
  return <div className="wa-device">
    <header className="wa-header"><div className="wa-back">‹</div><div className="wa-avatar">{title.slice(0,1).toUpperCase()}</div><div className="wa-contact"><strong>{title}</strong><small>online · fictional profile</small></div><Video size={18}/><Phone size={17}/><MoreHorizontal size={18}/></header>
    <div className="wa-encryption">🔒 Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.</div>
    <div className="wa-thread">{messages.length > 0 && <div className="wa-date">{dateLabel(messages[0].createdAt)}</div>}
      {loading && <Empty loading/>}{!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message=><article className={"wa-row "+message.direction} key={message.id}>
        <EditableBody message={message} actions={actions}/>
        <div className="wa-meta"><small>{new Date(message.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small>{message.direction==="outgoing" && <CheckCheck size={13}/>}</div>
        <MessageActions message={message} actions={actions}/>
      </article>)}
    </div><footer className="wa-compose"><Paperclip size={17}/><span>Message</span><Camera size={17}/><Mic size={18}/></footer>
  </div>;
}

function TelegramRenderer({title,messages,loading,actions}:Props) {
  return <div className="tg-device">
    <header className="tg-header"><span>‹</span><div className="tg-avatar">{title.slice(0,1).toUpperCase()}</div><div><strong>{title}</strong><small>last seen recently · fictional</small></div><Phone size={17}/><MoreHorizontal size={18}/></header>
    <div className="tg-thread">{messages.length > 0 && <div className="tg-day">{dateLabel(messages[0].createdAt)}</div>}
      {loading && <Empty loading/>}{!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message=><article className={"tg-row "+message.direction} key={message.id}>
        <EditableBody message={message} actions={actions}/>
        <div className="tg-meta">{new Date(message.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}{message.direction==="outgoing" && <CheckCheck size={12}/>}</div>
        <MessageActions message={message} actions={actions}/>
      </article>)}
    </div><footer className="tg-compose"><Smile size={17}/><span>Message</span><Paperclip size={17}/><Mic size={18}/></footer>
  </div>;
}
function SmileIcon(){return <span aria-hidden="true">☺</span>;}

function InstagramRenderer({title,messages,loading,actions}:Props) {
  return <div className="ig-device">
    <header className="ig-header"><span>‹</span><div className="ig-ring"><div>{title.slice(0,1).toUpperCase()}</div></div><div><strong>{title}</strong><small>fictional account</small></div><Phone size={18}/><Video size={18}/></header>
    {messages.length === 0 && <div className="ig-profile"><div className="ig-ring large"><div>{title.slice(0,1).toUpperCase()}</div></div><strong>{title}</strong><small>Instagram</small></div>}
    <div className="ig-thread">{loading && <Empty loading/>}{!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message=><article className={"ig-row "+message.direction} key={message.id}><EditableBody message={message} actions={actions}/><small>{new Date(message.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small><MessageActions message={message} actions={actions}/></article>)}
    </div><footer className="ig-compose"><Camera size={18}/><span>Message…</span><Mic size={18}/><Image size={18}/></footer>
  </div>;
}
function KakaoTalkRenderer({title,messages,loading,actions}:Props) {
 return <div className="kakao-device">
  <header className="kakao-header"><span className="kakao-back">‹</span><div className="kakao-contact-avatar">{title.slice(0,1).toUpperCase()}</div><div className="kakao-contact"><strong>{title}</strong><small>1:1 Chat · fictional</small></div><Search size={17}/><MoreHorizontal size={19}/></header>
  <div className="kakao-date">{messages.length?dateLabel(messages[0].createdAt):dateLabel(new Date().toISOString())}</div>
  <div className="kakao-thread">
   {loading&&<Empty loading label="KakaoTalk messages"/>}{!loading&&!messages.length&&<Empty loading={false}/>}
   {messages.map(message=><article className={"kakao-row "+message.direction} key={message.id}>
    {message.direction==="incoming"&&<div className="kakao-message-avatar">{message.author.slice(0,1).toUpperCase()}</div>}
    <div className="kakao-message-body">{message.direction==="incoming"&&<small className="kakao-author">{message.author}</small>}<EditableBody message={message} actions={actions}/><small className="kakao-time">{new Date(message.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</small><MessageActions message={message} actions={actions}/></div>
   </article>)}
  </div>
  <footer className="kakao-compose"><span>＋</span><span>Message</span><Smile size={18}/><Paperclip size={17}/><Send size={17}/></footer>
  <div className="kakao-disclosure">SCYLLA · FICTIONAL CHAT</div>
 </div>;
}
function MessengerRenderer({title,messages,loading,actions}:Props) {
  return <div className="ms-device">
    <header className="ms-header"><span>‹</span><div className="ms-avatar">{title.slice(0,1).toUpperCase()}</div><div><strong>{title}</strong><small>Active now · fictional</small></div><Phone size={18}/><Video size={18}/><Info size={18}/></header>
    <div className="ms-thread"><div className="ms-disclosure">🔒 End-to-end encrypted</div>
      {loading && <Empty loading/>}{!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message=><article className={"ms-row "+message.direction} key={message.id}><EditableBody message={message} actions={actions}/><small>{new Date(message.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small><MessageActions message={message} actions={actions}/></article>)}
    </div><footer className="ms-compose"><span>＋</span><span>Aa</span><Mic size={18}/><Image size={18}/><Heart size={18}/></footer>
  </div>;
}

function SnapchatRenderer({title,messages,loading,actions}:Props) {
  return <div className="snap-device">
    <header className="snap-header"><span>‹</span><div className="snap-avatar">{title.slice(0,1).toUpperCase()}</div><div><strong>{title}</strong><small>fictional friend</small></div><Video size={18}/><Phone size={18}/></header>
    <div className="snap-thread"><div className="snap-safety">{messages.length > 0 ? dateLabel(messages[0].createdAt) : "Chat"}</div>
      {loading && <Empty loading/>}{!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message=><article className={"snap-row "+message.direction} key={message.id}><div className="snap-snap-label">{message.direction==="incoming"?"CHAT":"CHAT · SENT"}</div><EditableBody message={message} actions={actions}/><small className="snap-status">{message.direction==="incoming"?"Received":"Delivered"} · {new Date(message.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small><MessageActions message={message} actions={actions}/></article>)}
    </div><footer className="snap-compose"><Camera size={20}/><span>Send a chat</span><span>🎤</span><SmileIcon/></footer>
  </div>;
}

function TinderRenderer({title,messages,loading,actions}:Props) {
  return <div className="td-device">
    <header className="td-header"><span>‹</span><div className="td-brand">SCYLLA <Heart size={16}/></div><MoreHorizontal size={18}/></header>
    <div className="td-profile"><div className="td-profile-art">{title.slice(0,1).toUpperCase()}</div><div><strong>{title}</strong><small>Fictional profile · mockup only</small></div></div>
    <div className="td-match">IT'S A MATCH-STYLE PREVIEW</div>
    <div className="td-thread">{loading && <Empty loading/>}{!loading && !messages.length && <Empty loading={false}/>}
      {messages.map(message=><article className={"td-row "+message.direction} key={message.id}><EditableBody message={message} actions={actions}/><small>{message.author} · {new Date(message.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small><MessageActions message={message} actions={actions}/></article>)}
    </div><footer className="td-compose"><span>Message</span><Send size={17}/></footer>
    <div className="td-disclosure">FICTIONAL DATING-APP CONVERSATION · NO REAL MATCHES</div>
  </div>;
}

function StoryRenderer({title,messages,loading,actions}:Props) {
  const latest=messages[messages.length-1];
  const image=latest?.media?.find(item=>item.mimeType.startsWith("image/"));
  return <div className="story-device"><div className="story-progress"><i/></div>
    <header><div className="social-avatar">{title.slice(0,1).toUpperCase()}</div><strong>{title}</strong><span>· 2h</span><MoreHorizontal size={17}/></header>
    <div className="story-stage">{image && <img src={image.url} alt={image.fileName}/>}<div className="story-copy">{latest?.body || "Your story begins here."}</div><span className="story-disclosure">SCYLLA · FICTIONAL STORY</span></div>
    <footer>Reply to story… <span>♡</span></footer>{latest && <div className="story-actions"><MessageActions message={latest} actions={actions}/></div>}
    {loading && <div className="story-loading">Loading story…</div>}
  </div>;
}
function NotificationRenderer({title,messages,loading,actions}:Props) {
  return <div className="notification-device"><div className="notification-wallpaper"><div className="notification-clock">9:41</div><div className="notification-date">{new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</div></div>
    <div className="notification-stack"><div className="notification-disclosure">FICTIONAL NOTIFICATION MOCKUP</div>
      {loading && <Empty loading label="notifications"/>}{!loading && !messages.length && <Empty loading={false}/>}
      {messages.map((message,index)=><article className="notification-card" key={message.id}><div className="notification-app-icon">{title.slice(0,1).toUpperCase()}</div>
        <div className="notification-copy"><div><strong>{title}</strong><small>{index+1}m ago</small></div><p>{message.body}</p><span>{message.author}</span></div><MessageActions message={message} actions={actions}/></article>)}
    </div><footer>SCYLLA · Notifications are fictional and are not sent to any device.</footer>
  </div>;
}

export default function PlatformRenderer(props:Props) {
  const os = props.platform.endsWith("_android") ? "android" : "ios";
  const platform = props.platform.replace(/_(ios|android)$/, "");
  const normalized = { ...props, platform };
  let renderer;
  switch(platform) {
    case "imessage": renderer = <IMessageRenderer {...normalized}/>; break;
    case "x": renderer = <XRenderer {...normalized}/>; break;
    case "whatsapp": renderer = <WhatsAppRenderer {...normalized}/>; break;
    case "telegram": renderer = <TelegramRenderer {...normalized}/>; break;
    case "instagram": renderer = <InstagramRenderer {...normalized}/>; break;
    case "kakaotalk": renderer = <KakaoTalkRenderer {...normalized}/>; break;
    case "messenger": renderer = <MessengerRenderer {...normalized}/>; break;
    case "snapchat": renderer = <SnapchatRenderer {...normalized}/>; break;
    case "tinder": renderer = <TinderRenderer {...normalized}/>; break;
    case "instagram_story": renderer = <StoryRenderer {...normalized}/>; break;
    case "notification": renderer = <NotificationRenderer {...normalized}/>; break;
    default: renderer = <IMessageRenderer {...normalized}/>;
  }
  return <div className="platform-os-preview" data-platform={platform} data-os={os}>
    <div className="platform-system-status"><span>9:41</span><span>{os === "ios" ? "●●●  Wi-Fi  ▰" : "▴  Wi-Fi  ▰"}</span></div>
    <div className="platform-os-app">{renderer}</div>
    <div className="platform-system-navigation"><span/></div>
  </div>;
}
