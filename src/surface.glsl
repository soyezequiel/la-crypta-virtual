uniform sampler2D windowDepth;
uniform vec2 windowTaps[16];
uniform bool smoothGrille;
uniform mat4 windowMatrix;
uniform mat4 poolInverse;
uniform bool poolVisible;
uniform sampler2D table, lm, panos;
uniform sampler2D map0,map1,map2,map3,map4,nr0,nr1,nr2,nr3,nr4;
uniform vec3 boxes[60],sunDir,stageLamp;
uniform vec4 firePoint,gravelCover;
uniform vec3 candleCenters[5];
uniform sampler2D tiles,flag;
uniform float rowCut,party,neon,fireHeat;
#ifdef XR_DAYLIGHT
const float night=0.;
#else
uniform float night;
#endif
uniform float openings[3];
varying vec3 restP;
flat varying vec2 rot;
varying vec3 worldP,worldN,detail;
varying vec2 vAtlas,vWood;
flat varying int mat;
#ifndef XR_WORLD_COLOR_ONLY
layout(location=1) out vec4 properties;
#endif
const float PI=3.14159265;
int zone(vec3 p){
  if(p.y<.25)return 17;
  if(!insideOnly){
    if(p.y>13.15 && (p.x<6.38||p.y>17.32)){
      if(p.x>6.34&&p.z>5.94&&p.y<17.64)return 19;
      return 16;
    }
  }
  if(p.z<3.0){
    if(p.x<2.96)return 15;
    if(p.y<7.4)return 13;
    if(p.y<9.65)return 11;
    return p.x>6.41?12:14;
  }
  if(p.x>8.72&&p.y>8.05&&p.y<11.2&&p.z>3.5)return 18;
  if(p.z>6.0){
    if(p.y>14.94)return 19;
    if(p.y>10.87)return p.x>6.36?6:10;
    if(p.y>8.04)return 7;
    return p.x>6.37?8:9;
  }
  if(p.x<6.42)return p.y<3.45?1:p.y<8.12?0:2;
  return p.y<8.12?3:p.y<12.97?4:5;
}
// Local reflection volumes with box-projected parallax correction.
vec3 reflection(vec3 p,vec3 ray,float rough){
  int id=zone(p);
  int j=id*3;
  vec3 lo=boxes[j+1],hi=boxes[j+2];
  vec3 t=max((hi-p)/ray,(lo-p)/ray);
  vec3 h=p+ray*max(.22,min(t.x,min(t.y,t.z)))-boxes[j];
  vec3 dir=normalize(h);
  vec2 uv=vec2(.5+atan(dir.x,dir.y)/(2.*PI),.5-asin(clamp(dir.z,-1.,1.))/PI);
  float lod=clamp(8.3+log2(max(.002,rough*rough)),0.,6.8);
  vec2 edge=exp2(lod)*vec2(.00053,.00105);
  uv=clamp(uv,edge,1.-edge);
  vec3 rad=textureLod(panos,(vec2(id%4,id/4)+uv)/vec2(4,5),lod).rgb;
  return rad*rad*rad*rad*32.;
}
float windowLight(vec3 p,vec3 n){
  if(p.y<.22||p.y>9.||p.z<2.98||p.z>9.||p.x<.25||p.x>10.)return 0.;
  vec3 q=(windowMatrix*vec4(p+n*.009,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(q.xy-.5),vec2(.49))))return 0.;
  float sum=0.;
  float spread=.00024+.00095*p.y;
  // The spiral radius grows with sqrt(i). Keep the penumbra width with
  // half as many taps in the headset.
  #ifdef XR_WORLD_COLOR_ONLY
  {
  #else
  if(surfaceView.w>0.){
  #endif
    for(int j=0;j<8;j++){
      sum+=step(q.z-.00042,textureLod(windowDepth,q.xy+windowTaps[j]*(spread*1.414214),0.).r);
    }
    return sum/8.*smoothstep(.22,.46,p.y)*(1.-smoothstep(7.,9.,p.y));
  }
  #ifndef XR_WORLD_COLOR_ONLY
  #pragma unroll_loop_start
  for(int i=0;i<16;i++){
    sum+=step(q.z-.00042,textureLod(windowDepth,q.xy+windowTaps[i]*spread,0.).r);
  }
  #pragma unroll_loop_end
  return sum/16.*smoothstep(.22,.46,p.y)*(1.-smoothstep(7.,9.,p.y));
  #endif
}
void main(){
  vec3 p=worldP, n=normalize(worldN)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-p);
  float minify=surfaceMinification(p,n);
  vec4 a=texelFetch(table,ivec2(mat,0),0),b=texelFetch(table,ivec2(mat,1),0);
  vec3 emission=texelFetch(table,ivec2(mat,2),0).rgb;
  vec3 scale=texelFetch(table,ivec2(mat,3),0).rgb;
  float rough=b.x, metal=b.y;
  vec3 base=a.rgb;
  vec3 absN=abs(n);
  vec3 U=absN.x>max(absN.y,absN.z)?vec3(0,1,0):vec3(1,0,0);
  vec3 T=absN.z>max(absN.x,absN.y)?vec3(0,1,0):vec3(0,0,1);
  vec3 texP=p;
  if(movingSurface){
    texP=restP;
  }
  vec2 uv=vec2(dot(U,texP*scale),dot(T,texP*scale));
  vec3 stamp=vec3(1),nr=vec3(.5);
#ifdef FOLIAGE
  // These vegetation materials all use the untextured patina below.
  const int id=0;
#else
  int id=int(a.w);
