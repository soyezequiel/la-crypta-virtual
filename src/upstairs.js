import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fixture,steel,walnut,fabric,alloy} from './pieces'
import {panel} from './prints'
import {canvas} from './fittings'

const pi=Math.PI,white=0xf3f0e8,wal=0x412e26,iron=0x342e26,bronze=0xc59e5e
const setup=(scene,home,title,pos=[0,0,6.08],angle=0,lights=[1.032,.986,.94])=>
 fixture(scene,home,title,pos,angle,6,lights,[.544,.393,.28])

function studyDoor(f,map){
 // Both papers rotate about the same hinge as the original panel and handle.
 const angle=-99.74*pi/180
 for(const [w,h,z,uv] of [[.317,.464,1.685,[14,14,149,16,12,216,144,218]],
  [.276,.19,1.24,[16,276,137,274,15,357,134,358]]]){
   f.add(panel(w,h,166,370,uv).rotateZ(angle),[-.122,-.44,z],0xffffff,0,map)
 }
 f.build(null,'study')
}

function twinLights(f){
 const {box,rod,oval,tube,add}=f
 // This wall is no longer a solid plaster face. Open both arches through to the cupboard.
 const yc=7.339,b=.948,top=1.931,left=yc-.528,right=yc+.528
 for(const [l,r,z,t] of [[4.58,left,0,3.13],[left,right,0,b],[left,right,top,3.13],[right,7.96,0,3.13]]){
   box([6.393,(l+r)*.5,(z+t)*.5],[.174,r-l,t-z],0xeee9e1)
 }
 const shape=new T.Shape()
 shape.moveTo(-.529,b);shape.lineTo(.529,b);shape.lineTo(.529,top);shape.lineTo(-.529,top);shape.closePath()
 for(const c of [-.211,.211]){
   const hollow=new T.Path()
   hollow.moveTo(c-.161,b+.151);hollow.lineTo(c-.161,b+.644)
   hollow.absarc(c,b+.644,.161,pi,0,true)
   hollow.lineTo(c+.161,b+.151);hollow.closePath()
   shape.holes.push(hollow)
 }
 add(new T.ExtrudeGeometry(shape,{depth:.123,curveSegments:20,bevelEnabled:true,bevelSize:.013,bevelThickness:.01,bevelSegments:3})
   .rotateX(pi/2).rotateZ(pi/2),[6.299,yc,0],0xe8e0d1)
 // Splayed jambs, soffit and sill.
 const corner=(u,z,i)=>[6.484-i*.055,yc+u*(.534-i*.097),b+.492+z*(.493-i*.094)]
 for(const [a,v,d,m] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){
   const g=new T.PlaneGeometry(1,1),p=g.attributes.position
   for(let j=0;j<4;j++)p.setXYZ(j,...corner(j%2?d:a,j%2?m:v,Math.floor(j/2)))
   g.computeVertexNormals()
   add(g,[0,0,0],0xffefd6)
 }
 // Dark decorative iron with a brass central stem in each arch.
 for(const side of [-1,1]){
   const y=yc+side*.211,x=6.373
   const at=(u,z)=>[x,y+u,b+.151+z]
   function curve(pts,r=.0044,c=iron){tube(pts.map(a=>at(...a)),r,c,steel,24,6)}
   function curl(cx,z,r,s){
     const pts=[]
     for(let i=0;i<=22;i++){
       const a=i*.298,t=r*(1-.908*i/22)
       pts.push([cx-s*t*Math.cos(a),z+t*Math.sin(a)])
     }
     curve(pts,.0041)
   }
   curve([[-.155,.005],[-.156,.478],[-.126,.586],[0,.644],[.126,.586],[.156,.478],[.155,.005]],.006)
   rod(at(-.156,.003),at(.156,.003),.006,bronze,alloy)
   rod(at(0,.003),at(0,.606),.005,bronze,alloy)
   for(const s of [-1,1]){
     curve([[0,.523],[.073*s,.534],[.138*s,.509],[.147*s,.47],[.118*s,.442],[.089*s,.463],[.097*s,.484],[.112*s,.483]])
     curve([[0,.518],[.118*s,.209],[.146*s,.145],[.147*s,.049],[.116*s,.011]])
     curve([[0,.524],[.017*s,.576],[.043*s,.612],[.027*s,.635],[0,.618]])
     curve([[0,.412],[s*.017,.44],[.038*s,.44],[.055*s,.415]],.0035,bronze)
     for(const h of [.084,.185,.286])curl(.048*s,h,.049,s)
     curve([[.108*s,.239],[.147*s,.298],[.136*s,.34],[.119*s,.326]],.0033)
   }
   for(const z of [.041,.512])rod(at(0,z),at(0,z+.018),.012,bronze,alloy)
 }
 // The reverse shot in the small archive shows drawers, folded cloth and a box against the bars.
 box([6.095,yc,.428],[.4,1.073,.856],white,.004)
 box([6.082,yc,.879],[.458,1.101,.038],0xd9d1be,.004)
 for(let j=0;j<5;j++){
   const z=.112+.163*j
   box([5.88,yc,z],[.029,1.035,.149],0xebe2d4,.005)
   for(const s of [-1,1]){
     const y=yc+s*.297
     tube([[5.865,y-.065,z],[5.837,y-.046,z-.027],[5.83,y,z-.033],[5.837,y+.046,z-.027],[5.865,y+.065,z]],.006,bronze,alloy,10)
     for(const t of [-1,1])oval([5.864,y+.067*t,z],[.008,.014,.014],bronze,alloy)
   }
 }
 box([6.128,yc+.297,1.033],[.286,.325,.262],0x876238,.011)
 box([6.128,yc+.293,1.161],[.292,.333,.035],0x936b3a,.003)
 for(let j=0;j<3;j++)box([6.051,yc-.142,.914+j*.045],[.351,.425,.064],j===2?0xcbbeab:0xd9d4cc,.027,fabric,j*.052)
 f.build()
}

