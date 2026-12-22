/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'pantera',name:'Pantera',model:'Pantera',
  asset:new URL('../../pantera.glb',import.meta.url).href,
  portrait:new URL('../../pantera.webp',import.meta.url).href,
  dimensions:{eyes:1.624,height:1.764},
  capabilities:{
    locomotion:{armSwing:.36},
    facial:{jawAngle:.34,lidAngle:1.02,lids:'pitch',ears:true},
    neck:{type:'fixed'},
    tailBones:9
  },
  clothing:{
    type:'shirt',
    torso:{top:1.21,bottom:.82,rx:.2,rz:.153},
    sleeve:{top:1.23,bottom:1.05,rx:.094,rz:.111,shoulder:.237,reach:.04}
  }
}
