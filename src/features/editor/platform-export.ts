export const MOBILE_PROFILE_FRAME = { width: 390, height: 844, scale: 3 } as const;
export const MOBILE_POST_FRAME = { width: 390, height: 390, scale: 3 } as const;

import type { RenderMessage } from "./PlatformRenderer";

export type PlatformExportOptions = {
  platform: string;
  title: string;
  messages: RenderMessage[];
  format: "png" | "jpeg";
  scale: number;
  quality: number;
  loaded?: Map<string, HTMLImageElement>;
  os?: "ios" | "android";
};

type Colors = { background: string; surface: string; ink: string; muted: string; outgoing: string; incoming: string };
const colors: Record<string, Colors> = {
  imessage: { background:"#f4f4f8",surface:"#fff",ink:"#171820",muted:"#858995",outgoing:"#1687f8",incoming:"#e7e7ec" },
  whatsapp: { background:"#e7e1d7",surface:"#f9f5ed",ink:"#1d2823",muted:"#68756e",outgoing:"#d9fdd3",incoming:"#fff" },
  telegram: { background:"#dceaf2",surface:"#fff",ink:"#1b2a35",muted:"#73818b",outgoing:"#e4ffc9",incoming:"#fff" },
  messenger: { background:"#f2f3f5",surface:"#fff",ink:"#16181c",muted:"#777",outgoing:"#087cff",incoming:"#e4e6eb" },
  snapchat: { background:"#fff",surface:"#f3f3f3",ink:"#111",muted:"#666",outgoing:"#eef8ff",incoming:"#f2f2f2" },
  instagram: { background:"#fff",surface:"#fff",ink:"#161616",muted:"#777",outgoing:"#c13584",incoming:"#f1f1f1" },
  x: { background:"#000",surface:"#000",ink:"#e7e9ea",muted:"#71767b",outgoing:"#1d9bf0",incoming:"#202327" },
};

