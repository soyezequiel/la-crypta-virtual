/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'aguila',
  name:'Águila',
  model:'Aguila',
  asset:new URL('../../aguila.glb',import.meta.url).href,
  portrait:new URL('../../aguila.webp',import.meta.url).href,
  dimensions:{
    eyes:1.638,
    height:1.79
  },
  capabilities:{
    locomotion:{
      armSwing:0.28
    },
    facial:{
      jawAngle:0.37,
      lidAngle:0.267,
      lids:'lateral',
      ears:false
    },
    neck:{
      type:'segmented'
    },
    tailBones:3,
    wings:{
      amplitude:0.25
    }
  },
  clothing:{
    type:'shirt',
    dye:{hem:1.057,collar:1.456},
    torso:{
      top:1.429,
      bottom:1.068,
      rx:0.116,
      rz:0.11
    },
    sleeve:{
      top:1.407,
      bottom:1.283,
      rx:0.052,
      rz:0.054,
      shoulder:0.145,
      reach:0.034
    }
  }
}