function wingChair(f){
 const {box,lathe,add,tube}=f
 const stripe=canvas(1024,8,(ctx,w,h)=>{
   const bands=[[0,'#be8e82'],[.144,'#e4d3bc'],[.162,'#928e80'],[.203,'#b1bbb3'],[.219,'#7d716a'],[.227,'#e5d5bd'],[.36,'#c2b69f'],[.386,'#958e6c'],[.417,'#beac92'],[.45,'#e7d5b9'],[.49,'#b6857c'],[.64,'#ebe2cc'],[.673,'#8c5f55'],[.681,'#e1d7b9'],[.728,'#782738'],[.797,'#d3b49a'],[.81,'#e3ceae'],[.83,'#8a938a'],[.876,'#e8d9bf'],[.921,'#c28f83']]
   for(const [u,c] of bands){ctx.fillStyle=c;ctx.fillRect(Math.floor(u*w),0,w,h)}
 })
 stripe.wrapS=T.RepeatWrapping
 function cushion(dim,p,offset,axis='x',shape){
   const g=new RoundedBoxGeometry(...dim,4,.056),a=g.attributes.position,uv=g.attributes.uv
   for(let i=0;i<a.count;i++){
     const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
     if(shape)a.setXYZ(i,...shape(x,y,z))
     uv.setXY(i,offset+1.89*(axis==='x'?x-.018*Math.cos(6*y):y-.019*Math.sin(12*x)),uv.getY(i))
   }
   g.computeVertexNormals()
   add(g,p,0xffffff,fabric,stripe)
 }
 for(const x of [-.283,.283])for(const y of [-.246,.246])
   lathe([x,y,0],[[.017,0],[.022,.01],[.018,.043],[.025,.067],[.027,.102],[.033,.111],[.029,.16]],0x46291d,walnut,12)
 box([0,0,.213],[.68,.64,.186],0xb7907c,.033,fabric)
 cushion([.589,.591,.135],[0,-.047,.354],.553,'x',(x,y,z)=>[x,y,z+.018-.21*(x*x+y*y)])
 cushion([.64,.184,.825],[0,.204,.745],.573,'x',(x,y,z)=>
  [x*(.99+.165*z),y+.169*z-.74*x*x+.026*Math.sin(10*z),z+.023-.44*x*x])
 for(const s of [-1,1]){
   const x=.301*s
   cushion([.13,.297,.563],[x,.144,.833],s*.293,'y',(x,y,z)=>
     [x+s*(.104*z-.153*y+.01),y+.165*z-.035*Math.sin(12*z),z+.162*y])
   cushion([.131,.562,.289],[x,-.052,.406],s*.312,'y')
   cushion([.174,.613,.172],[.313*s,-.047,.575],s*.284,'y',(x,y,z)=>
     [x+s*.116*y,y,z+.035*Math.sin(7*y)+.26*y*y])
   const seam=Array.from({length:20},(_,i)=>[x+.074*Math.cos(i*pi/10),-.353,.567+.07*Math.sin(i*pi/10)])
   tube(seam,.0045,0xe4caa6,fabric,28,6,true)
   tube([[x+s*.034,-.346,.585],[x+s*.05,.017,.593],[x+s*.045,.044,.821],[x+s*.063,.073,1.05],[x+s*.049,.216,1.119]],.005,0xe5d1b2,fabric,24)
 }
 lathe([.012,-.126,.425],[[0,0],[.169,0],[.18,.004],[.181,.021],[.172,.024],[0,.025]],0xe5ab48,walnut,56)
 f.build()
}