function rounded(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string) {
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=fill; ctx.fill();
}
function lines(ctx:CanvasRenderingContext2D,value:string,max:number):string[] {
  const words=value.split(/\s+/); const result:string[]=[]; let current="";
  for(const word of words) {
    const next=current?current+" "+word:word;
    if(current && ctx.measureText(next).width>max) { result.push(current); current=word; }
    else current=next;
    if(ctx.measureText(current).width>max) {
      let chunk="";
      for(const character of Array.from(current)) {
        const candidate=chunk+character;
        if(chunk && ctx.measureText(candidate).width>max) { result.push(chunk); chunk=character; }
        else chunk=candidate;
      }
      current=chunk;
    }
  }
  if(current) result.push(current);
  return result.length?result:[""];
}
function isRtlText(value:string):boolean {
  return /[\u0590-\u08ff]/.test(value);
}
function header(ctx:CanvasRenderingContext2D,title:string,platform:string,width:number,os:"ios"|"android") {
  const c=colors[platform];
  const bar=platform==="whatsapp"&&os==="android"?"#075e54":
    platform==="telegram"&&os==="android"?"#527da3":
    platform==="snapchat"&&os==="android"?"#fffc00":
    platform==="x"?"#000":c.surface;
  const ink=platform==="whatsapp"&&os==="android"||platform==="telegram"&&os==="android"||platform==="x"?"#fff":
    platform==="snapchat"?"#111":c.ink;
  ctx.fillStyle=bar;ctx.fillRect(0,0,width,150);
  ctx.fillStyle=ink;ctx.font="600 15px Segoe UI, Arial";ctx.fillText("9:41",32,24);
  ctx.textAlign="right";ctx.font="15px Segoe UI, Arial";ctx.fillText(os==="ios"?"●●●  Wi-Fi  ▰":"▴  Wi-Fi  ▰",width-30,24);ctx.textAlign="left";
  ctx.fillStyle=ink;ctx.font="700 34px Segoe UI, Arial";
  if(platform==="imessage") { ctx.textAlign="center";ctx.fillText(title,width/2,80);ctx.textAlign="left"; }
  else {
    ctx.fillText("‹",34,83);
    rounded(ctx,70,49,42,42,21,platform==="snapchat"?"#fff":c.outgoing);
    ctx.fillStyle=platform==="snapchat"?"#111":"#fff";ctx.font="700 19px Segoe UI, Arial";ctx.textAlign="center";ctx.fillText(title.slice(0,1).toUpperCase(),91,78);ctx.textAlign="left";
    ctx.fillStyle=ink;ctx.font="700 30px Segoe UI, Arial";ctx.fillText(title,128,76);
  }
  ctx.fillStyle=platform==="x"?"#71767b":c.muted;ctx.font="18px Segoe UI, Arial";
  ctx.textAlign=platform==="imessage"?"center":"left";
  ctx.fillText(platform==="x"?"@"+title.toLowerCase().replace(/[^a-z0-9_]/g,"")+" · Direct Messages":
    platform==="imessage"?"iMessage · Fictional conversation":
    platform==="whatsapp"?"online · fictional profile":
    platform==="telegram"?"last seen recently · fictional":
    "Fictional conversation · SCYLLA",platform==="imessage"?width/2:128,112);
  ctx.textAlign="left";
  ctx.fillStyle=ink;ctx.font="22px Segoe UI, Arial";ctx.textAlign="right";
  ctx.fillText(platform==="whatsapp"?"☎":platform==="telegram"?"☎":platform==="messenger"?"☎":platform==="instagram"?"⌕":platform==="snapchat"?"◉":"⋯",width-35,78);
  ctx.textAlign="left";
}
function drawAttachments(ctx:CanvasRenderingContext2D,message:RenderMessage,loaded:Map<string,HTMLImageElement>|undefined,x:number,y:number,maxWidth:number,ink:string):number {
  let offset=0;
  for(const item of message.media??[]) {
    const image=loaded?.get(item.id);
    if(image) {
      const factor=Math.min(1,maxWidth/image.width,420/image.height);
      const w=image.width*factor,h=image.height*factor;
      rounded(ctx,x-5,y+offset-5,w+10,h+10,14,"#ffffff");
      ctx.drawImage(image,x,y+offset,w,h);
      offset+=h+18;
    } else {
      rounded(ctx,x,y+offset,maxWidth,66,12,"#ffffff");
      ctx.fillStyle=ink;ctx.font="600 18px Segoe UI, Arial";
      ctx.fillText(item.mimeType.startsWith("audio/")?"♫  Voice message":"Attachment",x+18,y+offset+27);
      ctx.fillStyle="#777";ctx.font="14px Segoe UI, Arial";ctx.fillText(item.fileName,x+18,y+offset+49);
      offset+=78;
    }
  }
  return offset;
}
function footer(ctx:CanvasRenderingContext2D,y:number,width:number,ink:string) {
  ctx.fillStyle=ink; ctx.font="16px Segoe UI, Arial"; ctx.textAlign="center";
  ctx.fillText("SCYLLA · Fictional mockup · Not affiliated with or sent through this platform",width/2,y);
  ctx.textAlign="left";
}

