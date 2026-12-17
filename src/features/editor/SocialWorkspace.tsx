import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  BadgeCheck, CalendarClock, Check, ChevronDown, Instagram,
  LockKeyhole, MessageCircle, Network, Plus, Send, Settings2,
  Sparkles, Trash2, Twitter, UserRound, X,
} from "lucide-react";

type Character = { id: string; projectId: string; displayName: string; handle: string | null; bio: string | null; avatarPath: string | null; createdAt: string; updatedAt: string };
type Platform = "x" | "instagram";
type SocialProfile = { displayName: string; handle: string; bio: string; avatar: string; private: boolean; verified: boolean; followers: number; following: number };
type SocialPost = { id: string; characterId: string; platform: Platform; body: string; createdAt: string; likes: number; replies: string[] };
type Story = { id: string; characterId: string; platform: Platform; body: string; scheduledAt: string };
type MindNode = { id: string; text: string; parentId: string | null };
type WorkspaceData = { profiles: Record<string, SocialProfile>; posts: SocialPost[]; stories: Story[]; nodes: MindNode[]; category: string; archived: boolean };
type Props = { project: { id: string; name: string } };
const emptyData: WorkspaceData = { profiles: {}, posts: [], stories: [], nodes: [], category: "Uncategorized", archived: false };
const defaultProfile = (name: string, handle: string): SocialProfile => ({ displayName: name, handle, bio: "", avatar: "", private: false, verified: false, followers: 0, following: 0 });
const keyOf = (characterId: string, platform: Platform) => characterId + ":" + platform;
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);

