uniform sampler2D grain,art;
uniform float night;
uniform bool hasDecal;
varying vec4 tint;
varying vec3 wp,N;
varying vec2 st;
layout(location=1) out vec4 props;

float hash(vec2 p){
 vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float joint(vec2 f,float width){
 vec2 edge=abs(fract(f+.5)-.5);
 vec2 q=clamp(.5+(width-edge)/max(fwidth(f),vec2(.0001)),0.,1.);
 return max(q.x,q.y);
}
void main(){
 int k=int(tint.a+.5);
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 base=tint.rgb;
 vec2 uv=abs(n.z)>.7?wp.xy:vec2(abs(n.x)>.7?wp.y:wp.x,wp.z);
 float a=texture(grain,uv*.54).g,b=texture(grain,uv*1.71).r;
 float grit=texture(grain,uv*6.1).r,rough=.48,ao=1.;
 if(hasDecal){
   vec4 ink=texture(art,st);
   if(ink.a<.42)discard;
   base*=ink.rgb;
 }
 if(k==14){
   // Terracotta rectangles alternating with the stamped cream tile insets.
   vec2 p=wp.xy-vec2(6.56,17.47);
   vec2 grid=p/vec2(.281,.279);
   float grout=joint(grid+.007*(a+b)+.004*grit,.0047);
   vec2 cell=floor(grid);
   vec2 q=fract(grid)-.5;
   bool horizontal=mod(cell.y+cell.x,2.)==0.;
   float middle=abs(horizontal?q.x:q.y);
   grout=max(grout,.92*(1.-smoothstep(.001,.008,middle+.008*(grit-.34))));
   float id=hash(cell*1.735+step(0.,horizontal?q.x:q.y)*.312);
   base=vec3(.345,.128,.108)*(.713+.296*id+.538*a);
   vec2 key=floor(grid+.5),sq=grid-key;
   float variant=hash(key);
   if(variant>.31&&max(abs(sq.x),abs(sq.y))<.121){
     vec2 rh=sq*8.26;
     float deco=abs(rh.x)+abs(rh.y);
     bool chevron=fract(variant*53.)<.72;
     float ink=chevron?step(.286,deco)*(1.-step(.38,deco)):
       step(.15,max(abs(rh.x),abs(rh.y)))*(1.-step(.235,max(abs(rh.x),abs(rh.y))));
     if(variant>.865)ink=max(ink,step(.18,abs(rh.y))*step(.24,abs(rh.x)));
     base=mix(vec3(.88,.757,.587),variant>.65?vec3(.57,.326,.112):vec3(.14,.275,.42),ink*(.58+grit));
     grout=smoothstep(.111,.121,max(abs(sq.x),abs(sq.y)));
   }
   base*=.62+.53*b+.32*grit;
   base=mix(base,vec3(.079,.064,.058),grout*.84);
   float wall=min(wp.y-17.515,min(wp.x-6.56,10.25-wp.x));
   ao=.61+.39*smoothstep(.015,.36,wall);
   vec2 legs=abs(abs(wp.xy-vec2(9.721,19.129))-vec2(.281,.533));
   ao*=.48+.52*smoothstep(.01,.165,length(legs));
   ao*=.45+.55*smoothstep(17.885,18.432,wp.y);
   ao*=.57+.43*smoothstep(.0,.45,length(max(abs(wp.xy-vec2(9.74,19.11))-vec2(.268,.46),vec2(0.))));
   n=normalize(n+vec3(.042*(a-.5),.047*(grit-.5),0.));
   rough=.692;
 }else if(k==12){
   float drip=texture(grain,vec2(uv.x*2.97,uv.y*.15)).r;
   float weather=.56+.66*a+.36*b-.36*smoothstep(.32,.7,drip);
   if(wp.y<17.61)weather=.9+.19*a+.085*b;
   base*=weather*(.82+.28*grit);
   if(wp.x<6.692&&wp.y>18.7){
     float wash=texture(grain,vec2(uv.x*8.,uv.y*.706)).r;
     base*=1.-smoothstep(.381,.624,wash)*(.127+.52*smoothstep(.17,1.56,wp.z));
     base*=.443+.572*smoothstep(.004,.328,1.51-wp.z);
     base*=.45+.55*smoothstep(.003,.104,abs(wp.y-19.)-.25);
   }
   float seam=wp.y>17.635&&wp.y<18.7?joint(uv/vec2(1.19,.328),.0032):0.;
   base*=1.-.26*seam;
   ao=.69+.31*smoothstep(.04,.58,wp.z);
   rough=.81;
 }else if(k==9){
   float vein=texture(grain,vec2(uv.x*8.,uv.y*.472)).r;
   base*=.518+.81*vein+.241*b+.16*grit;
   if(wp.y>18.66&&wp.x<7.11){
     float streak=texture(grain,vec2(uv.x*21.,uv.y*.92)).g;
     base*=vec3(1.392,1.274,.865)*(.602+1.17*streak);
   }
   rough=.38;
 }else if(k==4){
   base*=.77+.38*grit+.132*b;
   rough=.89;
 }else if(k==15){
   float rust=smoothstep(.48,.65,texture(grain,uv*vec2(4.,.79)).r);
   base=mix(base,vec3(.281,.117,.056),rust*.78);
   rough=.66;
 }
 vec3 eye=normalize(cameraPosition-wp);
 vec3 key=normalize(vec3(-.41,.685,.907));
 float edge=clamp(dot(n,key),0.,1.);
 float up=clamp(.49+.51*n.z,0.,1.);
 float open=smoothstep(17.59,20.08,wp.y);
 vec3 diffuse=(vec3(.336,.362,.368)+vec3(.384,.397,.41)*up)*(.68+.48*open)+edge*vec3(.61,.524,.43)*(.52+.48*open);
 diffuse*=.69+.35*smoothstep(17.68,18.57,wp.y);
 vec3 hemi=mix(diffuse,vec3(.17,.158,.155)*(.54+.56*up+.38*edge),night);
 float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),4.);
 float sheen=pow(max(0.,dot(n,normalize(key+eye))),34.);
 if(k==1)rough=.281;
 vec3 col=base*hemi*ao+hemi*(.018*sheen+.035*fresnel)*(1.-rough);
 if(k==1)col+=hemi*(.148*sheen+.12*fresnel+.05*pow(1.-abs(reflect(-eye,n).z),10.));
 props=vec4(mat3(viewMatrix)*n,rough);
 gl_FragColor=vec4(col,1.);
}
