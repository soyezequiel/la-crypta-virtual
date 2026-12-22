import tiger from '../src/multiplayer/avatars/characters/tigre.js'

// Test-only variation. Different label, signed ID and mesh name. Same asset.
export default {
  ...tiger,id:'ensayo',name:'Invitado de ensayo',
  capabilities:{
    locomotion:{armSwing:.29},
    facial:{...tiger.capabilities.facial,lids:'lateral',ears:false},
    neck:{type:'partial',pitch:.26,yaw:.38},
    tailBones:3
  }
}