#endif
  if(movingSurface&&mat==107){
    // The six pine boards were laid at -0.224 radians before the table
    // was made movable. Read the house timber map along each member.
    vec3 along=vec3(.975,-.22214,0.),across=vec3(.22214,.975,0.);
    vec3 q=restP-vec3(7.06130,27.51923,2.22);
    float x=dot(q,along),y=dot(q,across);
    bool top=q.z>-.063;
    bool brace=abs(q.z+.576)<.037&&abs(y)<.235;
    U=top?along:brace?across:vec3(0.,0.,1.);
    T=top?across+.72*vec3(0.,0.,1.):along+(brace?vec3(0.,0.,1.):across);
    float board=floor(y/.124);
    float offset=top?board:sign(x)*3.1+sign(y)*.85;
    vec2 grain=vec2(dot(q,U),dot(q,T))*vec2(.42,1.09);
    vec2 dx=dFdx(grain),dy=dFdy(grain);
    if(top)grain+=vec2(.381,.173)*board;
    float tone=textureGrad(map0,grain,dx,dy).r;
    nr=mix(vec3(.5),textureGrad(nr0,grain,dx,dy).rgb,.28);
    base=mix(vec3(.168,.066,.022),vec3(.745,.466,.226),clamp(tone*2.72,.0,1.));
    base*=.96+.092*sin(offset*3.75+1.39);
    rough=.46+.16*tone;
    if(top&&n.z>.88){
      // Recessed screw heads above the trestles. Fade the slots first.
      vec2 screw=vec2(abs(x)-.84,y-(board+.5)*.124);
      float r=length(screw),aa=max(.00035,fwidth(x)+fwidth(y));
      float head=1.-smoothstep(.005-aa*.5,.005+aa*.5,r);
      float slot=1.-smoothstep(.0004,.001+aa,abs(screw.x+.42*screw.y));
      float fade=1.-smoothstep(.005,.017,aa);
      base*=1.-.67*fade*(1.-smoothstep(.006,.009+aa,r));
      metal=.84*head*fade;
      base=mix(base,vec3(.37,.32,.24)*(1.-slot*.8),metal);
    }
  }else if(id==1){
    if(b.z>1.5)uv=vWood;
    else if(b.z<.5){uv=uv.yx;vec3 q=U;U=T;T=q;}
    stamp=texture(map0,uv,.19*minify).rgb;
    nr=texture(nr0,uv,.44*minify).rgb;
  }else if(id==2){
    stamp=texture(map1,uv,.19*minify).rgb;
    stamp=mix(vec3(dot(stamp,vec3(.25,.65,.1))),stamp,.52)*.84;
    nr=texture(nr1,uv,.44*minify).rgb;
  }else if(id==3){
    stamp=texture(map2,uv,.19*minify).rgb*.76;
    nr=texture(nr2,uv,.44*minify).rgb;
  }else if(id==4){
    if(gardenSurface){
      vec2 turf=p.xy*.52;
      // Filter the exposed lawn as the narrow blades recede. Leave the
      // stepping stones, nearby fibers and non-XR views at native detail.
      float bias=lawnFade(p.xy);
      vec3 grass=texture(map3,turf,bias).rgb;
      vec3 thatch=texture(map3,mat2(.9,.68,-.68,.9)*turf+.34,bias).rgb;
      float cover=texture(map1,p.xy*.28,bias).g+.45*texture(map1,p.xy*.79,bias).r;
      stamp=mix(grass,thatch,smoothstep(.27,.44,cover));
      float worn=1.-smoothstep(.205,.318,cover);
      base=mix(vec3(.84,.99,1.58),vec3(1.43,.79,1.14),worn);
      stamp+=vec3(.055,.025,.019)*worn;
      float edgeDist=min(p.x-.14,10.26-p.x);
      stamp*=.41+.59*smoothstep(.05,.65,edgeDist);
      stamp*=.48+.52*smoothstep(.09,.63,length(p.xy-vec2(9.56,22.93)));
      nr=mix(vec3(.5),texture(nr1,turf*2.,bias).rgb,.26);
      rough=.96;
    }else{
      stamp=texture(map3,uv,.19*minify).rgb;
      nr=texture(nr3,uv,.44*minify).rgb;
    }
  }else if(id==5){
    stamp=texture(map4,uv,.19*minify).rgb;
    nr=texture(nr4,uv,.44*minify).rgb;
  }else if(rough>.36){
    vec2 st=uv*.56;
    float patina=texture(map1,st).g;
    stamp=vec3(1.+(patina-.43)*(rough>.65?.077:.04));
    nr=mix(vec3(.5),texture(nr1,st*4.).rgb,.19);
  }
  base*=stamp;
  if(id==1)base*=vec3(.84,.88,.93);
  n=normalize(n+((nr.x-.5)*U+(nr.y-.5)*T)*(id==1?.43:1.12));
  if(movingSurface){
    n.xy=mat2(rot.x,rot.y,-rot.y,rot.x)*n.xy;
  }
  rough=clamp(rough+(nr.b-.54)*.3,.055,.98);
  // Vertex-lit foliage already has its atlas sample. The light atlas
  // has one level, so this lookup does not need implicit derivatives.
  vec3 gi=detail;
  if(vAtlas.y>=rowCut){
    vec3 enc=textureLod(lm,vAtlas,0.).rgb;
    // The old square sign is still occluding this limestone chart in the
    // bake. Interpolate between clear samples on the same row, preserving
    // the stone detail and joints. U decreases by 342 texels over 7.532 m.
    if(mat==8&&abs(p.y-.01)<.003){
      vec2 d=abs(p.xz-vec2(5.09,2.267));
      float edge=max(d.x,d.y);
      if(edge<.57){
        const float du=342./(7.532*6144.);
        vec2 left=vAtlas+vec2((p.x-4.52)*du,0.);
        vec2 right=left-vec2(1.14*du,0.);
        vec3 clear=mix(textureLod(lm,left,0.).rgb,textureLod(lm,right,0.).rgb,(p.x-4.52)/1.14);
        enc=mix(clear,enc,smoothstep(.49,.57,edge));
      }
    }
    // Reuse an exposed row from the same chart where the old garage frame
    // shaded the brick before the window was narrowed.
    if(mat==73&&worldN.y>.99&&abs(p.y-14.780)<.003){
      float margin=(1.-smoothstep(.94,1.06,abs(p.x-3.53)))*
        smoothstep(1.32,1.58,p.z)*(1.-smoothstep(2.44,2.55,p.z));
      if(margin>0.){
        const float dv=725./(1.485*65535.);
        vec3 above=textureLod(lm,vAtlas+vec2(0.,(2.59-p.z)*dv),0.).rgb;
        enc=mix(enc,max(enc,above*mix(.79,.99,smoothstep(1.38,2.46,p.z))),margin);
      }
    }
    gi=12.*enc*enc*enc;
  }
  if(b.w>.5)gi=max(gi,vec3(.23,.29,.21));
  // The arch and the plaster above it occupy separate lightmap islands.
  // Blend across the black atlas border without touching the oak moulding.
  if(mat==14&&abs(p.y-3.52)<.003&&p.z>5.39&&p.x>6.35&&p.x<8.04){
    float side=abs(p.x-7.194);
    float weight=smoothstep(5.39,5.51,p.z)*(1.-smoothstep(.55,.83,side));
    gi=mix(gi,vec3(.89,.795,.68)*(.86+.14*(1.-smoothstep(5.58,5.81,p.z))),weight);
  }
  // Neither room receives spill from the service rooms, cellar or landing.
  // Stay within the kitchen window trim and clear of the west wall wash.
  // Keep parquet, movable table, mantel and dynamic lighting shared.
  float office=0.,wash=0.;
  bool lounge=p.x>.38&&p.x<6.1&&p.y>3.46&&p.y<13.09&&p.z<6.;
  bool kitchen=p.x>6.5&&p.x<10.2&&p.y>13.13&&p.y<17.29&&p.z<5.94;
  bool central=!movingSurface&&!stageSurface&&p.z>3.02&&mat!=72&&(lounge||kitchen);
#if !defined(FOLIAGE)
  if(mat==162)emission*=2.;
  if(mat==83||mat==6)rough=.21;