function brassStand(f){
 const {lathe,tube,rod,oval}=f,patina=0x9d793e
 const stem=[[0,.007],[.074,.007],[.085,.022],[.08,.048],[.069,.073],[.046,.082],
   [.021,.088],[.017,.107],[.032,.112],[.034,.129],[.024,.144],[.016,.16],[.013,.23],[.025,.275],
   [.026,.285],[.037,.293],[.044,.311],[.043,.322],[.028,.329],[.014,.343],[.009,.467],
   [.018,.489],[.013,.522],[.021,.538],[.012,.546],[.013,.562],[0,.584]]
 lathe([0,0,0],stem,bronze,alloy,28)
 for(let j=0;j<12;j++){
   const a=j*pi/6
   const r=(t,z)=>[t*Math.cos(a),t*Math.sin(a),z]
   tube([r(.012,.11),r(.059,.082),r(.077,.055),r(.094,.03),r(.085,.018)],.0078,bronze,alloy,10)
   tube([r(.012,.257),r(.023,.206),r(.021,.184),r(.013,.158)],.0036,patina,alloy,7)
   oval(r(.04,.316),[.006,.006,.008],bronze,alloy,0,8)
   if(j%3===0){
     tube([r(.065,.047),r(.088,.04),r(.101,.01),r(.108,.007)],.007,patina,alloy,8)
     oval(r(.113,.007),[.012,.012,.007],bronze,alloy)
   }
 }
 for(const s of [-1,1]){
   const L=(pts,r=.0058)=>tube(pts.map(([x,z])=>[x*s,0,z]),r,bronze,alloy,26)
   L([[.013,.307],[.051,.339],[.063,.359],[.094,.35],[.13,.298],[.165,.3],[.166,.321],[.149,.325],[.14,.314]])
   L([[.038,.323],[.074,.355],[.086,.312],[.074,.306],[.068,.313]],.0039)
   L([[.117,.315],[.136,.336],[.17,.33],[.207,.362],[.186,.367],[.187,.353]],.005)
   L([[.009,.453],[.023,.481],[.032,.47],[.03,.452],[.012,.446],[.023,.46]],.004)
   L([[0,.46],[.028,.491],[.042,.548],[.059,.571],[.081,.56],[.077,.527],[.083,.506],[.089,.515]],.0042)
   lathe([.194*s,0,.35],[[0,0],[.011,0],[.013,.011],[.04,.016],[.043,.02],[.033,.025],[.031,.045],[.035,.051],[.029,.052],[.021,.031],[0,.031]],patina,alloy,24)
   oval([.194*s,0,.391],[.026,.026,.004],0x362519,steel)
   const x=.083*s
   lathe([x,0,.38],[[0,0],[.03,.006],[.04,.016],[.041,.02],[.036,.016],[.028,.01],[0,.005]],bronze,alloy,20)
   for(const a of [0,2*pi/3,-2*pi/3]){
     const u=.038*Math.cos(a),v=.038*Math.sin(a)
     rod([x,0,.51],[x+u,v,.398],.0016,0x765027,alloy,5)
     for(let i=0;i<10;i++)oval([x+u*i/10,v*i/10,.51-.0112*i],[.0023,.0023,.0029],patina,alloy,0,6)
   }
 }
 f.build()
}

