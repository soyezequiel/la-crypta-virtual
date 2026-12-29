import * as T from 'three'
import {shirtShader,visitorLighting} from './colors.js'
import {clothShader} from './cloth.js'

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

// The house renderer writes both linear color and view-space normals.
export function skin(maps) {
  return new T.ShaderMaterial({
    uniforms:{...maps.uniforms,shirt:{value:new T.Vector4(0,0,0,0)},drape:{value:null},night:{value:0}},side:T.DoubleSide,vertexColors:true,
    defines:{USE_UV1:1,...maps.defines},
    vertexShader:`
      #include <skinning_pars_vertex>
      #ifdef ANIMAL_DETAIL
        varying vec3 eyePos;
      #endif
      ${clothShader}
      varying vec2 st;
      varying float fabric;
      varying vec3 occlusion;
      varying vec3 n;
      ${visitorLighting}
      void main() {
        st=uv;
        fabric=uv1.x;
        occlusion=color.rgb*visitorLight(modelMatrix[3].y);
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <begin_vertex>
        deformCloth(transformed,objectNormal,0);
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        n=normalMatrix*objectNormal;
        vec4 p=modelViewMatrix*vec4(transformed,1.);
        #ifdef ANIMAL_DETAIL
          eyePos=p.xyz;
        #endif
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      ${shirtShader}
      ${surfaceShader}
      varying float fabric;
      varying vec2 st;
      varying vec3 occlusion;
      varying vec3 n;
      layout(location=1) out vec4 properties;
      uniform sampler2D atlas;
      void main() {
        vec3 v=normalize(n)*(gl_FrontFacing?1.:-1.);
        float roughness=surfaceDetail(v,st);
        float light=.58+.26*v.y+.20*v.z;
        gl_FragColor=vec4(dress(texture2D(atlas,st).rgb,fabric)*occlusion*light+edgeLight(v,roughness),1.);
        properties=vec4(v,roughness);
      }`
  })
}
