// Sample the received voice before spatial attenuation. No audio leaves Web Audio.
export function voiceMeter(source) {
  const analyser=source.context.createAnalyser()
  analyser.fftSize=1024
  const samples=new Float32Array(analyser.fftSize)
  source.connect(analyser)
  const level=()=>{
    analyser.getFloatTimeDomainData(samples)
    let sum=0
    for (const v of samples) sum+=v*v
    const rms=Math.sqrt(sum/samples.length)
    return Math.min(1,Math.sqrt(Math.max(0,rms-.007)*8))
  }
  level.dispose=()=>source.disconnect(analyser)
  return level
}
