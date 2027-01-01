vec3 sampleSky(vec3 d,float eyeY){
  vec2 uv=vec2(fract(.5-atan(d.y,d.x)/6.283185-.374),.5+asin(clamp(d.z,-1.,1.))/3.14159265);
  vec3 daylight=texture(sky,uv).rgb*1.35+vec3(.32,.42,.62);
  vec3 haze=mix(vec3(1.33,1.38,1.47),skyTint.rgb,smoothstep(.05,.72,d.z));
  vec3 skyColor=mix(daylight,haze,.39*(1.-smoothstep(-5.,1.,eyeY)));
  vec3 clouds=vec3(1.37,1.44,1.57)*(.82+.16*dot(daylight,vec3(.28,.54,.18)));
  vec3 overcast=mix(skyColor,clouds,skyTint.a*(1.-smoothstep(-11.,-5.8,eyeY)));
  return mix(overcast,vec3(.009,.017,.042),night);
}
