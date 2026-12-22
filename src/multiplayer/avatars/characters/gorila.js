/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'gorila',name:'Gorila',model:'Gorila',
  asset:new URL('../../gorila.glb',import.meta.url).href,
  portrait:new URL('../../gorila.webp',import.meta.url).href,
  dimensions:{eyes:1.664,height:1.835},
  capabilities:{
    locomotion:{armSwing:.29},
    facial:{jawAngle:.31,lidAngle:.99,lids:'pitch',ears:true},
    neck:{type:'fixed'},
    tailBones:0
  },
  clothing:{
    type:'shirt',
    torso:{top:1.26,bottom:.81,rx:.232,rz:.176},
    sleeve:{top:1.26,bottom:1.08,rx:.129,rz:.144,shoulder:.307,reach:.06}
  }
}
