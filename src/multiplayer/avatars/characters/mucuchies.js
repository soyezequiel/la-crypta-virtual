/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'mucuchies',name:'Mucuchíes',model:'Mucuchies',
  asset:new URL('../../mucuchies.glb',import.meta.url).href,
  portrait:new URL('../../mucuchies.webp',import.meta.url).href,
  dimensions:{eyes:1.694,height:1.817},
  capabilities:{
    locomotion:{armSwing:.37},
    facial:{jawAngle:.365,lidAngle:.217,lids:'pitch',ears:true},
    neck:{type:'segmented'},
    tailBones:8,tailLift:.63
  },
  clothing:{
    type:'shirt',
    dye:{hem:.903,collar:1.478},
    torso:{top:1.403,bottom:.922,rx:.238,rz:.196},
    sleeve:{top:1.394,bottom:1.134,rx:.106,rz:.131,shoulder:.218,reach:.107}
  }
}
