/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'colibri',name:'Colibrí',model:'Colibri',
  asset:new URL('../../colibri.glb',import.meta.url).href,
  portrait:new URL('../../colibri.webp',import.meta.url).href,
  dimensions:{eyes:1.66,height:1.79},
  capabilities:{
    locomotion:{armSwing:.32},
    facial:{jawAngle:.255,lidAngle:.267,lids:'lateral',ears:false},
    neck:{type:'segmented'},
    wings:{amplitude:.32},
    tailBones:3
  },
  clothing:{
    type:'shirt',
    dye:{hem:1.083,collar:1.47},
    torso:{top:1.431,bottom:1.056,rx:.115,rz:.109},
    sleeve:{top:1.395,bottom:1.279,rx:.048,rz:.054,shoulder:.141,reach:.025}
  }
}
