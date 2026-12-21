// The room and the fitting preview replace the GLB material. Keep the embedded
// maps until the last user of the mesh goes away, including packed ORM maps.
export function surface(material) {
  const {map,normalMap,normalScale,roughnessMap}=material
  const textures=new Set([map,normalMap,roughnessMap].filter(Boolean))
  return {
    defines:normalMap && roughnessMap ? {ANIMAL_DETAIL:1,USE_NORMALMAP_TANGENTSPACE:1} : {},
    uniforms:{atlas:{value:map},fibers:{value:normalMap},relief:{value:normalScale},finish:{value:roughnessMap}},
    dispose(){
      for(const t of textures) {
        t.dispose()
        t.image?.close?.()
      }
    }
  }
}

export const surfaceShader=`
  #ifdef ANIMAL_DETAIL
    #include <normalmap_pars_fragment>
    varying vec3 eyePos;
    uniform sampler2D fibers,finish;
    uniform vec2 relief;
  #endif
  float surfaceDetail(inout vec3 v,vec2 uv) {
    #ifdef ANIMAL_DETAIL
      vec3 detail=texture2D(fibers,uv).xyz*2.-1.;
      detail.xy*=relief;
      v=normalize(getTangentFrame(eyePos,v,uv)*detail);
      return texture2D(finish,uv).g;
    #else
      return .86;
    #endif
  }
  vec3 edgeLight(vec3 v,float roughness) {
    #ifdef ANIMAL_DETAIL
      float rim=pow(1.-clamp(dot(v,normalize(-eyePos)),0.,1.),4.);
      return vec3(.13,.081,.044)*rim*smoothstep(.08,.86,abs(v.x)*.8+v.y*.65)*(1.-.55*roughness);
    #else
      return vec3(0.);
    #endif
  }
`
