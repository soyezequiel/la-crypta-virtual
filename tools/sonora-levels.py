"""Measure the existing 48 kHz banks. K-weighted energy, 100 ms windows every 10 ms."""
import json, subprocess
from pathlib import Path
import numpy as np
from scipy.signal import lfilter

def measure():
    groups={}
    for path in sorted(Path('src/audio').glob('*.mp3')):
        raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ar','48000','-ac','1','-f','f32le','-'])
        audio=np.frombuffer(raw,np.float32)
        # BS.1770 K weighting at 48 kHz. We compare short events, not programme LUFS.
        filt=lfilter([1.53512486,-2.69169619,1.19839281],[1,-1.69065929,.73248077],audio)
        filt=lfilter([1,-2,1],[1,-1.99004745,.99007225],filt)
        for name,variants in json.loads(path.with_suffix('.json').read_text()).items():
            group=groups[name]=[]
            for offset,duration in variants:
                i,j=round(offset*48000),round((offset+duration)*48000)
                power=np.cumsum(np.pad(filt[i:j]**2,(1,4800)))
                rms=(power[4800::480]-power[:-4800:480])/4800
                peak=20*np.log10(abs(audio[i:j]).max())
                group.append((10*np.log10(rms.max()),peak))
    return groups

# Reference for each family before gesture, distance and mix faders.
# Keep softer materials, incidental noises and background beds below direct contacts.
targets=dict(
    wood=-16, timber=-15, tile=-16, concrete=-16, rug=-16, grass=-16, stone=-16, land=-14,
    creak=-14, relief=-11, cabinet=-13, frame=-14,
    handle=-14, latch=-14, key=-13, stop=-15, hinge=-14, pane=-13, glassClose=-14,
    close=-14, iron=-14, gateClose=-14,
    cupWood=-16, cupMetal=-16, cupGlass=-16, slosh=-13, sip=-12, water=-14, drop=-14,
    relay=-15, valve=-15, bubble=-14, steam=-11, brew=-13, device=-15,
    chairWood=-14, chairMetal=-14, chairScrape=-14, caster=-14, candleLid=-15,
    jarWood=-15, jarGlass=-15, jarSoft=-15, jarMetal=-15, wax=-15, candleGlass=-15,
    shard=-15, impact=-16, marker=-14, switch=-14, neon=-15,
    cue=-16, resin=-15, rail=-15, pocket=-15, cloth=-12,
    bar=-14, buffer=-13, kick=-15, **{'return':-15},
    lock=-14, wash=-11, log=-14, embers=-17, spark=-18, fire=-21, flame=-21,
    leaves=-13, flag=-13, neighbor=-13, motor=-14, canopy=-10, insect=-9,
    air=-14, street=-13, car=-12
)

def balance(groups):
    levels={}
    for name,ref in targets.items():
        # Partial compensation keeps accents intact. A transient can never add more
        # than 7 dB. Loud outliers lose at most 1.5 dB. Leave a 1 dB deadband.
        def correction(energy):
            delta=ref-energy
            return float(np.clip(round(.8*delta,1),-1.5,7)) if abs(delta)>1 else 0
        gains=[correction(e) for e,_ in groups[name]]
        if any(gains):levels[name]=gains
    return levels

if __name__=='__main__':
    import sys
    groups=measure()
    levels=balance(groups)
    path=Path('src/sample-levels.json')
    if '--write' in sys.argv:
        path.write_bytes(('{\n'+',\n'.join('  '+json.dumps(k)+': '+json.dumps(v) for k,v in levels.items())+'\n}\n').encode())
    saved=json.loads(path.read_text())
    assert saved.keys()==levels.keys()
    for key,deltas in saved.items():
        assert len(deltas)==len(groups[key])
        assert np.allclose(deltas,levels[key],atol=.11),key
        assert min(deltas)>=-1.5 and max(deltas)<=7
    for key in ['wood','stone','concrete','grass','latch','cupWood','water','fire','spark','bar','spin','stage','paid']:
        before=np.array([e for e,_ in groups[key]])
        after=before+saved.get(key,0)
        print(f'{key:10} mean {before.mean():5.1f} -> {after.mean():5.1f} dB, spread {np.ptp(before):4.1f} -> {np.ptp(after):4.1f}')
        if key in ('spin','stage','paid'):assert np.array_equal(before,after)
        else:assert after.mean()>before.mean() and np.ptp(after)<=np.ptp(before)+.01
