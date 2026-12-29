uniform sampler2D art,atlas,grain;
uniform float night;
uniform bool hasDecal;
varying vec4 tint;
varying vec3 wp,N,local;
varying vec2 st;
layout(location=1) out vec4 props;

float hash(vec2 p){
 vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float joints(vec2 uv,vec2 halfWidth){
 vec2 aa=max(fwidth(uv),vec2(.0001));
 vec2 q=clamp((halfWidth-abs(fract(uv+.5)-.5))/aa+.5,0.,1.)*min(vec2(1.),2.*halfWidth/aa);
 return max(q.x,q.y);
}
vec3 env(vec3 r,float lod){
 vec2 uv=vec2(.5+atan(r.x,r.y)/6.283185,.5-asin(clamp(r.z,-1.,1.))/3.14159);
 vec3 a=textureLod(atlas,(vec2(3.,0.)+clamp(uv,.015,.985))/vec2(4.,5.),lod).rgb;
 return min(vec3(3.),a*a*a*a*27.);
}
void main(){
 int k=int(tint.a+.5);
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),e=normalize(cameraPosition-wp);
 vec3 base=tint.rgb;
 if(hasDecal){
   vec4 ink=texture(art,st);
   if(ink.a<.32)discard;
   if(k==17){
     // Remove the warm cast of the enamel and the photographer's shadow near the tip.
     vec3 white=vec3(.69,.607,.544)*mix(.77,1.,smoothstep(.05,.37,st.y));
     vec3 dye=ink.rgb/white;
     float coverage=1.-smoothstep(.64,.865,min(dye.r,min(dye.g,dye.b)));
     if(coverage<.04)discard;
     base*=mix(vec3(1.),pow(min(dye,vec3(1.)),vec3(1.24)),coverage);
   }else base*=ink.rgb;
 }
 float z=wp.z-3.4;
 vec2 q=abs(n.z)>.7?wp.xy:vec2(abs(n.x)>.7?wp.y:wp.x,z);
 float a=texture(grain,.66*q).g,b=texture(grain,q*4.3).r,rough=.315;
 if(k==12){
   vec2 uv=q/vec2(.154,.076);
   uv.x+=.5*mod(floor(uv.y),2.);
   float j=joints(uv,vec2(.005,.009));
   base*=mix(.84+.19*hash(floor(uv))+.08*a,.16+.28*b,j);
   vec2 f=fract(uv)-.5;
   vec2 d=f*pow(abs(f)*2.,vec2(14.));
   n=normalize(n+.18*vec3(d.x*(1.-abs(n.x)),d.x*abs(n.x),d.y));
   rough=.22+j*.4;
 }
 if(k==13){
   vec2 p=(wp.xy-vec2(9.,7.5))*mat2(.707,-.707,.707,.707);
   float j=joints(p/.268,vec2(.004));
   float chip=hash(floor(270.*p+.65*b));
   float bits=pow(chip,15.)+.58*pow(hash(floor(p*432.+a)),19.);
   base=(base*(.46+.61*a)+vec3(.38,.34,.26)*bits*(.25+.8*b))*(1.-j*.98);
   rough=.41+.09*b;
 }
 if(k==9){
   base*=.76+.43*texture(grain,vec2(q.x*15.,q.y*.86)).g+.09*a;
 }
 if(k==4){
   base*=.77+.32*b+.19*a;
   rough=.92;
 }
 vec3 r=reflect(-e,n);
 vec3 lamp=vec3(9.86,7.346,5.51)-wp;
 vec3 sky=vec3(9.35,6.99,5.38)-wp;
 float falloff=1./(1.+1.27*dot(lamp,lamp));
 float bulb=(.36+max(0.,dot(n,normalize(lamp))))*falloff;
 float window=(.3+max(0.,dot(n,normalize(sky))))/(1.+1.76*dot(sky,sky));
 vec3 light=mix(vec3(.55,.52,.465),vec3(.25,.192,.125),night)*(.7+.17*n.z)
            +vec3(1.18,.92,.62)*bulb+vec3(.39,.51,.69)*window*(1.-night);
 float edge=min(min(10.03-wp.x,wp.y-6.97),8.92-wp.y);
 float ao=.59+.41*smoothstep(-.09,.36,k==13?edge:z);
 if(k==12||k==0||k==17){
   float under=length((wp.xy-vec2(9.84,7.337))*vec2(1.25,1.));
   float v=1.-smoothstep(.8,1.,wp.z-3.4);
   ao*=1.-.32*(1.-smoothstep(.12,.39,under))*v*(1.-n.z)*.66;
   ao*=.85+.15*smoothstep(.008,.155,abs(8.9-wp.y)+abs(n.y));
 }
 if(k==13){
   ao*=.36+.64*smoothstep(.1,.44,length((wp.xy-vec2(9.47,8.59))*vec2(1.,.67)));
   ao*=.35+.65*smoothstep(.1,.31,length(wp.xy-vec2(9.81,7.19)));
   ao*=.48+.52*smoothstep(.0,.48,10.-wp.x);
 }
 float shine=pow(max(dot(r,normalize(lamp)),0.),94.)*falloff;
 float fresnel=pow(1.-abs(dot(n,e)),4.);
 vec3 refl=env(r,k==1?1.5:3.6);
 vec3 col=base*light+(.022+.09*fresnel)*(1.-rough)*refl+.24*shine*(1.-rough);
 if(k==1||k==5){
   col=base*(refl+.035+shine*3.+.51*pow(1.-abs(r.z-.15),9.)+.34*max(0.,r.z))*(1.-.44*night);
   rough=.18;
 }
 if(k==7){
   // Project the visible door surround in the mirror, beyond the glass.
   vec3 h=wp+r*((7.98-wp.x)/min(-.02,r.x));
   float jamb=abs(h.y-7.48);
   // A pale plaster return and dark vertical mouldings across the corridor.
   vec3 far=wp+r*((6.53-wp.x)/min(-.02,r.x));
   float rail=abs(far.y-7.46);
   vec3 hall=mix(vec3(.48,.394,.24),vec3(.19,.16,.11),smoothstep(.15,.42,rail));
   if(rail>.38&&rail<.49)hall=vec3(.047,.026,.015);
   if(rail>.49)hall=vec3(.02,.021,.019)+env(r,1.8)*.25;
   if(h.y>7.73)hall=vec3(.041,.023,.014);
   vec3 wall=jamb<.395?hall*(1.-night*.65):jamb<.48?vec3(.084,.068,.043):light*vec3(.79,.77,.67);
   col=mix(wall,refl,.17)*(.87+.2*a)*vec3(.83,1.,.94);
   rough=.58;
 }
 if(k==6)col=base*14.;
 if(k==13)col+=vec3(.27,.236,.19)*pow(max(0.,dot(r,normalize(vec3(9.38,7.817,5.64)-wp))),22.)
   *(.63+.94*b)*(1.-.82*joints(((wp.xy-vec2(9.,7.5))*mat2(.707,-.707,.707,.707))/.268,vec2(.0036)));
 if(k==16)col=base*mix(vec3(.235,.204,.175),vec3(.119,.094,.051),night)*(.73+.44*a);
 if(k==15)col=base*(1.12-.88*night)+refl*.08;
 if(k==9&&wp.x<8.12)col*=base.r>.6?1.45:.565;
 props=vec4(mat3(viewMatrix)*n,rough);
 gl_FragColor=vec4(col*ao,1.);
}
