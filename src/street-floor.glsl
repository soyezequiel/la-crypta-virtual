uniform sampler2D streetPrint;

// Inset joints and softly chamfered faces. Measure the pixel footprint
// before offsetting rows so the seam stays stable while walking.
float stoneFace(vec2 p,vec2 size,vec2 aa,float gap,float bevel,inout vec3 normal){
  vec2 cell=fract(p)-.5;
  vec2 edge=(.5-abs(cell))*size;
  float d=min(edge.x,edge.y);
  float pixel=max(.0001,edge.x<edge.y?aa.x:aa.y);
  float face=smoothstep(gap-pixel*.6,gap+pixel*.6,d);
  float visible=1.-smoothstep(.009,.057,pixel);
  vec2 slope=sign(cell)*(1.-smoothstep(vec2(gap),vec2(gap+bevel),edge));
  normal=normalize(normal+vec3(slope*(face*.54*visible),0.));
  return mix(1.-gap*(1./size.x+1./size.y),face,visible);
}

void streetFinish(inout vec3 base,inout vec3 n,inout float polish,float grain){
  vec2 p=wp.xy;
  vec2 pixel=fwidth(p);
  float grit=texture(weathering,p*3.9).r;
  if(kind==4.){ // Hand-laid granite setts, with softer polished wheel paths.
    vec2 size=vec2(.106,.196);
    vec2 warp=texture(weathering,p*.51).rg-.27;
    float patches=texture(weathering,p*.165).r;
    float filth=texture(weathering,p*vec2(.41,1.02)).g;
    vec2 grid=(p+.049*warp+.018*(grit-.23)+vec2(.015*sin(p.y*2.3),.014*cos(p.x*1.2)))/size;
    float row=floor(grid.x);
    grid.y+=.5*mod(row,2.)+.35*hash(vec2(row,23.));
    float stone=stoneFace(grid,size,pixel,.006,.018,n);
    vec2 id=floor(grid);
    float speck=hash(id),warm=hash(id+43.);
    float detail=1.-smoothstep(.026,.147,max(pixel.x,pixel.y));
    vec3 tint=mix(vec3(.914,.965,1.058),vec3(1.083,1.026,.927),warm);
    base*=mix(vec3(1.),tint*(.78+.37*speck),detail);
    base*=(.239+1.27*grit+.82*grain)*(.75+.63*texture(weathering,p*.11).g);
    float track=1.-smoothstep(.07,.53,abs(abs(wp.y+14.2)-.79)+warp.y*.24);
    base*=mix(vec3(.245,.213,.194),vec3(.99+.11*track),stone);
    float worn=1.-smoothstep(.9,1.9,abs(p.y+14.3)+.33*warp.x+.47*filth);
    base=mix(base,vec3(.098,.102,.103)*(.85+.86*grit+.27*patches),worn*.51);
    base*=vec3(.74,.81,.89)*(.74+.76*patches);
    // Lichen and dust settle in worn joints along the parking strips.
    float verge=smoothstep(2.55,4.71,abs(p.y+14.69));
    float dust=smoothstep(.17,.39,filth)*(1.-stone);
    base+=verge*vec3(.076,.084,.04)*dust;
    base+=vec3(.05,.047,.038)*smoothstep(.38,.64,patches);
    base+=vec3(.064,.042,.018)*dust;
    n=normalize(n+vec3((vec2(warm,speck)-.5)*detail*.19+warp*.19,0.));
    polish=stone*(.037+.077*track);
    float shade=texture(parked,(p+vec2(80.,20.))/vec2(248.,11.)).r;
    vec2 car=(p-vec2(carX,-14.2))/vec2(4.71,2.02);
    float moving=.91*(1.-smoothstep(.135,.412,length(car*car)));
    base*=1.-max(shade,moving);
    base*=.58+.42*smoothstep(.0,.86,min(-p.y-9.69,p.y+19.79));
  }else if(kind==5.){
    // Cement tiles in front of the house, smaller grooved tiles next door.
    bool near=p.y> -12.;
    bool entry=near&&p.x>0.&&p.x<3.33;
    bool house=near&&p.x>=3.33&&p.x<10.47;
    vec2 size=entry?vec2(.416,.42):house?vec2(.51,.54):vec2(.396,.423);
    vec2 tile=(p-vec2(house?3.33:0.,near?-9.46:-20.07))/size;
    float panel=stoneFace(tile,size,pixel,.0028,.005,n);
    float grooves=joint(tile*(entry?5.:house?3.:4.),.016);
    float variation=hash(floor(tile));
    base*=.868+.15*variation;
    base*=mix(vec3(.905,.944,.963),vec3(1.011,.97,.918),variation);
    base*=(.52+.92*grain+.58*grit)*(.46+.54*panel)*(1.-.27*grooves);
    if(near&&p.x>10.52&&p.x<25.){
      base*=vec3(.84,.794,.72)*(.74+texture(weathering,p*.29).g);
      base*=1.-.18*joint(tile*.5,.01);
    }
    if(entry)base*=vec3(.68,.66,.65);
    if(!near)base*=vec3(.86,.81,.72);
    bool driveway=near&&((p.x< -4.91&&p.x> -10.89)||(p.x>26.&&p.x<33.));
    if(near&&p.x<0.)base*=vec3(.84,.84,.84);
    if(driveway)base*=vec3(.29,.315,.364);
    if(!near&&p.x> -15.&&p.x<28.)base*=vec3(.99,.855,.637);
    if(near&&p.x>77.&&p.x<110.)base*=vec3(.76,.71,.67);
    base*=.54+1.12*texture(weathering,p*.79).r+.13*variation;
    float edge=near?abs(p.y+9.46):abs(p.y+20.07);
    base*=.68+.32*smoothstep(.0,.24,edge+grain*.16);
  }else if(kind==26.||kind==29.){
    float seam=joint(vec2(wp.x*(kind==26.?.88:2.7),.5),.005);
    base*=(.54+.61*grain+.95*grit)*(1.-.62*seam);
    if(kind==29.)base*=.56+.21*grain;
    else base*=.67+.33*n.z;
    polish=.044;
  }else if(kind==27.){
    vec2 uv=st-.5;
    float r=length(uv);
    float ring=1.-smoothstep(.004,.013,min(abs(r-.44),abs(r-.24)));
    vec2 diamond=vec2(uv.x+uv.y,uv.x-uv.y);
    float raised=joint(diamond*14.,.084);
    base*=(.38+.56*grit+.39*raised+ring)*(.65+.9*grain);
    polish=.105*raised+.034;
  }else if(kind==28.){
    base*=texture(streetPrint,st).rgb*(.95+.18*grain);
  }
}