#endif
  if(!central){
  if(!insideOnly){
    if(mat>=29&&mat<=36&&p.y>18.3){
      float blade=smoothstep(1.341,1.39,p.z);
      gi=max(gi,vec3(.28,.33,.35))*(.46+.43*blade);
      base*=vec3(.82,1.06,1.56);
      rough=.95;
    }
    // Use continuous illumination across the three lawn slabs.
    float lawn=(1.-smoothstep(22.5,23.8,p.y))*(1.-smoothstep(8.17,8.7,p.x));
    if(p.y>18.3&&p.z>1.315){
      if(mat==102)gi=mix(gi,vec3(.88,.95,1.04),lawn);
      if(mat>=29&&mat<=36)gi=mix(gi,vec3(.84,.92,1.)*(.46+.43*smoothstep(1.341,1.39,p.z)),lawn);
    }
  }
  if(!outsideOnly){
    // Approximate daylight spill through the changing apertures.
    if(p.z<2.92&&p.y<7.0&&p.x<4.2){
      float gate=exp(-1.08*abs(p.y-3.33)-.9*abs(p.x-1.62))*step(3.26,p.y)*step(p.x,2.84);
      float side=exp(-1.6*abs(p.x-3.)-1.35*abs(p.y-2.15))*step(2.88,p.x);
      gi+=vec3(.83,.92,1.03)*(gate*openings[1]+side*openings[2])*(.64+.36*n.z);
    }
    if(movingSurface){
      if(restP.y>4.&&restP.z<2.1&&restP.x<4.1)gi=max(gi,vec3(.146,.102,.070)*(.73+.19*p.z));
    }
    if(p.z<2.9&&p.x>2.99&&p.x<4.18&&p.y<4.35&&p.y>.32){
      float hall=exp(-.72*abs(p.y-2.89));
      gi+=vec3(.107,.079,.056)*hall*(.8+.2*n.z);
    }
  }
  if(movingSurface){
    if(restP.y>3.1&&restP.y<3.4&&restP.z<2.2)gi=max(gi,vec3(.148,.098,.062)*(.58+.38*p.z));
    if(restP.x>2.8&&restP.x<3.06&&restP.z<2.1)gi=max(gi,vec3(.165,.117,.091));
  }
#if !defined(FOLIAGE)
  // Rebalance the artificial fill in the two rear rooms against the video.
  // Keep incident daylight at the opening and the cold reflection on the floor.
  float rear=smoothstep(6.32,6.65,p.x)*(1.-smoothstep(10.05,10.5,p.x));
  office=rear*smoothstep(10.7,11.5,p.y)*(1.-smoothstep(14.40,14.92,p.y))
               *smoothstep(5.95,6.08,p.z)*(1.-smoothstep(8.22,8.8,p.z));
  wash=rear*smoothstep(11.7,13.,p.y)*(1.-smoothstep(16.4,17.34,p.y))
             *(1.-smoothstep(2.54,3.,p.z));
  float service=smoothstep(7.85,8.45,p.x)*smoothstep(10.4,11.24,p.y)
                *(1.-smoothstep(12.25,13.12,p.y))*smoothstep(.8,2.,p.z)*(1.-smoothstep(5.5,6.,p.z));
  float stairs=smoothstep(8.,8.75,p.x)*smoothstep(7.3,8.3,p.y)
               *(1.-smoothstep(10.65,11.5,p.y))*smoothstep(3.2,3.7,p.z)*(1.-smoothstep(7.8,8.25,p.z));
  gi*=mix(vec3(1.),vec3(.235,.29,.4),max(service,stairs*.83));
  gi*=mix(vec3(1.),vec3(.24,.32,.44),wash);
  gi*=mix(vec3(1.),vec3(.33,.39,.49),office);
  if(mat==158&&office>.95)emission=vec3(.048,.052,.06);
  // The soot layer absorbs most of the spill from the laundry room.
  if(mat==72){
    vec3 delta=vec3(9.11,13.55,2.26)-p;
    float d2=dot(delta,delta);
    float falloff=(.15+max(dot(n,normalize(delta)),0.))/(d2+.25);
    base*=.6+texture(map1,uv*.42).r*2.1;
    gi+=vec3(.96,.691,.46)*falloff;
  }
  if((mat==9||mat==83)&&p.z>3.56&&p.z<3.9&&p.y>7.3&&p.y<7.73&&p.x>9.34&&p.x<9.95)
    gi=max(gi,vec3(.16,.115,.079));
  // The outer corner was formerly shaded by the tall return. Restore
  // diffuse daylight, tapering under the projecting stone course.
  if(mat==73 && p.x>6.42 && p.x<6.84 && p.y>14.65 && p.y<15.15 && p.z>6.47 && p.z<8.49){
    float eave=1.-.43*smoothstep(8.18,8.45,p.z);
    gi=max(gi,vec3(.47,.42,.4)*eave*(.72+.28*abs(worldN.y)));
  }
  // The old positions of the board and printer are baked into the plaster.
  if(mat==14 && abs(p.x-10.046)<.006 && p.y>11.6 && p.y<14.83 && p.z>6.08 && p.z<8.24){
    gi=max(gi,vec3(.14,.129,.12)*smoothstep(6.08,6.52,p.z));
  }
  // Replace the baked shadow where the old terrace trim met the jambs.
  if(mat==135 && p.z>6.0 && p.y>15.2 && p.y<15.28 && p.x>7.33 && p.x<9.44){
    gi=max(gi,vec3(.92,.79,.77)*(1.-smoothstep(.032,.071,abs(p.z-8.014))));
  }
#endif
  if(!outsideOnly){
    if(mat==73&&p.x>.255&&p.x<.36&&p.y>3.42&&p.y<6.89&&p.z>8.24&&p.z<9.24){
      base=vec3(.72,.647,.56)*(.95+.16*texture(map1,p.yz*.62).g);
      n=normalize(worldN)*(gl_FrontFacing?1.:-1.);
      rough=.76;
    }
    // Lime plaster on the inside face and returns of the street entrance.
    if (p.z<2.98 && p.y>.69 && p.y<3.421 && p.x>2.856 && p.x<3.106 && (mat==8||mat==73)){
      vec2 q=vec2(p.x+p.y,p.z+p.x)*.62;
      float grain=texture(map1,q).g;
      base=vec3(.72,.647,.56)*(.95+.16*grain);
      n=normalize(worldN)*(gl_FrontFacing?1.:-1.);
      n=normalize(n+vec3(0.,texture(nr1,q*3.).rg-.5)*.14);
      gi=max(gi,vec3(.178,.153,.134));
      rough=.74;
    }
    if(p.x<.36 && p.x>-.2 && p.y<3.35 && p.y>-.6 && p.z<4.2 && (mat==8||mat==135||mat==124)){
      float stain=texture(map1,p.yz*.27).r;
      base=vec3(.59,.55,.48)*(.86+.34*stain);
      n=normalize(n+normalize(worldN)*(gl_FrontFacing?2.:-2.));
    }
    bool garageCeiling=mat==72&&p.y>8.049&&p.z>2.91;
    if ((garageCeiling||p.y>8.85) && p.y<12.92 && p.x>.29 && p.x<2.841 && p.z<2.92){
      vec3 light=vec3(1.42,11.33,1.88)-p;
      float pool=1./(.6+dot(light,light));
      vec3 warm=vec3(1.,.57,.312);
      if(mat==9&&p.z>2.85){
        emission=warm*.55;
      }else if(mat==72||mat==39||p.z>2.56||p.x<.346){
        vec2 st=vec2(dot(U,p),dot(T,p));
        vec2 relief=texture(nr1,st*.48).xy-.5;
        float stain=texture(map1,st*.48).g;
        n=normalize(n+(garageCeiling?.12:.86)*(relief.x*U+relief.y*T));
        base=vec3(.075,.072,.069)*(.74+stain*.78);
        rough=.68;
        metal=0.;
        if(mat==39){
          vec2 tile=st*6.8;
          tile.x+=.5*mod(floor(tile.y),2.);
          vec2 edge=abs(fract(tile)-.5);
          float grout=smoothstep(.478,.50,max(edge.x,edge.y));
          base*=.81-.44*grout;
          rough=.31+grout*.42;
        }
        float diffuse=.32+.74*max(0.,dot(n,normalize(light)));
        vec3 h=normalize(V+normalize(light));
        float glint=pow(max(0.,dot(n,h)),16.)*.19;
        vec3 spot=p-vec3(1.6,11.81,2.42);
        float cone=exp(-dot(spot*vec3(1.26,.56,1.62),spot*vec3(1.26,.56,1.62)));
        float occlusion=smoothstep(.0,.22,abs(p.y-12.815)+abs(p.z-2.912));
        vec3 s=p-vec3(.34,11.24,1.47);
        float wall=exp(-dot(s*vec3(3.,1.18,2.),s*vec3(3.,1.18,2.)));
        gi=gi*.11+warm*(pool*(diffuse+glint)*.39+(.13+diffuse)*(.91*cone+.26*wall))*mix(.48,1.,occlusion)+vec3(.019,.017,.021);
        base*=.63+.98*stain;
      }else if(mat==22&&abs(p.z)<.01&&p.x<1.16){
        // Remove the baked shadow of the old counter in the new aisle.
        float edge=min(p.x-.33,1.15-p.x);
        float aisle=smoothstep(10.82,11.24,p.y)*(1.-smoothstep(11.19,12.76,p.y));
        gi=max(gi,vec3(.227,.129,.075)*aisle*smoothstep(-.01,.37,edge));
      }else if(p.z>.04 && p.y>11.34 && p.y<12.04){
        gi+=warm*(.055+.61*max(n.z,0.))*pool;
        if(p.z>1.001) base=mix(base,vec3(dot(base,vec3(.38,.46,.16))),.42);
        if(p.z>1.064&&metal>.2)metal*=.65;
        if(p.z>1.058&&p.z<1.07&&n.z>.7){
          vec2 q=abs(p.xy-vec2(2.18,11.525))-vec2(.22,.043);
          vec2 f=abs(p.xy-vec2(1.37,11.53))-vec2(.12,.03);
          gi*=1.-.83*exp(-24.*min(length(max(q,0.)),length(max(f,0.))));
        }
        if(p.z>1.07)gi=max(gi,vec3(.38,.24,.16));
      }
    }
    // Material transitions at the entrance, the laundry and the two exterior stairs.
    if(p.y<.01 && p.y>-5.64 && p.x>3.77 && p.x<9.16){
      if(mat>=29&&mat<=36)gi=max(gi,vec3(.54,.65,.54));
      if(p.y< -2.16&&mat==8&&p.z<2.87){
        vec2 q=vec2(p.y-p.x,p.z)*vec2(5.,6.);
        float joint=smoothstep(.461,.494,abs(fract(q.x)-.5));
        base=mix(vec3(.31,.134,.056),vec3(.195,.17,.09),joint)*(.16+texture(map1,q*.12).g);
        base*=.81+.17*sin(floor(q.x)*24.7+floor(p.z*5.602)*16.3);
        base*=mix(vec3(.55,.64,.42),vec3(1.),smoothstep(0.,.36,fract(p.z*5.602)));
      }
      if(mat==106)base*=vec3(.78,.735,.63);
    }
    if(stageSurface){
        if(mat==102)base*=vec3(.49,.87,.635);
        if(mat==20)base=vec3(.68,.436,.204)*(.36+texture(map1,p.xz*6.).g*1.44);
    }
    if(p.z>3.38&&p.z<3.421&&p.x>6.42&&p.x<10.06&&p.y>.325&&p.y<3.2&&n.z>.8){
      vec3 stain=texture(map1,p.xy*.55).rgb;
      base=texture(tiles,(p.xy-vec2(6.544,.359))/.784).rgb*(.58+.68*stain.g);
      if(p.x>9.513){
        vec2 fringe=vec2((p.x-9.513)/.251,(p.y-2.085)/.339+.5);
        float diamond=abs(fract(fringe.x)-.5)+abs(fract(fringe.y)-.5);
        float inlay=smoothstep(.31,.34,diamond)*(1.-smoothstep(.34,.39,diamond));
        base=mix(vec3(.049,.034,.021),vec3(.478,.402,.289),inlay)*(stain.g+.37);
      }
      rough=.376;
    }
    if(p.z>=3.38&&p.z<5.93&&p.x>6.44&&p.x<10.06&&p.y>.328&&p.y<3.2)
      gi+=vec3(.312,.212,.136)*(.72+.19*n.z);
  }
  if(!insideOnly&&!onlyLeaves){
    if(p.y>18.19&&p.y<22.53&&p.x>6.38&&p.z<1.49&&(mat==8||mat==73||mat==106||mat==108)){
      vec2 q=vec2(p.x+p.y,p.z);
      float dirt=texture(map1,q*vec2(2.52,.181)).r;
      float washout=texture(map1,q*vec2(.7,.5)).g;
      base=vec3(.291,.251,.233)*clamp(-.31+2.33*dirt+washout*1.4,.14,1.69);
      float stains=texture(map1,vec2(q.x*4.63,q.y*.11)).r;
      base*=mix(vec3(.44,.434,.397),vec3(1.24),smoothstep(.294,.587,stains+washout*.28));
      if(p.z>1.287&&p.x<8.315)base*=vec3(.32,.45,.239);
      if(p.x>8.31)base*=.44;
      rough=.86;
    }
  }
#if !defined(FOLIAGE)
  if(p.x>6.53&&p.x<8.4&&p.y>12.5&&p.y<17.32&&p.z<2.56){
    gi+=vec3(.363,.261,.219)*(.73+.225*n.z);
    if(mat==83)rough=.152;
  }
#endif
  if(!outsideOnly){
    // The original light map includes the shadow of the former open door.
    // Relight just the painted casings around the new glazed leaves.
    if(!movingSurface&&p.z>0.&&p.z<2.91&&(mat==9||mat==14)&&
       ((p.x>3.932&&p.x<4.215&&p.y>2.28&&p.y<5.17)||
        (p.x>4.96&&p.x<6.53&&p.y>2.19&&p.y<3.54))){
      gi=vec3(.635,.661,.749)*(.86+.14*n.z);
      base=vec3(.886,.862,.821);
    }
  }
  }
