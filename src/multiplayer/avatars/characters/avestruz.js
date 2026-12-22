/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'avestruz',name:'Avestruz',model:'Avestruz',
  asset:new URL('../../avestruz.glb',import.meta.url).href,
  portrait:new URL('../../avestruz.webp',import.meta.url).href,
  dimensions:{eyes:1.674,height:1.802},
  capabilities:{
    locomotion:{armSwing:.36},
    facial:{jawAngle:.265,lidAngle:1.34,lids:'lateral',ears:false},
    neck:{type:'segmented'},
    tailBones:1
  },
  clothing:{
    type:'shirt',
    torso:{top:1.24,bottom:.855,rx:.161,rz:.134},
    sleeve:{top:1.25,bottom:1.085,rx:.076,rz:.097,shoulder:.191,reach:.032}
  }
}
