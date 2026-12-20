uniform samplerCube env;
uniform vec3 paint;
uniform float night;
varying vec3 wp,n,tint;
flat varying float surface;
layout(location=1) out vec4 props;

void main(){
  vec3 N=normalize(n),eye=normalize(cameraPosition-wp);
  float grazing=pow(1.-clamp(dot(N,eye),0.,1.),4.);
  vec3 ray=reflect(-eye,N);
  float alpha=1.;
  #ifdef GLAZING
    vec3 sky=min(textureLod(env,ray,1.7).rgb,vec3(1.35));
    vec3 day=vec3(.031,.052,.064)+sky*(.15+.23*grazing);
    alpha=surface==6.?.18+.25*grazing:.47+.38*grazing;
  #else
    bool lacquer=surface==1.,metal=surface==3.,lens=surface==4.||surface==5.;
    vec3 base=lacquer?paint:(metal?tint*.55:tint);
    float key=max(0.,dot(N,normalize(vec3(.28,-.55,.82))));
    vec3 day=base*(.37+.54*key+.18*N.z);
    float gloss=lacquer?.062:(metal?.31:(lens?.10:.012));
    float mip=lacquer?2.4:(metal?1.6:3.7);
    day+=min(textureLod(env,ray,mip).rgb,vec3(1.35))*(gloss+grazing*min(.18,2.*gloss));
  #endif
  vec2 delta=vec2(mod(wp.x+16.45,21.)-10.5,wp.y+13.);
  vec3 street=vec3(.12,.13,.17)+vec3(.86,.57,.27)*exp(-dot(delta,delta)*.032);
  vec3 col=day*mix(vec3(1.),street,night)*mix(.45,1.,smoothstep(-.088,.48,wp.z));
  #ifdef DRIVING
    if(surface==5.)col+=night*vec3(3.2,3.1,2.79);
    if(surface==4.)col+=night*vec3(.7,.012,.008);
  #endif
  col=mix(col,mix(vec3(.49,.57,.63),vec3(.015,.025,.05),night),.28*smoothstep(21.,91.,distance(wp,cameraPosition)));
  gl_FragColor=vec4(col,alpha);
  props=vec4(mat3(viewMatrix)*N,.54);
}