#if !defined(FOLIAGE)
  // Diagonal basket parquet in the vestibule and continuous oak chevrons after the sill.
  if(mat>=126&&mat<=132&&p.z>3.06&&p.z<8.){
    float bounce=1.-smoothstep(.15,2.5,length(p.xy-vec2(7.07,9.72)));
    float seat=length(max(abs(p.xy-vec2(5.405,7.43))-vec2(.69,.246),0.));
    if(p.z<3.2)gi*=.32+.68*smoothstep(0.,.32,seat);
    bool entry=p.z<3.46&&p.z>3.31&&p.x>6.207&&p.y>6.721&&p.y<12.94;
    bool passage=p.z>6.07&&p.z<6.10&&p.x>2.925&&p.x<6.399&&p.y>3.486&&p.y<4.737;
    entry=entry||passage;
    bool chevrons=passage||(entry&&p.y>7.978);
    vec2 grainAxis=entry?vec2(p.x+p.y,p.y-p.x)*.70710678:p.xy;
    // Take derivatives before the per-board rotations and UV offsets.
    // Crossing a board boundary must not select a different texture mip.
    vec2 dx=dFdx(grainAxis),dy=dFdy(grainAxis);
    float pitch=entry?.219:.226;
    vec2 tilesXY=grainAxis/pitch;
    vec2 tile=floor(tilesXY);
    vec2 q=fract(tilesXY);
    bool across=mod(tile.x+tile.y,2.)>.5;
    if(across)q=q.yx;
    float strips=entry?4.:5.;
    float grain=floor(q.y*strips);
    if(chevrons){
      vec2 cell=floor(tilesXY*strips);
      vec2 f=fract(tilesXY*strips);
      float diagonal=mod(cell.x-cell.y,2.*strips);
      across=diagonal>=strips;
      float index=across?2.*strips-1.-diagonal:diagonal;
      q=across?vec2((index+f.y)/strips,f.x):vec2((index+f.x)/strips,f.y);
      tile=cell-(across?vec2(0.,index):vec2(index,0.));
      grain=0.;
      strips=1.;
    }
    vec2 offset=fract(vec2(13.391,5.134)*sin(dot(tile,vec2(1.78,13.17))+grain*7.944));
    if(across){dx=dx.yx;dy=dy.yx;}
    vec2 grainScale=vec2(.665,1.55);
    vec2 oakUv=(across?grainAxis.yx:grainAxis)*grainScale+offset;
    float tone=textureGrad(map0,oakUv,dx*grainScale,dy*grainScale).r;
    // Average narrow seams over one pixel, including grazing views.
    vec2 span=max((abs(dx)+abs(dy))*vec2(1.,entry?4.:5.)/pitch,vec2(.0001));
    vec2 edge=.5-abs(fract(vec2(q.x,q.y*strips))-.5);
    vec2 width=vec2(.0035,.016);
    vec2 seam=clamp((width-edge)/span+.5,0.,1.)-clamp((-width-edge)/span+.5,0.,1.);
    float joint=max(seam.x,seam.y);
    float panel=fract(sin(dot(tile,vec2(38.37,28.39)))*718.);
    bool salon=p.z<3.2;
    float shade=.72+.25*panel+.26*offset.y+.068*float(across);
    if(entry)shade*=.77+.335*offset.y+.144*panel;
    if(salon){
      // Keep oak grain visible up close, attenuating panel variation and
      // hairline joints as they become smaller than a pixel.
      float footprint=max(span.x,span.y);
      float distant=smoothstep(.035,.29,footprint);
      shade=mix(1.0,.885+.13*panel+.105*offset.y+.032*float(across),1.-distant);
      tone=mix(tone,.38,.50*distant);
      joint*=.61*(1.-.72*distant);
    }
    base=vec3(.292,.155,.071)*(.297+tone*1.11)*shade*(1.-.41*joint);
    if(p.z>6.)base*=vec3(1.115,1.024,1.055);
    // Keep the colour and falloff of window light in the oak. The small
    // ambient term also covers threshold boards below the original floor.
    gi=gi*vec3(.88,1.03,1.14)+
       (vec3(.25,.26,.27)+bounce*vec3(.16,.207,.249))*(1.-.86*night);
    // Contact on the parquet follows the feet even during a builder preview.
    if(poolVisible){
      vec3 localFloor=(poolInverse*vec4(p,1.)).xyz;
      if(abs(localFloor.z-3.1125)<.035){
        vec2 under=abs(localFloor.xy-vec2(3.418,5.638));
        float leg=length(max(abs(under-vec2(.927,.430))-.074,0.));
        float cloth=length(max(under-vec2(.91,.40),0.));
        gi*=(.35+.65*smoothstep(.0,.17,leg))*(.66+.34*smoothstep(0.,.68,cloth));
      }
    }
    rough=salon?.443+.025*offset.x+.067*joint:.405+.083*offset.x+.08*joint;
    if(passage){
      float edge=min(4.664-p.y,p.y-3.582);
      float daylight=exp(-dot(p.xy-vec2(5.67,3.56),p.xy-vec2(5.67,3.56))*2.3);
      base*=vec3(.96,.821,.765);
      gi=mix(vec3(.37,.335,.321)+vec3(.51,.55,.63)*daylight,vec3(.21,.142,.084),night);
      gi*=.54+.46*smoothstep(.0,.18,edge);
      rough=.304+.083*offset.y;
    }
  }
  // White enamel on the original jambs. Keep the wood finish outside this corridor.
  if((mat==94||mat==95||mat==14)&&p.z>6.112&&p.z<9.212&&p.x>2.78&&p.x<6.54&&p.y>3.35&&p.y<4.735){
    float spill=exp(-1.8*dot(p.xy-vec2(5.645,3.5),p.xy-vec2(5.645,3.5)));
    base=vec3(.844,.819,.787);
    gi=vec3(.404,.39,.403)*(.85+.18*n.z)+vec3(.44,.54,.62)*spill*(1.-night);
    rough=.48;
  }