function casement(f){
 const {box,rod}=f,black=0x302925
 const W=.706,H=1.474
 for(const z of [0,H*.333,H*.666,H])box([W/2,0,z],[W+.029,.034,.026],black,.003)
 for(const x of [0,W])box([x,0,H/2],[.027,.033,H],black,.002)
 // One sheet of amber hammered glass in the open leaf. The cames are real relief on both faces.
 box([W/2,0,H/2],[W,.007,H],0xcba882,.001,13)
 for(const d of [-1,1])for(let i=-7;i<=11;i++){
   const x0=i*W/4
   const a=Math.max(0,-d*x0*2),b=Math.min(H,d*(W-x0)*2)
   const low=d>0?a:Math.max(0,(x0-W)*2),high=d>0?b:Math.min(H,x0*2)
   if(high-low<.01)continue
   rod([x0+d*.5*low,0,low],[x0+d*.5*high,0,high],.007,black,0,6)
 }
 f.build()
}

function landingDetails(f){
 const {box}=f
 box([7.581,7.475,2.185],[2.208,1.204,.018],white)
 // Profiled dado runs continuously around the wall and below the glass.
 for(const [z,h,w] of [[.049,.098,.028],[.102,.014,.035],[.114,.011,.019]]){
   box([6.48+w/2,6.277,z],[w,3.329,h],wal,.002,walnut)
   box([7.59,3.577+w/2,z],[2.21,w,h],wal,.002,walnut)
   box([8.679-w/2,5.339,z],[w,3.55,h],wal,.002,walnut)
 }
 for(let i=0;i<3;i++){
   const y=4.458+i*.732
   box([8.627,y,.259],[.083,.692,.52],0x402d26,.003,walnut)
   for(const z of [.069,.429])box([8.577,y,z],[.039,.688,.073],0x38251f,.006,walnut)
   for(const t of [-1,1])box([8.574,y+t*.309,.248],[.039,.058,.309],0x412a24,.006,walnut)
 }
 // The ceiling at the end of the landing is higher than the door lintel.
 box([7.583,5.145,2.94],[2.192,3.156,.057],0xe9e5de)
 for(const [z,a,b,col] of [[2.542,.024,.023,0xeae5dd],[2.573,.017,.02,white],[2.603,.046,.023,0xe1ddd4],
   [2.64,.061,.037,0xebe7de],[2.668,.08,.028,white],[2.692,.11,.029,0xe8e4df]]){
   box([7.588,3.57+a/2,z+.2],[2.2,a,b],col,.005)
   for(const t of [-1,1])box([7.583+t*(1.1-a/2),5.145,z+.2],[a,3.15,b],col,.005)
 }
 f.build()
}

