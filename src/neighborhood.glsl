uniform float night;
uniform sampler2D weathering,brick,houseBrick,grass;
uniform sampler2D foliage,parked;
uniform float carX;
varying vec3 wp,N,albedo;
varying vec2 st;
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
    vec2 grid=vec2(q.x*.43,q.y/2.96);
    vec2 cell=floor(grid)+floor(vec2(wp.x*abs(n.x),wp.y*abs(n.y)))*13.;
    float r=hash(cell),s=hash(cell+23.);
    float curtain=step(fract(grid.y),.34+s*.56);
    base=mix(vec3(.012,.015,.02),vec3(.12,.135,.143),r)*(.54+.36*curtain);
    base+=.09*pow(1.-abs(dot(n,eye)),3.);
    emit=night*step(.63,r)*mix(vec3(1.,.57,.21),vec3(.75,.85,1.),s*s)*(.19+1.18*curtain);
    float bars=joint(grid*vec2(2.,1.),.022);
    base*=.45+.45*smoothstep(.0,.35,1.-fract(grid.y));
    base+=.07*smoothstep(.18,.62,reflect(-eye,n).z)*vec3(.82,.88,1.);
    base*=1.-.76*bars;
    emit*=1.-.94*bars;
  }else if(kind==3.){ // gapped iron balusters
    if(fract(q.x*6.5)>.155&&st.y<.95&&st.y>.05)discard;
  }else if(kind==4.){ // staggered granite setts
    vec2 p=wp.xy*vec2(4.89,8.33)+.15*(texture(weathering,wp.xy*.41).rg-.28);
    p.x+=.5*mod(floor(p.y),2.);
    float seam=joint(p,.036);
    float variation=(hash(floor(p))-.5)*(1.-smoothstep(7.,22.,dist));
    base*=(.45+1.05*grain+.32*variation)*(1.-.48*seam);
    base+=.024*joint(p+.061,.038);
    base*=.92+.23*texture(weathering,wp.xy*.07).g;
    float shade=texture(parked,(wp.xy+vec2(72.,19.32))/vec2(144.,10.)).r;
    vec2 car=(wp.xy-vec2(carX,-14.2))/vec2(4.71,2.02);
    float moving=.91*(1.-smoothstep(.135,.412,length(car*car)));
    base*=1.-max(shade,moving);
    base*=.85+.15*smoothstep(0.,.7,min(-wp.y-9.65,wp.y+19.));
  }else if(kind==5.){
    base*=(.62+.89*grain)*(1.-.39*joint(wp.xy*2.,.012));
    base*=1.-.164*joint(wp.xy*6.,.024);
    if(wp.x<-.46&&wp.x> -5.8&&wp.y> -9.5)base*=.62;
    if(wp.y< -19.)base*=vec3(.83,.78,.66);
  }else if(kind==6.){ // clustered foliage cards
    vec4 leaf=texture(foliage,st);
    if(leaf.a<.39)discard;
    base*=leaf.rgb;
    n=normalize(vec3(st.x-.5,.2,st.y+.2));
  }else if(kind==7.){ // lamps
    emit=base*mix(.1,6.5,night);
  }else if(kind==8.){
    base=texture(brick,q*vec2(.39,.427)).rgb*vec3(.74,.84,.88)*(.58+.99*grain);
  }else if(kind==9.){
    base*=.19+1.71*texture(weathering,vec2(wp.x+wp.y,wp.z*.145)*3.7).r;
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
    base*=.58+.51*grain+.43*joint(q*vec2(6.,.35),.014);
    base*=.47+.53*smoothstep(.0,.38,wp.z);
  }else if(kind==17.){
    // Match the courses on the two returns and shade the recessed corners.
    base*=texture(houseBrick,q/vec2(3.24,2.7)).rgb;
    float edge=min(wp.y-3.57,6.56-wp.y);
    base*=.52+.48*smoothstep(.0,.38,min(edge,wp.z));
    base*=.49+.51*smoothstep(.1,2.5,wp.z);
  }
  if(wp.y< -5.8&&wp.y> -24.&&wp.z<4.){
    float mottling=texture(weathering,wp.xy*.125).r;
    float leafy=smoothstep(-.68,.74,sin(wp.x*.87+wp.y*.6)+mottling*1.95-.63);
    base*=1.-smoothstep(1.,7.,abs(wp.y+14.3))*(.17+.49*leafy);
    if(wp.z<.06)base*=.68+.32*smoothstep(.0,.84,abs(wp.y+22.14));
  }
  // Ambient occlusion below the projecting slabs on the street-facing elevations.
  if(wp.y< -3.94&&wp.y> -6.1&&wp.z>.18&&abs(n.y)>.56){
    float sill=fract((wp.z+.026)/2.96);
    base*=.93-.48*smoothstep(.57,1.,sill);
  }
  if(wp.y< -26.9&&wp.y> -29.1)base*=.77-.28*exp(-2.1*abs(wp.z-5.75));
  if(wp.y< -5.7&&wp.z<.06)base*=.51+.49*smoothstep(0.,.74,min(abs(wp.y+5.77),abs(wp.y+22.08)));
  float key=max(0.,dot(n,normalize(vec3(.44,-.54,.8))));
  float height=smoothstep(1.,19.,wp.z);
  vec3 day=base*(vec3(.54,.57,.62)*(.83+.38*n.z)+vec3(.85,.76,.66)*key*(.31+.63*height));
  if(kind==6.)day*=.56;
  if(wp.y>16.){
    day*=vec3(1.262,1.398,1.49);
    if(kind==8.&&wp.x>12.6)day*=vec3(1.699,1.576,1.411);
    if(kind==6.)day*=1.52;
  }
  day+=polish*vec3(.56,.67,.84);
  vec3 dusk=base*vec3(.041,.051,.104)*(.86+.5*n.z)+polish*vec3(.05,.07,.14);
  if(wp.y< -5.&&wp.y> -30.){
    vec2 beam=(wp.xy-vec2(carX+4.5,-14.2))/vec2(3.8,1.75);
    dusk+=vec3(.39,.31,.185)*exp(-dot(beam,beam))*max(0.,1.-wp.z*.6);
    vec2 lamp=vec2(mod(wp.x+16.45,21.)-10.5,wp.y+13.);
    dusk+=base*vec3(1.,.63,.27)*.76*max(0.,1.-wp.z*.115)*exp(-dot(lamp,lamp)*.031);
  }
  if(wp.y< -18.&&wp.y> -30.){
    dusk+=base*vec3(.3,.19,.089)*exp(-.08*abs(wp.x-5.)-.24*abs(wp.z-1.));
  }
  vec3 color=mix(day,dusk,night)+emit;
  vec3 mist=mix(vec3(.78,.93,1.14),vec3(.018,.028,.06),night);
  color=mix(color,mist,.22*smoothstep(29.,128.,dist));
  gl_FragColor=vec4(color,1.);
  props=vec4(mat3(viewMatrix)*n,.65);
}