#endif
  bool lateral=false;
  if(!central){
  if(movingSurface){
    bool portal=restP.x>8.73&&restP.x<8.86&&restP.y<1.78&&restP.z>3.38;
    lateral=restP.x>2.99&&restP.x<3.11&&restP.y>1.68&&restP.y<2.62&&restP.z<2.1;
    if((mat==136||mat==125)&&(portal||lateral||restP.y< -5.69)){
      vec2 st=vec2(restP.z*.39,(portal||lateral?restP.y:restP.x)*.69);
      vec3 grain=texture(map0,st).rgb;
      base=vec3(.52,.232,.061)*clamp(.26+grain.r*1.77,.22,1.42);
      if(portal){
        float fibre=texture(map1,restP.yz*vec2(6.,.38)).r;
        base*=vec3(.64,.54,.64)*(.66+.65*fibre);
        base=mix(base,vec3(.18,.108,.061),.5*(1.-smoothstep(3.4,3.68,restP.z+.14*fibre)));
      }
        if(lateral&&restP.x>3.05){
          base=vec3(.84,.828,.797)*(.89+.19*grain.r);
          gi=vec3(.64,.711,.813);
        }
        if(restP.y< -5.69)base*=vec3(.625,.557,.762);
      else gi=max(gi,vec3(.51,.395,.28));
      rough=.378;
    }
  }
  if(!outsideOnly){
    if(p.x<.361&&p.y>8.1&&p.y<12.8&&p.z>3.4&&p.z<5.93){
      float d=length(p.yz-vec2(10.42,4.918));
      gi+=vec3(.11,.135,.147)*smoothstep(8.1,8.7,p.y)*(1.-smoothstep(12.05,12.8,p.y))+vec3(1.68,1.6,.64)*exp(-14.*abs(d-.31))+vec3(.45,.66,.41)*exp(-5.*d);
    }
    if(p.y<.015&&p.y>-.08&&p.x>2.85&&p.x<10.4&&p.z<3.24&&mat==8){
      vec2 q=p.xz/vec2(1.01,.562);
      q.x+=mod(floor(q.y),2.)*.5;
      vec2 edge=abs(fract(q)-.5);
      base*=1.-.62*smoothstep(.492,.5,max(edge.x,edge.y));
    }
  }
  if(!insideOnly&&!onlyLeaves){
    if(mat==2&&p.y>17.4&&p.y<18.2&&p.z>5.50&&p.x>7.2&&p.x<9.3){
      vec2 printUV=vec2(vWood.x,mix(vWood.y,(6.96-p.z)/1.305,.77));
      base=texture(flag,printUV).rgb;
      base*=smoothstep(.04,.69,base.r)*.96+.04;
      rough=.91;
      gi=clamp(gi,vec3(.43),vec3(1.6))*(.91+.23*n.y);
    }
  }
  if(!outsideOnly){
    if(mat==102&&p.y<0.){
      base=texture(map3,p.xy*.64).rgb*vec3(.62,.95,.67);
      gi=mix(gi,vec3(.83,.93,.86),.66);
    }
    if((mat==8||mat==135)&&p.y>3.44&&p.y<3.46&&p.x<2.87&&p.z<3.23){
      base=vec3(.84,.806,.76);
      gi=max(gi,vec3(.37,.34,.30));
    }
    if(mat==22&&p.x<3.02&&p.y>3.44&&p.y<7.5&&abs(p.z)<.01){
      vec2 q=p.xy*5.2,edge=abs(fract(q)-.5);
      base=mix(vec3(.36,.157,.065),vec3(.081,.054,.04),smoothstep(.467,.49,max(edge.x,edge.y)));
      base*=.64+texture(map1,p.xy*.62).r+.23*fract(sin(dot(floor(q),vec2(14.2,57.1)))*1434.);
      rough=.52;
    }
    if(movingSurface){
      if(mat==125&&restP.y>3.39&&restP.y<3.4&&restP.z<2.16&&restP.x>.68&&restP.x<2.55){
        float seam=abs(fract((restP.x-1.618)/.155+.5)-.5);
        base=vec3(.88,.846,.79)*(.95+.1*stamp.r)*(.36+.64*smoothstep(.003,.013,seam));
        gi=max(gi,vec3(.39,.35,.32)*(.63+.22*p.z));
        rough=.57;
      }
    }
    // Service staircase only. Project the same 15 cm grid around both turns,
    // leaving the round window, handrails, stair treads and trim intact.
    bool upperFlight=p.y>11.218 && p.y<12.322 && p.x>8.035 && p.x<10.065 && p.z<5.9;
    bool lowerFlight=p.y>9.609 && p.y<11.251 && p.x>8.035 && p.x<10.065 &&
      (p.z<3.258 || (p.x>9.01 && p.z<4.055 && p.y>10.12));
    if((upperFlight||lowerFlight)&&p.z>.0&&(mat==14||mat==83&&p.x>10.02&&p.z<1.35)&&absN.z<.1){
      vec2 grid=vec2(dot(p,U),p.z)/.15;
      vec2 cell=fract(grid)-.5;
      vec2 edge=.5-abs(cell);
      vec2 pixel=max(fwidth(grid),vec2(.0001));
      vec2 aa=.5*pixel;
      vec2 glaze=1.-min(vec2(1.),clamp((.011-edge+aa)/pixel,0.,1.)-clamp((-.011-edge+aa)/pixel,0.,1.));
      float porcelain=glaze.x*glaze.y;
      vec2 bevel=sign(cell)*(1.-smoothstep(vec2(.012),vec2(.038)+aa,edge))
        *(1.-smoothstep(vec2(.022),vec2(.11),pixel));
      n=normalize(worldN*(gl_FrontFacing?1.:-1.)+.145*porcelain*(bevel.x*U+bevel.y*T));
      float tint=fract(sin(dot(floor(grid),vec2(35.61,19.78)))*3523.);
      base=mix(vec3(.295,.284,.265),vec3(.94,.955,.972)*(.963+.037*tint),porcelain);
      rough=mix(.76,.195,porcelain);
      float spill=exp(-.66*length(p-vec3(10.05,11.75,4.42)))+.52*exp(-length(p-vec3(9.,9.59,1.65)));
      gi=gi*.78+vec3(.48,.47,.46)*(.69+spill);
    }
  }
  if(gardenSurface&&!onlyLeaves){
    bool west=mat==8&&abs(p.x-.14)<.008&&p.y>13.10&&p.y<36.36;
    if(west||(p.y>13.13&&p.y<34.36)){
      if(mat==8&&absN.x>.92&&(west||abs(p.x-10.26)<.008)){
        float top=west?4.855:4.065;
        float h=clamp((p.z-1.33)/(top-1.33),0.,1.);
        vec2 q=p.yz;
        float stain=texture(map1,q*vec2(.96,.21)).g;
        float detailMask=texture(map1,q*1.74).r;
        float u=(p.y-13.1)/(west?6.8:5.2)+.015*sin(2.6*p.y+2.*p.z);
        float v=.006+.488*clamp(h+.036*sin(3.*p.y+1.3*p.z)*h*(1.-h),0.,1.);
        // Cross the mirrored seam with a second, offset stretch of wall.
        float offset=1.-smoothstep(.02,.18,abs(fract(u+.5)-.5));
        vec3 plaster=mix(texture(nr3,vec2(u,v+.5)).rgb,
          texture(nr3,vec2(u+.43,v+.5)).rgb,offset);
        // The old vine silhouettes are baked into the original lightmap.
        gi=mix(gi,vec3(.54,.59,.66)*(.63+.46*h),.74);
        float damp=1.-smoothstep(.0,.55,p.z-1.35+.54*(stain-.45));
        base=plaster*(.78+.44*stain)*mix(vec3(.96,.98,1.),vec3(.29,.34,.23),damp);
        if(west){
          vec2 brick=q*vec2(.309,.37);
          vec3 clay=texture(map2,brick).rgb;
          base=mix(clay,vec3(clay.g),.32)*(.31+.47*stain)*(.77+.76*detailMask);
          base*=mix(vec3(1.),vec3(.31,.45,.22),damp);
          vec2 bump=texture(nr2,brick).rg-.5;
          n=normalize(vec3(1.,bump*1.45));
        }else{
          vec3 fig=mix(texture(nr3,vec2(u,v)).rgb,texture(nr3,vec2(u+.43,v)).rgb,offset);
          float fringe=.91+.09*sin(p.y*2.7)+.08*sin(p.y*4.7+1.2)
            +.61*(stain-.24)+.41*(detailMask-.26);
          float leaves=smoothstep(-.023,.026,fringe-h);
          base=mix(base,fig*vec3(.69,.89,1.03)*(.58+.88*stain),leaves);
        }
        rough=.93;
      }
      if(mat==73&&p.z>1.36&&(p.y>17.3||p.x<6.39)){
        float age=texture(map1,vec2(p.x+p.y,p.z)*vec2(.55,.26)).r;
        base=mix(base,vec3(base.g),.21)*(.58+.76*age);
        // Previously hidden bricks below the parapet have no baked sky light.
        // Continue the ambient light down to the kitchen window surround.
        if(abs(p.y-17.50)<.012&&p.x>6.42&&p.x<10.41&&p.z>3.24&&p.z<6.51){
          float course=1.-.26*exp(-19.*abs(p.z-5.84))-.24*exp(-18.*abs(p.z-6.42));
          gi=max(gi,vec3(.73,.75,.79)*course*smoothstep(3.24,5.83,p.z));
        }
      }
      bool path=mat>=153&&mat<=157&&p.z>1.3&&p.z<1.4;
      if(path||(mat==75&&p.x<2.1&&p.y<17.2)){
        vec2 st=p.xy+vec2(.2,.75)*p.z;
        float grit=texture(map1,st*1.61).r;
        float strata=texture(map1,st*vec2(.62,2.3)).g;
        base=vec3(.122,.128,.137)*(.08+1.8*grit+1.16*strata);
        if(path)base*=.78+.096*float(mat-153);
        vec2 flake=texture(nr1,st*1.61).xy-.5;
        n=normalize(n+.72*(U*flake.x+T*flake.y));
        rough=.81;
      }
      if(p.y>20.25&&p.y<22.55&&p.x>6.4&&p.x<8.32&&p.z<3.18){
        vec2 rail=vec2(p.x+p.y,p.z);
        float rust=texture(map1,rail*2.62).r;
        if(mat==40||mat==1){
          base=mix(mat==40?vec3(.045,.099,.093):vec3(.15,.16,.14),
            vec3(.15,.065,.034),1.-smoothstep(.18,.256,rust));
          rough=.71;
        }
        if(p.z>1.28&&p.z<1.51&&(mat==73||mat==8)){
          float seam=smoothstep(.41,.485,abs(fract(rail.x*11.)-.5))*absN.z;
          base=mix(vec3(.215,.119,.078),vec3(.32,.3,.26),seam)*(.13+2.04*rust);
        }
      }
    }
  }
  }
  #ifndef PANE
  // Replace the baked planter footprints on the tiles under the grill.
  if(mat>=153&&mat<=157&&abs(p.z-1.37)<.012&&p.x>5.12&&p.x<6.26&&p.y>15.7&&p.y<18.3){
    float old=min(distance(p.xy,vec2(5.62,17.57)),distance(p.xy,vec2(5.77,16.974)));
    gi=mix(vec3(.51,.56,.68),gi,smoothstep(.226,.356,old));
    float pots=min(distance(p.xy,vec2(5.495,17.968)),distance(p.xy,vec2(5.77,16.02)));
    vec2 q=abs(p.xy-vec2(5.78,16.92));
    float foot=length(q-vec2(.254,.589));
    float edge=length(max(q-vec2(.24,.56),0.));
    gi*=(.42+.58*smoothstep(0.,.33,edge))*(.14+.86*smoothstep(.025,.14,foot))*(.19+.81*smoothstep(.15,.33,pots));
  }
  // The clean mantel receives contact only from candles still on the shelf.
  if(!movingSurface&&!outsideOnly&&abs(p.z-4.432)<.002 && p.x<1. && p.x>.48 && abs(p.y-5.628)<.89){
    vec2 cameraFoot=max(abs(p.xy-vec2(.829,5.763))-vec2(.019,.054),0.);
    gi*=.36+.64*smoothstep(.0,.034,length(cameraFoot));
    for(int i=0;i<5;i++){
      vec3 d=candleCenters[i]-p;
      float contact=1.-smoothstep(.045,.145,abs(d.z));
      gi*=1.-.75*contact*(1.-smoothstep(.029,.079,length(d.xy)));
    }
  }
  #endif
  // Keep narrow specular lobes from flashing on distant polished edges.
  rough=max(rough,.19*minify);
  float nv=max(0.,dot(n,V));
  vec3 R=reflect(-V,n);
  vec3 F0=mix(vec3(.039),base,metal);
  vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  vec3 env=reflection(p,R,rough);
