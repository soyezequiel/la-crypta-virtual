/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'lobo',
  name:'Lobo',
  model:'Lobo',
  asset:new URL('../../lobo.glb',import.meta.url).href,
  portrait:new URL('../../lobo.webp',import.meta.url).href,
  dimensions:{
    eyes:1.602,
    height:1.827
  },
  capabilities:{
    locomotion:{
      armSwing:0.35,
      armRest:0.22
    },
    facial:{
      jawAngle:0.31,
      lidAngle:0.219,
      lids:'pitch',
      ears:true
    },
    neck:{
      type:'segmented'
    },
    tailBones:8,
    tailLift:0.78
  },
  clothing:{
    type:'shirt',
    dye:{hem:.877,collar:1.431},
    torso:{
      top:1.39,
      bottom:0.902,
      rx:0.182,
      rz:0.165
    },
    sleeve:{
      top:1.355,
      bottom:1.155,
      rx:0.092,
      rz:0.112,
      shoulder:0.207,
      reach:0.096
    }
  }
}
