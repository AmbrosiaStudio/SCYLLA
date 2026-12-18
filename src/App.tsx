import { useEffect, useMemo, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  Archive, Bell, ChevronDown, CircleHelp, Command, FilePlus2, FolderOpen,
  LayoutGrid, MessageCircle, MoreHorizontal, Plus, Search, Settings2,
  Smartphone, Sparkles, Users, X, LoaderCircle, AlertCircle, ArrowUpRight,
} from "lucide-react";
import ProjectStudio from "./features/editor/ProjectStudio";

type Project = { id: string; name: string; platform: string; category: string; archived: boolean; createdAt: string; updatedAt: string };

function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState("");
  const [activeNav, setActiveNav] = useState("All projects");
  const [showCreate, setShowCreate] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice] = useState("Local workspace");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [projectMenuId, setProjectMenuId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [categoryDraft, setCategoryDraft] = useState("Uncategorized");
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [compactMode, setCompactMode] = useState(() => localStorage.getItem("scylla.compact") === "true");

  async function loadProjects() {
    if (!isTauri()) {
      setError("Open SCYLLA as the Windows desktop app to enable local project storage.");
      setLoading(false);
      return;
    }
    try {
      const items = await invoke<Project[]>("list_projects");
      setProjects(items);
      setError("");
    } catch (cause) {
      setError(String(cause));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadProjects(); }, []);

  const categories = useMemo(() => Array.from(new Set(projects.map((p) => p.category || "Uncategorized"))).sort((a,b) => a.localeCompare(b)), [projects]);
  const filtered = useMemo(() => projects.filter((p) => {
    const archiveMatch = activeNav === "Archive" ? p.archived : !p.archived;
    const categoryMatch = categoryFilter === "All categories" || p.category === categoryFilter;
    const queryMatch = p.name.toLowerCase().includes(query.toLowerCase()) || p.platform.toLowerCase().includes(query.toLowerCase()) || p.category.toLowerCase().includes(query.toLowerCase());
    return archiveMatch && categoryMatch && queryMatch;
  }), [projects, query, activeNav, categoryFilter]);

  async function createProject() {
    const name = projectName.trim();
    if (!name || saving) return;
    setSaving(true);
    setError("");
    try {
      const project = await invoke<Project>("create_project", { name });
      setProjects((current) => [project, ...current]);
      setProjectName("");
      setShowCreate(false);
      setActiveProject(project);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setSaving(false);
    }
  }

  async function saveProjectMetadata(project: Project, archived = project.archived) {
    try {
      const updated = await invoke<Project>("update_project_metadata", { projectId: project.id, name: project.name, category: categoryDraft.trim() || "Uncategorized", archived });
      setProjects((items) => items.map((item) => item.id === updated.id ? updated : item));
      setEditingProject(null); setProjectMenuId(null); setError("");
    } catch (cause) { setError(String(cause)); }
  }

  if (activeProject) {
    return <ProjectStudio project={activeProject} onBack={() => { setActiveProject(null); void loadProjects(); }} />;
  }

  return (
    <div className={compactMode ? "app-shell compact-projects" : "app-shell"}>
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">S</div>
          <div><div className="brand-name">SCYLLA</div><div className="brand-subtitle">FICTION STUDIO</div></div>
          <button className="icon-button sidebar-collapse" aria-label="Keyboard shortcuts"><Command size={16}/></button>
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
          <div className="storage-card"><div className="storage-heading"><span>LOCAL STORAGE</span><span>ON THIS DEVICE</span></div><div className="storage-track"><span/></div><small>Your stories stay on this device.</small></div>
          <button className="nav-item" onClick={() => setSettingsOpen(true)}><Settings2 size={17}/>Settings</button>
          <button className="nav-item"><CircleHelp size={17}/>Help & feedback</button>
          <div className="profile-row"><div className="profile-avatar">A</div><div><strong>Local workspace</strong><small>No account required</small></div><MoreHorizontal size={18}/></div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-separator">/</span><strong>{activeNav}</strong></div>
          <div className="topbar-actions"><div className="local-indicator"><span/>Saved on this device</div><button className="icon-button" aria-label="Settings" onClick={() => setSettingsOpen(true)}><Settings2 size={17}/></button><button className="help-button" onClick={() => setSettingsOpen(true)}><CircleHelp size={16}/> Help</button></div>
        </header>
        <section className="content">
          <div className="welcome-row"><div><div className="eyebrow">YOUR CREATIVE SPACE</div><h1>Stories, in every format.</h1><p className="page-description">Build conversations, social posts, and entire fictional worlds — all in one place.</p></div><button className="button-primary" onClick={() => setShowCreate(true)}><Plus size={17}/> New project</button></div>
          <div className="quick-actions">
            <button className="quick-card" onClick={() => setShowCreate(true)}><span className="quick-icon purple"><MessageCircle size={19}/></span><span><strong>New conversation</strong><small>Start a fictional chat</small></span><Plus size={16}/></button>
            <button className="quick-card" onClick={() => setShowCreate(true)}><span className="quick-icon blue"><Smartphone size={19}/></span><span><strong>Social post</strong><small>Create a feed or thread</small></span><Plus size={16}/></button>
            <button className="quick-card" onClick={() => setShowCreate(true)}><span className="quick-icon orange"><Sparkles size={19}/></span><span><strong>Explore formats</strong><small>Choose a platform layout</small></span><Plus size={16}/></button>
          </div>
          <div className="section-heading"><div><h2>{activeNav}</h2><p>{activeNav === "Archive" ? "Archived projects stay here until you restore them." : "Pick up where you left off."}</p></div><div className="project-tools"><select className="filter-button category-filter" aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option>All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select><label className="search-field"><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects..." /><kbd>Ctrl K</kbd></label><button className="filter-button"><span>Recently edited</span><ChevronDown size={15}/></button></div></div>
          {error && <div className="inline-alert"><AlertCircle size={16}/><span>{error}</span></div>}
          {loading ? <div className="loading-state"><LoaderCircle className="spin" size={22}/> Loading your projects…</div> : <div className="project-grid">
            {filtered.map((project, index) => <article className="project-card project-card-shell" key={project.id}>
              <button className="project-card-open" onClick={() => setActiveProject(project)}>
                <div className={"project-preview " + ["violet", "blue", "amber", "green"][index % 4]}><div className="preview-top"><span className="preview-dot"/><span className="preview-dot"/><span className="preview-dot"/></div><div className="preview-phone"><div className="preview-status">9:41</div><div className="preview-contact"><span className="contact-avatar">{project.name.slice(0,1).toUpperCase()}</span><span>Story preview</span></div><div className="bubble incoming">We should talk about what happened.</div><div className="bubble outgoing">I've been thinking too.</div><div className="bubble incoming short">Tonight?</div></div><span className="preview-watermark">FICTIONAL PREVIEW</span></div>
                <div className="project-card-body"><div className="project-title-row"><h3>{project.name}</h3><ArrowUpRight size={15}/></div><p>{project.platform === "unconfigured" ? "Not configured yet" : project.platform}</p><div className="project-meta"><span className="project-status"><span/>{new Date(project.updatedAt).toLocaleDateString()}</span><span className="project-type">{project.category || "Uncategorized"}</span></div></div>
              </button>
              <div className="project-card-menu"><button className="icon-button" aria-label={"Options for " + project.name} onClick={() => { setProjectMenuId(projectMenuId === project.id ? null : project.id); setCategoryDraft(project.category || "Uncategorized"); setEditingProject(project); }}><MoreHorizontal size={17}/></button>{projectMenuId === project.id && <div className="project-menu-popover"><button onClick={() => { setEditingProject(project); setProjectMenuId(null); }}>Rename / categorize</button><button onClick={() => void saveProjectMetadata(project, !project.archived)}>{project.archived ? "Restore project" : "Move to archive"}</button></div>}</div>
            </article>)}
            <button className="new-project-card" onClick={() => setShowCreate(true)}><span className="new-project-icon"><FilePlus2 size={21}/></span><strong>Create a project</strong><small>Start with a blank canvas</small></button>
          </div>}
          {!loading && filtered.length === 0 && !error && <div className="empty-state"><Search size={25}/><strong>{query ? "No projects found" : "Your story starts here"}</strong><span>{query ? "Try another search term." : "Create your first project to begin writing."}</span><button className="button-primary" onClick={() => setShowCreate(true)}><Plus size={16}/> Create project</button></div>}
          <footer className="content-footer"><span>SCYLLA <span className="footer-dot">·</span> Built for stories, not screenshots.</span><span>Fictional mockups only. Not affiliated with the platforms shown.</span></footer>
        </section>
      </main>
      {showCreate && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreate(false); }}><section className="create-modal" role="dialog" aria-modal="true" aria-labelledby="create-title"><div className="modal-heading"><div><span className="eyebrow">A NEW CANVAS</span><h2 id="create-title">Give your story a name.</h2></div><button className="icon-button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={18}/></button></div><p>Start with a name. You can choose its format and characters in the editor.</p><label className="field-label" htmlFor="project-name">PROJECT NAME</label><input id="project-name" className="text-input" autoFocus maxLength={120} value={projectName} onChange={(e) => setProjectName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void createProject(); }} placeholder="e.g. The story we never told"/><div className="modal-actions"><button className="button-secondary" onClick={() => setShowCreate(false)}>Cancel</button><button className="button-primary" disabled={!projectName.trim() || saving} onClick={() => void createProject()}>{saving ? <LoaderCircle className="spin" size={15}/> : "Create project"} <Plus size={16}/></button></div></section></div>}
      {settingsOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}><section className="create-modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div className="modal-heading"><div><span className="eyebrow">WORKSPACE PREFERENCES</span><h2 id="settings-title">Settings</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18}/></button></div><p>Configure how SCYLLA looks and behaves on this device.</p><label className="settings-toggle"><span><strong>Compact project cards</strong><small>Reduce spacing in the project library.</small></span><input type="checkbox" checked={compactMode} onChange={(e) => { setCompactMode(e.target.checked); localStorage.setItem("scylla.compact", String(e.target.checked)); }}/></label><div className="settings-info"><span>Storage</span><strong>Local SQLite database</strong><small>Your projects, conversations, characters and media remain on this device.</small></div><div className="settings-info"><span>Version</span><strong>SCYLLA 0.1.0</strong><small>Fictional mockup studio. Not affiliated with the platforms shown.</small></div><div className="modal-actions"><button className="button-primary" onClick={() => setSettingsOpen(false)}>Done</button></div></section></div>}
      {settingsOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}><section className="create-modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div className="modal-heading"><div><span className="eyebrow">WORKSPACE PREFERENCES</span><h2 id="settings-title">Settings</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18}/></button></div><p>Configure how SCYLLA looks and behaves on this device.</p><label className="settings-toggle"><span><strong>Compact project cards</strong><small>Reduce spacing in the project library.</small></span><input type="checkbox" checked={compactMode} onChange={(e) => { setCompactMode(e.target.checked); localStorage.setItem("scylla.compact", String(e.target.checked)); }}/></label><div className="settings-info"><span>Storage</span><strong>Local SQLite database</strong><small>Your projects, conversations, characters and media remain on this device.</small></div><div className="settings-info"><span>Version</span><strong>SCYLLA 0.1.0</strong><small>Fictional mockup studio. Not affiliated with the platforms shown.</small></div><div className="modal-actions"><button className="button-primary" onClick={() => setSettingsOpen(false)}>Done</button></div></section></div>}
      {editingProject && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditingProject(null); }}><section className="create-modal" role="dialog" aria-modal="true" aria-labelledby="project-edit-title"><div className="modal-heading"><div><span className="eyebrow">PROJECT DETAILS</span><h2 id="project-edit-title">Organize project</h2></div><button className="icon-button" onClick={() => setEditingProject(null)} aria-label="Close"><X size={18}/></button></div><label className="field-label">PROJECT NAME</label><input className="text-input" value={editingProject.name} maxLength={120} onChange={(e) => setEditingProject({...editingProject,name:e.target.value})}/><label className="field-label">GLOBAL CATEGORY</label><input className="text-input" list="project-categories" value={categoryDraft} maxLength={60} onChange={(e) => setCategoryDraft(e.target.value)} placeholder="Fantasy, Romance, AU…"/><datalist id="project-categories">{categories.map((category) => <option key={category} value={category}/>)}</datalist><div className="modal-actions"><button className="button-secondary" onClick={() => setEditingProject(null)}>Cancel</button><button className="button-primary" onClick={() => void saveProjectMetadata(editingProject)}>Save changes</button></div></section></div>}
      <div className="toast" aria-live="polite">{notice}</div>
    </div>
  );
}

export default App;