#if !defined(FOLIAGE)
  if(R.y>.02 && n.z>.8 && (office+wash)>.0){
    vec3 door=office>0.?vec3(8.38,14.86,7.15):vec3(7.42,17.24,1.06);
    vec3 hit=p+R*((door.y-p.y)/R.y);
    vec2 edge=abs(hit.xz-door.xz)-vec2(.47+.21*office,.93);
    float softness=rough*(1.+length(hit-p)*.43);
    float aperture=1.-smoothstep(-softness,softness,max(edge.x,edge.y));
    env+=vec3(1.55,2.62,3.7)*aperture*max(office,wash);
  }
#endif
  float ao=clamp(dot(gi,vec3(.56,1.25,.22))+.08,0.,1.);
  vec3 spec=F*env*(1.-rough*.72)*sqrt(ao)*1.35;
  vec3 color=base*(1.-metal)*(1.-F)*(gi+.003)+spec+emission;
  // GGX highlight gated by the irradiance of the sunlit surface
  float nl=max(dot(n,sunDir),0.);
  if(nl>0.&&night<1.){
    float shaft=outsideOnly?0.:windowLight(p,n);
    float highlight=max(shaft,smoothstep(1.65,4.,gi.r));
    if(highlight>0.){
      vec3 H=normalize(V+sunDir);
      float nh=max(dot(n,H),0.);
      float a2=pow(rough,4.),den=1.+nh*nh*(a2-1.);
      float k=(rough+1.)*(rough+1.)*.125;
      float vis=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));
      vec3 key=vec3(15.,10.,5.9)*(1.-night);
      color+=key*shaft*base*nl*(1.-metal)/PI;
      color+=key*highlight*nl*F*vis*a2/(PI*den*den);
    }
  }
  if(!central&&!insideOnly){
    // Sunlit courtyard seen through the kitchen glass. The original bake
    // had a solid side wall and closed shutters, including on the inner trim.
    if((p.x<6.43&&p.y>13.18)||p.y>17.34){
      vec3 room=smoothstep(vec3(6.4,12.25,3.38),vec3(6.75,13.,3.86),cameraPosition)*
                (1.-smoothstep(vec3(10.,17.15,5.52),vec3(10.35,17.5,5.92),cameraPosition));
      float interior=room.x*room.y*room.z*(1.-night);
      color+=interior*(2.6*color+base*vec3(.84,.94,.99));
      if(mat>=59&&mat<=71)color+=interior*base*vec3(3.5,5.1,2.3);
    }
#if !defined(FOLIAGE)
    if(mat==52&&p.x>6.64&&p.y>15.105&&p.z>6.01&&p.z<6.156){
      vec2 q=fract((p.xy-vec2(6.68,15.133))/.31);
      float edge=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
      float wear=texture(map1,p.xy*.813).r+.5*texture(map1,p.xy*3.141).r;
      color=color*vec3(.258,.33,.441)+vec3(.13,.039,.037)*(.463+.708*wear);
      color*=.765+.235*smoothstep(.001,.008,edge);
      float foot=length(p.xy-vec2(7.7,16.935));
      color*=.58+.42*smoothstep(.084,.409,foot);
      rough=.61;
    }
#endif
  }
  if(!central&&!outsideOnly){
    if(p.z>3.362&&p.z<5.94&&p.x>6.135&&p.x<10.039&&p.y>6.74&&p.y<12.978){
      float hall=smoothstep(6.74,7.554,p.y)*(1.-smoothstep(11.996,12.98,p.y));
      float stair=smoothstep(8.4,10.06,p.y)*smoothstep(7.463,8.413,p.x);
      float indirect=.536+.372*smoothstep(3.44,4.46,p.z)+.258*stair;
      if(mat==14||mat==73||mat==83)
        color=color*vec3(.764,.794,.814)+base*vec3(.57,.639,.757)*hall*indirect;
      if(mat==16||mat==94||mat==84||mat==95||mat==19){
        color=color*vec3(.84,.942,1.066)+base*vec3(.225,.284,.388)*hall*indirect+vec3(.006,.006,.009);
      }
      if(mat>=126&&mat<=132){
        float depth=.56+.44*smoothstep(.046,.378,min(abs(p.x-6.49),abs(p.x-7.86)));
        float window=exp(-pow(abs((p.x-7.18)+.18*(p.y-7.46))*4.,2.))*smoothstep(7.568,8.27,p.y);
        vec3 clear=vec3(.934,.808,.653)*base*depth+vec3(.081,.198,.291)*window*depth;
        float threshold=abs(p.y-8.02);
        float foot=length(max(abs(p.xy-vec2(7.73,10.244))-vec2(.227,.895),0.));
        float corner=smoothstep(.018,.25,min(threshold,foot));
        float occlusion=(.43+.57*corner)*(.54+.46*depth);
        vec3 polish=vec3(.036,.095,.148)*window*smoothstep(8.125,9.46,p.y);
        color=mix(color,(color*vec3(.46,.467,.48)+clear*vec3(1.11,1.,.883)+polish)*occlusion,hall);
      }
    }
    if(p.z>6.035&&p.z<9.26&&p.y>3.25&&p.y<11.28&&p.x>.21&&p.x<8.98){
      // The landing is lit through the open casement.
      if(mat>=126&&mat<=132){
        float chair=length(max(abs(p.xy-vec2(6.82,5.712))-vec2(.28,.317),0.));
        float brass=length(p.xy-vec2(6.673,10.917));
        color=mix(color,vec3(dot(color,vec3(.24,.64,.12))),.185)*vec3(.87,.942,1.08);
        color+=base*vec3(.062,.115,.139);
        color+=base*.72*(1.-smoothstep(.26,1.41,length(p.xy-vec2(7.92,5.124))));
        color*=mix(.28,1.,smoothstep(.094,.273,brass))*mix(.35,1.,smoothstep(.01,.174,chair));
      }
      if(p.x>3.61&&p.x<6.318&&p.y>8.38&&p.y<10.49&&p.z>6.16&&(mat==14||mat==158))
        color=mat==158?vec3(.81,.786,.782):color*vec3(.36,.521,.74)+base*vec3(.32,.312,.32);
      if((mat==14||mat==73)&&p.x>6.318){
        color=color*vec3(.61,.73,.9)+base*vec3(.44,.49,.55);
      }
      if(mat==94||mat==95||mat==84){
        if(p.x>3.81&&p.x<6.324&&p.y>8.46&&p.y<10.34&&p.z>6.074){
          float depth=clamp(.3+length(gi)*.91,.35,1.);
          color=vec3(.479,.455,.428)*(.73+.14*n.x+.115*n.z+.095*n.y+base.r*.1)*depth;
        }else if(p.x>=6.29)color=color*vec3(.8,.93,1.22)+vec3(.009,.008,.009)+base*vec3(.16,.23,.36);
      }
    }
    if((mat==94||mat==95)&&p.y>11.9&&p.y<13.1&&p.x>6.736&&p.x<8.07&&p.z>3.36&&p.z<5.58){
      color=vec3(.56,.514,.443)*(.64+.25*n.y+.16*n.z+.11*base.r);
    }
  }
  if(!central&&!insideOnly){
    if(p.y>=17.42&&p.y<22.57&&p.x>6.401&&p.x<10.423&&p.z<3.22){
      float sun=smoothstep(17.61,20.7,p.y)*(.26+.51*n.z);
      if(mat==106&&p.x>8.25&&p.z<1.44){
        float penumbra=.5+.5*smoothstep(8.74,9.013,p.x);
        float grit=texture(map1,p.xy*2.51).r;
        float dapples=smoothstep(.204,.388,texture(map1,p.xy*.872).g);
        color=color*.251+vec3(.259,.248,.217)*penumbra*(.25+.724*max(n.z,0.))*(.416+1.64*grit)*(.624+.594*dapples);
      }else color+=sun*base*.73;
    }
    if(mat>=153&&mat<=157&&p.z>1.3&&p.z<1.4&&p.y>17.9){
      color=mix(color,base*vec3(1.82,1.725,1.389),.791);
    }
    if(gardenSurface){
      if(p.y>18.25&&p.x>.136&&p.x<10.29&&p.z>1.285&&p.z<1.57&&
         (mat==102||(mat>=29&&mat<=36))){
        // Shade portable items in metres, independent of the baked garden light.
        float corner=smoothstep(18.26,20.58,p.y);
        float wash=texture(map1,p.xy*vec2(.144,.176)).r;
        float boundary=min(abs(p.x-.14),abs(10.26-p.x));
        float ao=.48+.52*smoothstep(.034,.93,boundary);
        float turf=mat==102?1.:.556+.395*smoothstep(1.34,1.417,p.z);
        vec3 clear=base*vec3(1.614,2.16,.689)*(.917+wash*.913)*turf;
        color=mix(color*vec3(1.09,1.279,.627),clear,.85*corner);
        if(party<.5){
          float sofa=length(max(abs(p.xy-vec2(8.426,31.076))-vec2(.96,1.048),vec2(0.)));
          float cart=length(p.xy-vec2(7.251,23.814));
          float desk=length(max(abs(p.xy-vec2(5.26,19.48))-vec2(.73,.24),vec2(0.)));
          float dirt=length((p.xy-vec2(4.71,34.348))*vec2(.722,1.232));
          float bare=1.-smoothstep(.534,1.61,dirt+.419*texture(map1,p.xy*2.922).g);
          float worn=texture(map1,p.xy*2.35).g;
          color=mix(color,vec3(.278,.204,.157)*(.584+worn*1.31),bare*smoothstep(.088,.471,worn));
          color*=.36+.64*smoothstep(.026,.462,sofa);
          color*=.566+.434*smoothstep(.13,.695,cart);
          color*=.54+.46*smoothstep(.021,.802,desk);
        }else{
          // Match the grass cutout in vertex.glsl when the gravel moves or turns.
          vec2 delta=p.xy-gravelCover.xy;
          vec2 local=vec2(dot(delta,gravelCover.zw),dot(delta,vec2(-gravelCover.w,gravelCover.z)));
          float furniture=length(max(abs(local)-vec2(1.632,1.284),vec2(0.)));
          color*=.53+.47*smoothstep(.042,.365,furniture);
        }
        color*=ao;
        // The painted lawn predates the exposed roots by the back mural.
        if(p.y>34.2&&p.x<3.5){
          vec2 foot=(p.xy-vec2(1.29,36.216))*vec2(.92,1.24);
          float shade=length(foot)+.12*(wash-.3);
          color*=.37+.63*smoothstep(.35,1.68,shade);
        }
        rough=.947;
      }
    }
  }
  if(night>.0){
#ifdef FOLIAGE
    const vec3 dim=vec3(.012,.021,.05);
#else
    bool frontGlass=p.y<3.39&&p.x<2.847&&p.z<6.04&&p.z>3.31;
    bool outdoors=(p.x<2.85&&p.y<3.39)||frontGlass||p.y<.316||p.y>17.34||(p.y>13.17&&p.x<6.42)||p.x<0.||p.x>10.4;
    vec3 dim=outdoors?vec3(.012,.021,.05):vec3(.748,.653,.577);
#endif
    float glow=exp(-2.65*length(p-vec3(4.51,0.,2.268)));
    vec3 l=p-vec3(5.8,-3.97,1.46);
    vec3 pool=vec3(.7,.342,.097)*exp(-.42*dot(l,l));
    pool+=vec3(.689,.32,.123)*exp(-1.6*length(p-vec3(8.05,.02,4.32)));
    pool+=vec3(.381,.305,.209)*exp(-.65*length(p-stageLamp));
    pool+=vec3(.47,.297,.129)*exp(-.57*length(p-vec3(6.18,31.96,3.18)));
    if(!insideOnly){
      // Soft spill from the sun/moon plate onto the ivy-covered garden wall.
      if(p.x>9.5&&p.y>24.&&p.y<31.){
        vec3 delta=p-vec3(9.76,27.51,2.96);
        pool+=vec3(.23,.29,.36)*exp(-1.18*dot(delta,delta));
      }
      // Spill around the game table, with a soft footprint under its cabinet.
      if(p.y>17.34&&p.y<22.6&&p.x>6.6&&p.z<3.6){
        vec3 offset=p-vec3(9.4,19.12,1.56);
        vec2 edge=abs(p.xy-vec2(9.76,19.13))-vec2(.36,.70);
        float shade=mix(.31,1.,smoothstep(-.14,.19,max(edge.x,edge.y)+p.z));
        pool+=vec3(.49,.309,.176)*shade*exp(-.49*dot(offset,offset))*smoothstep(17.34,17.9,p.y);
      }
    }
    if(!insideOnly&&!onlyLeaves){
      if(p.y>13.17&&p.y<15.6&&p.x<4.7&&p.z>3.2&&p.z<5.9){
        vec3 offset=p-vec3(2.56,13.36,4.81);
        pool+=vec3(.25,.175,.10)*exp(-1.35*dot(offset,offset));
      }
      if(mat==83&&p.y>32.8&&p.y<32.87&&p.z>4.1)emission=vec3(6.,3.28,1.17);
    }
#if !defined(FOLIAGE)
    if(frontGlass&&(mat==164||mat==28)&&p.y>3.14)emission=vec3(1.77,.077,.012)*(.13+.92*texture(map1,p.xz*.85).g);
#endif
    // Match the continuous blend used by the vines in fittings.js.
    vec3 moon=color*dim+emission*.84+base*(pool+vec3(.73,1.54,3.21)*glow);
    color=mix(color,moon,night);
  }
  if(!outsideOnly){
    // Daylight through the raised blind and contact shadows under the studio desks.
    if(p.z>6.065&&p.z<8.26&&p.x>.31&&p.x<3.95&&p.y>8.696&&p.y<12.94){
      float windowLight=smoothstep(9.48,12.89,p.y)*(1.-night);
      vec3 bounce=mix(vec3(.38,.39,.43),vec3(.23,.158,.104),night);
      color=max(color,base*bounce)+base*vec3(.18,.27,.42)*windowLight;
      if(p.z<6.1){
        vec2 interview=abs(p.xy-vec2(1.32,11.29))-vec2(.32,1.06);
        vec2 desk=abs(p.xy-vec2(3.07,11.81))-vec2(.385,.62);
        float dist=min(length(max(interview,0.)),length(max(desk,0.)));
        dist=min(dist,max(0.,distance(p.xy,vec2(3.52,11.9))-.157));
        color*=.38+.62*smoothstep(.0,.36,dist);
      }
    }
    // Lightwell bedroom. Soften the old shelving shadow and add the bedside lamp.
    if(p.z>=-.005&&p.z<2.9&&p.x>=6.489&&p.x<8.64&&p.y>3.555&&p.y<6.49){
      if(mat==14&&p.y<3.568){
        float blend=smoothstep(7.51,7.78,p.x)*(1.-smoothstep(1.02,1.35,p.z));
        color=mix(color,max(color,base*vec3(.245,.162,.097)*(1.-.42*night)),blend);
      }
      vec3 lamp=vec3(6.726,4.93,.875)-p;
      float shade=.25+.75*smoothstep(.08,.28,abs(lamp.z));
      color+=base*vec3(.37,.18,.065)*shade*max(dot(n,normalize(lamp)),0.)/(.15+dot(lamp,lamp));
      if(p.z<.01){
        vec2 bed=abs(p.xy-vec2(7.53,4.11))-vec2(.963,.45);
        vec2 table=abs(p.xy-vec2(6.775,4.92))-vec2(.216,.198);
        color*=.25+.75*smoothstep(.0,.23,min(length(max(bed,0.)),length(max(table,0.))));
      }
    }
  }
