import {MeshBasicMaterial} from 'three'

// The main HDR pass and mirrors have two color attachments. Every object
// must write both, including unlit props. The XR atlas uses only color.
export class WorldMaterial extends MeshBasicMaterial {
  onBeforeCompile(shader){
    shader.vertexShader='varying vec3 viewNormal;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n viewNormal=normalMatrix*normal;')
    shader.fragmentShader='varying vec3 viewNormal;\nlayout(location=1) out vec4 attributesOut;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',
        '#include <opaque_fragment>\n attributesOut=vec4(normalize(viewNormal)*(gl_FrontFacing?1.:-1.),.85);')
  }
}
