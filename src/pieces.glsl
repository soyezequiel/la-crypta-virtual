#ifdef READABLE_DISPLAY
uniform float screenId;
#endif
uniform sampler2D art,atlas,grain;
uniform sampler2D wideArt;
uniform mat3 toWide;
uniform bool mural,bedroom;
uniform vec3 day,evening;
uniform vec2 probe;
uniform bool hasDecal;
uniform int jarGlass;
uniform vec4 surface;
uniform vec3 agitation;
uniform vec2 dimensions;
uniform float night;
uniform float pickupFocus;
// Heat, char, and final dissolution in the embers.
uniform vec3 thermal;
#ifdef GRILL
uniform bool grillLit;
#endif
#ifdef ROAST
uniform vec2 grillHeat;
#endif
// Keep the face of the object clear, especially on transparent shells.
vec3 rim(float nv){
  return vec3(.43,.88,.74)*pickupFocus*(.012+.42*pow(1.-nv,2.6));
}
varying vec4 tint;
varying vec3 wp,N,local;
varying vec2 st;
layout(location=1) out vec4 props;

vec3 environment(vec3 dir,float lod){
 vec2 uv=vec2(.5+atan(dir.x,dir.y)/6.283185,.5-asin(clamp(dir.z,-1.,1.))/3.14159);
 vec3 t=textureLod(atlas,(probe+clamp(uv,.013,.987))/vec2(4.,5.),lod).rgb;
 return min(t*t*t*t*32.,vec3(5.));
}
void main(){
 vec3 albedo=tint.rgb,n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 eye=normalize(cameraPosition-wp);
 int k=int(tint.a+.5);
 vec4 t=vec4(1.);
 if(hasDecal){
   t=texture(art,st);
   if(mural){
     vec3 wide=toWide*vec3(st,1.);
     t.rgb=mix(t.rgb,texture(wideArt,wide.xy/wide.z).rgb,smoothstep(.86,.97,st.x));
   }
   if(t.a<.4)discard;
   if(k!=11)albedo*=t.rgb;
   if(k==21){
     // The flash on the upper left of the round sign brightens the blacks as well.
     vec2 d=(st-vec2(.384,.818))*vec2(3.9,5.4);
     float glare=exp(-dot(d,d));
     vec3 veil=glare*vec3(.68,.735,.754);
     albedo=pow(clamp((sqrt(t.rgb)-veil)/(1.-veil),.085,1.),vec3(2.15));
     albedo*=vec3(1.33,1.21,1.22)*(1.-.68*glare);
   }
 }
 vec3 light=mix(day,evening,night);
 float rough=.32,metal=0.;
 vec2 u=wp.xy+vec2(.63,-.41)*wp.z;
 float noise=texture(grain,2.4*u).r;
 if(thermal.z>0.&&noise<thermal.z)discard;
 #ifdef ROAST
   float cooked=mix(grillHeat.x,grillHeat.y,smoothstep(-.011,.011,local.z));
   vec2 meatUV=local.xy*vec2(7.,3.)+vec2(.1,.3)*local.z;
   vec3 meat=texture(grain,meatUV).rgb-.5;
   float mark=local.x/.0234+meat.x*.16;
   float dark=1.-smoothstep(.05,.23,abs(fract(mark)-.5));
   dark*=smoothstep(.32,.84,cooked)*(1.-smoothstep(.25,.6,fwidth(mark)));
   albedo*=mix(vec3(1.28,.64,.79),vec3(.69,.55,.35),cooked)*(1.-.53*dark);
   n=normalize(n+.15*meat);
   rough=.245+.17*cooked+.09*meat.r;
 #endif
 #ifdef GRILL
   if(k==25&&!grillLit)albedo=vec3(.025+.053*noise);
 #endif
 if(k==1){rough=.205;metal=.85;}
 // Printed wraps, baked enamel and knurled caps share a vessel draw.
 if(k==23){
   albedo*=texture(art,st).rgb;
   rough=.57;
 }
 if(k==24){
   float powder=texture(grain,local.xy*9.+local.z*vec2(4.,12.)).r;
   albedo*=.87+.26*powder;
   rough=.36+.13*powder;
 }
 if(k==25){
   float grooves=st.x*48.;
   float fade=(1.-smoothstep(.22,.61,fwidth(grooves)))*smoothstep(.18,.68,st.y);
   float phase=6.283185*grooves;
   vec3 tangent=dFdx(wp)*dFdy(st.y)-dFdy(wp)*dFdx(st.y);
   n=normalize(n+.35*fade*sin(phase)*normalize(tangent+vec3(1e-12)));
   albedo*=1.-fade*(.12+.12*cos(phase));
   rough=.42;
 }
 if(k==12){
   float grainy=texture(grain,wp.yz*6.3).r;
   albedo*=vec3(1.,.992,.943)*(.75+.36*grainy+.39*noise);
   light+=vec3(.5,.469,.401)*(1.-night*.86);
   rough=.73;
 }
 if(k==2){rough=.135;metal=.18;}
 if(k==3||k==4){
   // Map each side in metres. Alternate which of two split strips crosses on top.
   vec3 an=abs(n);
   vec2 q=an.z>.67?wp.xy:an.x>an.y?wp.yz:wp.xz;
   q*=k==3?vec2(72.,97.):vec2(660.,745.);
   float fade=1.-smoothstep(.19,.89,max(length(dFdx(q)),length(dFdy(q))));
   vec2 f=fract(q)-.5;
   bool across=mod(floor(q.x)+floor(q.y),2.)<1.;
   float a=across?f.y:f.x,b=across?f.x:f.y;
   float strand=1.-smoothstep(.403,.49,abs(a));
   float shade=(.6+.57*strand)*(1.14-.94*b*b-.5*a*a)+.08*sin(45.*a);
   albedo*=mix(1.,shade,fade*(k==3?1.:.37));
   if(k==3){
     vec3 axis=an.z>.67?vec3(0,1,0):vec3(0,0,1);
     if(!across)axis=an.z>.67||an.y>an.x?vec3(1,0,0):vec3(0,1,0);
     n=normalize(n+fade*(axis*a*.47+cross(axis,n)*b*.42));
   }
   rough=k==3?.44:.8;
   albedo*=.94+.15*noise;
   if(k==4&&probe==vec2(2.,0.)&&wp.y>7.06&&wp.y<7.768&&wp.z>3.48&&wp.z<4.08){
     vec2 q=local.xy+vec2(.23,-.31)*local.z;
     albedo*=.55+.66*texture(grain,1.33*q).g+.25*texture(grain,7.4*q).r;
     float cushion=length(max(abs(q-vec2(-.29,-.116))-vec2(.14,.068),0.));
     if(local.z<.515)albedo*=.68+.32*smoothstep(.04,.149,cushion);
   }
 }
 if(k==5){
   metal=.99;rough=.24;
   vec2 uv=local.xy+vec2(.4,.7)*local.z;
   vec3 hammer=texture(grain,uv*1.6).rgb-texture(grain,uv*1.6+.025).rgb;
   n=normalize(n+.16*hammer+.055*(texture(grain,u*8.).rgb-.5));
   albedo*=.73+.54*noise;
 }
 if(k==9){
   vec2 wood=abs(n.z)>.7?local.xy:vec2(local.z,local.x+local.y);
   float vein=texture(grain,wood*vec2(.62,6.2)).g;
   albedo*=.58+.74*vein+.12*noise;
   rough=.24;
 }
 float nv=clamp(dot(eye,n),0.,1.);
 vec3 dir=normalize(vec3(.53,-.42,.89));
 vec3 reflected=reflect(-eye,n);
 vec3 env=environment(reflected,1.+rough*6.);
 float key=max(dot(dir,n),0.);
 float sheen=pow(1.-nv,4.);
 vec3 base=albedo*light*(.61+.24*n.z+.44*key);
 float hot=pow(max(0.,dot(reflected,dir)),mix(110.,8.,rough));
 vec3 col=base*(1.-metal*.74)+light*mix(vec3(.031),albedo,metal)*
   (env*(1.25-rough)+hot*2.2+metal*(.22+.52*key));
 col+=light*sheen*(.095+.28*env)*(1.-rough);
 if(k==5){
   // Brushed bronze and hammered gold catch the windows and wall lamps.
   vec3 r=reflected;
   float panel=pow(max(0.,dot(r,normalize(vec3(.3,-.87,.41)))),14.);
   float rim=pow(max(0.,dot(r,normalize(vec3(.42,.9,.24)))),19.);
   float lamp=pow(max(0.,dot(r,normalize(vec3(-.52,.36,.8)))),38.);
   float bands=.43+.57*smoothstep(-.17,.22,r.z);
   vec3 reflectance=env*.76+vec3(.05+.09*key+.075*n.z+1.05*hot+
     bands*(.74*panel+.94*rim+1.78*lamp));
   col=light*albedo*reflectance*(.72+.28*nv);
 }
 if(k==2&&dimensions.x>0.){
   float t=agitation.x,energy=agitation.y,radius=dimensions.x;
   vec3 p=local/radius;
   // Resolve the moving waterline in the frame of the shell. A short
   // refracted ray gives the surface visible depth when viewed from above.
   float wave=sin(4.*p.x+2.*p.z+14.*t)+.57*sin(5.*p.y-3.*p.z-19.*t);
   float d=(dot(local,surface.xyz)-surface.w)/radius-energy*.048*wave;
   float width=clamp(fwidth(d),.008,.09);
   float wet=1.-smoothstep(-width,width,d);
   float through=dot(eye,vec3(0.,0.,1.))*nv;
   float top=smoothstep(.0,.024,d)*smoothstep(d,d+.04,through*.51);
   float rim=exp(-abs(d)*42.);
   vec3 tintWater=mix(vec3(.27,.63,.87),vec3(.47,.78,.94),sheen);
   vec3 dry=albedo*.84+vec3(.092,.121,.14);
   vec3 deep=albedo*vec3(.42,.7,.89)+tintWater*.074;
   vec3 body=mix(dry,deep,wet);
   body=mix(body,(dry+deep)*.49+vec3(.06,.103,.125),top);
   col=light*body*(.6+.27*n.z+.45*key);
   col+=light*(.10+.31*sheen)*env+light*(.39*hot+.19*sheen);
   col+=light*tintWater*(.54*rim+.06*top);
   float strip=pow(max(0.,dot(reflected,normalize(vec3(.27,.92,.15)))),24.);
   col+=light*(.2*strip+.065*pow(max(0.,1.-abs(reflected.z-.29)),8.));
   if(energy>.01){
     // Air rises from the valve while water leaves the mounted jug.
     for(int i=0;i<5;i++){
       float j=float(i),z=mod(t*1.91-j*.42,2.34);
       vec2 delta=vec2(p.x-.53*sin(7.12*j)-.084*sin(z*7.+j),p.z-z);
       float bubble=length(delta*vec2(1.,1.27))-.052;
       col+=light*agitation.z*wet*(.28*exp(-abs(bubble)*78.)+.094*(1.-smoothstep(-.04,0.,bubble)));
     }
   }
   rough=.125;
 }
 else if(k==2)col+=light*(vec3(.17,.27,.36)+.34*env);
 if(k==26){
   // Dark glass with a garnet meniscus and long window reflections.
   float level=dot(local,surface.xyz)-surface.w;
   float above=smoothstep(-.001,.001,level);
   float pane=pow(max(0.,dot(normalize(reflected.xy+vec2(.0001)),vec2(.6,.8))),58.);
   col=light*(albedo*(.15+.23*above)+vec3(.055,.008,.003)*exp(-abs(level)*320.)+
     env*(.10+.27*sheen)+.15*sheen+.17*hot+.092*pane);
   rough=.11;
 }
 if(k==0){
   // Self shading under the worktops and in the two recessed dispenser bays.
   if(probe==vec2(0.,4.) && wp.z<1.1){
     col*=.50+.50*smoothstep(.12,.84,wp.z);
     col+=light*hot*.16;
   }
   if(probe==vec2(0.,2.) && local.z>.603 && local.z<.812)
     col*=.52+.48*smoothstep(.07,.162,-local.y);
   if(probe==vec2(2.,0.) && local.z<.30)col*=.56+.44*smoothstep(.14,.24,-local.y);
 }
 if(k==1)col*=.45+.26*n.z+.24*key;
 if(dimensions.x>0.){
   float window=pow(max(0.,dot(normalize(reflected.xy+vec2(.0001)),vec2(.6,.8))),16.);
   if(k==1){
     float brush=texture(grain,vec2(st.x,local.z*26.)).g;
     col+=light*albedo*(.6+.72*brush)*(.10+.58*window+.27*sheen);
   }
   if(k==24)col+=light*(.034*window+.025*sheen);
   col*=.66+.34*smoothstep(.0,.021,local.z);
 }
 if(k==21||k==22){
   col=light*albedo*(.89+.22*key)+.012*env+.022*sheen;
   rough=.43;
 }
 if(k==7){
   // Tinted inspection window. Trace the line of sight down to the drum.
   vec2 q=local.xy+vec2(0.,.055)-vec2(eye.y,-eye.x)*.05/max(.35,eye.z);
   float d=length(q*vec2(.85,1.));
   float ring=smoothstep(.117,.132,d)*(1.-smoothstep(.15,.163,d));
   float edge=smoothstep(.167,.18,d);
   col=light*vec3(.016,.028,.036)*(.65+ring*1.32+edge*.56)+env*.09;
   col+=light*.04*smoothstep(-.2,.17,q.x+q.y);
   rough=.12;
 }
 if(k==8){
   float glint=pow(max(0.,dot(reflected.xy,vec2(.6,.8))),48.)
             +pow(max(0.,dot(reflected.xy,vec2(.8,-.6))),84.);
   // Keep the flat panes clear as the camera passes the light by the door.
   if(abs(n.x)>.99999&&local.y<-.16)glint*=.085;
   float edge=.065+.65*sheen+.42*glint;
   if(jarGlass>0){
     // The curved wall catches long reflections of the kitchen windows.
     float strip=pow(max(0.,dot(normalize(reflected.xy+vec2(.0001)),vec2(-.8,.6))),74.);
     float shine=strip*.6+glint*.72+sheen*.35;
     vec3 glass=light*(albedo*vec3(.24,.33,.37)+env*.51+shine);
     edge=.115+.55*sheen+.37*shine;
     if(jarGlass==2){
       vec2 d=min(st,1.-st)/max(fwidth(st),vec2(.0001));
       float cut=1.-smoothstep(.0,1.2,min(d.x,d.y));
       glass+=light*(.075+cut*(.33+.35*noise));
       edge+=.08+cut*.32;
     }
     gl_FragColor=vec4(glass,clamp(edge,.1,.88));
   }else gl_FragColor=vec4(light*(albedo*.17+env*.56+glint+sheen*.65),clamp(edge,.06,.89));
   gl_FragColor.rgb+=rim(nv)+vec3(.52,.092,.014)*thermal.x;
   props=vec4(0.);
   return;
 }
 if(k==10||k==11){
   vec2 face=local.xz;
   float angle=atan(face.y,face.x);
   float brushed=texture(grain,face*vec2(2.,37.)).g;
   float relief=1.;
   if(hasDecal&&k==11){
       vec2 dx=vec2(.00125,0.);
       vec2 slope=vec2(texture(art,st+dx).r-texture(art,st-dx).r,
                       texture(art,st+dx.yx).r-texture(art,st-dx.yx).r);
       vec3 across=vec3(-n.y,n.x,0.);
       n=normalize(n-1.34*(across*slope.x+vec3(0.,0.,slope.y)));
       relief=.18+.65*t.r;
   }
   n=normalize(n+vec3(.007,.014,.018)*(brushed-.45));
   vec3 r=reflect(-eye,n);
   vec3 bounce=environment(r,1.8);
   float stripe=dot(r,vec3(.35,.25,.88));
   float band=pow(max(0.,1.-abs(stripe-.56)),5.);
   float glint=pow(max(0.,dot(r,normalize(vec3(-.64,-.59,.56)))),18.);
   float mint=.92+.09*brushed+.08*sin(angle*4.+1.2);
   vec3 sheenGold=.16+min(bounce,vec3(2.4))*.64+.96*band+1.82*glint+.24*max(0.,r.z);
   col=light*albedo*sheenGold*relief*mint*(.58+.42*smoothstep(-.66,-.29,local.z));
   rough=.21;
 }
 if(k==9){
   col*=.63+.37*smoothstep(.0,.32,local.z);
   if(local.y<1. && local.z>.92 && local.z<2.07)
     col*=.4+.6*smoothstep(-.135,.18,-local.y);
 }
 if(k==19){
   float polish=pow(max(0.,1.-abs(reflected.x+.13)),6.);
   col=albedo*light*(1.46+.23*noise)+vec3(.054,.092,.155)*polish*(1.-night);
   rough=.245;
 }
 if(probe==vec2(3.,0.)&&wp.y>7.8&&wp.y<9.55&&wp.x>6.48&&wp.x<8.02){
   if(k==4){
     float pile=texture(grain,st*vec2(3.,6.)).g;
     float edge=pow(1.-nv,3.);
     col=albedo*light*(.28+.78*key+.46*pile)+light*vec3(.107,.119,.084)*edge;
     rough=.76;
   }
   if(k==9)col*=.49+.25*noise+.22*max(n.z,0.);
   if(k==1)col=col*.64+light*vec3(.072,.069,.058)*(.28+.84*key+.46*noise);
 }
 if(bedroom){
   vec3 lamp=vec3(.206,.82,.875)-local;
   float falloff=1./(.11+dot(lamp,lamp));
   col+=albedo*vec3(.19,.099,.043)*falloff*(.14+.86*max(0.,dot(n,normalize(lamp))));
   if(k==9)rough=.47;
   if(k==4){
     float weave=texture(grain,local.xy*6.+local.z).r;
     col*=.85+.28*weave;
     col*=.66+.34*smoothstep(.49,.595,local.z);
   }
   if(k==6){
     float pleat=cos(64.*atan(lamp.y,lamp.x));
     col=albedo*(1.85+.13*pleat+1.1*exp(-125.*lamp.z*lamp.z));
   }
 }else if(k==6)col+=albedo*1.45;
 if(k==14){
   vec2 wall=vec2(wp.x+wp.y,wp.z);
   float lime=texture(grain,wall*.73).g+.26*texture(grain,wall*3.8).r;
   float tide=smoothstep(.29,.58,texture(grain,wall*vec2(1.44,.683)).r+.26*lime);
   float wet=1.-smoothstep(.012,.501,.564-local.z+.11*lime);
   vec3 grey=mix(vec3(.094,.09,.088),vec3(.426,.372,.35),tide);
   col=light*grey*(1.-wet*.51)*(.72+.39*n.z+.34*lime+.17*noise);
   rough=.88;
 }
 if(k==15){
   float scale=texture(grain,wp.yz*2.52+wp.x).g+.23*noise;
   col*=mix(vec3(.21,.133,.116),vec3(.977,.945,.91),smoothstep(.13,.23,scale));
   col*=.374+.626*smoothstep(6.826,6.909,wp.x);
   rough=.53;
 }
 if(k==13){
   vec2 face=local.xz;
   float mottled=texture(grain,face*.88).g+.31*texture(grain,face*9.).g;
   float window=.58+.42*sin(8.*face.x+3.6*face.y);
   col=light*(albedo*(.285+.56*window+.305*mottled)+.124*env+.046*sheen);
   rough=.31;
 }
 if(k==17){
   col*=vec3(.76,.786,.802)*(.913+.176*noise);
   vec2 d=max(abs(local.xy-vec2(-.147,.15))-vec2(.193,.125),0.);
   col*=.637+.363*smoothstep(.013,.083,length(d));
 }
 if(k==18){
   float rusty=texture(grain,local.xz*1.001+local.y*.23).g+.23*noise;
   float soot=1.-smoothstep(.032,.29,local.y);
   col=light*albedo*(.43+.53*rusty+.26*n.z)*mix(vec3(.21,.26,.312),vec3(1.),smoothstep(.175,.503,rusty));
   if(local.y>=-.032&&n.y<-.18)col=col*(.27+.54*soot)+vec3(.064,.058,.055)*light*(.215+.72*soot);
   rough=.708;
 }
 if(k==16){
   vec2 q=vec2(wp.x+wp.y,wp.z);
   float chalk=texture(grain,q*6.79).r;
   vec3 pigment=albedo*(.87+.265*chalk+.137*noise);
   col=light*pigment*(.72+.28*smoothstep(1.356,1.54,wp.z));
   n=normalize(n+vec3(chalk-.35,noise-.42,texture(grain,q*2.27).g-.45)*.177);
   rough=.806;
 }
 // Studio props are grouped by the upper courtyard reflection probe.
 if(probe==vec2(2.,2.)&&wp.x<3.95&&wp.y>8.7&&wp.z>6.08){
   if(k==9&&local.z>.729&&local.z<.774){
     float d=length(max(vec2(0.),abs(local.xy-vec2(3.31,11.348))-vec2(.142,.11)));
     d=min(d,length(max(vec2(0.),abs(local.xy-vec2(3.079,11.846))-vec2(.074,.20))));
     d=min(d,length(max(vec2(0.),abs(local.xy-vec2(2.765,12.034))-vec2(.093,.117))));
     col*=.41+.59*smoothstep(.0,.059,d);
   }
   if(k==4&&local.x<.52&&local.z>.46){
     float cord=sin(1260.*local.z+sin(local.y*170.));
     col*=.85+.15*cord*(1.-smoothstep(.001,.004,fwidth(local.z)));
   }
   if(k!=6)col*=.52+.48*smoothstep(.03,.614,local.z);
 }
 if(k==27){
   // Wedge foam has a matte surface and dark grooves.
   float ridge=.5+.5*dot(n,normalize(vec3(.15,-.52,.92)));
   col=light*albedo*(.32+1.35*ridge*ridge+.25*noise);
   rough=.94;
 }
 if(k==28){
   vec2 q=local.xy;
   float scuff=texture(grain,q*vec2(4.6,.62)).g;
   float wear=smoothstep(.41,.77,scuff+.27*noise);
   float edge=min(.38-abs(q.x-1.32),1.15-abs(q.y-11.29));
   col=light*(albedo*(.72+.55*scuff)+vec3(.057*wear)+vec3(.087,.059,.036)*(1.-smoothstep(.0,.012,edge)))
     +.036*env*(.32+sheen);
   rough=.4+.24*wear;
 }
 if(k==29){
   float daylight=smoothstep(10.2,12.88,wp.y)*(1.-night);
   float edge=min(local.z,2.17-local.z);
   float shade=.61+.39*smoothstep(.0,.34,edge);
   col=light*albedo*shade*(.62+.23*noise+.32*texture(grain,local.yz*.65).g+
     vec3(.42,.53,.69)*daylight);
   rough=.89;
 }
 if(k==30){
   col=light*(albedo+.062*env+.075*hot+.086*sheen);
   rough=.18;
 }
 #ifdef READABLE_DISPLAY
 rough=screenId;
 #endif
 props=vec4(mat3(viewMatrix)*n,rough);
 if(thermal.x+thermal.y>0.){
   col=mix(col,vec3(.014+.021*noise),thermal.y);
   col+=vec3(1.3,.19,.019)*thermal.x*thermal.x*(.45+.55*noise);
 }
 col+=rim(nv);
 gl_FragColor=vec4(col,1.);
}
