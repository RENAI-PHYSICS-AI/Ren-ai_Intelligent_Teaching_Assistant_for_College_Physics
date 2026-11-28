// Shared chart primitives for quantitative physics animations. Coordinates,
// curves and vectors are driven by model data rather than generated artwork.
export const C={bg:'#0a1f38',fg:'#c0e8d0',muted:'#b8c9d9',cyan:'#20c9d8',gold:'#f4c95d',orange:'#ed987d',white:'#f7fbff'};
const e=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
// Explicit physics-only notation whitelist. These are semantic suffixes, not
// variable products. Keep numbers, geometry, and state equations untouched.
// SVG native tspan baselines survive rasterization without Unicode glyph hacks.
export function scientificText(s){
 const value=String(s),pattern=/(?<![A-Za-z])(?:Kmax|Imax|uK|uP|E_L|kB(?=T)|Th|Tc|T𝒸|Q𝒸)/gu;
 let result='',cursor=0;
 for(const match of value.matchAll(pattern)){
  const token=match[0],base=token[0],sub=token==='E_L'?'L':token.endsWith('𝒸')?'c':token.slice(1);
  result+=e(value.slice(cursor,match.index))+e(base)+`<tspan baseline-shift="sub" font-size="72%">${e(sub)}</tspan>`;
  cursor=match.index+token.length;
 }
 return result+e(value.slice(cursor));
}
export const text=(x,y,s,size=30,color=C.fg,anchor='start')=>`<text x="${x}" y="${y}" fill="${color}" font-family="Microsoft YaHei,sans-serif" font-size="${size}" text-anchor="${anchor}">${scientificText(s)}</text>`;
export const line=(x1,y1,x2,y2,color=C.muted,width=4,dash='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}/>`;
export function arrow(x,y,dx,dy,color=C.cyan,width=5){const len=Math.hypot(dx,dy);if(len<.1)return '';const ux=dx/len,uy=dy/len,h=Math.min(18,len*.4),bx=x+dx-h*ux,by=y+dy-h*uy;return line(x,y,x+dx,y+dy,color,width)+`<path d="M ${x+dx} ${y+dy} L ${bx-7*uy} ${by+7*ux} L ${bx+7*uy} ${by-7*ux} Z" fill="${color}"/>`;}
export const circle=(x,y,r=9,color=C.cyan,fill=color)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${color}" fill="${fill}" stroke-width="3"/>`;
export const rect=(x,y,w,h,color=C.cyan,fill='none',rotate=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${color}" stroke-width="4"${rotate?` transform="rotate(${rotate},${x+w/2},${y+h/2})"`:''}/>`;
export const path=(points,color=C.cyan,width=5,close=false,fill='none')=>`<path d="${points.map((p,i)=>(i?'L':'M')+' '+p[0]+' '+p[1]).join(' ')}${close?' Z':''}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const curve=(f,a,b,n=180,color=C.cyan,width=5)=>path(Array.from({length:n+1},(_,i)=>f(a+(b-a)*i/n)),color,width);
export function axes(x,y,w,h,xlabel='x',ylabel='y'){return arrow(x,y,w,0,C.muted,3)+arrow(x,y,0,-h,C.muted,3)+text(x+w+8,y+35,xlabel,26,C.muted)+text(x-12,y-h-14,ylabel,26,C.muted,'end');}
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=u=>{u=clamp(u);return u*u*(3-2*u);};
export const sinc=x=>Math.abs(x)<1e-8?1:Math.sin(x)/x;
export const f3=x=>Number(x).toFixed(3);
export function chart({x=140,y=680,w=800,h=400,xmin=0,xmax=1,ymin=0,ymax=1,xlabel='x',ylabel='y',functions=[]}){
 const X=v=>x+(v-xmin)/(xmax-xmin)*w,Y=v=>y-(v-ymin)/(ymax-ymin)*h;
 let body=axes(x,y,w,h,xlabel,ylabel);
 for(const fn of functions)body+=curve(v=>[X(v),Y(fn.f(v))],xmin,xmax,fn.n||250,fn.color||C.cyan,fn.width||4);
 return {body,X,Y};
}
export function frameSvg(model,result){
 const title=model.videoTitle||model.title;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="${C.bg}"/>${text(70,69,title,43)}${text(70,123,model.subtitle||'',28,C.muted)}${result.body}${text(70,818,model.caption||'公式驱动模型，非实验实拍；画面与时间均为示意尺度',25,C.muted)}${text(70,865,result.footer||'',25,C.muted)}</svg>`;
}
