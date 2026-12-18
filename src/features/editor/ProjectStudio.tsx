import "./XProfileMaker.css";
import "./SocialWorkspace.css";
import { useState } from "react";
import { ArrowLeft, MessageSquare, UserRound, Sparkles } from "lucide-react";
import Editor from "./Editor";
import XProfileMaker from "./XProfileMaker";
import SocialWorkspace from "./SocialWorkspace";
type Project={id:string;name:string;platform:string;category:string;archived:boolean;createdAt:string;updatedAt:string};
export default function ProjectStudio({project,onBack}:{project:Project;onBack:()=>void}){
 const [view,setView]=useState<"messages"|"profile"|"universe">("messages");
 return <div className="studio-shell"><nav className="studio-switcher" aria-label="Project studio sections">
  <button className="studio-back" onClick={onBack}><ArrowLeft size={16}/> Projects</button><strong className="studio-project-name">{project.name}</strong>
  <div className="studio-tabs"><button className={view==="messages"?"active":""} onClick={()=>setView("messages")}><MessageSquare size={15}/> Conversations</button><button className={view==="universe"?"active":""} onClick={()=>setView("universe")}><Sparkles size={15}/> Character Universe</button><button className={view==="profile"?"active":""} onClick={()=>setView("profile")}><UserRound size={15}/> X profile maker</button></div>
 </nav>{view==="messages"?<Editor project={project} onBack={onBack} onNavigate={setView}/>:view==="universe"?<SocialWorkspace project={project}/>:<XProfileMaker project={project}/>}</div>;
}
