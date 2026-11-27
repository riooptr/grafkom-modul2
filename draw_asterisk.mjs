import { Framebuffer, lineBresenham } from './raster.mjs';
import { mkdirSync } from 'node:fs';
const fb = new Framebuffer(201, 201);
for (let i=0; i<24; i++) {
  const a=i*Math.PI/12;
  lineBresenham(100,100,Math.round(100+80*Math.cos(a)),Math.round(100+80*Math.sin(a)),fb,[255,255,255]);
}
mkdirSync('out',{recursive:true}); fb.writePPM('out/asterisk.ppm');
