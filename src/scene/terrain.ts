// Metres relative to the centre of the East Gate. Only large-scale relief is
// taken from the DSM. Buildings, stadium and street grade have separate pads.
// See refs/terrain/profile.py and refs/terrain/README.md for sampling and limits.
import survey from './survey.json'
const {spacing,ox,oz,nx,nz,grid,grade}=survey
const clip=(s:number)=>Math.max(0,Math.min(1,s))
function smooth(s:number){s=clip(s);return s*s*(3-2*s)}
const mix=(x:number,y:number,t:number)=>x+(y-x)*t
export function relief(x:number,z:number){
 let u=Math.max(0,Math.min(nx-1.001,(x-ox)/spacing)),v=Math.max(0,Math.min(nz-1.001,(z-oz)/spacing))
 const a=Math.floor(u),b=Math.floor(v),k=b*nx+a
 return mix(mix(grid[k],grid[k+1],u-a),mix(grid[k+nx],grid[k+nx+1],u-a),v-b)*.1
}
// 0.1 mm samples at 25 cm intervals along chainage, PCHIP interpolated offline.
export function gradeAt(z:number){
 const i=Math.min(grade.length-1.01,Math.max(0,-z*4)),a=i|0
 return mix(grade[a],grade[a+1],i-a)*.0001
}
function green(x:number,z:number){
 // Localised crowned planting beds and swales. Never vary building foundations.
 return .069*Math.sin(.494*x+.26*z)*Math.sin(z*.521-.3*x)+.106*Math.sin(.066*z+.864*x)
}
export function elevation(x:number,z:number){
 const ax=Math.abs(x),s=-z
 const h=gradeAt(z)
 if(s<4 && ax<33 && z<51)return 0
 if(ax<=13.8&&s<370&&z<54)return h
 // The north sports terraces and the south building aprons hold a single grade.
 let raised=h
 if(x>13.8){
  const pad=mix(-.84,-1.345,smooth((s-173)/24))
  const f=smooth((x-13.8)/(s>=194?6.1:23.5))*smooth((s-5)/14)
  raised=mix(h,pad,f)
  if(x>31 && x<245 && s>50 && s<174){
   // The playing surface is sunken. The visible height of the west stairs in the
   // 2020 games photo gives ~3 m. The survey raster cannot resolve this edge.
   const d=Math.hypot(Math.max(0,Math.abs(x-138)-42.195),z+112)
   raised-=3*(1-smooth((d-54)/7))
  }
  if(x>14&&x<32&&s>24&&s<170)raised+=green(x,z)*Math.sin(3.14159*(x-14)/18)
 }else if(x< -13.8){
  let pad=mix(-.52,-.773,smooth((s-144)/23))
  pad=mix(pad,-1.278,smooth((s-207)/20))
  raised=mix(h,pad,smooth((ax-13.8)/17.7)*smooth((s-6)/22))
  if(ax<21.6&&s>22)raised+=green(x,z)*.68*Math.sin(3.14159*(ax-13.8)/7.8)
 }
 const lateral=smooth((ax-(x>0?255:165))/100)
 const west=smooth((s-(x>18?310:370))/91)
 const approach=smooth((z-54)/112)
 const distal=Math.max(lateral,west,approach)
 return distal>0?mix(raised,relief(x,z),distal):raised
}
