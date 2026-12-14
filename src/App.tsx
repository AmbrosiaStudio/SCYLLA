import { useMemo, useState } from "react";
import {
  Archive, Bell, ChevronDown, CircleHelp, Command, FilePlus2, FolderOpen,
  LayoutGrid, MessageCircle, MoreHorizontal, Plus, Search, Settings2,
  Smartphone, Sparkles, Users, X,
} from "lucide-react";

type Project = { id: string; name: string; platform: string; updated: string; color: string };

const starterProjects: Project[] = [
  { id: "p1", name: "The Last Summer", platform: "iMessage · Group chat", updated: "Edited just now", color: "violet" },
  { id: "p2", name: "After the Signal", platform: "X · Social thread", updated: "Edited yesterday", color: "blue" },
  { id: "p3", name: "Midnight in June", platform: "Instagram · Direct messages", updated: "Edited 3 days ago", color: "amber" },
];

function App() {
  const [projects, setProjects] = useState(starterProjects);
  const [query, setQuery] = useState("");
  const [activeNav, setActiveNav] = useState("All projects");
  const [showCreate, setShowCreate] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [notice, setNotice] = useState("Your workspace is ready");

  const filtered = useMemo(() => projects.filter((p) =>
    p.name.toLowerCase().includes(query.toLowerCase()) ||
    p.platform.toLowerCase().includes(query.toLowerCase())
  ), [projects, query]);

  function createProject() {
    const name = projectName.trim();
    if (!name) return;
    setProjects((current) => [{ id: crypto.randomUUID(), name, platform: "New story · Not configured", updated: "Created just now", color: "green" }, ...current]);
    setProjectName("");
    setShowCreate(false);
    setNotice("Project created in this session");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">S</div>
          <div><div className="brand-name">SCYLLA</div><div className="brand-subtitle">FICTION STUDIO</div></div>
          <button className="icon-button sidebar-collapse" aria-label="Collapse sidebar"><Command size={16}/></button>
        </div>
        <button className="workspace-switch"><span className="workspace-avatar">A</span><span className="workspace-copy"><strong>Personal workspace</strong><small>Local workspace</small></span><ChevronDown size={15}/></button>
        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav">
          <button className={activeNav === "All projects" ? "nav-item active" : "nav-item"} onClick={() => setActiveNav("All projects")}><LayoutGrid size={17}/>All projects<span className="nav-count">{projects.length}</span></button>
          <button className={activeNav === "Recent" ? "nav-item active" : "nav-item"} onClick={() => setActiveNav("Recent")}><FolderOpen size={17}/>Recent</button>
          <button className={activeNav === "Characters" ? "nav-item active" : "nav-item"} onClick={() => setActiveNav("Characters")}><Users size={17}/>Characters</button>
          <button className={activeNav === "Archive" ? "nav-item active" : "nav-item"} onClick={() => setActiveNav("Archive")}><Archive size={17}/>Archive</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="storage-card"><div className="storage-heading"><span>LOCAL STORAGE</span><span>0.2 GB / 10 GB</span></div><div className="storage-track"><span/></div><small>Your stories stay on this device.</small></div>
          <button className="nav-item"><Settings2 size={17}/>Settings</button>
          <button className="nav-item"><CircleHelp size={17}/>Help & feedback</button>
          <div className="profile-row"><div className="profile-avatar">A</div><div><strong>Amir</strong><small>Personal account</small></div><MoreHorizontal size={18}/></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-separator">/</span><strong>{activeNav}</strong></div>
          <div className="topbar-actions"><div className="local-indicator"><span/>Saved locally</div><button className="icon-button" aria-label="Notifications"><Bell size={17}/></button><button className="help-button"><CircleHelp size={16}/> Help</button></div>
        </header>

        <section className="content">
          <div className="welcome-row"><div><div className="eyebrow">YOUR CREATIVE SPACE</div><h1>Stories, in every format.</h1><p className="page-description">Build conversations, social posts, and entire fictional worlds — all in one place.</p></div><button className="button-primary" onClick={() => setShowCreate(true)}><Plus size={17}/> New project</button></div>

          <div className="quick-actions">
            <button className="quick-card" onClick={() => setShowCreate(true)}><span className="quick-icon purple"><MessageCircle size={19}/></span><span><strong>New conversation</strong><small>Start a fictional chat</small></span><Plus size={16}/></button>
            <button className="quick-card" onClick={() => setShowCreate(true)}><span className="quick-icon blue"><Smartphone size={19}/></span><span><strong>Social post</strong><small>Create a feed or thread</small></span><Plus size={16}/></button>
            <button className="quick-card" onClick={() => setShowCreate(true)}><span className="quick-icon orange"><Sparkles size={19}/></span><span><strong>Explore templates</strong><small>Start with a platform layout</small></span><Plus size={16}/></button>
          </div>

          <div className="section-heading"><div><h2>{activeNav}</h2><p>{activeNav === "All projects" ? "Pick up where you left off." : "Your workspace, neatly organized."}</p></div><div className="project-tools"><label className="search-field"><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects..." /><kbd>⌘ K</kbd></label><button className="filter-button"><span>Recently edited</span><ChevronDown size={15}/></button></div></div>

          <div className="project-grid">
            {filtered.map((project) => <article className="project-card" key={project.id}>
              <div className={"project-preview " + project.color}><div className="preview-top"><span className="preview-dot"/><span className="preview-dot"/><span className="preview-dot"/></div><div className="preview-phone"><div className="preview-status">9:41</div><div className="preview-contact"><span className="contact-avatar">{project.name.slice(0,1)}</span><span>{project.platform.split(" · ")[0]}</span></div><div className="bubble incoming">We should talk about what happened.</div><div className="bubble outgoing">I know. I've been thinking too.</div><div className="bubble incoming short">Tonight?</div></div><span className="preview-watermark">FICTIONAL PREVIEW</span></div>
              <div className="project-card-body"><div className="project-title-row"><h3>{project.name}</h3><button className="icon-button tiny" aria-label={"More options for " + project.name}><MoreHorizontal size={17}/></button></div><p>{project.platform}</p><div className="project-meta"><span className="project-status"><span/>{project.updated}</span><span className="project-type">PROJECT</span></div></div>
            </article>)}
            <button className="new-project-card" onClick={() => setShowCreate(true)}><span className="new-project-icon"><FilePlus2 size={21}/></span><strong>Create a project</strong><small>Start with a blank canvas</small></button>
          </div>
          {filtered.length === 0 && <div className="empty-state"><Search size={25}/><strong>No projects found</strong><span>Try another search term.</span></div>}
          <footer className="content-footer"><span>SCYLLA <span className="footer-dot">·</span> Built for stories, not screenshots.</span><span>All content is fictional. Not affiliated with the platforms shown.</span></footer>
        </section>
      </main>

      {showCreate && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreate(false); }}><section className="create-modal" role="dialog" aria-modal="true" aria-labelledby="create-title"><div className="modal-heading"><div><span className="eyebrow">A NEW CANVAS</span><h2 id="create-title">Give your story a name.</h2></div><button className="icon-button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={18}/></button></div><p>Start with a name. You can choose its format and characters in the editor.</p><label className="field-label" htmlFor="project-name">PROJECT NAME</label><input id="project-name" className="text-input" autoFocus value={projectName} onChange={(e) => setProjectName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") createProject(); }} placeholder="e.g. The story we never told"/><div className="modal-actions"><button className="button-secondary" onClick={() => setShowCreate(false)}>Cancel</button><button className="button-primary" disabled={!projectName.trim()} onClick={createProject}>Create project <Plus size={16}/></button></div></section></div>}
      <div className="toast" aria-live="polite">{notice}</div>
    </div>
  );
}

export default App;
