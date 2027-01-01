uniform samplerCube env;
uniform sampler2D treeShadows;
uniform vec3 paint, sun;
uniform float night;
varying vec3 wp,n,tint;
flat varying float surface;
layout(location=1) out vec4 props;

void main(){
  vec3 N=normalize(n),eye=normalize(cameraPosition-wp);
  float grazing=pow(1.-clamp(dot(N,eye),0.,1.),4.);
  vec3 ray=reflect(-eye,N);
  float light=max(dot(ray,sun),0.);
  float shadow=texture(treeShadows,TREE_UV(wp.xy+TREE_SLOPE*wp.z)).a;
  vec2 delta=vec2(mod(wp.x+16.45,21.)-10.5,wp.y+16.);
  float pool=exp(-dot(delta,delta)*.028);
  vec3 lamp=normalize(vec3(-delta.x,-delta.y-1.4,7.32-wp.z));
  float highlight=pow(max(dot(ray,lamp),0.),85.);
  vec3 sodium=vec3(1.,.64,.34);
  float alpha=1.;
  #ifdef GLAZING
    vec3 sky=min(textureLod(env,ray,1.12).rgb,vec3(1.65));
    vec3 day=vec3(.021,.043,.053)+sky*(.194+.28*grazing);
    #ifdef POLARIZED
      day=vec3(.006,.012,.018)+sky*(.055+.21*grazing);
    #else
      alpha=surface==6.?.18+.25*grazing:.56+.36*grazing;
    #endif
    float clearcoat=.9;
  #else
    bool lacquer=surface==1.,metal=surface==3.,lens=surface==4.||surface==5.;
    vec3 base=lacquer?paint:(metal?tint*.55:tint);
    float key=max(0.,dot(N,sun));
    vec3 day=base*(vec3(.4,.41,.415)*(.93+.45*N.z)+vec3(.57,.535,.5)*key);
    float gloss=lacquer?.085:(metal?.38:(lens?.11:.009));
    float mip=lacquer?1.6:(metal?1.14:3.7);
    day+=min(textureLod(env,ray,mip).rgb,vec3(1.5))*(gloss+grazing*min(.27,2.3*gloss));
    float clearcoat=metal?.86:lens?.77:lacquer?.48:.035;
  #endif
  vec3 street=vec3(.094,.125,.204)+sodium*pool*(.38+.65*max(dot(N,lamp),0.));
  vec3 dusk=day*street+sodium*clearcoat*highlight*pool*1.6;
  day+=clearcoat*vec3(1.2,1.07,.88)*pow(light,108.);
  day*=mix(vec3(1.),vec3(.48,.56,.67),shadow);
  vec3 col=mix(day,dusk,night)*mix(.31,1.,smoothstep(-.088,.51,wp.z));
  #ifdef CABIN
    // Warm overhead courtesy light reveals the seat bolsters and controls.
    col+=vec3(1.,.82,.62)*(.055+.26*base)*(.55+.45*N.z);
  #endif
  #ifdef DRIVING
    if(surface==5.)col+=night*vec3(3.2,3.1,2.79);
    if(surface==4.)col+=night*vec3(.7,.012,.008);
  #endif
  col=mix(col,mix(vec3(.49,.57,.63),vec3(.015,.025,.05),night),.28*smoothstep(21.,91.,distance(wp,cameraPosition)));
  gl_FragColor=vec4(col,alpha);
  props=vec4(mat3(viewMatrix)*N,.54);
}
