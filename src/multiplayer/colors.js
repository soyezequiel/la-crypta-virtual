export const baseSkin='#ffe6bf'

// Linear illumination, shared by the skinned, instanced and loading models.
// Blend across the rear doors so a whole figure crosses into moonlight together.
export const visitorLighting=`
  uniform float night;
  vec3 visitorLight(float y) {
    float outdoor=max(1.-smoothstep(-.5,1.,y),smoothstep(16.8,19.2,y));
    vec3 ambient=mix(vec3(.78,.64,.54),vec3(.28,.32,.43),outdoor);
    return mix(vec3(1.),ambient,night);
  }
`
const validColor=value=>typeof value==='string' && /^#[\da-f]{6}$/i.test(value)

// Only the default avatar has a skin channel. Keep packets independent of
// account IDs. The receiver already knows the sender from the connection.
export function colorsFor(model,data) {
  const cloth=validColor(data?.cloth)?data.cloth:''
  if (model) return {model,cloth}
  return {model,cloth,skin:validColor(data?.skin)?data.skin:''}
}

// Preserve the folds and printed logo on the animals' dark cotton shirts.
// The fabric mask comes from the shirt and sleeves, independent of the fur UVs.
export const shirtShader=`
  uniform vec4 shirt;
  vec3 dress(vec3 texel,float fabric) {
    float light=dot(texel,vec3(.3,.6,.1));
    #ifdef SHIRT_CONTOUR
    float peak=max(texel.r,max(texel.g,texel.b));
    float chroma=peak-min(texel.r,min(texel.g,texel.b));
    float cotton=1.-smoothstep(.026,.066,chroma);
    float printInk=smoothstep(.034,.076,light);
    float coverage=smoothstep(.484,.516,fabric)*cotton;
    #else
    float coverage=fabric;
    float printInk=smoothstep(.065,.22,light);
    #endif
    float weave=clamp(.48+light*22.,.48,1.42);
    return mix(texel,shirt.rgb*weave,shirt.a*coverage*(1.-printInk));
  }
`

export const basicShader=`
  uniform vec3 cloth,complexion;
  vec3 dress(vec3 pigment,vec2 mask,vec3 outfit,vec3 skinTone) {
    return pigment*mix(vec3(1.),outfit/cloth,mask.x)*mix(vec3(1.),skinTone/complexion,mask.y);
  }
`
