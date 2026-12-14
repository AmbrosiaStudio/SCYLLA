import type { RenderMessage } from "./PlatformRenderer";

type ExportOptions = { platform: string; title: string; messages: RenderMessage[]; format: "png" | "jpeg"; scale: number; quality: number };
type Theme = { bg: string; surface: string; text: string; muted: string; accent: string; incoming: string };
const palette: Record<string, Theme> = {
  imessage: { bg:"#f4f4f8", surface:"#fff", text:"#171820", muted:"#858995", accent:"#1687f8", incoming:"#e7e7ec" },
  x: { bg:"#000", surface:"#000", text:"#e7e9ea", muted:"#71767b", accent:"#1d9bf0", incoming:"#202327" },
  whatsapp: { bg:"#e7e1d7", surface:"#f9f5ed", text:"#1d2823", muted:"#68756e", accent:"#128c7e", incoming:"#fff" },
  telegram: { bg:"#e8f1f7", surface:"#fff", text:"#1b2a35", muted:"#73818b", accent:"#279bd8", incoming:"#fff" },
  instagram: { bg:"#fff", surface:"#fff", text:"#161616", muted:"#777", accent:"#c13584", incoming:"#f1f1f1" },
  messenger: { bg:"#f2f3f5", surface:"#fff", text:"#16181c", muted:"#777", accent:"#087cff", incoming:"#e4e6eb" },
  snapchat: { bg:"#fff", surface:"#fff", text:"#111", muted:"#666", accent:"#ffdf00", incoming:"#efefef" },
  tinder: { bg:"#fff", surface:"#fff", text:"#202124", muted:"#7a7a7a", accent:"#fe3c72", incoming:"#f3f3f3" },
  instagram_story: { bg:"#15131d", surface:"#282433", text:"#fff", muted:"#d0cbd8", accent:"#a77cff", incoming:"#282433" },
  notification: { bg:"#59657c", surface:"#ffffff", text:"#17191f", muted:"#717783", accent:"#6d5b8f", incoming:"#ffffff" }
};
function rounded(ctx: CanvasRenderingContext2D, x:number, y:number, w:number, h:number, r:number, color:string) {
  ctx.fillStyle=color; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
}
function wrap(ctx: CanvasRenderingContext2D, text:string, max:number) {
  const words=text.split(/\s+/); const lines:string[]=[]; let line="";
  for(const word of words) { const test=line?line+" "+word:word; if(ctx.measureText(test).width>max && line) { lines.push(line); line=word; } else line=test; }
  if(line) lines.push(line); return lines;
}
function loadImage(url:string):Promise<HTMLImageElement> {
  return new Promise((resolve,reject)=>{ const image=new Image(); image.onload=()=>resolve(image); image.onerror=()=>reject(new Error("Could not load an attached image.")); image.src=url; });
}
export async function renderConversationImage(options:ExportOptions):Promise<Blob> {
  const scale=Math.max(1,Math.min(3,options.scale)); const width=1080; const padding=76; const contentWidth=width-padding*2;
  const theme=palette[options.platform]??palette.imessage;
  const loaded=new Map<string,HTMLImageElement>();
  const media=options.messages.flatMap(message=>(message.media??[]).filter(item=>item.mimeType.startsWith("image/")).map(item=>({id:item.id,url:item.url})));
  await Promise.all(media.map(async item=>{try{loaded.set(item.id,await loadImage(item.url));}catch{/* unavailable attachments are represented by a placeholder */}}));
  const canvas=document.createElement("canvas"); const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Canvas is unavailable.");
  if(options.platform==="instagram_story") {
    canvas.width=width*scale;canvas.height=1920*scale;ctx.scale(scale,scale);
    renderStoryExport(ctx,options,loaded,width,1920);
    return encodeCanvas(canvas,options.format,options.quality);
  }
  if(options.platform==="notification") {
    ctx.font="24px Segoe UI, Arial";
    const height=Math.max(1200,430+options.messages.reduce((total,message)=>total+Math.max(150,112+wrap(ctx,message.body||"Attachment",750).length*38)+18,0));
    if(height>8000) throw new Error("Too many notifications for one image. Export a smaller selection.");
    canvas.width=width*scale;canvas.height=height*scale;ctx.scale(scale,scale);
    renderNotificationExport(ctx,options,width,height);
    return encodeCanvas(canvas,options.format,options.quality);
  }
  const imageHeight=(image:HTMLImageElement)=>Math.min(480,(contentWidth-30)*image.height/image.width);
  const lineHeight=37; let height=310;
  ctx.font="500 27px Segoe UI, Arial";
  for(const message of options.messages) {
    const lines=wrap(ctx,message.body,contentWidth-110);
    const mediaHeight=(message.media??[]).reduce((total,item)=>total+(loaded.has(item.id)?imageHeight(loaded.get(item.id)!)+24:94),0);
    height+=Math.max(100,lines.length*lineHeight+76)+mediaHeight+28;
  }
  height=Math.max(960,height+120);
  if(height>8000) throw new Error("This conversation is too long for one image. Split it into smaller conversations and export each part.");
  canvas.width=width*scale; canvas.height=height*scale; ctx.scale(scale,scale);
  ctx.fillStyle=theme.bg; ctx.fillRect(0,0,width,height);
  rounded(ctx,padding,42,contentWidth,112,28,theme.surface);
  ctx.fillStyle=theme.text; ctx.font="700 34px Segoe UI, Arial"; ctx.fillText(options.platform==="x"?"X · Posts":options.title,padding+32,104);
  ctx.fillStyle=theme.muted; ctx.font="20px Segoe UI, Arial"; ctx.fillText(options.title+" · FICTIONAL MOCKUP",padding+32,137);
  let y=194;
  for(const message of options.messages) {
    ctx.font="500 27px Segoe UI, Arial";
    const rtl=/[\u0590-\u08ff]/.test(message.body); ctx.direction=rtl?"rtl":"ltr";
    const lines=wrap(ctx,message.body,contentWidth-110);
    const maxLine=Math.max(0,...lines.map(line=>ctx.measureText(line).width));
    const hasImage=(message.media??[]).some(item=>loaded.has(item.id));
    const cardWidth=options.platform==="x"?contentWidth-10:Math.min(contentWidth-30,Math.max(hasImage?470:230,maxLine+62));
    const cardHeight=Math.max(100,lines.length*lineHeight+76);
    const x=options.platform==="x"?padding:(message.direction==="outgoing"?width-padding-cardWidth:padding);
    rounded(ctx,x,y,cardWidth,cardHeight,options.platform==="x"?18:30,options.platform==="x"?theme.surface:(message.direction==="outgoing"?theme.accent:theme.incoming));
    ctx.direction="ltr"; ctx.textAlign="left"; ctx.fillStyle=options.platform==="x"?theme.text:(message.direction==="outgoing"?"#fff":theme.text);
    ctx.font="700 20px Segoe UI, Arial"; ctx.fillText(message.author,x+27,y+32);
    ctx.font="500 27px Segoe UI, Arial"; ctx.direction=rtl?"rtl":"ltr"; ctx.textAlign=rtl?"right":"left";
    lines.forEach((line,index)=>ctx.fillText(line,rtl?x+cardWidth-27:x+27,y+68+index*lineHeight));
    ctx.direction="ltr"; ctx.textAlign="left"; ctx.fillStyle=theme.muted; ctx.font="16px Segoe UI, Arial";
    ctx.fillText(new Date(message.createdAt).toLocaleString(),x+27,y+cardHeight-10);
    y+=cardHeight+12;
    for(const item of message.media??[]) {
      const image=loaded.get(item.id);
      if(image) {
        const maxWidth=contentWidth-30; const factor=Math.min(maxWidth/image.width,480/image.height);
        const imageW=image.width*factor; const imageH=image.height*factor;
        const mediaX=message.direction==="outgoing"?width-padding-imageW:padding;
        rounded(ctx,mediaX-6,y-6,imageW+12,imageH+12,18,theme.surface);
        ctx.save(); ctx.beginPath(); ctx.roundRect(mediaX,y,imageW,imageH,12); ctx.clip(); ctx.drawImage(image,mediaX,y,imageW,imageH); ctx.restore();
        y+=imageH+22;
      } else {
        rounded(ctx,padding,y,contentWidth-20,76,14,theme.surface);
        ctx.fillStyle=theme.text; ctx.font="600 19px Segoe UI, Arial";
        ctx.fillText(item.mimeType.startsWith("audio/")?"♫  Voice message":"Attachment unavailable",padding+20,y+31);
        ctx.fillStyle=theme.muted; ctx.font="15px Segoe UI, Arial"; ctx.fillText(item.fileName,padding+20,y+55);
        y+=94;
      }
    }
    y+=16;
  }
  rounded(ctx,padding,height-90,contentWidth,50,14,theme.surface);
  ctx.fillStyle=theme.muted; ctx.font="18px Segoe UI, Arial";
  ctx.fillText("Created with SCYLLA · Fictional mockup · Not affiliated with the platform",padding+20,height-59);
  return encodeCanvas(canvas,options.format,options.quality);
}
export function downloadBlob(blob:Blob,fileName:string) {
  const url=URL.createObjectURL(blob); const anchor=document.createElement("a");
  anchor.href=url; anchor.download=fileName; anchor.click(); window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
