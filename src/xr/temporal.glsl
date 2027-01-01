// Accumulate at the world pass resolution, before enlargement or overlays.
// The camera's real subpixel motion supplies the samples. Do not jitter the
// headset projection, including when the viewer holds perfectly still.
uniform mat4 previousEye;
uniform sampler2D previousColor;

// Pack HDR into a bounded range for filtering and RGBA8 storage. This keeps
// a single bright sample from lighting every pixel along a thin silhouette.
vec3 encodeColor(vec3 rgb){
  rgb=max(rgb,vec3(0.));
  return sqrt(rgb/(1.+rgb));
}
float depthCode(float z){return log2(1.+z)*.125;}

// The history pass is exactly 1:1 with the world viewport. Address its
// texels directly, clamping to the active eye even at a reduced resolution.
#ifdef XR_ARRAY
#define PIXEL(p) ivec3(p,int(viewLayer))
#else
#define PIXEL(p) p
#endif
vec3 readColor(ivec2 p){return encodeColor(texelFetch(imageTex,PIXEL(p),0).rgb);}
void main(){
  ivec4 rect=ivec4(round(eyeRegion*vec2(textureSize(imageTex,0).xy).xyxy));
  ivec2 lo=rect.xy,hi=lo+rect.zw-1,at=lo+ivec2(gl_FragCoord.xy);
  float z=texelFetch(depth,PIXEL(at),0).r;
  float dist=(.03*farPlane)/(farPlane-z*(farPlane-.03));
  vec3 p=vec3((st*2.-1.+projectionOffset)*lens,-1.)*dist;
  vec3 center=readColor(at);
  vec3 a=readColor(max(at-ivec2(1,0),lo));
  vec3 b=readColor(min(at+ivec2(1,0),hi));
  vec3 c=readColor(max(at-ivec2(0,1),lo));
  vec3 d=readColor(min(at+ivec2(0,1),hi));
  vec3 low=min(center,min(min(a,b),min(c,d))),high=max(center,max(max(a,b),max(c,d)));
  vec3 mean=.25*(a+b+c+d);
  const vec3 luma=vec3(.2126,.7152,.0722);
  float span=dot(high-low,luma);
  float isolated=abs(dot(center-mean,luma))/(span+.002);
  vec2 gradient=abs(vec2(dot(a-b,luma),dot(c-d,luma)));
  float across=(.003+gradient.y)/(.006+gradient.x+gradient.y);
  vec3 tangent=mix(.5*(c+d),.5*(a+b),across);
  float edge=smoothstep(.025,.16,span);
  // Recover low-contrast texture lost to bilinear reprojection. Keep the
  // correction inside the current neighborhood, away from thin bright edges.
  vec3 detail=clamp(center+.42*(center-mean),low,high);
  vec3 color=mix(detail,mix(center,tangent,.26),edge);
  color=mix(color,mean,(.035+.35*smoothstep(.23,.65,isolated))*edge);

  vec4 clip=previousEye*vec4(p,1.);
  if(clip.w>.45&&-p.z>.45){
    vec2 prev=.5+.5*clip.xy/clip.w;
    vec2 size=vec2(rect.zw);
    vec2 coord=prev*size;
    if(all(greaterThanEqual(coord,vec2(.5)))&&all(lessThanEqual(coord,size-.5))){
      vec2 delta=abs(prev-st)*size;
      float motion=max(delta.x,delta.y);
      // Both ends of the motion window have zero history weight. Keep
      // the same stationary sharpening, without fetching the old eye.
      if(motion<=.015||motion>=110.){
        float still=motion<=.015?.29:0.;
        color=clamp(color+still*(color-mean),low,high);
        gl_FragColor=vec4(color,depthCode(-p.z));
        return;
      }
      vec4 history=textureLod(previousColor,coord/vec2(textureSize(previousColor,0)),0.);
      // Bilinear depth straddles silhouettes. During pure rotation both
      // sides move together. With parallax, reject newly revealed surfaces.
      float trust=1.-smoothstep(.006,.033,abs(history.a-depthCode(clip.w)));
      vec4 rotated=clip-previousEye[3];
      vec2 parallax=(prev-.5-.5*rotated.xy/max(rotated.w,.1))*size;
      float aligned=1.-smoothstep(.12,.95,length(parallax));
      float weight=mix(.78*aligned*edge,.87,trust)*smoothstep(.45,1.,-p.z);
      weight*=smoothstep(.015,.22,motion)*(1.-smoothstep(38.,110.,motion));
      vec3 clipped=clamp(history.rgb,low,high);
      // Discard stale colour on a moving object even at matching depth.
      weight*=1.-smoothstep(.035,.18,abs(dot(history.rgb-clipped,luma)));
      color=mix(color,clipped,weight);
      // Bilinear history loses most detail halfway between samples. Use
      // its interpolation variance to compensate only as much as needed.
      vec2 phase=fract(coord-.5);
      // Weak, unstructured variations (grass, plaster) should not build
      // up over successive frames. Give coherent gradients more contrast.
      float signal=max(gradient.x,gradient.y)*(1.-smoothstep(.26,.56,isolated));
      float restore=.13+dot(phase,1.-phase)*mix(.48,1.12,smoothstep(.012,.072,signal));
      // At rest the history weight goes to zero. Restore contrast directly
      // from this frame and fade it out within a fraction of a source pixel.
      float still=.29*(1.-smoothstep(.015,.64,motion));
      color=clamp(color+(restore*weight+still)*(color-mean),low,high);
    }
  }
  gl_FragColor=vec4(color,depthCode(-p.z));
}
