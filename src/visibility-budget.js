// Only change how hard we search for hidden geometry. A slow device must
// keep the chosen profile's resolution, sample count and visible surfaces.
export function visibilityBudget(){
  let pressure=0
  return (dt,moved,cut,submitMs)=>{
    if(!moved||cut||dt<.025)pressure=0
    else if(submitMs>dt*500)pressure=Math.max(0,pressure-3)
    else if(dt>=.04){
      // Once the extra work takes us from e.g. 60 to 45 ms, keep it.
      // Dropping back at 45 ms would alternate the two paths indefinitely.
      const ceiling=dt>=.055||pressure>=6?7:4
      pressure=Math.min(ceiling,pressure+1)
    }
    return pressure>=6?2:pressure>=3?1:0
  }
}
