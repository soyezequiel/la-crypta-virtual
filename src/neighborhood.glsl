uniform float night;
uniform sampler2D weathering,brick,houseBrick,grass;
uniform sampler2D foliage,parked,treeShadows;
uniform float carX;
varying vec3 wp,N,albedo;
varying vec2 st;
flat varying vec2 span;
flat varying vec3 centre;
flat varying float kind;
layout(location=1) out vec4 props;

float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float joint(vec2 grid,float width){
  vec2 d=abs(fract(grid)-.5),aa=max(fwidth(grid),vec2(.0001));
  vec2 line=smoothstep(.5-width-aa*.5,.5-width+aa*.5,d);
  return max(line.x,line.y)*(1.-smoothstep(.18,.84,max(aa.x,aa.y)));
}

// STREET_MATERIALS

// Partition the glazing in the local coordinates of each bay. Recess
// the curtains behind the pane and let the reflected skyline move.
void glazing(vec3 n,vec3 eye,inout vec3 base,inout vec3 emit){
  bool villa=wp.y< -27.&&wp.y> -28.5&&wp.x>.4&&wp.x<17.;
  bool lobby=wp.z<2.89&&wp.y<0.;
  vec2 count=max(vec2(1.),floor(span/vec2(2.4,2.96)+.5));
  vec2 room=st*count;
  vec2 key=floor(room)+floor(vec2(centre.x+.73*centre.y,centre.z)*2.1)*19.;
  float r=hash(key),s=hash(key+31.);
  float facing=max(.16,abs(dot(n,eye)));
  vec2 offset=vec2(dot(eye.xy,vec2(-n.y,n.x)),eye.z)/facing;
  vec2 uv=fract(room);
  vec2 fabric=uv-.124*offset;
  float light=smoothstep(.009,.35,uv.x)*smoothstep(.009,.35,1.-uv.x);
  float fold=sin(fabric.x*88.+.72*sin(fabric.x*37.));
  float blind=smoothstep(.16+r*.78,.18+r*.78,fabric.y);
  float drape=smoothstep(.08+s*.33,.11+s*.33,abs(fabric.x-.5));
  float screen=mix(drape*(.86+.14*fold),blind,step(.53,r));
  if(lobby)screen=0.;
  vec3 tint=mix(vec3(.48,.464,.42),vec3(.93,.82,.71),s);
  base=mix(vec3(.029,.036,.046),tint*.27,screen)*(.62+.38*light);
  vec3 ray=reflect(-eye,n);
  float across=dot(ray.xy,vec2(-n.y,n.x));
  vec2 skyline=vec2(across,ray.z)/facing+vec2(.015*dot(wp.xy,vec2(-n.y,n.x)),wp.z*.019);
  float horizon=.2+.38*hash(vec2(floor(skyline.x*2.2),3.));
  float sky=smoothstep(horizon-.04,horizon+.04,skyline.y);
  float opposite=joint(skyline*vec2(5.2,3.9),.089);
  float frame=villa||lobby?0.:joint(room*vec2(2.,1.),.018);
  float edge=pow(1.-facing,3.);
  base+=mix(vec3(.046,.064,.082)*(.63+.6*opposite),vec3(.209,.303,.395),sky)*(.48+edge);
  base*=1.-.84*frame;
  float occupied=step(.55,s);
  if(villa)occupied=step(.38,hash(vec2(floor(wp.x*.44),floor(wp.z*.18))));
  if(lobby)occupied=span.y<.5?.11:.33;
  vec3 lamp=mix(vec3(1.,.56,.212),vec3(.78,.83,1.),smoothstep(.66,.92,r));
  float lit=(.36+.61*light)*(.62+.38*smoothstep(.13,.53,uv.y));
  emit=night*lamp*occupied*lit*(.57+.32*screen)*(1.-.95*frame);
}
void main(){
  vec3 n=normalize(N),eye=normalize(cameraPosition-wp);
  vec3 base=albedo,emit=vec3(0.);
  float dist=distance(wp,cameraPosition),polish=0.;
  vec2 q=abs(n.z)>.7?wp.xy:vec2(abs(n.y)>.7?wp.x:wp.y,wp.z);
  float grain=texture(weathering,q*.31).g;
  if(kind==1.){ // masonry
    base*=.595+1.04*grain;
    base*=.87+.13*smoothstep(.0,.12,min(st.y,1.-st.y));
  }else if(kind==2.){ // windows set back from the balcony
    glazing(n,eye,base,emit);
  }else if(kind==3.){ // gapped iron balusters
    if(fract(q.x*6.5)>.155&&st.y<.95&&st.y>.05)discard;
  }else if(kind==4.||kind==5.||kind>=26.){
    streetFinish(base,n,polish,grain);
  }else if(kind==25.){
    base*=.69+.84*texture(weathering,q*3.7).r;
    polish=.137;
  }else if(kind==6.||kind==9.||kind==18.||kind==19.||kind==20.){
    treeSurface(base,n);
  }else if(kind==7.){ // lamps
    emit=base*mix(.1,6.5,night);
  }else if(kind==8.){
    base=texture(brick,q*vec2(.39,.427)).rgb*vec3(.74,.84,.88)*(.58+.99*grain);
  }else if(kind==11.){
    base*=texture(grass,wp.xy*.31).rgb*vec3(1.08,2.01,3.1);
    for(int i=0;i<3;i++){
      vec2 delta=wp.xy-vec2(i==0?3.28:(i==1?10.13:15.86),-26.52);
      base*=1.-.72*exp(-dot(delta,delta)*.81);
    }
    base*=.71+.29*smoothstep(-28.2,-25.5,wp.y);
  }else if(kind==12.){
    base*=(.58+.69*grain)*(1.-.47*joint(vec2(.5,q.y*21.),.085));
  }else if(kind==13.){
    float damp=texture(weathering,q*.186).r;
    float mortar=joint(q*vec2(1.34,2.51),.008);
    base*=(.54+grain*.94+damp*.51)*(1.-.22*mortar);
    base*=.46+.54*smoothstep(.0,.81,wp.z);
    base*=1.-.47*smoothstep(.51,1.,st.y)*smoothstep(.12,.41,texture(weathering,q*vec2(.94,.087)).r);
    if(wp.z<1.1)base*=.55+grain+.16*sin(3.41*q.x);
  }else if(kind==15.){
    base*=texture(grass,q*.62).rgb*2.4+.19;
  }else if(kind==16.){
    float seam=joint(q*vec2(8.,.35),.014);
    float veins=texture(weathering,q*vec2(4.2,.31)).g;
    base*=(.79+.57*grain+.4*veins)*(1.-.66*seam);
    base*=.47+.53*smoothstep(.0,.38,wp.z);
    polish=.071;
  }else if(kind==17.){
    // Match the courses on the two returns and shade the recessed corners.
    base*=texture(houseBrick,q/vec2(3.24,2.7)).rgb;
    float edge=min(wp.y-3.57,6.56-wp.y);
    base*=.52+.48*smoothstep(.0,.38,min(edge,wp.z));
    base*=.49+.51*smoothstep(.1,2.5,wp.z);
  }
  // Ambient occlusion below the projecting slabs on the street-facing elevations.
  bool frontage=wp.y< -3.94&&wp.y> -6.1;
  if((frontage||wp.y< -22.7||wp.y>16.)&&wp.z>.18&&abs(n.z)<.2&&
      (kind==2.||kind==12.||kind==16.)){
    float sill=fract((wp.z+.026)/2.96);
    base*=.98-.51*smoothstep(.45,.98,sill);
  }
  if(frontage&&wp.z>.1&&wp.z<2.96&&kind!=7.)
    base*=.63+.37*smoothstep(.48,1.56,-wp.y-4.);
  if(wp.y< -26.9&&wp.y> -29.1)base*=.97-.32*exp(-2.1*abs(wp.z-5.75));
  if(wp.y< -5.7&&wp.z<.06)base*=.51+.49*smoothstep(0.,.74,min(abs(wp.y+5.77),abs(wp.y+22.08)));
  vec3 sun=normalize(vec3(.43,-.39,1.));
  float key=max(0.,dot(n,sun));
  float height=smoothstep(1.,19.,wp.z);
  vec3 day=base*(vec3(.54,.57,.62)*(.83+.38*n.z)+vec3(.85,.76,.66)*key*(.31+.63*height));
  if(wp.y<0.){
    float shadow=0.;
    if(wp.z<6.5&&wp.y> -30.){
      vec2 ground=wp.xy+vec2(-.43,.39)*wp.z;
      vec2 fleck=texture(weathering,ground*.72).rg-.25;
      float mask=texture(treeShadows,(ground+fleck*.27)/vec2(160.,30.)+vec2(.5,1.)).a;
      shadow=clamp(mask*(1.05+.73*fleck.x),0.,1.)*(1.-smoothstep(3.,6.5,wp.z));
    }
    // Warm slanting street light and cool skylight in the shade of the trees.
    float sunlit=1.-shadow;
    float floorLight=smoothstep(5.,6.,-wp.y);
    if(wp.z<.16)floorLight*=.51+.49*smoothstep(.02,1.95,abs(wp.y+5.8));
    vec3 ambient=vec3(.42,.49,.587)*(.76+.34*n.z+.15*height);
    vec3 direct=vec3(1.08,.866,.654)*key*(.59+.4*height+.3*floorLight);
    if(wp.y< -21.&&wp.y> -30.)ambient+=vec3(.29,.227,.154)*max(n.y,0.);
    day=base*(ambient*(1.-.32*shadow)+direct*sunlit);
    vec3 reflection=reflect(-eye,n);
    float glint=pow(max(.0,dot(reflection,sun)),21.);
    polish*=.056+.3*glint*sunlit+.16*pow(1.-clamp(dot(n,eye),0.,1.),4.);
  }
  if(kind==6.)day*=.56;
  if(wp.y>16.){
    day*=vec3(1.262,1.398,1.49);
    if(kind==8.&&wp.x>12.6)day*=vec3(1.699,1.576,1.411);
    if(kind==6.)day*=1.52;
  }
  day+=polish*vec3(.56,.67,.84);
  vec3 dusk=base*vec3(.041,.051,.104)*(.86+.5*n.z)+polish*vec3(.05,.07,.14);
  if(wp.y< -3.5&&wp.y> -30.){
    vec2 beam=(wp.xy-vec2(carX+4.5,-14.2))/vec2(3.8,1.75);
    dusk+=vec3(.39,.31,.185)*exp(-dot(beam,beam))*max(0.,1.-wp.z*.6);
    vec2 lamp=vec2(mod(wp.x+16.45,21.)-10.5,wp.y+16.);
    float pool=exp(-dot(lamp,lamp)*.038);
    dusk+=base*vec3(1.,.66,.33)*1.22*max(0.,1.-wp.z*.106)*pool;
    if(wp.y> -10.){
      float foyer=exp(-.51*pow(abs(wp.y+5.),2.));
      float door=exp(-.16*min(pow(abs(wp.x+8.36),2.),pow(abs(wp.x-15.84),2.)));
      dusk+=base*vec3(.84,.49,.225)*foyer*door*max(0.,1.-wp.z*.305);
    }
  }
  if(wp.y< -18.&&wp.y> -30.){
    dusk+=base*vec3(.3,.19,.089)*exp(-.08*abs(wp.x-5.)-.24*abs(wp.z-1.));
    vec2 door=vec2(abs(wp.x-6.28)-1.1,wp.y+22.45);
    dusk+=base*vec3(1.,.53,.23)*exp(-.4*dot(door,door)-.8*abs(wp.z-2.45));
  }
  vec3 color=mix(day,dusk,night)+emit;
  vec3 mist=mix(vec3(.78,.93,1.14),vec3(.018,.028,.06),night);
  color=mix(color,mist,.22*smoothstep(29.,128.,dist));
  gl_FragColor=vec4(color,1.);
  props=vec4(mat3(viewMatrix)*n,.65);
}
