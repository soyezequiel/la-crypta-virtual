/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'mapache',name:'Mapache',model:'Mapache',
  asset:new URL('../../mapache.glb',import.meta.url).href,
  portrait:new URL('../../mapache.webp',import.meta.url).href,
  dimensions:{eyes:1.6,height:1.789},
  capabilities:{
    locomotion:{armSwing:.34},
    facial:{jawAngle:.337,lidAngle:.217,lids:'pitch',ears:true},
    neck:{type:'segmented'},
    tailBones:8,tailLift:.755
  },
  clothing:{
    type:'shirt',
    dye:{hem:.893,collar:1.433,backRise:.027},
    torso:{top:1.35,bottom:.893,rx:.18,rz:.146},
    sleeve:{top:1.36,bottom:1.17,rx:.082,rz:.09,shoulder:.201,reach:.084}
  }
}
