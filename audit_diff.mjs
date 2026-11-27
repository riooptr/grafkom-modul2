import { load } from './compare.mjs';
import {Framebuffer} from './raster.mjs';
import {loadPlan,makeWorldToScreen} from './plan.mjs';
const a=Framebuffer.readPPM('out/plan_scratch.ppm'),b=await load('plan_three.png'), p=loadPlan(), w2s=makeWorldToScreen(p,a.h), lines=[];
for(const poly of [...p.polylines,{...p.silhouette,closed:true}]) { const points=poly.points.map(w2s); for(let i=0;i<points.length-1;i++)lines.push([points[i],points[i+1]]);if(poly.closed) lines.push([points.at(-1),points[0]]); }
let count=0, within1=0, within2=0, within3=0, far=[];
for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const i=y*a.w+x,j=i*3,k=i*3;if(a.data[j]===b.data[k]&&a.data[j+1]===b.data[k+1]&&a.data[j+2]===b.data[k+2])continue;count++;let min=Infinity;for(const [u,v] of lines){let dx=v[0]-u[0],dy=v[1]-u[1],t=((x+.5-u[0])*dx+(y+.5-u[1])*dy)/(dx*dx+dy*dy||1);t=Math.max(0,Math.min(1,t));min=Math.min(min,Math.hypot(x+.5-u[0]-t*dx,y+.5-u[1]-t*dy));}if(min<=1)within1++;if(min<=2)within2++;if(min<=3)within3++;else if(far.length<5)far.push([x,y,min]);}
console.log({count,within1,within2,within3,far});
