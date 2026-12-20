import * as T from 'three'
import {steel,walnut,crystal} from './pieces'
import {panel,uvMap} from './prints'

const pi=Math.PI,black=0x15171b,silver=0xc5c6c2

function camera({box,rod,add},map){
 const x=.135,y=.024,z=.034
 box([x,y,z],[.114,.043,.068],0x414442,.006,steel)
 box([x,y,z],[.115,.040,.063],silver,.005,steel)
 box([x,y,.024],[.1156,.0445,.042],black,.003)
 box([x,y,.068],[.109,.04,.003],0x393c39,.001,steel)
 for(const [dx,r,h] of [[-.025,.006,.003],[0,.002,.002]]){
   rod([x+dx,y,.069],[x+dx,y,.069+h],r,silver,steel,22)
 }
 // Rectified front plate. The lens, finder and flash sit proud of the printed face.
 box([x,.002,.055],[.1115,.002,.019],0xe1e2de,.001)
 add(panel(.052,.017,460,272,[20,42,228,36,21,103,228,97]),[x-.029,.0008,.055],0xdadada,22,map)
 add(panel(.0105,.0105,460,272,[382,199,426,197,382,237,424,235]),[x+.048,.0015,.012],0xffffff,22,map)
 box([x,.0018,.032],[.112,.001,.00042],0x4b4b4e)
 for(const [dx,w,uv] of [[.006,.012,[239,41,285,40,240,91,284,89]],
                          [.04,.022,[348,36,433,33,346,78,430,75]]]){
   box([x+dx,.0005,.055],[w+.001,.003,.013],0x424643,.0005,steel)
   add(panel(w,.011,460,272,uv),[x+dx,-.0011,.055],0xffffff,22,map)
 }
 const lens=(a,b,r,c,finish=steel)=>rod([x,a,.026],[x,b,.026],r,c,finish,48)
 lens(.003,-.005,.0185,silver)
 lens(-.005,-.012,.017,0x999a98)
 lens(-.012,-.013,.0165,0xedece4)
 lens(-.013,-.0134,.012,black,0)
 lens(-.0134,-.0137,.0068,0x343637)
 lens(-.0137,-.014,.0054,0x121c28)
 for(let j=0;j<52;j++){
   const a=j*2*pi/52,dx=.017*Math.cos(a),dz=.017*Math.sin(a)
   rod([x+dx,-.006,.026+dz],[x+dx,-.011,.026+dz],.00048,silver,steel,5)
 }
 add(new T.SphereGeometry(.005,24,12).scale(1,.38,1),[x,-.014,.026],0x2a4d70,crystal)
 box([x-.019,-.003,.021],[.005,.006,.008],silver,.001,steel)
}

export function mantel(f,art){
 const {add,rod,oval,tube,box}=f
 // Stand clear of the projecting cornice at x=.802.
 const z=.837,r=.61
 rod([.017,.047,z],[.017,.019,z],r,black,0,128)
 const print=uvMap(new T.CircleGeometry(r-.012,128),440,450,[11,11,427,11,16,430,432,430])
 add(print.rotateX(pi/2),[.017,.018,z],0xffffff,21,art.halloween)
 add(new T.TorusGeometry(r-.005,.006,8,128).rotateX(pi/2),[.017,.018,z],0x282228,steel)
 // Paired vine carvings below the circular plaque.
 box([0,.178,.142],[.64,.049,.283],0x3c2219,.006,walnut)
 for(const x of [-.319,0,.319])box([x,.145,.145],[.017,.021,.29],0x50281c,.005,walnut)
 for(const s of [-1,1]){
   const stem=[[.012,.257],[.045,.164],[.106,.153],[.163,.126],[.185,.008]]
   for(const d of [0,.016,.032])
     tube(stem.map(([x,h])=>[s*(x+d),.148,h+d*.23]),.009,0x502a1d,walnut)
   for(let j=0;j<4;j++)for(let i=0;i<=j;i++)
     oval([s*(.246+.017*i-.0085*j),.143,.076+j*.016],[.01,.011,.011],0x46271e,walnut)
   for(let i=-1;i<=1;i++)
     add(new T.SphereGeometry(1,12,8).scale(.015,.012,.032).rotateY(i*.86),
       [s*.108+i*.024,.146,.094+.011*Math.abs(i)],0x643a24,walnut)
 }
 camera(f,art.ektar)
}
