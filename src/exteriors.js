import * as T from 'three'
import {canvas} from './fittings'
import {seed} from './artwork'
const pi=Math.PI
export function mosaic(){
 const tile=canvas(768,768,g=>{
   const rng=seed(716)
   g.fillStyle='#9a4726';g.fillRect(0,0,768,768)
   for(const x of [192,576])for(const y of [192,576]){
     g.fillStyle=rng()>.5?'#d99b4e':'#d18b39'
     g.fillRect(x-147,y-147,294,294)
     for(const dx of [-1,1])for(const dy of [-1,1]){
       g.strokeStyle='#562f23';g.lineWidth=1.5;g.strokeRect(x,y,dx*147,dy*147)
     }
   }
   for(let i=0;i<5;i++)for(let j=0;j<5;j++)if(i%2===j%2){
     g.save();g.translate(i*192,j*192)
     if(i%2){g.scale(.54,.54);g.rotate(pi/4)}
     g.fillStyle=i%2?'#354333':'#162327';g.fillRect(-45,-45,90,90)
     g.strokeStyle='#fff3ca';g.lineWidth=4
     for(let a=0;a<4;a++){
       g.rotate(pi/2);g.stroke(new Path2D('M0 0 C-38 -24 -9 -46 0 -22 C12 -46 36 -20 0 0 M21 17 Q36 23 36 36 Q20 32 21 17'))
     }
     g.restore()
   }
   for(let i=0;i<45000;i++){
     g.fillStyle=rng()<.4?'#fff8d71c':'#34110017';g.fillRect(rng()*768,rng()*768,rng()*4,rng()*3)
   }
 })
 tile.wrapS=tile.wrapT=T.RepeatWrapping
 return tile
}
export function outside({box,line,rod,add,barrier},slope){
 const iron=0x342c27,rust=0x6b4331
 const rand=seed(31),patches=new Map()
 function grass(x,y,z,h,k){
   const key=Math.floor(x/3)+','+Math.floor(y/3)
   if(!patches.has(key))patches.set(key,[[],[],[],[]])
   const verts=patches.get(key)
   for(let i=0;i<k;i++){
     const t=2*pi*rand(),dx=Math.sin(t),dy=Math.cos(t)
     const u=x+.086*(rand()-.5),v=y+.086*(rand()-.5),w=.002+.006*rand()
     const l=h*(.34+.69*rand()),s=.72*l*rand(),a=u+dx*s*.34,b=v+dy*s*.34,c=z+.62*l
     const p=[u-w*dy,v+w*dx,z],q=[u+w*dy,v-w*dx,z],r=[a-w*dy*.65,b+w*dx*.65,c],m=[a+w*dy*.65,b-w*dx*.65,c]
     verts[Math.floor(rand()*4)].push(...p,...q,...r,...r,...q,...m,...r,...m,u+s*dx,v+s*dy,z+l)
   }
 }
 const rail=[]
 const steps=[[4.175,-4.851,.071],[4.499,-4.821,.146],[4.82,-4.776,.21],[5.138,-4.713,.27],[5.452,-4.632,.335],[5.76,-4.534,.4],[6.063,-4.418,.47],[6.356,-4.282,.53],[6.639,-4.126,.59],[6.908,-3.948,.665],[7.16,-3.748,.74],[7.39,-3.524,.83],[7.594,-3.276,.94],[7.764,-3.005,1.08],[7.893,-2.712,1.23],[7.975,-2.401,1.4]]
 for(const [i,[x,y,a]] of steps.entries()){
   const z=(i+1)*.1785,dx=Math.cos(a),dy=Math.sin(a)
   const point=(u,v,w)=>[x+dx*u-dy*v,y+dy*u+dx*v,z+w]
   rail.push(point(0,.621,.847))
   if([0,4,8,12,15].includes(i)){
     rod(point(0,.621,-.016),point(0,.621,.85),.017,iron)
     rod(point(0,.621,.012),point(0,.621,.09),.033,iron)
     for(const side of [-1,1]){
       const spiral=[point(0,.621,.43)]
       for(let j=0;j<26;j++){
         const r=.09-.003*j,t=pi-j*.295
         spiral.push(point(side*(.088+r*Math.cos(t)),.621,.492+r*Math.sin(t)))
       }
       line(spiral,.009,iron)
     }
   }
   for(let j=0;j<74;j++){
     const s=j%2?1:-1,d=.72+rand()*(s>0?.61:Math.min(.48,.05+i*.02))
     const p=point((rand()-.5)*.349,s*d,-.185-rand()*.096)
     if(p[1]>-5.665)grass(...p,.36+rand()*.25,9)
   }
 }
 for(let i=1;i<rail.length;i++)barrier(rail[i-1],rail[i],.024)
 barrier([6.66,19.914,.98],[6.66,20.193,.98],.067)
 line([[4.01,-4.233,.906],[3.953,-4.233,.868],[3.9,-4.233,.945],[3.976,-4.233,.983],...rail,[7.37,-2.11,3.74]],.026,iron,0,100)
 // Sunken patio. Folded screen, iron grating and fence on the retaining wall.
 for(const y of [17.595,18.38,19.32,20.261])rod([6.515,y,1.4],[6.515,y,3.148],.022,iron)
 for(const z of [1.51,3.135])rod([6.515,17.58,z],[6.515,20.3,z],.021,iron)
 barrier([6.515,17.58,1.56],[6.515,20.285,1.56],.026)
 // One continuous mesh uses the frame's centreline all the way to the wall.
 for(let i=1;i<58;i++){
   const y=17.595+i*(20.261-17.595)/58
   rod([6.515,y,1.51],[6.515,y,3.135],.0023,iron,0,5)
 }
 for(let i=1;i<32;i++){
   const z=1.51+i*(3.135-1.51)/32
   rod([6.512,17.595,z],[6.512,20.261,z],.0023,iron,0,5)
 }
 for(let i=0;i<=42;i++)rand()
 for(let j=0;j<200;j++){
   const p=rand()
   grass(9.447+rand()*.63,20.28+p*2.119,.039+.95*p,.47,10)
   grass(6.37-rand()*.2,18.36+rand()*1.97,1.34,.32,7)
 }
 // Root each patch on the same triangle as the bank, including the tapered toe.
 for(let i=0;i<slope.length;i+=9){
   const [x,y,z,a,b,c,d,e,f]=slope.subarray(i,i+9)
   const area=Math.abs((a-x)*(e-y)-(b-y)*(d-x))*.5
   const count=Math.min(24,Math.floor(area*540+rand()))
   for(let j=0;j<count;j++){
     const s=Math.sqrt(rand()),t=rand()*s
     const u=x*(1-s)+a*(s-t)+d*t,v=y*(1-s)+b*(s-t)+e*t,w=z*(1-s)+c*(s-t)+f*t
     if(u>3.31&&u<7.26&&v> -4.32&&v<0&&w>=0)grass(u,v,w-.024,.117+.154*rand(),5)
   }
 }
 for(const verts of patches.values())verts.forEach((data,i)=>{
   if(!data.length)return
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(data,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(data.length*2/3),2))
   g.computeVertexNormals()
   add(g,[0,0,0],[0x485c28,0x596f34,0x354922,0x75863b][i])
 })
}
export function service({face,box,rod,bead,attach,barrier}){
 barrier([8.018,12.758,.35],[8.018,12.818,.35],.154)
 for(const [x,a,b] of [[3.103,.33,1.67],[3.103,2.63,3.39],[4.017,.33,2.412]])rod([x,a,1.156],[x,b,1.156],.016,0xfaf2e1)
 const sign=icons=>canvas(450,icons?450:148,(g,w,h)=>{
   g.fillStyle='#592d1b';g.fillRect(0,0,w,h);g.fillStyle='#1c1612';g.fillRect(14,14,w-28,h-28)
   g.fillStyle='#fff8f0';g.textAlign='center';g.font='bold 84px Arial'
   g.fillText(icons?'Baños':'← BAÑO',225,h-43)
   if(icons)for(const x of [143,307]){
     g.beginPath();g.arc(x,78,29,0,2*pi);g.fill()
     g.fillRect(x-30,115,60,113)
     for(const s of [-1,1]){
       g.fillRect(x-12+18*s,208,24,95)
       g.fillRect(x-8+45*s,123,16,84)
     }
     if(x===143)g.fill(new Path2D('M141 91L84 243H201Z'))
   }
 })
 for(const z of [1.427,1.893]){
   box([8.211,15.765,z],[.037,.326,.118],0x633624)
   face([8.191,15.765,z],.319,.115,-pi/2,sign(false),.29)
 }
 box([8.018,12.788,.26],[.291,.279,.52],0x211f20,0,.024)
 box([8.018,12.788,.519],[.318,.306,.052],0x121113,0,.012)
 attach('service')
 face([8.68,16.386,1.58],.278,.278,pi+.357,sign(true),.31)
 attach('wash')
 box([7.926,17.763,1.495],[.018,.743,.826],0xc49671,0,.007,.21)
 for(const y of [17.397,17.766,18.131])box([7.911,y,1.491],[.036,.042,.877],0x38534d,0,.007)
 for(const z of [.154,.891,1.07,1.921])box([7.912,17.763,z],[.034,.757,.04],0x415851,0,.007)
 for(const y of [17.398,18.129])box([7.912,y,.52],[.033,.038,.76],0x415851,0,.007)
 rod([7.934,18.151,.968],[7.841,18.151,.968],.018,0xb78747)
 bead([7.842,18.151,.968],.03,0xc4965a)
 attach('')
}
