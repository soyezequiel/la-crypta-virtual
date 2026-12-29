/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'vaca',
  name:'Vaca de Llopo',
  model:'Vaca',
  asset:new URL('../../vaca.glb',import.meta.url).href,
  portrait:new URL('../../vaca.webp',import.meta.url).href,
  dimensions:{
    eyes:1.636,
    height:1.841
  },
  capabilities:{
    locomotion:{
      armSwing:0.32,
      armRest:0.13
    },
    facial:{
      jawAngle:0.31,
      lidAngle:0.185,
      lids:'pitch',
      ears:true
    },
    neck:{
      type:'segmented'
    },
    tailBones:8,
    tailLift:0.84
  },
  clothing:{
    type:'shirt',
    dye:{hem:.852,collar:1.485,backRise:.016},
    torso:{
      top:1.393,
      bottom:0.849,
      rx:0.236,
      rz:0.215
    },
    sleeve:{
      top:1.355,
      bottom:1.114,
      rx:0.11,
      rz:0.143,
      shoulder:0.262,
      reach:0.083
    }
  }
}
