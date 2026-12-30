// Last saved builder positions, 26 Dec 2026. [x, y, yaw, floor, hidden].
// Metres and radians. Keep the mesh pivots and multiplayer slots unchanged.
export const furnitureDefaults = new Map([
  ['fold1', [4.276,6.759,0,.007,true]],
  ['fold2', [3.712,10.8,0,6.0865,true]],
  ['pool', [3.33, 10.43, 0, 3.4, false]],
  ['dining', [3.281026065842419, 10.155977428966267, 0, 3.39200704469373, true]],
  ['bench', [3.281026065842419, 9.354973247390122, 0, 3.39200704469373, true]],
  ['stage', [5.66, 34.76, -.3525, 1.35, true]],
  ['round1', [4.5, 33.14, 0, 1.35, false]],
  ['round2', [6.58, 32.870000000000005, 0, 1.350000023841858, false]],
  ['pine', [8.12, 26.86, -1.308996938995747, 1.3507679042421799, false]],
  ['brazier', [5.31, 29.04, -1.5707963267948963, 1.3504526615142822, false]],
  ['rattanGravel', [5.28, 31.8, 0, 1.35, false]],
  ['rattan1', [4.07, 31.94, 0, 1.363500000140164, false]],
  ['rattan2', [6.5, 31.6, 0, 1.363500000140164, false]],
  ['rattan3', [5.52, 32.71, 0, 1.363500000140164, false]],
  ['rattanTable', [5.30000002861023, 31.580000343322755, 0, 1.3629999996274709, false]]
])

export const defaultParty = true
// Keep the former depot and archive stacks available in the builder.
export const hiddenChairStacks = new Set([6,7,8])
export const hiddenChairTypes = new Set(['dining'])
