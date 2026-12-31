/**
 * A null pointer means camera centre. Owners close over their own geometry,
 * camera and permissions. No target or event is retained between dispatches.
 * @param {string} intent Semantic command, e.g. interact, charge or rotate.
 * @param {string} inputType keyboard, mouse, touch, pen, xr, ui or system.
 * @param {boolean} active Exploration vs. paused tour.
 * @param {boolean} modal Owner dialog currently blocks world actions.
 * @param {{clientX:number,clientY:number}|{ray:import('three').Ray}|null} pointer Screen point or tracked ray.
 * @param {string|number|boolean|null} source Charge owner or inspection state.
 * @param {number} x Horizontal delta or zoom amount.
 * @param {number} y Vertical delta.
 */
export function context(intent,inputType,active,modal,pointer=null,source=null,x=0,y=0){
  return {intent,inputType,active,modal,pointer,source,x,y,sample:null}
}

/** @typedef {ReturnType<typeof context>} Context */
