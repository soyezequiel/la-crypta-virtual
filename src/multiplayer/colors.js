export const baseSkin='#ffe6bf'
const validColor=value=>typeof value==='string' && /^#[\da-f]{6}$/i.test(value)

// Only the default avatar has a skin channel. Keep packets independent of
// account IDs. The receiver already knows the sender from the connection.
export function colorsFor(model,data) {
  const cloth=validColor(data?.cloth)?data.cloth:''
  if (model) return {model,cloth}
  return {model,cloth,skin:validColor(data?.skin)?data.skin:''}
}

// Preserve the folds and printed logo on the dark cotton of the tiger's shirt.
// The fabric mask comes from the shirt and sleeves, independent of the fur UVs.
export const shirtShader=`
  uniform vec4 shirt;
  vec3 dress(vec3 texel,float fabric) {
    float light=dot(texel,vec3(.3,.6,.1));
    float printInk=smoothstep(.065,.22,light);
    float weave=clamp(.48+light*22.,.48,1.42);
    return mix(texel,shirt.rgb*weave,shirt.a*fabric*(1.-printInk));
  }
`

export const basicShader=`
  uniform vec3 cloth,complexion;
  vec3 dress(vec3 pigment,vec2 mask,vec3 outfit,vec3 skinTone) {
    return pigment*mix(vec3(1.),outfit/cloth,mask.x)*mix(vec3(1.),skinTone/complexion,mask.y);
  }
`
