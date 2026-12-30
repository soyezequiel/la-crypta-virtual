void treeSurface(inout vec3 base,inout vec3 n){
  if(kind==6.){
    vec4 patchColor=texture(foliage,st);
    if(patchColor.a<.31)discard;
    // The centre of each spray sits in shade. Keep individual leaves
    // backlit at the edges without exposing the plane of the cluster.
    vec2 uv=st-.5;
    float rim=min(1.,dot(uv,uv)*4.);
    vec3 outward=normalize(vec3(n.xy,.62+.41*n.z));
    n=normalize(outward+vec3(.18*uv,.21*rim));
    base*=patchColor.rgb*(1.15+.56*rim+.56*uv.y);
  }else if(kind==9.){
    vec2 axis=vec2(wp.x+wp.y*.73,wp.z);
    float plate=texture(weathering,axis*vec2(.92,.39)).g;
    float grain=texture(weathering,axis*vec2(4.5,.68)+.14*plate).r;
    // A mottled outer layer with pale patches and darker axial fissures.
    float flake=smoothstep(.27,.39,plate+.29*grain);
    base*=mix(vec3(.55,.53,.51),vec3(1.04,1.09,1.05),flake)*(.65+1.12*grain);
    base*=.61+.39*smoothstep(.014,.48,wp.z);
    n=normalize(n+vec3(-n.y,n.x,.18)*(.68*grain-.195));
  }else if(kind==18.){
    float mulch=texture(weathering,wp.xy*3.7).r;
    vec2 d=(st-.5)*vec2(1.79,1.21);
    float edge=min(.89-abs(d.x),.605-abs(d.y));
    base*=(.37+.63*smoothstep(.0,.123,edge))*(.27+.73*smoothstep(.1,.37,length(d)));
    float humus=texture(weathering,wp.xy*.93).g;
    base*=(.27+2.26*mulch)*(.55+.82*humus);
  }else if(kind==19.){
    float ridge=fract(6.7*wp.z+.133*sin(19.*st.x)+.047*cos(76.*st.x));
    base*=.53+.63*smoothstep(.0,.25,ridge);
  }else{
    n=gl_FrontFacing?n:-n;
    base*=.91+.24*max(.0,n.z);
  }
}
