uniform sampler2D atlas;
uniform vec2 probe;
uniform float night,clock,force;
uniform bool cold;
varying vec3 world,N;
varying vec2 disk;
#ifndef JET
 varying vec3 local,localEye,localN;
#endif
layout(location=1) out vec4 props;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.31,17.87)))*31847.);}
float noise(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void main(){
 vec3 n=normalize(N),eye=normalize(cameraPosition-world);
 float nv=clamp(dot(eye,n),0.,1.);
 vec3 dir=reflect(-eye,n);
 vec2 uv=vec2(.5+atan(dir.x,dir.y)/6.283185,.5-asin(clamp(dir.z,-1.,1.))/3.14159);
 vec3 env=textureLod(atlas,(probe+clamp(uv,.013,.987))/vec2(4.,5.),.85).rgb;
 env=min(32.*env*env*env*env,vec3(5.));
 float gloss=pow(max(0.,dot(dir,normalize(vec3(.26,-.52,.81)))),86.);
 float fresnel=.022+.94*pow(1.-nv,5.);
 vec3 c;
 #ifdef JET
  vec3 tint=cold?vec3(.40,.67,.76):vec3(.29,.071,.01);
  c=tint*(.58+.48*nv)+(.09+fresnel)*env+vec3(gloss*1.7+.46*pow(1.-nv,3.));
 #else
  if(local.z<.012)discard;
  // At the very bottom the cup is narrower than the surface grid.
  float wall=min(.04, min(.038+(local.z-.039)*.05263,
             min(.036+(local.z-.024)*.13333,
             min(.031+(local.z-.016)*.625,.022+(local.z-.012)*2.25))));
  float r=length(local.xy)/wall;
  if(r>1.015)discard;
  float edge=smoothstep(.94,1.,r);
  float d=cold?r:length(vec2(abs(disk.x)-.47,disk.y));
  float aeration=force*(1.-smoothstep(.06,.34,d));
  if(cold){
   // Trace the refracted ray to the porcelain in the moving cup frame.
   vec3 ray=refract(-normalize(localEye),normalize(localN),1./1.333);
   float a=max(.0001,dot(ray.xy,ray.xy)),b=dot(ray.xy,local.xy);
   float side=(sqrt(max(0.,b*b+a*(wall*wall-dot(local.xy,local.xy))))-b)/a;
   float bottom=(local.z-.012)/max(.01,-ray.z);
   float path=clamp(min(side,bottom),0.,.12);
   vec3 hit=local+path*ray;
   float shade=.34+.45*smoothstep(.012,.076,hit.z)+.25*(1.-smoothstep(.017,.037,length(hit.xy)));
   vec3 transmittance=exp(-path*vec3(12.,6.,3.));
   c=vec3(.97,.91,.81)*shade*transmittance+vec3(.08,.19,.21)*(1.-transmittance);
   float window=1.-smoothstep(.015,.09,abs(dir.z-.39));
   c+=.29*window*window*smoothstep(.28,.87,abs(dir.x));
   c+=aeration*(.22+.3*noise(disk*67.+clock*4.));
   float reflection=pow(max(0.,dot(dir,normalize(vec3(-.85,.27,.48)))),38.);
   float glint=pow(max(0.,dot(dir,normalize(vec3(.85,-.28,.42)))),54.);
   c=mix(c,env*1.65,fresnel)+vec3(.6,.83,1.)*(.085+.33*edge+.62*reflection+.81*glint);
  }else{
   vec2 p=disk+.054*sin(disk.yx*8.+clock)+.023*sin(disk.yx*23.-clock);
   float swirl=noise(5.*p)+.43*noise(13.*p)+.23*noise(36.*p);
   float crema=smoothstep(.75,1.36,r+.51*swirl+.16*force);
   c=mix(vec3(.082,.016,.003),vec3(.71,.315,.081)*(.65+.47*swirl),crema);
   c+=vec3(.52,.29,.12)*crema*smoothstep(.82,.99,noise(disk*113.));
   c=mix(c,vec3(.10,.019,.004),aeration);
   c+=env*(.5-.32*crema)*fresnel+.15*edge;
  }
  c+=gloss*(cold?1.3:.46);
 #endif
 gl_FragColor=vec4(c*(1.-.55*night),1.);
 props=vec4(mat3(viewMatrix)*n,cold?.055:.17);
}