export async function renderPlatformExport(options:PlatformExportOptions):Promise<Blob> {
  const width=1080, scale=Math.max(1,Math.min(3,options.scale)), c=colors[options.platform], os=options.os??"ios";
  const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
  if(!ctx) throw new Error("Canvas is unavailable.");
  const contentWidth=width-180;
  ctx.font="500 25px Segoe UI, Arial";
  const prepared=options.messages.map(message=>{
    const rtl=isRtlText(message.body);
    ctx.direction=rtl?"rtl":"ltr";
    return {message,rtl,wrapped:lines(ctx,message.body||"Attachment",contentWidth-64)};
  });
  const cardHeights=prepared.map(({message,wrapped})=>Math.max(112,wrapped.length*37+72)+(message.media??[]).reduce((sum,item)=>{const image=options.loaded?.get(item.id);return sum+(image?Math.min(420,640*image.height/image.width)+18:78);},0));
  const rowSpacing=options.platform==="x"?58:24;
  const height=Math.min(8000,Math.max(1120,220+cardHeights.reduce((sum,n)=>sum+n+rowSpacing,0)+100));
  if(220+cardHeights.reduce((sum,n)=>sum+n+rowSpacing,0)+100>8000) throw new Error("This conversation is too long for one image. Export a smaller selection.");
  canvas.width=width*scale; canvas.height=height*scale; ctx.scale(scale,scale);
  ctx.fillStyle=c.background; ctx.fillRect(0,0,width,height);
  header(ctx,options.title,options.platform,width,options.os??"ios");
  let y=190;
  for(const {message,rtl,wrapped} of prepared) {
    const isOut=message.direction==="outgoing";
    const textHeight=wrapped.length*37;
    ctx.font="500 25px Segoe UI, Arial";
    const maxText=Math.max(0,...wrapped.map(line=>ctx.measureText(line).width));
    const bubbleWidth=Math.min(contentWidth,Math.max(260,maxText+64));
    const x=isOut?width-90-bubbleWidth:90;
    const h=Math.max(112,textHeight+72);
    if(options.platform==="instagram") {
      rounded(ctx,x,y,bubbleWidth,h,28,isOut?"#b64c9a":c.incoming);
      if(isOut) { const g=ctx.createLinearGradient(x,y,x+bubbleWidth,y+h);g.addColorStop(0,"#833ab4");g.addColorStop(1,"#e1306c");rounded(ctx,x,y,bubbleWidth,h,28,g as unknown as string); }
    } else if(options.platform==="snapchat") {
      rounded(ctx,x,y,bubbleWidth,h,options.platform==="snapchat"?9:22,isOut?"#eef8ff":"#f1f1f1");
      ctx.fillStyle=isOut?"#00a8e8":"#ffcf00";ctx.fillRect(x,y,5,h);
    } else {
      const radius=options.platform==="imessage"?(os==="ios"?30:18):
        options.platform==="whatsapp"?(os==="ios"?16:9):
        options.platform==="telegram"?(os==="ios"?18:10):
        options.platform==="messenger"?(os==="ios"?22:16):22;
      rounded(ctx,x,y,bubbleWidth,h,radius,isOut?c.outgoing:c.incoming);
    }
    ctx.fillStyle=isOut&&["imessage","messenger","x"].includes(options.platform)?"#fff":c.ink;
    ctx.font="700 18px Segoe UI, Arial";
    if(options.platform==="telegram"||options.platform==="snapchat") ctx.fillText(message.author,x+25,y+28);
    ctx.font="500 25px Segoe UI, Arial";
    ctx.direction=rtl?"rtl":"ltr";
    ctx.textAlign=rtl?"right":"left";
    wrapped.forEach((line,i)=>ctx.fillText(line,rtl?x+bubbleWidth-25:x+25,y+(options.platform==="telegram"||options.platform==="snapchat"?62:49)+i*37));
    ctx.direction="ltr";
    ctx.textAlign="left";
    ctx.fillStyle=options.platform==="imessage"&&isOut?"#e8f4ff":c.muted;
    ctx.font="15px Segoe UI, Arial";ctx.textAlign="right";
    ctx.fillText(new Date(message.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}),x+bubbleWidth-18,y+h-12);
    ctx.textAlign="left";
    const mediaOffset=drawAttachments(ctx,message,options.loaded,x,y+h+10,Math.min(contentWidth,bubbleWidth),c.ink);
    y+=h+mediaOffset+20;
  }
  footer(ctx,height-28,width,c.muted);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not encode image.")),options.format==="png"?"image/png":"image/jpeg",options.quality));
}