function archive(f){
 const {box,rod,oval,add}=f
 // Painted door reveals and moulded panels. The bathroom door is kept on its hinge.
 function frameX(x,y,w,z,h,side=1){
   const c=0xdcd7cd
   for(const t of [-1,1]){
     box([x,y+t*w*.5,z],[.022,.025,h],c,.004)
     box([x,y,z+t*h*.5],[.024,w+.025,.021],c,.003)
     box([x+side*.009,y+t*(w*.5+.016),z],[.018,.009,h+.056],white,.003)
     box([x+side*.009,y,z+t*(h*.5+.016)],[.02,w+.04,.009],white,.002)
   }
 }
 function frameY(x,y,w,z,h){
   for(const t of [-1,1]){
     box([x+t*w*.5,y,z],[.024,.023,h],white,.005)
     box([x,y,z+t*h*.5],[w+.024,.02,.019],white,.003)
   }
 }
 for(const x of [4.433,6.005]){
   box([x,10.13,1.002],[.523,.022,1.993],0xd8d2c8)
   frameY(x,10.109,.412,1.315,1.19)
   frameY(x,10.109,.412,.36,.534)
 }
 for(const t of [-1,1]){
   for(const [dx,w,c] of [[0,.06,white],[.013,.023,0xd5cbbc],[.02,.012,white]]){
     box([4.136+dx,9.44+t*(.506+dx),1.035],[.019,w,2.07],c,.003)
     box([4.136+dx,9.44,2.055+dx],[.019,1.083,w],c,.003)
   }
 }
 box([4.028,9.44,.012],[.208,.917,.025],0x392517,.005,walnut)
 // Existing archives remain behind the full-height joinery.
 for(const i of [0,1,2,3]){
   const y=9.604+i*.462
   box([.876,y,1.023],[.049,.458,2.043],white,.006)
   for(const [z,h] of [[.65,1.06],[1.465,.421],[1.871,.263]]){
     frameX(.908,y,.359,z,h)
     const v=y+(i%2?-.169:.169)
     rod([.918,v,z],[.96,v,z],.006,bronze,alloy,8)
     oval([.967,v,z],[.018,.014,.014],bronze,alloy)
   }
 }
 box([.65,10.374,2.088],[.686,1.904,.069],0xdad2c1,.009)
 box([.64,9.37,1.023],[.586,.044,2.047],white,.004)
 box([.83,9.322,1.023],[.156,.128,2.047],white,.004)
 box([2.157,8.997,1.023],[.163,.524,2.047],0xd4d0c6,.002)
 for(const i of [0,1,2,3]){
   const x=.737+i*.392
   box([x,9.245,1.023],[.387,.036,2.043],0xe9e4dd,.004)
   frameY(x,9.267,.309,.722,1.218)
   frameY(x,9.267,.309,1.695,.519)
 }
 // The open white leaf seen through the doorway in the reference rests against the inner wall.
 box([3.457,9.064,1.015],[.869,.04,2.023],white,.003)
 for(const [z,h] of [[.393,.624],[1.37,1.151]])frameY(3.457,9.093,.716,z,h)
 rod([3.15,9.064,1],[3.15,9.151,1],.016,bronze,alloy)
 rod([3.15,9.151,1],[3.263,9.151,1],.012,bronze,alloy)
 // Low box and the shallow wall-mounted letter rack.
 box([4.46,9.966,.087],[.354,.252,.172],0x122448,.004)
 box([4.46,9.966,.164],[.36,.259,.035],0x173063,.004)
 box([4.64,9.966,.082],[.007,.139,.079],0xb8ac9c)
 for(let i=0;i<3;i++)box([4.644,9.966,.078+.011*i],[.001,.061-i*.009,.003],0x493e32)
 box([4.415,8.81,.106],[.574,.257,.025],0xbcb5a7,.004)
 for(let i=0;i<10;i++){
   const col=[0xeae6dd,0xc9c5b4,0xf9edde,0xece2c8,0xdddcd6][i%5]
   add(new T.BoxGeometry(.472,.227,.0117).rotateZ(Math.sin(i*78.33)*.067),
     [4.467+.009*Math.sin(i*15),8.822,.127+i*.012],col)
 }
 box([2.391,10.232,.734],[1.364,.604,.056],0xe8dbc3,.011)
 for(const x of [1.766,3.015])for(const y of [9.975,10.476])
  rod([x,y,0],[x,y,.711],.027,0xd6d4c9,steel)
 for(let j=0;j<8;j++){
   box([2.151,10.064,.781+.042*j],[.297,.305,.041],[0x38383b,0xd2c4b1,0x923c37,0x20232d][j%4],.005)
 }
 f.build()
}

export function upstairs(scene,home,{study}){
 archive(setup(scene,home,'Archivo · frentes blancos y expedientes',[0,0,6.08],0,[1.074,1.035,1.06]))
 casement(setup(scene,home,'Palier · hoja de vitral abierta',[8.636,4.705,6.616],2.42))
 landingDetails(setup(scene,home,'Palier · boiserie y cornisa'))
 wingChair(setup(scene,home,'Palier · sillón orejero',[6.835,5.667,6.08],pi/2,[.908,.835,.788]))
 brassStand(setup(scene,home,'Palier · candelabro de bronce',[6.673,10.917,6.08],pi/4,[1.48,1.35,1.16]))
 studyDoor(setup(scene,home,'Palier · carteles de la puerta',[7.783,3.495,6.08]),study)
 twinLights(setup(scene,home,'Palier · arcos gemelos y cajonera',[0,0,6.08],0,[1.57,1.43,1.305]))
}

