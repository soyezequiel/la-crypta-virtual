import * as T from 'three'
import {lawnFilter} from './lawn.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Exterior finishes share a program. Keep the common plain and furniture
// passes free of the garden-specific texture and discard paths.
const finishes=['plain','rusted-bowl','washed-board','soil','shoot','pot-shadow','moss',
  'vine','terracotta','chain','hearth-split','hot-coal','burning-bark','tree-bark','tree-leaf']
const finishCodes=finishes.map((name,i)=>'const int '+name.replace('-','_').toUpperCase()+'='+i+';').join('\n')

// Group fittings by their moving parent. All coordinates are in the exported rest pose.
export function workshop(scene,doors,home,panoramas=null){
 const {night,weathering,daylight}=home
 const batches=new Map()
 let parent='',furniture=''
 const V=(...a)=>new T.Vector3(...a)
 function add(g,p,color,glow=0,map=null,finish='plain'){
   g.translate(...p)
   const count=g.attributes.position.count
   const rgb=new T.Color(color),v=new Float32Array(count*4)
   const pigment=[rgb.r,rgb.g,rgb.b,glow]
   for(let i=0;i<count;i++)v.set(pigment,4*i)
   g.setAttribute('pigment',new T.BufferAttribute(v,4))
   // Preserve shared vertices and keep distant rooms in independently cullable batches.
   let zone=parent
   if(!zone&&(!map||panoramas||finish==='vine'||finish==='shoot'||finish==='touch-leaf'||finish==='lawn')){
     g.computeBoundingBox()
     const c=g.boundingBox.getCenter(V())
     zone=[Math.floor(c.x/6),Math.floor(c.y/5),Math.floor(c.z/3.3)].join(',')
   }
   const key=[furniture,zone,map?.uuid,Boolean(g.index),finish].join(':')
   if(!batches.has(key))batches.set(key,{parent,furniture,map,finish,geos:[]})
   batches.get(key).geos.push(g)
 }
 function box(p,d,c,angle=0,bevel=0,glow=0){
   const g=bevel?new RoundedBoxGeometry(...d,2,bevel):new T.BoxGeometry(...d)
   add(g.rotateZ(angle),p,c,glow)
 }
 function rod(a,b,r,c,glow=0,sides=10,finish='plain'){
   const u=V(...a),v=V(...b),d=v.clone().sub(u)
   const g=new T.CylinderGeometry(r,r,d.length(),sides)
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
   add(g,u.lerp(v,.5).toArray(),c,glow,null,finish)
 }
 function bead(p,size,c,glow=0){
   const s=typeof size==='number'?[size,size,size]:size
   add(new T.SphereGeometry(1,12,9).scale(...s),p,c,glow)
 }
 function line(points,r,c,glow=0,steps=32){
   const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)))
   add(new T.TubeGeometry(curve,steps,r,9,false),[0,0,0],c,glow)
 }
 function face(p,w,h,angle,tex,glow=0,tilt=0){
   add(new T.PlaneGeometry(w,h).rotateX(Math.PI/2+tilt).rotateZ(angle),p,0xffffff,glow,tex)
 }
 function finish(){
   const supports=[]
   for(const {parent,furniture,map,finish,geos} of batches.values()){
    const flexible=finish==='touch-leaf'||finish==='touch-ivy'
    const lawn=finish==='lawn'
    const coating=finishes.indexOf(finish==='touch-leaf'||lawn?'vine':finish)
    if(flexible)home.leafTouch??={
      touchCenter:{value:[new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0)]},
      touchBend:{value:[new T.Vector3(),new T.Vector3()]}
    }
    const mat=new T.ShaderMaterial({
      uniforms:{...daylight.fittings,coating:{value:coating},hasArt:{value:!!map},art:{value:map},night,weathering,panoramas,party:doors.party||{value:1},neon:doors.neon,fireHeat:doors.fireHeat||{value:0},firePoint:doors.firePoint||{value:new T.Vector4(2.56,26.57,2.06,1)}},side:T.DoubleSide,
     defines:{COATED:coating>0,PRINTED:coating<=0&&!!map,PORTAL_FITTINGS:parent==='main',FURNITURE:!!panoramas,GLASS_TOP:finish==='glass',TOUCH_LEAF:flexible},
     vertexShader:`attribute vec4 pigment;
     ${lawn?lawnFilter:''}
     varying vec4 paint; varying vec3 wp,N; varying vec2 st;
     #ifdef TOUCH_LEAF
       uniform vec4 touchCenter[2];
       uniform vec3 touchBend[2];
     #endif
     #ifdef PORTAL_FITTINGS
       varying vec3 rest;
     #endif
     void main(){
       #ifdef PORTAL_FITTINGS
         rest=position;
       #endif
       paint=pigment;st=uv;N=mat3(modelMatrix)*normal;
      wp=(modelMatrix*vec4(position,1.)).xyz;
      ${lawn?'wp.z=mix(wp.z,1.341,lawnFade(wp.xy));':''}
      #ifdef TOUCH_LEAF
        for(int i=0;i<2;i++){
          vec4 hand=touchCenter[i];
          if(hand.w>0.){
            vec3 d=wp-hand.xyz;
            wp+=touchBend[i]*hand.w*(1.-smoothstep(.002,.081,dot(d,d)));
          }
        }
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`uniform sampler2D art,weathering,panoramas; uniform float night,party,neon,fireHeat; uniform vec4 firePoint;
     uniform vec3 fillDir,glossDir,barkDir,leafDir;
     #ifdef COATED
       ${finishCodes}
       uniform int coating;
       uniform bool hasArt;
     #endif
     layout(location=1) out vec4 props;
     varying vec4 paint; varying vec3 wp,N; varying vec2 st;
     #ifdef PORTAL_FITTINGS
       varying vec3 rest;
     #endif
     void main(){
       vec3 base=paint.rgb,n=normalize(N)*(gl_FrontFacing?1.:-1.);
       #ifdef COATED
       vec4 tex=vec4(1.);
       if(coating==RUSTED_BOWL){
         vec2 sheet=vec2(abs(fract(st.x*3.)*2.-1.),st.y*.66+.06);
         vec3 oxide=texture(art,.012+.475*sheet).rgb;
         base*=mix(oxide,vec3(dot(oxide,vec3(.35,.51,.14))),.39);
         base*=.79+.48*texture(weathering,wp.xz*1.4+wp.y*.43).r;
       }else if(coating==TREE_BARK){
         // Negative V selects the end-grain quarter of the log atlas.
         // On the stem both axes are in metres, including around each scar.
         if(st.y<0.){
           float r=length(st*vec2(1.,-1.)-.25);
           base*=texture(art,st*vec2(1.,-1.)).rgb*vec3(1.27,1.02,.88)*
             (1.-.76*smoothstep(.134,.22,r));
         }else{
           vec2 uv=st*vec2(2.63,1.61);
           float stain=texture(weathering,wp.xy*.86+wp.z*vec2(.24,.17)).g;
           uv.x+=.13*stain+.026*sin(st.y*11.+st.x*24.);
           // Mirror inside the bark tile and break up the large ridges
           // with a second, finer layer at a different scale.
           vec2 atlas=vec2(.017,.517);
           vec3 plates=texture(art,atlas+.466*abs(2.*fract(.5*uv)-1.)).rgb;
           vec3 fine=texture(art,atlas+.466*abs(2.*fract(uv*vec2(1.38,1.17)+.313)-1.)).rgb;
           float relief=dot(mix(plates,fine,.48),vec3(.32,.56,.12));
           vec3 dx=dFdx(wp),dy=dFdy(wp);
           vec3 u=cross(dy,n),v=cross(n,dx);
           float det=dot(dx,u);
           vec3 slope=(u*dFdx(relief)+v*dFdy(relief))*(.0029*sign(det)/max(abs(det),1e-7));
           n=normalize(n-slope/(1.+length(slope)));
           vec3 bark=mix(plates,fine,.45)*.54+vec3(.029,.03,.03)+relief*.167;
           base*=bark*(.84+.54*stain)*mix(vec3(1.),vec3(.65,.9,.51),smoothstep(.36,.61,stain));
         }
       }else if(hasArt){
         tex=texture(art,st);
         if(tex.a<.43)discard;
         base*=tex.rgb;
       }
       if(coating==WASHED_BOARD)base=mix(vec3(.64,.62,.57),base,.23);
       #elif defined(PRINTED)
       vec4 tex=texture(art,st);
       if(tex.a<.43)discard;
       base*=tex.rgb;
       #endif
       float exterior=(wp.y<.32||wp.y>17.32||wp.y>12.99&&wp.x<6.39||wp.z<3.&&wp.y<3.25&&wp.x<2.9)?1.:0.;
       float shade=.36+.36*n.z+.44*max(0.,dot(n,fillDir));
       vec3 light=mix(vec3(.48,.396,.32),vec3(1.15,1.13,1.12)*(.51+shade),exterior);
       if(night>0.){
         vec3 delta=wp-vec3(6.,-3.75,1.32);
         float stepLight=exp(-.19*dot(delta,delta));
         float spot=exp(-length(wp-vec3(4.51,0.,2.24))*2.);
         vec3 moon=vec3(.014,.023,.045)+stepLight*vec3(.29,.17,.07)+spot*vec3(.64,.89,1.4);
         if(wp.z>4.3&&wp.z<5.3&&wp.x>2.2&&wp.x<3.83&&wp.y>13.1&&wp.y<14.4)
           moon+=vec3(.35,.235,.155)*exp(-length(wp-vec3(2.56,13.36,4.81)));
         if(wp.y>29.){
           moon+=vec3(.68,.381,.163)*exp(-.61*length(wp-vec3(6.1,32.,3.4)));
           moon+=vec3(.41,.352,.283)*exp(-.46*length(wp-vec3(4.93,36.,2.6)));
         }
         if(party*firePoint.w>.5&&abs(wp.y-firePoint.y)<4.){
           vec3 towardFire=firePoint.xyz-wp;
           float facing=.15+.85*max(0.,dot(n,normalize(towardFire)));
           moon+=(1.+.8*fireHeat)*vec3(2.32,.77,.26)*exp(-2.9*length(towardFire))*facing;
         }
         if(wp.y>24.&&wp.y<32.){
           moon+=neon*vec3(.68,.84,1.)*exp(-1.85*length(wp-vec3(9.96,28.92,2.86)));
           if(wp.x>9.5){
             vec3 delta=wp-vec3(9.76,27.51,2.96);
             moon+=vec3(.13,.16,.21)*exp(-1.18*dot(delta,delta));
           }
         }
         light=mix(light,mix(vec3(.41,.303,.205),moon,exterior),night);
       }
       vec3 h=normalize(normalize(cameraPosition-wp)+glossDir);
       if(wp.y>3.36&&wp.y<3.55&&wp.x<2.75&&wp.z<2.25)light*=1.53;
       float spec=.067*pow(max(0.,dot(h,n)),26.);
       float grit=fract(sin(dot(floor(wp*630.),vec3(57.26,7.81,51.15)))*4312.4);
       float roughness=.51;
       #ifdef COATED
       if(coating==SOIL){
         vec2 bed=(st-.5)*2.16;
         float rim=length(bed)+.086*sin(wp.y*13.)+.064*sin(wp.x*19.);
         if(rim+.115*grit>1.)discard;
         vec2 pile=(wp.xy-vec2(9.67,29.66))/vec2(.40,.51);
         vec2 stump=(wp.xy-vec2(9.38,28.97))/.205;
         vec2 charred=(wp.xy-vec2(9.68,28.50))/vec2(.38,.19);
         float contact=min(dot(pile,pile),min(dot(stump,stump),dot(charred,charred)));
         base*=.25+.75*smoothstep(.25,2.1,contact);
         spec=0.;
       }
       if(coating==SHOOT){
         base=paint.rgb*(.09+3.12*tex.g)*(.39+.7*smoothstep(1.33,1.94,wp.z));
         spec*=.17;
         roughness=.74;
       }
       if(coating==POT_SHADOW){
         if(length(st-.5)>.39+.11*grit)discard;
         spec=0.;
       }
       if(coating==MOSS){
         float moss=texture(weathering,vec2(wp.y*1.7,wp.z*2.+wp.x*1.3)).g;
         base*=.16+.45*grit+2.15*moss;
         if(wp.z<1.5)base*=mix(vec3(.19,.39,.12),vec3(.92,.74,.6),smoothstep(.14,.29,moss));
         spec*=.09;
         roughness=.91;
       }
       if(coating==VINE){
         spec*=.06;
         roughness=.87;
         base*=.84+.27*grit;
       }
       if(coating==TREE_BARK){
         float fork=smoothstep(4.05,5.17,wp.z);
         float direct=max(0.,dot(n,barkDir));
         float gaps=smoothstep(.18,.38,texture(weathering,wp.xy+wp.z*vec2(.23,.66)).g);
         base*=(.36+.64*smoothstep(1.34,1.86,wp.z))*(1.-.33*fork);
         light*=mix(vec3(.63,.69,.78)+direct*vec3(.97,.804,.577)*(.48+.82*gaps),vec3(1.),night);
         light+=night*vec3(.22,.134,.052)*fork*max(0.,dot(n,vec3(.17,-.89,-.32)));
         spec*=.035;
         roughness=.91;
       }
       if(coating==TREE_LEAF){
         float edge=abs(st.x-.25);
         // Round the shoulders and taper to a tip without more leaf rings.
         float t=(.421-st.y)/.29;
         if(edge>.438*t*(1.-t)*(1.103-.24*t))discard;
         float vein=1.-smoothstep(.001,.005,edge);
         float facing=clamp(.51+.49*dot(n,leafDir),.0,1.);
         float high=smoothstep(5.42,8.25,wp.z);
         base=paint.rgb*(.25+2.64*tex.g+.17*vein)*(.61+.61*high+.24*facing);
         light+=vec3(.336,.42,.16)*(1.-night)*high*(1.-facing);
         light+=night*mix(vec3(.24,.14,.052),vec3(.053,.078,.11),high);
         spec*=.26;
         roughness=.65;
       }
       if(coating==TERRACOTTA){
         base*=.47+1.53*texture(weathering,wp.yz*2.+wp.x).g+.14*grit;
         base*=.52+.48*smoothstep(.0,.56,st.y);
         spec*=.18;
         roughness=.75;
       }
       #endif
       #ifdef FURNITURE
         // The upper balcony sits above the enclosed service yard.
         if(wp.z>6.&&wp.y>15.14)light=mix(vec3(.94,1.,1.07),vec3(.17,.14,.115),night);
         light*=.60+.42*shade;
         if(wp.z<2.&&wp.y<8.)light*=.5;
         if(wp.y>28.){
           light*=.55;
           light+=vec3(.125,.092,.068)*night;
           if(wp.z>1.4&&wp.z<2.08&&wp.x>3.75){
             vec2 weave=vec2(wp.x+wp.y,wp.z+abs(n.z)*wp.y)*780.;
             float fade=1.-smoothstep(1.,3.2,max(length(dFdx(weave)),length(dFdy(weave))));
             base*=1.+fade*.18*sin(weave.x)*cos(weave.y);
           }
         }
       #endif
       float power=wp.x>9.8&&abs(wp.y-28.92)<.56?neon:1.;
       if(paint.w<0.)power=night;
       vec3 col=(base*(.85+.27*grit)+spec)*light+base*abs(paint.w)*power;
       #ifdef COATED
       if(coating==RUSTED_BOWL){
         float cut=smoothstep(-.05,-.026,wp.z-firePoint.z);
         col=light*(base*(.78+.19*n.z)+.007+.016*pow(max(0.,dot(n,h)),25.)+cut*.012);
         roughness=.79;
       }
       if(coating==CHAIN){
         vec3 reflected=reflect(-normalize(cameraPosition-wp),n);
         float sky=smoothstep(.04,.72,reflected.z);
         col=light*(base*(.18+.61*sky)+.30*pow(max(0.,dot(n,h)),45.));
         roughness=.32;
       }
       if(coating==HEARTH_SPLIT){
         vec2 uv=wp.xy*5.+wp.z*vec2(3.,.8);
         float burn=1.-smoothstep(-.07,.085,wp.z-firePoint.z+.065*texture(weathering,uv).r);
         col=mix(col,vec3(.017,.014,.013)*light,burn*.91);
         roughness=.86;
       }
       if(coating==HOT_COAL||coating==BURNING_BARK){
         float fissure=smoothstep(.007,.19,base.r-1.43*base.g);
         float crust=dot(base,vec3(.26,.63,.11));
         float under=coating==HOT_COAL?(1.-smoothstep(-.25,.64,n.z)):(1.-smoothstep(.52,.60,st.y));
         float pockets=texture(weathering,wp.xz*4.+wp.y*vec2(.62,2.71)).r;
         float heat=(coating==BURNING_BARK?fissure*(1.-smoothstep(.59,.81,st.y)):fissure)
           +under*(1.-smoothstep(.025,.17,crust))*(.08+.57*smoothstep(.16,.54,pockets));
         col=base*light*(.82+.17*n.z)+vec3(.025,.021,.019)*smoothstep(.07,.36,crust);
         if(firePoint.w>.5)col+=vec3(4.1,.065,.016)*heat+vec3(1.5,.62,.08)*heat*heat;
         else col=vec3(dot(col,vec3(.20,.69,.11))*.62);
         roughness=.89;
       }
       #endif
       #ifdef PORTAL_FITTINGS
         // Keep the wear fixed to the ironwork through the entire swing.
         vec2 uv=rest.yz+rest.x*vec2(.33,.7);
         vec3 pit=texture(weathering,uv*17.).rgb;
         vec3 grain=texture(weathering,uv*3.2).rgb;
         vec3 worn=normalize(n+.23*(pit-texture(weathering,uv*17.+.014).rgb));
         float shine=pow(max(0.,dot(worn,h)),22.);
         float patina=.49+.52*grain.r+.47*pit.r;
         col=light*(base*patina+vec3(.074,.08,.086)*shine*(.27+pit.b));
         if(base.r<.14)col+=light*.04*max(0.,worn.z);
         n=worn;
       #endif
       #ifdef GLASS_TOP
         // Probe 16 is the garden in the 4 by 5 panorama atlas.
         vec3 view=normalize(cameraPosition-wp);
         vec3 ray=reflect(-view,n);
         vec2 uv=vec2(.5+atan(ray.x,ray.y)/6.283185,.5-asin(clamp(ray.z,-1.,1.))/3.141593);
         vec3 env=textureLod(panoramas,(vec2(0.,4.)+clamp(uv,.004,.996))/vec2(4.,5.),1.).rgb;
         float fresnel=.065+.4*pow(1.-max(0.,dot(view,n)),4.);
         col+=min(env*env*env*env*32.,vec3(3.))*fresnel*mix(1.,.05,night);
         roughness=.11;
       #endif
       props=vec4(mat3(viewMatrix)*n,roughness);
       gl_FragColor=vec4(col,1.);
     }`
    })

    if(flexible)Object.assign(mat.uniforms,home.leafTouch)
    if(lawn)mat.uniforms.surfaceView=home.surfaceView
    const mesh=new T.Mesh(mergeGeometries(geos),mat)
    if(furniture)mesh.userData.furniture=furniture
    mesh.matrixAutoUpdate=false
    scene.add(mesh)
    if(!parent){
      mesh.geometry.computeBoundingBox()
      supports.push({m:mesh,bounds:mesh.geometry.boundingBox.clone()})
    }
    if(parent){
      const part=doors.list.flatMap(d=>d.parts).find(p=>p.id===parent)
      part.meshes.push({m:mesh,lo:[0,0,0]})
    }
   }
   batches.clear()
   return supports
 }
 return {add,box,rod,bead,line,face,finish,moveWith:id=>furniture=id,attach:id=>parent=id,
   barrier:(a,b,r)=>doors.addBarrier(a,b,r,furniture)}
}
export function canvas(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return t
}
