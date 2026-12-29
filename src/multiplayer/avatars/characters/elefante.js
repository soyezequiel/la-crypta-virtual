/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'elefante',
  name:'Elefante',
  model:'Elefante',
  asset:new URL('../../elefante.glb',import.meta.url).href,
  portrait:new URL('../../elefante.webp',import.meta.url).href,
  dimensions:{
    eyes:1.697,
    height:1.903
  },
  capabilities:{
    locomotion:{
      armSwing:0.34,
      armRest:0.085
    },
    facial:{
      jawAngle:0.3,
      lidAngle:0.225,
      lids:'pitch',
      ears:true
    },
    neck:{
      type:'segmented'
    },
    tailBones:8,
    tailLift:1.04,
    trunkBones:9
  },
  clothing:{
    type:'shirt',
    dye:{hem:.875,collar:1.57},
    torso:{
      top:1.49,
      bottom:0.94,
      rx:0.269,
      rz:0.239
    },
    sleeve:{
      top:1.47,
      bottom:1.144,
      rx:0.15,
      rz:0.175,
      shoulder:0.239,
      reach:0.163
    }
  }
}
