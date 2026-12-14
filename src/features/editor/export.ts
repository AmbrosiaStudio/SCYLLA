import type { RenderMessage } from "./PlatformRenderer";

type ExportOptions = { platform: string; title: string; messages: RenderMessage[]; format: "png" | "jpeg"; scale: number; quality: number };
const palette:Record<string,{bg:string;surface:string;text:string;muted:string;accent:string;incoming:string}> = {
  imessage:{bg:"#f4f4f8",surface:"#fff",text:"#171820",muted:"#858995",accent:"#1687f8",incoming:"#e7e7ec"},
  x:{bg:"#000",surface:"#000",text:"#e7e9ea",muted:"#71767b",accent:"#1d9bf0",incoming:"#202327"},
  whatsapp:{bg:"#e7e1d7",surface:"#f9f5ed",text:"#1d2823",muted:"#68756e",accent:"#128c7e",incoming:"#fff"},
  telegram:{bg:"#e8f1f7",surface:"#fff",text:"#1b2a35",muted:"#73818b",accent:"#279bd8",incoming:"#fff"},
  instagram:{bg:"#fff",surface:"#fff",text:"#161616",muted:"#777",accent:"#c13584",incoming:"#f1f1f1"},
  messenger:{bg:"#f2f3f5",surface:"#fff",text:"#16181c",muted:"#777",accent:"#087cff",incoming:"#e4e6eb"},
  snapchat:{bg:"#fff",surface:"#fff",text:"#111",muted:"#666",accent:"#ffdf00",incoming:"#efefef"},
  tinder:{bg:"#fff",surface:"#fff",text:"#202124",muted:"#7a7a7a",accent:"#fe3c72",incoming:"#f3f3f3"}
};
function rounded(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,color:string){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function wrap(ctx:CanvasRenderingContext2D,text:string,max:number){const words=text.split(/\s+/);const lines:string[]=[];let line="";for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>max&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);return lines;}
export async function renderConversationImage(options:ExportOptions):Promise<Blob>{
  const scale=Math.max(1,Math.min(3,options.scale));const width=1080;const padding=76;const contentWidth=width-padding*2;
  const theme=palette[options.platform]??palette.imessage;const ctxCanvas=document.createElement("canvas");const ctx=ctxCanvas.getContext("2d");if(!ctx)throw new Error("Canvas is unavailable.");
  const lineHeight=37;let height=360;
  ctx.font="500 27px Segoe UI, Arial";
  for(const m of options.messages){const lines=wrap(ctx,m.body,contentWidth-100);height+=Math.max(110,lines.length*lineHeight+100)+(m.media?.length??0)*260;}
  height=Math.max(960,Math.min(height,12000));ctxCanvas.width=width*scale;ctxCanvas.height=height*scale;ctx.scale(scale,scale);
  ctx.fillStyle=theme.bg;ctx.fillRect(0,0,width,height);
  rounded(ctx,padding,42,contentWidth,112,28,theme.surface);
  ctx.fillStyle=theme.text;ctx.font="700 34px Segoe UI, Arial";ctx.fillText(options.platform==="x"?"𝕏":options.title,padding+32,104);
  ctx.fillStyle=theme.muted;ctx.font="20px Segoe UI, Arial";ctx.fillText((options.platform==="x"?"Posts · ":"")+options.title+" · FICTIONAL MOCKUP",padding+32,137);
  let y=194;
  for(const m of options.messages){
    ctx.font="500 27px Segoe UI, Arial";const lines=wrap(ctx,m.body,contentWidth-110);const maxLine=Math.max(0,...lines.map(line=>ctx.measureText(line).width));const cardWidth=Math.min(contentWidth-30,Math.max(230,maxLine+62));const cardHeight=Math.max(104,lines.length*lineHeight+78);const x=m.direction==="outgoing"?width-padding-cardWidth:padding;
    rounded(ctx,x,y,cardWidth,cardHeight,options.platform==="x"?22:34,options.platform==="x"?theme.surface:(m.direction==="outgoing"?theme.accent:theme.incoming));
    ctx.fillStyle=options.platform==="x"?theme.text:(m.direction==="outgoing"?"#fff":theme.text);ctx.font="700 20px Segoe UI, Arial";ctx.fillText(m.author,x+27,y+34);
    ctx.font="500 27px Segoe UI, Arial";lines.forEach((line,i)=>ctx.fillText(line,x+27,y+69+i*lineHeight));
    ctx.fillStyle=theme.muted;ctx.font="16px Segoe UI, Arial";ctx.fillText(new Date(m.createdAt).toLocaleString(),x+27,y+cardHeight-12);
    y+=cardHeight+24;
  }
  rounded(ctx,padding,height-90,contentWidth,50,14,theme.surface);ctx.fillStyle=theme.muted;ctx.font="18px Segoe UI, Arial";ctx.fillText("Created with SCYLLA · Fictional mockup · Not affiliated with the platform",padding+20,height-59);
  return await new Promise((resolve,reject)=>ctxCanvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not encode image.")),options.format==="png"?"image/png":"image/jpeg",options.quality));
}
export function downloadBlob(blob:Blob,fileName:string){const url=URL.createObjectURL(blob);const anchor=document.createElement("a");anchor.href=url;anchor.download=fileName;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
