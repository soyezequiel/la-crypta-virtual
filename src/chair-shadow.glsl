uniform vec4 chairFeet[6];
float chairShade(vec3 p){
  float shade=1.;
  for(int i=0;i<6;i++){
    vec4 foot=chairFeet[i];
    vec3 d=p-foot.xyz;
    if(abs(d.z)>.42||foot.w<=0.)continue;
    float h=max(0.,-d.z);
    float r=foot.w+h*.45;
    float coverage=1.-smoothstep(.04,1.,dot(d.xy,d.xy)/(r*r));
    shade*=1.-.48*coverage*(1.-smoothstep(.012,.42,h))*(1.-smoothstep(.025,.12,d.z));
  }
  return shade;
}
