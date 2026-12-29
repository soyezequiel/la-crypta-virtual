uniform vec4 chairFeet[6];
uniform vec4 visitorFeet[8];
float chairShade(vec3 p){
  float shade=1.;
  for(int i=0;i<6;i++){
    vec4 foot=chairFeet[i];
    // chairShadows packs the nearest seats first and zeroes the tail.
    if(foot.w<=0.)break;
    vec3 d=p-foot.xyz;
    if(abs(d.z)>.42)continue;
    float h=max(0.,-d.z);
    float r=foot.w+h*.45;
    float d2=dot(d.xy,d.xy);
    if(d2>=r*r)continue;
    float coverage=1.-smoothstep(.04,1.,d2/(r*r));
    shade*=1.-.48*coverage*(1.-smoothstep(.012,.42,h))*(1.-smoothstep(.025,.12,d.z));
  }
  // Shade the receiving surface itself, including uneven ground and stairs.
  // Fade before the surface shader's seven-metre cutoff.
  for(int i=0;i<8;i++){
    vec4 foot=visitorFeet[i];
    if(foot.w<=0.)break;
    vec3 d=p-foot.xyz;
    if(abs(d.z)>.25)continue;
    float coverage=1.-smoothstep(0.,.21,dot(d.xy,d.xy));
    shade*=1.-.53*foot.w*coverage*coverage*(1.-smoothstep(.05,.25,abs(d.z)));
  }
  return shade;
}
