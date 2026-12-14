import "./XProfileMaker.css";
import { useState } from "react";
import { ArrowLeft, MessageSquare, UserRound } from "lucide-react";
import Editor from "./Editor";
import XProfileMaker from "./XProfileMaker";
type Project={id:string;name:string;platform:string;createdAt:string;updatedAt:string};
export default function ProjectStudio({project,onBack}:{project:Project;onBack:()=>void}){
 const [view,setView]=useState<"messages"|"profile">("messages");
 return <div className="studio-shell"><nav className="studio-switcher" aria-label="Project studio sections">
  <button className="studio-back" onClick={onBack}><ArrowLeft size={16}/> Projects</button><strong className="studio-project-name">{project.name}</strong>
  <div className="studio-tabs"><button className={view==="messages"?"active":""} onClick={()=>setView("messages")}><MessageSquare size={15}/> Conversations</button><button className={view==="profile"?"active":""} onClick={()=>setView("profile")}><UserRound size={15}/> X profile maker</button></div>
 </nav>{view==="messages"?<Editor project={project} onBack={onBack}/>:<XProfileMaker project={project}/>}</div>;
}