export default function SocialWorkspace({ project }: Props) {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [data, setData] = useState<WorkspaceData>(emptyData);
  const [selectedCharacter, setSelectedCharacter] = useState("");
  const [platform, setPlatform] = useState<Platform>("x");
  const [view, setView] = useState<"social" | "stories" | "mindmap" | "workspace">("social");
  const [gridOpen, setGridOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [postDraft, setPostDraft] = useState("");
  const [storyDraft, setStoryDraft] = useState("");
  const [storyDate, setStoryDate] = useState(() => new Date(Date.now() + 3600000).toISOString().slice(0, 16));
  const [nodeDraft, setNodeDraft] = useState("");
  const [nodeParent, setNodeParent] = useState("");
  const [categoryDraft, setCategoryDraft] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [people, raw] = await Promise.all([
        invoke<Character[]>("list_characters", { projectId: project.id }),
        invoke<string | null>("get_workspace_document", { projectId: project.id, documentKey: "fiction-social-v1" }),
      ]);
      setCharacters(people);
      if (people.length && !selectedCharacter) setSelectedCharacter(people[0].id);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WorkspaceData>;
        setData({ ...emptyData, ...parsed, profiles: parsed.profiles ?? {}, posts: parsed.posts ?? [], stories: parsed.stories ?? [], nodes: parsed.nodes ?? [] });
      }
    } catch (cause) { setError(String(cause)); }
    finally { setLoading(false); }
  }, [project.id, selectedCharacter]);

  useEffect(() => { void load(); }, [load]);

  const character = characters.find((item) => item.id === selectedCharacter) ?? null;
  const profileKey = selectedCharacter ? keyOf(selectedCharacter, platform) : "";
  const profile = data.profiles[profileKey] ?? defaultProfile(character?.displayName ?? "", character?.handle ?? "");
  const visiblePosts = useMemo(() => data.posts.filter((post) => post.characterId === selectedCharacter && post.platform === platform).slice().reverse(), [data.posts, selectedCharacter, platform]);
  const visibleStories = useMemo(() => data.stories.filter((story) => story.characterId === selectedCharacter && story.platform === platform).slice().reverse(), [data.stories, selectedCharacter, platform]);

  const persist = async (next: WorkspaceData) => {
    setSaving(true); setError("");
    try {
      await invoke("save_workspace_document", { projectId: project.id, documentKey: "fiction-social-v1", documentJson: JSON.stringify(next) });
      setData(next);
    } catch (cause) { setError(String(cause)); }
    finally { setSaving(false); }
  };
  const updateProfile = (patch: Partial<SocialProfile>) => {
    const next = { ...data, profiles: { ...data.profiles, [profileKey]: { ...profile, ...patch } } };
    void persist(next);
  };
  const publishPost = () => {
    if (!selectedCharacter || !postDraft.trim()) return;
    void persist({ ...data, posts: [...data.posts, { id: uid(), characterId: selectedCharacter, platform, body: postDraft.trim(), createdAt: new Date().toISOString(), likes: 0, replies: [] }] });
    setPostDraft("");
  };
  const replyTo = (post: SocialPost) => {
    const reply = window.prompt("Write a fictional reply");
    if (!reply?.trim()) return;
    void persist({ ...data, posts: data.posts.map((item) => item.id === post.id ? { ...item, replies: [...item.replies, reply.trim()] } : item) });
  };
  const publishStory = () => {
    if (!selectedCharacter || !storyDraft.trim()) return;
    void persist({ ...data, stories: [...data.stories, { id: uid(), characterId: selectedCharacter, platform, body: storyDraft.trim(), scheduledAt: new Date(storyDate).toISOString() }] });
    setStoryDraft("");
  };
  const addNode = () => {
    if (!nodeDraft.trim()) return;
    void persist({ ...data, nodes: [...data.nodes, { id: uid(), text: nodeDraft.trim(), parentId: nodeParent || null }] });
    setNodeDraft(""); setNodeParent("");
  };
  const updateCharacter = async (patch: Partial<Character>) => {
    if (!character) return;
    try {
      const next = { ...character, ...patch };
      await invoke("update_character_profile", {
        characterId: character.id, displayName: next.displayName, handle: next.handle,
        bio: next.bio, avatarPath: next.avatarPath,
      });
      setCharacters((items) => items.map((item) => item.id === next.id ? next : item));
    } catch (cause) { setError(String(cause)); }
  };

  if (loading) return <div className="social-loading">Loading your fictional social universe…</div>;
  return <section className="social-studio">
    <header className="social-header">
      <div><span className="social-kicker">SCYLLA · FICTION ENGINE</span><h1>Character Universe</h1><p>Independent social identities, timelines and story planning for every character.</p></div>
      <div className="social-save-state">{saving ? "Saving…" : "Saved locally"} <span /></div>
    </header>
    <nav className="social-nav">
      <button className={view === "social" ? "active" : ""} onClick={() => setView("social")}><UserRound size={15}/> Social profiles</button>
      <button className={view === "stories" ? "active" : ""} onClick={() => setView("stories")}><CalendarClock size={15}/> Stories</button>
      <button className={view === "mindmap" ? "active" : ""} onClick={() => setView("mindmap")}><Network size={15}/> Mind Map</button>
      <button className={view === "workspace" ? "active" : ""} onClick={() => setView("workspace")}><Settings2 size={15}/> Fiction workspace</button>
    </nav>
    <div className="social-selector-row">
      <div className="social-grid-wrap">
        <button className="social-character-trigger" onClick={() => setGridOpen((v) => !v)}><span className="social-avatar">{character?.displayName.slice(0,1).toUpperCase() ?? "?"}</span><span><small>ACTIVE CHARACTER</small><strong>{character?.displayName ?? "Choose a character"}</strong></span><ChevronDown size={16}/></button>
        {gridOpen && <div className="social-grid-popover">
          <div className="social-grid-title">Choose character</div>
          {characters.length ? <div className="social-character-grid">{characters.map((person) => <button key={person.id} className={person.id === selectedCharacter ? "selected" : ""} onClick={() => { setSelectedCharacter(person.id); setGridOpen(false); }}><span>{person.displayName.slice(0,1).toUpperCase()}</span><strong>{person.displayName}</strong></button>)}</div> : <p>Create characters in the Conversations panel first.</p>}
        </div>}
      </div>
      <div className="social-platform-switch"><button className={platform === "x" ? "active" : ""} onClick={() => setPlatform("x")}><Twitter size={15}/> X</button><button className={platform === "instagram" ? "active" : ""} onClick={() => setPlatform("instagram")}><Instagram size={15}/> Instagram</button></div>
    </div>
    {character && <details className="social-character-identity"><summary>Shared character identity <span>Saved to character record</span></summary><div className="social-identity-fields"><label>Character name<input key={character.id + character.displayName} defaultValue={character.displayName} maxLength={80} onBlur={(e) => { const value = e.currentTarget.value.trim(); if (value && value !== character.displayName) void updateCharacter({ displayName: value }); }}/></label><label>Character photo URL<input key={character.id + (character.avatarPath ?? "")} defaultValue={character.avatarPath ?? ""} placeholder="https://…" onBlur={(e) => { const value = e.currentTarget.value.trim(); if (value !== (character.avatarPath ?? "")) void updateCharacter({ avatarPath: value || null }); }}/></label></div></details>}
    {!character && <div className="social-empty"><UserRound size={28}/><strong>No characters yet</strong><p>Add characters in the project editor, then build each one's separate social identity here.</p></div>}
    {character && view === "social" && <div className="social-columns">
      <div className="social-card profile-editor">
        <div className="social-card-heading"><div><span className="social-kicker">IDENTITY</span><h2>{platform === "x" ? "X profile" : "Instagram profile"}</h2></div><span className="independent-pill">Independent profile</span></div>
        <div className="social-profile-preview">
          <div className="social-cover" />
          <div className="social-profile-avatar">{profile.avatar ? <img src={profile.avatar} alt="Profile"/> : profile.displayName.slice(0,1).toUpperCase()}</div>
          <div className="social-profile-actions">{profile.verified && <span className="verified-label"><BadgeCheck size={14}/> Verified</span>}{profile.private && <span className="private-label"><LockKeyhole size={13}/> Private</span>}</div>
          <h3>{profile.displayName || character.displayName} {profile.verified && <BadgeCheck className="verified-icon" size={16}/>}</h3><span className="social-handle">@{profile.handle || character.handle || "username"}</span><p>{profile.bio || "Add a bio to shape this character's public identity."}</p>
          <div className="social-stats"><span><strong>{profile.following.toLocaleString()}</strong> Following</span><span><strong>{profile.followers.toLocaleString()}</strong> Followers</span></div>
        </div>
        <div className="social-form">
          <label>Display name<input value={profile.displayName} onChange={(e) => updateProfile({ displayName: e.target.value })} maxLength={80}/></label>
          <label>Username<input value={profile.handle} onChange={(e) => updateProfile({ handle: e.target.value.replace(/^@/, "") })} maxLength={32}/></label>
          <label>Avatar image URL<input value={profile.avatar} onChange={(e) => updateProfile({ avatar: e.target.value })} placeholder="https://…"/></label>
          <label>Bio<textarea value={profile.bio} onChange={(e) => updateProfile({ bio: e.target.value })} rows={3} maxLength={300}/></label>
          <div className="social-form-two"><label>Followers<input type="number" min="0" max="999999999" value={profile.followers} onChange={(e) => updateProfile({ followers: Math.max(0, Number(e.target.value)) })}/></label><label>Following<input type="number" min="0" max="999999999" value={profile.following} onChange={(e) => updateProfile({ following: Math.max(0, Number(e.target.value)) })}/></label></div>
          <div className="social-toggles"><label><input type="checkbox" checked={profile.private} onChange={(e) => updateProfile({ private: e.target.checked })}/><LockKeyhole size={14}/> Private account</label><label><input type="checkbox" checked={profile.verified} onChange={(e) => updateProfile({ verified: e.target.checked })}/><BadgeCheck size={14}/> Verified badge</label></div>
        </div>
      </div>
      <div className="social-feed-column">
        <div className="social-card post-composer"><div className="social-card-heading"><div><span className="social-kicker">PUBLISH</span><h2>New {platform === "x" ? "post" : "photo caption"}</h2></div><Sparkles size={18}/></div><textarea rows={4} value={postDraft} onChange={(e) => setPostDraft(e.target.value)} placeholder={platform === "x" ? "What's happening in this character's world?" : "Write a caption…"}/><div className="composer-footer"><span>{postDraft.length} characters</span><button className="social-primary" disabled={!postDraft.trim() || saving} onClick={publishPost}><Send size={14}/> Publish</button></div></div>
        <div className="social-feed-heading"><h2>Timeline</h2><span>{visiblePosts.length} posts</span></div>
        {visiblePosts.map((post) => <article className="social-card social-post" key={post.id}><div className="post-author"><span className="social-avatar">{profile.displayName.slice(0,1).toUpperCase()}</span><div><strong>{profile.displayName} {profile.verified && <BadgeCheck className="verified-icon" size={14}/>}</strong><small>@{profile.handle || "username"} · {new Date(post.createdAt).toLocaleString()}</small></div><button title="Delete post" onClick={() => void persist({ ...data, posts: data.posts.filter((item) => item.id !== post.id) })}><Trash2 size={14}/></button></div><p>{post.body}</p><div className="post-actions"><span>♡ {post.likes}</span><button onClick={() => replyTo(post)}><MessageCircle size={14}/> Reply ({post.replies.length})</button></div>{post.replies.map((reply, i) => <div className="post-reply" key={i}><MessageCircle size={12}/>{reply}</div>)}</article>)}
        {!visiblePosts.length && <div className="social-empty compact">No posts yet. Publish the first post for {character.displayName}.</div>}
      </div>
    </div>}
    {character && view === "stories" && <div className="social-card story-manager"><div className="social-card-heading"><div><span className="social-kicker">TIMELINE CONTROL</span><h2>Stories & scheduled moments</h2></div><CalendarClock size={20}/></div><div className="story-compose"><textarea value={storyDraft} onChange={(e) => setStoryDraft(e.target.value)} rows={3} placeholder="Write a story for this character…"/><label>Publish date & time<input type="datetime-local" value={storyDate} onChange={(e) => setStoryDate(e.target.value)}/></label><button className="social-primary" disabled={!storyDraft.trim() || saving} onClick={publishStory}><Plus size={14}/> Schedule story</button></div><div className="story-list">{visibleStories.map((story) => <article key={story.id}><div><strong>{new Date(story.scheduledAt).toLocaleString()}</strong><span>{new Date(story.scheduledAt).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</span></div><p>{story.body}</p><button onClick={() => void persist({ ...data, stories: data.stories.filter((item) => item.id !== story.id) })} aria-label="Delete story"><Trash2 size={14}/></button></article>)}{!visibleStories.length && <div className="social-empty compact">No stories scheduled for this character and platform.</div>}</div></div>}
    {view === "mindmap" && <div className="social-card mindmap-manager"><div className="social-card-heading"><div><span className="social-kicker">STORY ARCHITECTURE</span><h2>Fiction Mind Map</h2></div><Network size={20}/></div><p className="mindmap-description">Build a lightweight hierarchy of plots, characters, places and turning points. Each node is saved with this project.</p><div className="mindmap-compose"><input value={nodeDraft} onChange={(e) => setNodeDraft(e.target.value)} placeholder="New story node…"/><select value={nodeParent} onChange={(e) => setNodeParent(e.target.value)}><option value="">Root node</option>{data.nodes.map((node) => <option key={node.id} value={node.id}>↳ {node.text}</option>)}</select><button className="social-primary" onClick={addNode} disabled={!nodeDraft.trim() || saving}><Plus size={14}/> Add node</button></div><div className="mindmap-tree">{data.nodes.filter((node) => !node.parentId).map((node) => <div className="mindmap-root" key={node.id}><div><Network size={14}/><strong>{node.text}</strong><button onClick={() => void persist({ ...data, nodes: data.nodes.filter((item) => item.id !== node.id && item.parentId !== node.id) })}><Trash2 size={13}/></button></div>{data.nodes.filter((child) => child.parentId === node.id).map((child) => <div className="mindmap-child" key={child.id}><span>↳</span>{child.text}<button onClick={() => void persist({ ...data, nodes: data.nodes.filter((item) => item.id !== child.id) })}><X size={12}/></button></div>)}</div>)}{!data.nodes.length && <div className="social-empty compact">Add a root node to start mapping your fiction.</div>}</div></div>}
    {view === "workspace" && <div className="social-card fiction-manager"><div className="social-card-heading"><div><span className="social-kicker">PROJECT ORGANIZATION</span><h2>Personal Fiction Workspace</h2></div><Settings2 size={20}/></div><p>Organize this fiction into a category and archive it without deleting any conversations, characters or social content.</p><div className="fiction-settings"><label>Category<input value={categoryDraft || data.category} onChange={(e) => setCategoryDraft(e.target.value)} placeholder="e.g. Romance, Fantasy, AU"/></label><button className="social-primary" onClick={() => { void persist({ ...data, category: (categoryDraft || data.category).trim() || "Uncategorized" }); setCategoryDraft(""); }}><Check size={14}/> Save category</button></div><button className={data.archived ? "archive-toggle archived" : "archive-toggle"} onClick={() => void persist({ ...data, archived: !data.archived })}>{data.archived ? "Restore from archive" : "Move fiction to archive"} <span>{data.archived ? "Archived" : "Active"}</span></button><div className="fiction-meta"><span>Project: {project.name}</span><span>Characters: {characters.length}</span><span>Posts: {data.posts.length}</span><span>Stories: {data.stories.length}</span></div></div>}
    {error && <div className="social-error" role="alert">{error}<button onClick={() => setError("")}><X size={14}/></button></div>}
  </section>;
}
