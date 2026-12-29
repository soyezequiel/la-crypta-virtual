/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'cisne',name:'Cisne',model:'Cisne',
  asset:new URL('../../cisne.glb',import.meta.url).href,
  portrait:new URL('../../cisne.webp',import.meta.url).href,
  dimensions:{eyes:1.688,height:1.796},
  capabilities:{
    locomotion:{armSwing:.32},
    facial:{jawAngle:.385,lidAngle:.245,lids:'pitch',ears:false},
    neck:{type:'segmented'},
    tailBones:0
  },
  clothing:{
    type:'shirt',
    dye:{hem:1.059,collar:1.425},
    torso:{top:1.388,bottom:1.061,rx:.11,rz:.104},
    sleeve:{top:1.375,bottom:1.244,rx:.043,rz:.051,shoulder:.133,reach:.019}
  }
}
