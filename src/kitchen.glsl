uniform sampler2D art,atlas,grain;
uniform vec3 day,evening;
uniform float night;
uniform bool hasDecal;
varying vec4 tint;
varying vec3 wp,N,local;
varying vec2 st;
layout(location=1) out vec4 props;

float joint(vec2 p,float w){
 vec2 a=max(fwidth(p),vec2(.0002));
 vec2 d=abs(fract(p+.5)-.5);
 vec2 s=clamp((w-d)/a+.5,0.,1.)*min(vec2(1.),2.*w/a);
 return max(s.x,s.y);
}
float pane(vec3 r,vec3 center,vec3 n,vec3 across,vec2 size,float blur){
 float t=dot(center-wp,n)/max(.001,dot(r,n));
 vec3 d=wp+t*r-center;
 vec2 q=abs(vec2(dot(d,across),d.z))/size;
 return 1.-smoothstep(.93-blur,1.05+blur,max(q.x,q.y));
}
void main(){
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 e=normalize(cameraPosition-wp),r=reflect(-e,n);
 vec3 base=tint.rgb;
 int k=int(tint.a+.5);
 if(hasDecal){
   vec4 ink=texture(art,st);
   if(ink.a<.4)discard;
   base*=ink.rgb;
 }
 vec3 axis=abs(n);
 vec2 p=axis.z>.7?wp.xy:vec2(axis.x>axis.y?wp.y:wp.x,wp.z-3.397);
 float g=texture(grain,p*.53).r;
 float grain2=texture(grain,p*3.1).g;
 float rough=.34;
 if(k==12){
   float grid=joint(p/.156,.0063);
   float patina=texture(grain,p*vec2(1.6,3.4)).g;
   base*=mix(.895+.136*g+.052*patina,.15+.12*patina,grid);
   rough=.29+.23*grid;
 }else if(k==13){
   base*=vec3(.95,.84,.963)*(.785+.31*g+.154*grain2)*(1.-.42*joint((p-.12)/.405,.0025));
   rough=.24+.09*g;
 }else if(k==14){
   float v=texture(grain,p*vec2(.44,.8)+.085*grain2).g;
   float vein=abs(sin(13.*p.x-8.*p.y+9.*g+v*6.));
   base*=(.7+.58*v+.13*grain2)*(.75+.25*smoothstep(.0,.23,vein));
   rough=.21;
 }else if(k==3){
   vec2 reed=p*vec2(46.,80.);
   float over=mod(floor(reed.x)+floor(reed.y),2.);
   float face=mix(fract(reed.x),fract(reed.y),over);
   float weave=1.-smoothstep(.24,.81,max(fwidth(reed.x),fwidth(reed.y)));
   base*=mix(.91,.68+.36*sin(3.14159*face),weave)+.15*grain2;
   base*=1.-.41*joint(reed,.052)*weave;
 }else if(k==9){
   base*=.62+.88*texture(grain,p*vec2(.55,9.)).g+.09*grain2;
 }else if(k==26){
   // Cotton dishcloths, woven borders and a double-stitched hem.
   vec2 edge=min(st,1.-st);
   float band=1.-smoothstep(.009,.017,abs(edge.x-.095));
   band+=1.-smoothstep(.014,.023,abs(edge.x-.145));
   float hem=min(edge.x,edge.y*2.);
   float thread=joint(st*vec2(96.,182.),.17);
   base=mix(base,mix(vec3(.14,.2,.22),vec3(.99,.9,.66),1.-base.b),.83*band);
   base*=(.95+.32*grain2-.19*thread)*(.75+.25*smoothstep(.0,.012,abs(hem-.022)));
   rough=.84;
 }else if(k==4){
   base*=.88+.22*grain2+.12*g;
   rough=.74;
 }else if(k==1||k==15){
   base*=.79+.45*texture(grain,p*vec2(1.4,46.)).g;
   rough=k==1?.16:.31;
 }
 // The wall between the rooms stops light from the rear window.
 float rear=smoothstep(15.01,15.17,wp.y);
 float z=wp.z-3.397;
 vec3 side=vec3(6.61,mix(14.055,16.19,rear),5.16)-wp;
 vec3 end=vec3(8.39,17.35,5.15)-wp;
 vec3 lamp=vec3(8.25,mix(14.,16.18,rear),5.83)-wp;
 float west=(.21+.91*max(0.,dot(n,normalize(side))))/(1.+.32*dot(side,side));
 float north=(.20+.96*max(0.,dot(n,normalize(end))))/(1.+.49*dot(end,end));
 float warm=(.19+max(0.,dot(n,normalize(lamp))))/(1.+.56*dot(lamp,lamp));
 vec3 light=mix(day*(.43+.085*n.z+.12*warm)+vec3(1.27,1.34,1.43)*(west+1.6*rear*north),
                evening*(.25+.058*n.z+1.1*warm),night);
 // Daylight from the sash falls across the aisle. The worktops shade the lower cabinets.
 float along=smoothstep(13.15,14.86,wp.y);
 float daylight=1.-night;
 float bounce=rear*(.15+.44*smoothstep(15.44,17.1,wp.y));
 light+=daylight*(day*(.082+.054*along+.24*max(0.,-n.x))+
                  vec3(.88,.955,1.16)*bounce)*(.69+.31*smoothstep(.23,1.08,z));
 float ao=.60+.40*smoothstep(.0,.47,z);
 float insideBay=step(9.64,wp.x)*step(13.436,wp.y)*step(wp.y,14.03);
 if(insideBay>.5&&z>.84&&z<1.57){
   float shade=min(abs(z-1.111),min(abs(z-1.302),abs(z-1.567)));
   ao*=.47+.53*smoothstep(.0,.091,shade);
 }
 if(k==0&&wp.x>9.3&&wp.y>15.38&&z<1.57){
   ao*=.52+.48*smoothstep(.0,.131,abs(z-.871));
 }
 if(k==12&&wp.x<6.78&&z>1.1&&z<2.22)
   ao*=.64+.36*smoothstep(0.,.12,abs(abs(wp.y-mix(14.055,16.19,rear))-mix(.668,.6,rear)));
 if(k==0&&wp.x>9.64&&wp.y>13.2&&z>1.53)
   ao*=.7+.3*smoothstep(.0,.18,2.2-z);
 if(k==13){
   float edge=min(min(wp.x-6.73,10.04-wp.x),min(wp.y-13.,17.19-wp.y));
   ao=(.37+.63*smoothstep(.0,.65,edge))*chairShade(wp);
   if(rear<.5){
     float cooler=length(max(abs(wp.xy-vec2(6.997,14.82))-vec2(.17),0.));
     float fridge=length(max(abs(wp.xy-vec2(9.66,14.57))-vec2(.425,.413),0.));
     float cart=length(max(abs(wp.xy-vec2(9.29,13.865))-vec2(.275,.264),0.));
     ao*=.34+.66*smoothstep(0.,.363,min(min(cooler,fridge),cart));
   }
   else ao*=.56+.44*smoothstep(.0,.43,min(abs(wp.x-8.65)+max(0.,wp.y-16.25),length(max(abs(wp.xy-vec2(8.,16.92))-vec2(.46,.27),vec2(0.)))));
 }
 if(wp.x>9.66&&wp.y>13.54&&wp.y<14.18&&z<1.62)ao*=.21+.79*smoothstep(-10.04,-9.65,-wp.x);
 if(k==12&&wp.x>9.9&&wp.y>15.18)ao*=.60+.40*smoothstep(0.,.54,abs(z-1.574));
 if(k==12&&wp.x<6.76)ao*=.54+.46*smoothstep(.0,.43,abs(z-.84));
 if(k!=13)ao*=.65+.35*smoothstep(.0,.34,2.6-z);
 if(k==14&&wp.y>15.17&&wp.x>8.43&&wp.x<8.88){
   float contact=min(length(wp.xy-vec2(8.693,15.302)),min(length(wp.xy-vec2(8.613,15.421)),length(wp.xy-vec2(8.691,15.538))));
   ao*=.42+.58*smoothstep(.028,.091,contact);
 }
 float fres=pow(1.-clamp(dot(e,n),0.,1.),4.);
 float variance=smoothstep(.028,.49,length(fwidth(r)));
 rough=mix(rough,max(.48,rough),variance);
 float blur=rough*(k==1?.27:1.42)+.23*variance;
 float windows=pane(r,vec3(6.62,mix(14.055,16.19,rear),5.04),vec3(-1,0,0),vec3(0,1,0),vec2(.62,.48),blur)
    +rear*pane(r,vec3(8.42,17.23,4.98),vec3(0,1,0),vec3(1,0,0),vec2(.69,.48),blur);
 vec2 uv=vec2(.5+atan(r.x,r.y)/6.283185,.5-asin(clamp(r.z,-1.,1.))/3.14159);
 vec3 env=textureLod(atlas,(vec2(1.,1.)+clamp(uv,.012,.988))/vec2(4.,5.),1.+rough*5.).rgb;
 env=min(vec3(1.15),env*env*env*env*13.);
 env=mix(env+windows*vec3(1.19,1.28,1.42),evening*(.11+1.8*pow(max(dot(r,normalize(lamp)),0.),36.)),night);
 vec3 col=base*light+(.026+.14*fres)*(1.-rough)*env;
 if(k==1||k==15){
   float strip=pow(max(0.,1.-abs(r.z-.24)),10.);
   float sheen=pow(max(dot(r,normalize(side)),0.),5.);
   col=base*(light*(k==1?.35:.57)+env*(k==1?1.36:.25)+.045+.035*n.z+(.48*strip+.28*sheen)*(1.-night*.7));
 }
 if(k==1)col+=base*daylight*(.13+(1.-variance*.69)*(2.7*pow(max(0.,r.z),12.)+.9*smoothstep(.93,1.,abs(r.x))));
 if(k==6)col+=base*(.11+night*1.1);
 if(wp.y>13.095&&wp.y<14.94){
   float shade=(1.-smoothstep(7.16,7.63,wp.x))*(1.-smoothstep(14.54,14.94,wp.y));
   ao*=1.-.36*shade*(1.-night);
 }
 if(k==25){
   col=base*mix(1.27,2.43,night)+env*.064;
   rough=.21;
 }
 if(k==15&&wp.x>9.2&&wp.y>14.14&&wp.y<14.99){
   float streak=exp(-pow(abs(z-.714)*2.6,2.));
   col*=.66+.32*smoothstep(.0,.8,z);
   col+=daylight*base*(vec3(.316,.345,.39)*streak+.5*windows);
 }
 if(k==20)col=base*light*1.22;
 if(k==21)col=base*light*4.32;
 if(k==22){
   vec2 paneCoord=(wp.xy-vec2(8.27,16.13))/.51;
   float glare=smoothstep(.24,.26,paneCoord.y)*(1.-smoothstep(.32,.36,paneCoord.y));
   col=base*light*.72+env*.19+(.32*glare+.025*grain2)*(1.-night);
   rough=.186;
 }
 if(k==13){
   float spill=exp(-pow(abs(wp.x-8.13)*2.3,2.))*smoothstep(13.1,16.69,wp.y);
   float reflected=pane(r,vec3(8.42,17.19,4.895),vec3(0,1,0),vec3(1,0,0),vec2(.72,.45),.66);
   col+=vec3(.34,.394,.517)*(.57*spill+.725*reflected)*(.52+g)*daylight;
   float pool=length((wp.xy-vec2(7.385,16.492))*vec2(7.7,3.87));
   col+=vec3(.551,.251,.131)*exp(-pool*pool)*daylight;
 }
 if(k==8){
   float haze=wp.x<6.73||wp.y>17.21?1.-night:0.;
   float openSky=smoothstep(4.46,5.26,wp.z);
   vec3 glow=mix(vec3(.55,.64,.71),vec3(1.23,1.34,1.52),openSky);
   gl_FragColor=vec4(.1*base*light+.19*env+.17*fres+.4*haze*glow,.047+.38*fres+.046*haze);
   props=vec4(0.);
   return;
 }
 props=vec4(mat3(viewMatrix)*n,rough);
 gl_FragColor=vec4(col*ao,1.);
}
