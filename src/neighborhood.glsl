uniform float night;
uniform vec4 ambientSky;
uniform vec3 sun, directLight, hazeRange;
uniform highp sampler2DShadow streetDepth;
uniform samplerCube streetReflection;
uniform mat4 streetMatrices[4];

float openSky(vec3 pos,vec3 n){
  vec3 p=pos+n*.147;
  float sky=0.;
  for(int i=0;i<4;i++){
    vec3 uv=(streetMatrices[i]*vec4(p,1.)).xyz*.5+.5;
    if(any(greaterThan(abs(uv.xy-.5),vec2(.498)))){
      sky+=1.;
      continue;
    }
    vec2 tile=vec2(float(i%2),float(i/2));
    vec3 unit=vec3(.5*(tile+uv.xy),uv.z-.00059);
    vec2 d=vec2(.68)/vec2(textureSize(streetDepth,0));
    if(surfaceView.w>0.){
      // Hardware PCF on opposite corners, alternating across sky directions.
      if(i%2==1)d.x=-d.x;
      sky+=(texture(streetDepth,unit+vec3(d,0.))+texture(streetDepth,unit-vec3(d,0.)))*.5;
      continue;
    }
    sky+=(texture(streetDepth,unit+vec3(d,0.))+texture(streetDepth,unit-vec3(d,0.))
      +texture(streetDepth,unit+vec3(d.x,-d.y,0.))+texture(streetDepth,unit+vec3(-d.x,d.y,0.)))*.25;
  }
  return sky*.25;
}
uniform sampler2D weathering,brick,houseBrick,grass;
uniform sampler2D foliage,parked,treeShadows,sprigs;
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
  bool villa=wp.y< -32.&&wp.y> -34.&&wp.x> -4.&&wp.x<22.;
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
  float fold=sin(fabric.x*88.+.72*sin(fabric.x*37.))*(1.-smoothstep(.012,.048,fwidth(fabric.x)));
  float blind=smoothstep(.16+r*.78,.18+r*.78,fabric.y);
  float drape=smoothstep(.08+s*.33,.11+s*.33,abs(fabric.x-.5));
  float screen=mix(drape*(.86+.14*fold),blind,step(.53,r));
  screen=mix(screen,.52,smoothstep(.08,.36,max(fwidth(room.x),fwidth(room.y))));
  if(lobby)screen=0.;
  vec3 tint=mix(vec3(.48,.464,.42),vec3(.93,.82,.71),s);
  base=mix(vec3(.019,.022,.023),tint*.27,screen)*(.62+.38*light);
  vec3 ray=reflect(-eye,n);
  float across=dot(ray.xy,vec2(-n.y,n.x));
  vec2 skyline=vec2(across,ray.z)/facing+vec2(.015*dot(wp.xy,vec2(-n.y,n.x)),wp.z*.019);
  float horizon=.2+.38*hash(vec2(floor(skyline.x*2.2),3.));
  float sky=smoothstep(horizon-.04,horizon+.04,skyline.y);
  float opposite=joint(skyline*vec2(5.2,3.9),.089);
  float frame=villa||lobby?0.:joint(room*vec2(2.,1.),.018);
  float edge=pow(1.-facing,3.);
  base+=mix(vec3(.039,.046,.047)*(.63+.6*opposite),vec3(.172,.202,.221),sky)*(.48+edge);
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
  float minify=surfaceMinification(wp,n);
  float bias=.24*minify;
  float grain=texture(weathering,q*.31,bias).g;
  if(kind==35.){
    // The driveway mirror reflects the bright opening toward the pavement.
    vec3 r=reflect(-eye,n);
    base=vec3(.36,.41,.41)+min(textureLod(streetReflection,r,1.41+.55*minify).rgb,vec3(1.4))*.45;
    polish=.52;
  }else if(kind>=30.&&kind<=33.){
    vec2 tile=vec2(mod(kind,2.),floor((kind-30.)/2.));
    vec4 twig=texture(sprigs,vec2(tile.x,1.-tile.y)*.5+st*.5);
    if(twig.a<.16)discard;
    base*=twig.rgb;
    n=vec3(0.,0.,.23);
  }else if(kind==22.){ // vehicle enamel
    vec3 ray=reflect(-eye,n);
    float horizon=smoothstep(-.2,.36,ray.z);
    base=base*(.61+.31*horizon)+vec3(.083,.086,.093)*horizon;
    polish=.29;
  }else if(kind==21.){ // smoked glazing on balconies
    vec3 ray=reflect(-eye,n);
    float column=(ray.x+ray.y)*8.;
    float building=mix(hash(vec2(floor(column),1.)),hash(vec2(floor(column)+1.,1.)),smoothstep(.76,1.,fract(column)));
    float sky=smoothstep(.17,.55,ray.z+.19*building);
    base=base*(.28+.53*sky)+vec3(.033,.047,.051)*(.52+building);
    base*=.73+.27*smoothstep(.0,.41,st.y);
    polish=.25;
  }else if(kind==1.){ // masonry
    base*=.595+1.04*grain;
    base*=.87+.13*smoothstep(.0,.12,min(st.y,1.-st.y));
  }else if(kind==2.){ // windows set back from the balcony
    glazing(n,eye,base,emit);
  }else if(kind==3.){ // gapped iron balusters
    float cell=q.x*6.5,filterWidth=fwidth(cell);
    if(st.y<.95&&st.y>.05){
      float bar=.155*(1.-smoothstep(.28,.70,filterWidth));
      if(abs(fract(cell+.4225)-.5)>=.5*bar)discard;
      base=mix(base,vec3(.38),smoothstep(.09,.5,filterWidth));
    }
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
    base=texture(brick,q*vec2(.39,.427),bias).rgb*vec3(1.38,1.07,.96)*(.71+.99*grain);
  }else if(kind==11.){
    base*=texture(grass,wp.xy*.31,bias).rgb*vec3(1.08,2.01,3.1);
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
    base*=texture(grass,q*1.1).rgb*4.1+.46;
    base*=.7+1.42*texture(weathering,q*3.1).g;
  }else if(kind==16.){
    float seam=joint(q*vec2(8.,.35),.014);
    float veins=texture(weathering,q*vec2(4.2,.31)).g;
    base*=(.79+.57*grain+.4*veins)*(1.-.66*seam);
    base*=.47+.53*smoothstep(.0,.38,wp.z);
    polish=.071;
  }else if(kind==17.){
    // Match the courses on the two returns and shade the recessed corners.
    base*=texture(houseBrick,q/vec2(3.24,2.7),bias).rgb;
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
  if(wp.y< -32.1&&wp.y> -34.1)base*=.97-.32*exp(-2.1*abs(wp.z-5.75));
  if(wp.y< -5.7&&wp.z<.06)base*=.51+.49*smoothstep(0.,.74,min(abs(wp.y+5.77),abs(wp.y+23.05)));
  float key=max(0.,dot(n,sun));
  float height=smoothstep(1.,19.,wp.z);
  vec3 day=base*(vec3(.54,.57,.62)*(.83+.38*n.z)+vec3(.85,.76,.66)*key*(.31+.63*height));
  if(wp.y<0.){
    float shadow=0.;
    if(wp.z<6.5&&wp.y> -30.){
      vec2 ground=wp.xy+TREE_SLOPE*wp.z;
      vec2 fleck=texture(weathering,ground*.72).rg-.25;
      float mask=texture(treeShadows,TREE_UV(ground+fleck*.27)).a;
      shadow=clamp(mask*(1.05+.73*fleck.x),0.,1.)*(1.-smoothstep(3.,6.5,wp.z));
    }
    // Warm slanting street light and cool skylight in the shade of the trees.
    float sunlit=1.-shadow;
    float floorLight=smoothstep(5.,6.,-wp.y);
    if(wp.z<.16)floorLight*=.51+.49*smoothstep(.02,1.95,abs(wp.y+5.8));
    vec3 ambient=ambientSky.rgb*(.76+.34*n.z+.15*height);
    vec3 direct=directLight*key*(.59+.4*height+.3*floorLight);
    if(wp.y< -21.&&wp.y> -30.)ambient+=vec3(.29,.227,.154)*max(n.y,0.);
    day=base*(ambient*(1.-.32*shadow)+direct*sunlit);
    vec3 reflection=reflect(-eye,n);
    float glint=pow(max(.0,dot(reflection,sun)),21.);
    polish*=.056+.3*glint*sunlit+.16*pow(1.-clamp(dot(n,eye),0.,1.),4.);
  }
  if((wp.y< -1.||wp.x>24.||wp.x< -12.)&&wp.y<25.&&kind<30.&&kind!=6.&&kind!=7.){
    float sky=openSky(wp,n);
    // Ground receives sky from both directions. Soffits remain in shade.
    float occlusion=mix(ambientSky.a,1.12,sky);
    if(n.z<-.75)occlusion*=.75;
    if(kind==2.||kind==21.)occlusion=mix(.83,1.08,sky);
    day*=occlusion;
    if(abs(n.z)<.7&&wp.z<3.2)day*=.79+.21*smoothstep(.06,1.94,wp.z);
  }
  // Pale weathered brick at 1361, seen on the flank above the ramp.
  if(kind==8.&&wp.x>33.2&&wp.x<51.8&&wp.y<20.){
    float pale=dot(day,vec3(.32,.54,.14));
    day=mix(day,vec3(pale),.195)*2.37+vec3(.052,.036,.025);
    day*=.92+.17*texture(weathering,q*.169).r;
  }
  if(kind==6.)day*=.56;
  if(wp.y>16.){
    day*=vec3(1.262,1.398,1.49);
    if(kind==8.&&wp.x>12.6)day*=vec3(1.699,1.576,1.411);
    if(kind==6.)day*=1.52;
  }
  if(wp.x>10.45&&wp.x<33.41&&wp.y> -5.99&&wp.y<5.8){
    float garden=smoothstep(-5.99,-5.5,wp.y);
    if(wp.x>24.59&&wp.z<3.07&&kind!=35.)day*=1.+.66*garden;
    if(wp.z>3.05&&kind==1.&&n.z<-.55)day*=1.29;
    if(kind==15.||kind==6.)day*=1.29;
    if(kind==11.)day*=vec3(1.52,1.45,1.37);
    if(wp.z>3.05&&kind==1.&&n.z>-.55)day*=1.19;
    if(kind==20.)day*=1.27;
    if(kind==1.&&wp.z<.65)day*=1.16;
    if(wp.z<3.04&&wp.x>15.25&&wp.x<24.94&&wp.y> -2.9&&kind!=7.){
      // Attenuate the sky under the full-width canopy and deep vestibule.
      day*=mix(1.,.59,smoothstep(-2.9,-1.35,wp.y));
    }
  }
  day+=polish*vec3(.56,.67,.84);
  if(kind==2.||kind==21.||kind==22.){
    // A secondary reflection layer breaks up uniform panels at street level.
    // Keep the high-floor skyline and interior curtains from glazing().
    vec3 reflected=reflect(-eye,n);
    reflected.z+=.04*(grain-.23);
    vec3 scenery=min(textureLod(streetReflection,reflected,(kind==22.?1.58:.87)+.55*minify).rgb,vec3(1.44));
    float edge=pow(1.-min(1.,abs(dot(n,eye))),3.);
    float effect=kind==22.?.085:kind==21.?.21:.13;
    float near=1.-smoothstep(9.,36.,wp.z);
    day=mix(day,day*.62+scenery*(effect+edge*.24),near);
  }
  vec3 dusk=base*vec3(.041,.051,.104)*(.86+.5*n.z)+polish*vec3(.05,.07,.14);
  if(wp.y< -3.5&&wp.y> -30.){
    vec2 beam=(wp.xy-vec2(carX+4.5,-14.2))/vec2(3.8,1.75);
    dusk+=vec3(.39,.31,.185)*exp(-dot(beam,beam))*max(0.,1.-wp.z*.6);
    float lightX=wp.x>124.3?128.55:clamp(round((wp.x+5.95)/21.),-2.,6.)*21.-5.95;
    vec2 lamp=vec2(wp.x-lightX,wp.y+18.21);
    float pool=exp(-dot(lamp,lamp)*.038);
    dusk+=base*vec3(1.,.66,.33)*1.22*max(0.,1.-wp.z*.106)*pool;
    if(wp.y> -10.){
      float foyer=exp(-.51*pow(abs(wp.y+5.),2.));
      float door=exp(-.16*min(pow(abs(wp.x+8.36),2.),pow(abs(wp.x-15.84),2.)));
      dusk+=base*vec3(.84,.49,.225)*foyer*door*max(0.,1.-wp.z*.305);
    }
  }
  if(wp.y< -18.&&wp.y> -30.){
    dusk+=base*vec3(.3,.19,.089)*exp(-.08*abs(wp.x-13.)-.24*abs(wp.z-1.));
    vec2 door=vec2(abs(wp.x-22.38)-1.48,wp.y+23.14);
    dusk+=base*vec3(1.,.53,.23)*exp(-.4*dot(door,door)-.8*abs(wp.z-2.45));
  }
  vec3 color=mix(day,dusk,night)+emit;
  vec3 mist=mix(vec3(.47,.508,.541),vec3(.018,.028,.06),night);
  if(wp.z<.1&&wp.y< -5.8){
    // Cool diffuse light beneath the apartment rows on both pavements.
    float edge=min(abs(wp.y+5.8),abs(wp.y+23.1));
    color*=mix(vec3(.61,.66,.74),vec3(1.),smoothstep(0.,3.9,edge));
  }
  float atmosphere=hazeRange.z*smoothstep(hazeRange.x,hazeRange.y,dist);
  color=mix(color,mist,atmosphere);
  if(wp.y< -4.&&kind<30.){
    float neutral=dot(color,vec3(.25,.62,.13));
    color=mix(color,vec3(neutral),.093*(1.-night));
  }
  gl_FragColor=vec4(color,1.);
  props=vec4(mat3(viewMatrix)*n,.65);
}
