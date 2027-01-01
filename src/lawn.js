// The house mesh, scattered tufts and ground texture share one transition.
// xyz is the head centre, w the inverse focal length in source pixels (0 outside XR).
export const bladeWidth=.010
export const lawnHeight=1.345
export const surfaceFilter=`
uniform vec4 surfaceView;
// The material's normal affects the footprint most at grazing angles.
// Both eyes use the same head centre for the extra mip bias.
float surfaceMinification(vec3 p,vec3 n){
  vec3 toHead=surfaceView.xyz-p;
  float footprint=1.8*length(toHead)-.8*abs(dot(n,toHead));
  return smoothstep(.003,.021,surfaceView.w*footprint);
}
`
export const lawnFilter=surfaceFilter+`
float lawnFade(vec2 xy){
  // Blades are about 10 mm wide at the root and taper to a point.
  float footprint=distance(surfaceView.xyz,vec3(xy,${lawnHeight}))*surfaceView.w;
  return smoothstep(.003,${bladeWidth},footprint);
}
`