#if !defined(FOLIAGE)
  // Keep the cloth tone consistent when the table moves between rooms.
  if(mat==103){
    vec3 bed=(poolInverse*vec4(p,1.)).xyz;
    if(abs(bed.z-3.856)<.001){
      vec2 q=abs(bed.xy-vec2(3.418,5.638));
      float edge=min(1.048-q.x,.525-q.y);
      float nap=texture(map1,bed.xy*2.).g;
      color=base*(.49+.17*nap-.07*dot(q,q))*(.67+.33*smoothstep(0.,.085,edge))
        *mix(vec3(1.),vec3(.65,.48,.37),night);
    }
  }
#endif
  if(!insideOnly){
    if(p.y>24.&&p.y<32.){
      color+=neon*base*vec3(.51,.71,1.)*exp(-2.6*length(p-vec3(10.,28.92,2.86)));
    }
  }
  if(party*firePoint.w>.5&&abs(p.y-firePoint.y)<4.){
    vec3 toCoals=firePoint.xyz-p;
    float openSky=1.;
    if(p.z<firePoint.z-.5){
      openSky=.35+.65*smoothstep(.06,.55,length(toCoals.xy));
      color*=openSky;
    }
    color+=party*(1.+.8*fireHeat)*base*vec3(2.1,.46,.079)*exp(-3.2*length(toCoals))*openSky;
  }
  #ifdef PANE
    float opacity=.084+.55*pow(1.-nv,3.);
    gl_FragColor=vec4(env*.61+vec3(.012,.019,.024),opacity);
    #ifndef XR_WORLD_COLOR_ONLY
    properties=vec4(0.);
    #endif
    if(!movingSurface){
      if(mat==164&&abs(p.y-9.56)<.012&&abs(p.x-8.97)<.603&&abs(p.z-1.645)<.49){
        // Rolled glass in the lower stairwell. Distortion is tied to
        // metres on the sash so it remains fixed in stereo and in motion.
        vec2 uv=p.xz*vec2(11.,7.);
        vec2 relief=texture(map1,uv,.19*minify).gr-.5;
        float flute=sin(uv.x*41.+relief.x*2.)*(1.-smoothstep(.02,.13,fwidth(uv.x)));
        vec3 ivory=vec3(.57,.543,.482)*(.94-.43*night+.13*relief.y+.046*flute);
        gl_FragColor=vec4(ivory+.13*env,.84+.11*(1.-nv));
      }
      #ifndef XR_WORLD_COLOR_ONLY
      if(smoothGrille&&mat==164&&abs(p.x-3.53)<1.57&&abs(p.y-14.)<.83&&abs(p.z-4.73)<.79){
        // Five panes around the bay. Use the original rod spacing in metres.
        float x=abs(p.x-3.53);
        float u=x,stepX=.135;
        if(p.y<14.02){
          u=p.y-13.185;
          stepX=.167;
        }else if(x>1.08){
          u=dot(vec2(x-1.08,14.78-p.y),vec2(.5178,.8555));
          stepX=.1775;
        }
        vec2 period=vec2(stepX,.165);
        vec2 q=vec2(u,p.z-4.65);
        vec2 dist=abs(q-round(q/period)*period);
        vec2 px=max(fwidth(q),vec2(.0001));
        // Integrate a 12 mm rod over the pixel, even when thinner than a pixel.
        vec2 cover=clamp((.006-dist)/px+.5,0.,1.)-clamp((-.006-dist)/px+.5,0.,1.);
        float gap=(1.-cover.x)*(1.-cover.y);
        // Reserve an impossible normal Z for the mask. Weight in linear light.
        if(gap<1.)properties=vec4(1.-gap*gap,0.,-2.,1.);
      }
      #endif
    }
    if(p.x>.69&&p.x<2.59&&p.y>12.86&&p.y<13.04&&p.z>6.58&&p.z<7.72&&cameraPosition.y<12.85){
      float sky=smoothstep(6.64,7.67,p.z);
      gl_FragColor=vec4(vec3(.72,.91,1.24)*(.8+.63*sky),.34*(1.-night));
    }
    if(night>.0&&p.y<3.488&&p.x<2.9&&p.z>3.32&&p.z<5.94){
      float lit=exp(-3.*abs(p.z-4.48))+.37*exp(-8.*abs(p.z-5.34));
      gl_FragColor=vec4(vec3(2.9,.085,.009)*lit*(.09+texture(map1,p.xz*1.6).g),.93);
    }
    if(p.x>8.73&&p.x<8.77&&p.y>3.97&&p.y<6.23&&p.z>3.67&&p.z<5.85){
      float ripple=texture(map1,p.yz*3.2).r;
      float light=.23+.84*smoothstep(3.89,5.1,p.z)+.21*sin(p.y*8.+p.z);
      gl_FragColor=vec4(mix(vec3(1.65,1.06,.52),vec3(.68,.26,.085),night)
        *light*(.45+ripple)+env*.085,.82);
    }
    if(lateral)gl_FragColor=vec4(.881,.886,.781,1.);
  #else
    if(n.z>.65&&distance(cameraPosition,p)<7.)color*=chairShade(p);
    // Frosted entrance panes. Sample the garden probe through the rippled glass.
    if((mat==114||mat==115||mat==45)&&p.x>8.77&&p.x<9.74&&p.y>3.29&&p.y<3.32&&p.z>4.70&&p.z<5.57){
      vec3 through=normalize(vec3(-V.x,max(.2,-V.y),-V.z*.65+.1));
      vec2 uv=vec2(.5+atan(through.x,through.y)/(2.*PI),.5-asin(through.z)/PI);
      float ripple=texture(map1,p.xz*3.).r;
      uv=clamp(uv+.018*(ripple-.5),.02,.98);
      vec3 garden=textureLod(panos,(vec2(0.,4.)+uv)/vec2(4.,5.),3.3).rgb;
      color=mix(vec3(.18,.24,.24),min(garden*garden*garden*garden*32.,vec3(1.5)),.66)*mix(1.,.17,night)+.07*env;
      rough=.44;
    }
    gl_FragColor=vec4(max(color,vec3(0.)),1.);
    #ifndef XR_WORLD_COLOR_ONLY
    properties=vec4(mat3(viewMatrix)*n,rough);
    #endif
  #endif
}
