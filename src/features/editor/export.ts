import { renderPlatformExport } from "./platform-export";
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

function encodeCanvas(canvas: HTMLCanvasElement, format: "png" | "jpeg", quality: number): Promise<Blob> {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not encode image.")),format==="png"?"image/png":"image/jpeg",quality));
}
function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x:number,y:number,w:number,h:number) {
  const scale=Math.max(w/image.width,h/image.height);
  const sourceWidth=w/scale, sourceHeight=h/scale;
  const sx=(image.width-sourceWidth)/2, sy=(image.height-sourceHeight)/2;
  ctx.drawImage(image,sx,sy,sourceWidth,sourceHeight,x,y,w,h);
}
function renderStoryExport(ctx:CanvasRenderingContext2D,options:ExportOptions,loaded:Map<string,HTMLImageElement>,width:number,height:number) {
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,"#29233b"); gradient.addColorStop(.55,"#15131d"); gradient.addColorStop(1,"#08090d");
  ctx.fillStyle=gradient; ctx.fillRect(0,0,width,height);
  rounded(ctx,68,34,width-136,9,6,"#ffffff55");
  rounded(ctx,68,34,(width-136)*.68,9,6,"#fff");
  const latest=options.messages[options.messages.length-1];
  ctx.fillStyle="#fff"; ctx.font="700 30px Segoe UI, Arial";
  ctx.fillText(options.title,88,112);
  ctx.fillStyle="#d8d2e3"; ctx.font="20px Segoe UI, Arial";
  ctx.fillText("FICTIONAL STORY · SCYLLA",88,150);
  const stage={x:54,y:190,w:width-108,h:height-390};
  rounded(ctx,stage.x,stage.y,stage.w,stage.h,38,"#302b3d");
  const imageItem=latest?.media?.find(item=>item.mimeType.startsWith("image/"));
  const image=imageItem?loaded.get(imageItem.id):undefined;
  ctx.save(); ctx.beginPath(); ctx.roundRect(stage.x,stage.y,stage.w,stage.h,38); ctx.clip();
  if(image) drawCover(ctx,image,stage.x,stage.y,stage.w,stage.h);
  else {
    const inner=ctx.createLinearGradient(stage.x,stage.y,stage.x+stage.w,stage.y+stage.h);
    inner.addColorStop(0,"#64517f");inner.addColorStop(1,"#242033");ctx.fillStyle=inner;ctx.fillRect(stage.x,stage.y,stage.w,stage.h);
  }
  const shade=ctx.createLinearGradient(0,stage.y+stage.h*.55,0,stage.y+stage.h);
  shade.addColorStop(0,"#00000000");shade.addColorStop(1,"#000000b8");ctx.fillStyle=shade;ctx.fillRect(stage.x,stage.y,stage.w,stage.h);
  ctx.restore();
  const body=latest?.body||"Your story begins here.";
  ctx.font="600 42px Segoe UI, Arial";ctx.fillStyle="#fff";
  const rawLines=wrap(ctx,body,stage.w-100);
  const lines=rawLines.length>8?["…",...rawLines.slice(-7)]:rawLines;
  const lineStart=stage.y+stage.h-90-lines.length*54;
  ctx.save();ctx.beginPath();ctx.roundRect(stage.x,stage.y,stage.w,stage.h,38);ctx.clip();
  lines.forEach((line,index)=>ctx.fillText(line,stage.x+50,lineStart+index*54));
  ctx.restore();
  ctx.fillStyle="#e4dfeb";ctx.font="20px Segoe UI, Arial";
  ctx.fillText(latest?latest.author:options.title,stage.x+50,stage.y+stage.h-35);
  rounded(ctx,68,height-125,width-136,64,32,"#ffffff20");
  ctx.strokeStyle="#ffffffaa";ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(68,height-125,width-136,64,32);ctx.stroke();
  ctx.fillStyle="#fff";ctx.font="22px Segoe UI, Arial";ctx.fillText("Reply to story…",96,height-85);
  ctx.textAlign="right";ctx.fillText("♡",width-100,height-85);ctx.textAlign="left";
  ctx.fillStyle="#d4d0dc";ctx.font="16px Segoe UI, Arial";
  ctx.fillText("Fictional mockup · Not affiliated with Instagram",68,height-30);
}
function renderNotificationExport(ctx:CanvasRenderingContext2D,options:ExportOptions,width:number,height:number) {
  const background=ctx.createLinearGradient(0,0,width,height);
  background.addColorStop(0,"#9aa4b8");background.addColorStop(.55,"#59657c");background.addColorStop(1,"#343e53");
  ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#fff";ctx.font="200 112px Segoe UI, Arial";ctx.textAlign="center";ctx.fillText("9:41",width/2,165);
  ctx.font="26px Segoe UI, Arial";ctx.fillText(new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"}),width/2,215);
  ctx.textAlign="left";ctx.font="700 22px Segoe UI, Arial";ctx.fillText("NOTIFICATIONS · FICTIONAL MOCKUP",62,310);
  let y=350;
  for(const [index,message] of options.messages.entries()) {
    ctx.font="25px Segoe UI, Arial";const lines=wrap(ctx,message.body||"Attachment",750);
    const cardHeight=Math.max(150,112+lines.length*38);
    rounded(ctx,48,y,width-96,cardHeight,28,"#f7f8fb");
    rounded(ctx,76,y+26,58,58,15,"#6d5b8f");
    ctx.fillStyle="#fff";ctx.font="700 27px Segoe UI, Arial";ctx.textAlign="center";ctx.fillText(options.title.slice(0,1).toUpperCase(),105,y+64);
    ctx.textAlign="left";ctx.fillStyle="#252832";ctx.font="700 23px Segoe UI, Arial";ctx.fillText(options.title,158,y+50);
    ctx.fillStyle="#737986";ctx.font="17px Segoe UI, Arial";ctx.textAlign="right";ctx.fillText((index+1)+"m ago",width-82,y+50);
    ctx.textAlign="left";ctx.fillStyle="#252832";ctx.font="24px Segoe UI, Arial";
    lines.forEach((line,lineIndex)=>ctx.fillText(line,158,y+90+lineIndex*34));
    ctx.fillStyle="#777d89";ctx.font="16px Segoe UI, Arial";ctx.fillText(message.author+" · SCYLLA",158,y+cardHeight-18);
    y+=cardHeight+18;
  }
  ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="17px Segoe UI, Arial";
  ctx.fillText("SCYLLA · Fictional notifications · Nothing was sent to a device",width/2,height-30);
  ctx.textAlign="left";
}

export async function renderConversationImage(options:ExportOptions):Promise<Blob> {
  const scale=Math.max(1,Math.min(3,options.scale)); const width=1080; const padding=76; const contentWidth=width-padding*2;
  const platform=options.platform.replace(/_(ios|android)$/,"");
  const os=options.platform.endsWith("_android")?"android":"ios";
  const normalizedOptions={...options,platform};
  const theme=palette[platform]??palette.imessage;
  const loaded=new Map<string,HTMLImageElement>();
  const media=options.messages.flatMap(message=>(message.media??[]).filter(item=>item.mimeType.startsWith("image/")).map(item=>({id:item.id,url:item.url})));
  await Promise.all(media.map(async item=>{try{loaded.set(item.id,await loadImage(item.url));}catch{/* unavailable attachments are represented by a placeholder */}}));
  const canvas=document.createElement("canvas"); const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Canvas is unavailable.");
  if(platform==="instagram_story") {
    canvas.width=width*scale;canvas.height=1920*scale;ctx.scale(scale,scale);
    renderStoryExport(ctx,normalizedOptions,loaded,width,1920);
    return encodeCanvas(canvas,options.format,options.quality);
  }
  if(platform==="notification") {
    ctx.font="24px Segoe UI, Arial";
    const height=Math.max(1200,430+options.messages.reduce((total,message)=>total+Math.max(150,112+wrap(ctx,message.body||"Attachment",750).length*38)+18,0));
    if(height>8000) throw new Error("Too many notifications for one image. Export a smaller selection.");
    canvas.width=width*scale;canvas.height=height*scale;ctx.scale(scale,scale);
    renderNotificationExport(ctx,normalizedOptions,width,height);
    return encodeCanvas(canvas,options.format,options.quality);
  }
  if (["imessage","x","whatsapp","telegram","instagram","messenger","snapchat"].includes(platform)) {
    return renderPlatformExport({ ...normalizedOptions, os, loaded });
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
  ctx.fillStyle=theme.text; ctx.font="700 34px Segoe UI, Arial"; ctx.fillText(platform==="x"?"X · Direct Messages":options.title,padding+32,104);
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
