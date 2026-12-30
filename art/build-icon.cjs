// Rebuild the Windows multi-resolution icon from the original vector mark.
const fs=require('node:fs');
const {Resvg}=require('@resvg/resvg-js');
const {PNG}=require('pngjs');
process.chdir(__dirname);
const full=fs.readFileSync('mark.svg','utf8').trim();
// Keep just one glint, a wider gap between ingots and no hairline highlights at tray sizes.
const tiny=full.replace(/<path fill="#ffcc4e".*?\/>/,'')
 .replace(/<path d="M7 12H36.*?\/>/,'')
 .replace('stroke-width="7.5"','stroke-width="13"')
 .replace('x="24" y="32"','x="24" y="29"')
 .replace('x="48" y="63"','x="48" y="65"')
 .replace('x="0" y="63"','x="0" y="65"')
 .replace('M28 22C30 33 31 34 42 36 31 38 30 39 28 50 26 39 25 38 14 36 25 34 26 33 28 22Z','M27 15Q30 31 44 34 30 37 27 53 24 37 10 34 24 31 27 15Z');
function render(n){
 const svg=n<=24?tiny:full;
 return new Resvg(svg,{fitTo:{mode:'width',value:n}}).render().asPng();
}
function dib(n,png){
 const {data}=PNG.sync.read(png);
 const stride=Math.ceil(n/32)*4,mask=40+4*n*n;
 const b=Buffer.alloc(mask+n*stride);
 b.writeUInt32LE(40,0);b.writeUInt32LE(n,4);b.writeUInt32LE(n*2,8);
 b.writeUInt16LE(1,12);b.writeUInt16LE(32,14);b.writeUInt32LE(n*n*4,20);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*((n-y-1)*n+x),o=40+4*(y*n+x);
  if(!data[i+3]){b[mask+y*stride+(x>>3)]|=128>>(x%8);continue}
  b[o]=data[i+2];b[o+1]=data[i+1];b[o+2]=data[i];b[o+3]=data[i+3];
 }
 return b;
}
const sizes=[16,20,24,32,40,48,64,80,96,128,256];
const table=Buffer.alloc(6+sizes.length*16);
table.writeUInt16LE(1,2);table.writeUInt16LE(sizes.length,4);
let start=table.length;
const chunks=sizes.map((n,i)=>{
 const raw=render(n),data=n<=64?dib(n,raw):raw;
 const offset=6+i*16;
 table[offset]=table[offset+1]=n%256;
 table.writeUInt16LE(1,offset+4);table.writeUInt16LE(32,offset+6);
 table.writeUInt32LE(data.length,offset+8);table.writeUInt32LE(start,offset+12);
 start+=data.length;
 return data;
});
fs.writeFileSync('../my_icon.ico',Buffer.concat([table,...chunks]));
fs.writeFileSync('logo.png',render(512));
fs.writeFileSync('small.svg',tiny+'\n');

