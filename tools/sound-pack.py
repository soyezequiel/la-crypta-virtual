"""Edit and pack Sound recordings. Run at project root with Python, scipy and FFmpeg."""
import json
import subprocess
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

base=Path('work/sonora')
originals=base/'originals'
output=Path('src/audio')
sr=48000
manifest={}
bank={}
def old(k,ext):
    file=base/f'baseline/audio/{k}.{ext}'
    return file.read_bytes() if file.exists() else subprocess.check_output(['git','show',f'c98abc6:src/audio/{k}.{ext}'])

@lru_cache(4)
def master(file):
    if file.startswith('legacy-'):
        content=subprocess.check_output(['ffmpeg','-v','error','-i','pipe:0','-f','f32le','-'],input=old(file[7:],'mp3'))
        return np.frombuffer(content,np.float32)
    rate,x=wavfile.read(originals/(file+'.wav'))
    assert rate==sr
    return x.astype(float).mean(1)/32768

def clip(key,file,a,b,attack=.004,release=.055,loop=0,highpass=42,peak=.73,trim=False):
    x=master(file)[round(a*sr):round(b*sr)].copy()
    if not file.startswith('legacy-'):
        x-=np.mean(x)
        x=sosfilt(butter(2,highpass,fs=sr,btype='highpass',output='sos'),x)
    if trim:
        onset=np.argmax(abs(x)>max(abs(x))*.075)
        x=x[max(0,onset-int(.012*sr)):]
    if loop:
        n=round(loop*sr)
        f=np.linspace(0,np.pi/2,n)
        x[-n:]=x[-n:]*np.cos(f)+x[:n]*np.sin(f)
        x=x[n:]
    elif not file.startswith('legacy-'):
        n=min(round(sr*attack),len(x)//2)
        m=min(round(sr*release),len(x)//2)
        x[:n]*=np.linspace(0,1,n)
        x[-m:]*=np.linspace(1,0,m)
    if not file.startswith('legacy-'):
        assert np.max(abs(x))>.00009,(key,a,b)
        x*=peak/np.max(abs(x))
    bank.setdefault(key,[]).append((x,[file,a,b]))

def taps(key,file,times,d=.39,lead=.09,**opts):
    for t in times:clip(key,file,t-lead,t+d,trim=True,**opts)

def keep(name,exclude=(),only=()):
    for key,cues in json.loads(old(name,'json')).items():
        if key in exclude or (only and key not in only):continue
        for a,d in cues:clip(key,'legacy-'+name,a,a+d)

def pack(name):
    parts=[np.zeros(4800)]
    cues={}
    manifest[name]={}
    for k,items in bank.items():
        cues[k]=[]
        manifest[name][k]=[]
        for x,origin in items:
            cues[k].append([round(sum(map(len,parts))/sr,6),round(len(x)/sr,6)])
            parts.extend([x,np.zeros(2880)])
            manifest[name][k].append(origin)
    data=np.concatenate(parts)
    wav=base/(name+'.wav')
    wavfile.write(wav,sr,(data*32767).astype(np.int16))
    dest=output/(name+'.mp3')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(wav),'-codec:a','libmp3lame','-q:a','5' if name in ['effects','outdoors','barrio','machines'] else '3',str(dest)],check=True)
    decoded=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(dest),'-f','f32le','-']),np.float32)
    assert len(decoded)==len(data) and np.max(abs(decoded))<1
    for k,c in cues.items():
        for a,d in c:
            y=decoded[round(a*sr):round((a+d)*sr)]
            assert np.max(abs(y))>.08,(k,a,d)
    (output/(name+'.json')).write_text('{\n'+',\n'.join('  '+json.dumps(k)+': '+json.dumps(v) for k,v in cues.items())+'\n}'+'\n')
    print(name,len(bank),sum(map(len,bank.values())),round(len(data)/sr,2),dest.stat().st_size)
    bank.clear()

taps('wood','feet',[.20,.8,1.42,2.01,2.62,3.23,3.84,4.45],.31)
taps('timber','feet',[5.13,5.71,6.29,7.5,8.13,8.76],.4)
taps('tile','feet',[10.08,10.68,11.25,11.89,12.51,13.11],.27)
taps('concrete','feet',[25.09,25.68,26.21,26.79,27.48,28.24],.29)
taps('rug','soft',[.65,1.19,1.66,2.24,2.79,3.89,4.41],.29)
taps('grass','feet',[15.61,16.49,17.39,18.48,19.51],.45,.14)
taps('grass','soft',[7.19,7.65],.29)
taps('stone','soft',[11.43,12.45,13.09,13.50,14.63,15.64],.27)
taps('land','feet',[31.48,32.66,35.34,37.6],.35,.1)
taps('creak','frame',[.20,1.68],.58)
taps('relief','frame',[5.23,6.48],.37,.2)
taps('frame','frame',[8.86,10.21],.72)
taps('cabinet','frame',[12.59,14.44],.86,.32)
taps('cabinet','objects',[37.78,38.97],.71,.12)
taps('close','doors',[.6,3.27],.64,.19)
taps('pane','doors',[5.15,7.89],.83,.14)
taps('iron','doors',[11.35,14.1],1.25,.1)
taps('gateClose','doors',[17.23,19.90],1.57,.08)
taps('hinge','doors',[23.27,23.99,25.27,26.09,28.44,30.12],.49,.14)
taps('handle','doors',[33.89,35.51,38.12],.34,.15)
taps('latch','doors',[40.22,42.04,43.96],.45,.16)
for key,times in [('cupWood',[.41,1.30,2.30,3.20]),('cupMetal',[5.20,5.95,6.85,7.69]),('cupGlass',[10.20,10.99,12.02,12.9])]:
    taps(key,'cups',times,.58)
taps('slosh','cups',[15.61,16.56,17.57,18.44],.51,.15)
taps('sip','liquid',[7.93,9.02,10.45],.48,.25)
taps('drop','liquid',[13.24,14.7,16.33],.44)
clip('water','liquid',1.25,3.8,.035,.1)
clip('water','liquid',3.82,6.37,.04,.1)
taps('relay','objects',[.42,1.70],.31)
taps('steam','objects',[9.38,10.4,11.13],.43,.21)
taps('valve','objects',[11.98,13.44],.54)
taps('bubble','objects',[17.60,21.87],.47,.19)
taps('chairScrape','objects',[25.68,27.49,29.89,30.95],.52,.34)
taps('jarWood','objects',[33.23,36.25],.52)
taps('switch','objects',[42.13,43.43],.39)
taps('neon','objects',[45.09,46.90],.48)
taps('device','objects',[48.86,49.96],.34)
taps('log','fire',[35.97,38.56,39.20,40.66],.39,.24)
taps('spark','fire',[42.12,42.67,43.29,44.82,46.27,48.39],.27,.1)
taps('key','hardware',[1.14,2.63,3.47],.36,.31)
taps('stop','hardware',[4.29,5.71,7.4],.36)
taps('caster','hardware',[9.19,11.01],.49,.27)
taps('candleLid','hardware',[14.54,16.31],.53,.3)
taps('chairMetal','hardware',[19.37,21.82],.51,.14)
# The previous Sound session contains clean close textile rubs.
for a in [.87,1.38,2.4,2.91]:
    clip('cloth','paño-anterior',a,a+.38,.028,.062,highpass=85)
keep('effects',exclude=['swing','gate','glass','bird','cricket','wood','timber','tile','concrete','grass','rug','stone','cupWood','cupMetal','cupGlass'])
pack('effects')

clip('air','wind',32,56,.3,.3,.9,115,peak=.48)
clip('street','wind',3,29,.3,.3,1,65,peak=.59)
clip('fire','fire',2,18.89,loop=.6,highpass=110)
clip('flame','flame',.2,15.9,loop=.84)
pack('outdoors')

# Closest approach is five seconds into each cut.
for a in [0,18.89,38.6]:clip('car','cars',a,min(a+10,48),1.1,1.31)
clip('motor','cars',29.93,36,.13,1.45)
keep('outdoors',only=['car'])
for a,b in [(0.73,2.56),(4.36,6.11),(6.96,8.32),(10.71,12.61),(14.25,16.92),(19.59,21.95)]:
    clip('canopy','canopy',a,b,.065,.17,highpass=330)
for a in [24.35,26.75,28.05,31.14,32.66,33.99]:
    clip('insect','birds',a,a+.86,.07,.1,highpass=1400)
for a,b in [(36.46,38.3),(38.46,40.87),(42.21,43.58),(43.85,44.96),(47.25,48.61),(49,50.7),(51.21,52.92),(55.87,56.93),(57.7,58.57)]:
    clip('neighbor','birds',a,b,.05,.12,highpass=150)
for a,b in [(57,59.8),(60,62.66),(65.34,68.67),(70.55,72.99)]:
    clip('leaves','wind',a,b,.25,.38,highpass=700)
clip('flag','fabric',.46,3.83,.34,.42)
clip('flag','fabric',5.42,8.49,.21,.35)
pack('barrio')

taps('bar','table',[.68,2.24,3.79],.72,.4)
taps('buffer','table',[5.15,5.99,6.78,7.65],.56)
taps('kick','table',[8.41,9.31,10.18,10.97,11.82],.56)
taps('return','table',[12.90,14.97,17.05],1.08,.34)
taps('lock','washer',[1.25,2.25],.68,.39)
clip('wash','washer',4.18,11.38,.2,.33)
clip('spin','washer',12.29,19.29,.25,.25)
clip('spin','washer',20.37,27.37,.25,.25)
clip('floor','washer',31,39,.55,.74,highpass=28)
clip('brake','washer',39.1,44.4,.24,.58)
pack('machines')

# Preserve shared transport timings. Remove leading silence and compensate at
# the end, leaving the central pause of the three recorded stems untouched.
def stem(name,source):
    clip(name,source,0,40.1,.12,.62)
    x=bank[name][-1][0]
    y=np.zeros(round(40.14*sr))
    j=round(22.9*sr)
    y[:j-3*sr]=x[3*sr:j]
    y[j-4*sr:j-3*sr]*=np.linspace(1,0,sr)
    y[27*sr:len(x)]=x[27*sr:]
    bank[name][-1]=(y,bank[name][-1][1])

stem('stage','stage')
clip('night','still',0,18.4,.65,1.0,peak=.54)
clip('night','still',19,37.4,.45,1,peak=.5)
clip('obelisk','motifs',12.93,15.63,.02,.32)
clip('coin','motifs',18.91,21.51,.025,.45)
keep('music',only=['obelisk','coin'])
clip('discover','motifs',0,3.94,.03,.36)
clip('discover','motifs',6.76,10.82,.03,.45)
clip('still','still',37.94,48.8,.08,.85)
clip('still','still',52.22,60.81,.05,.85)
clip('transition','motifs',25.68,31.95,.52,1.12)
pack('music')
stem('mallets','wood')
stem('bow','air')
pack('ensemble')

# Short Sound responses follow the physical attack. Preserve the resonant tails.
for key,spans in [('woodVoice',[(.05,2.86),(4.04,7.14)]),
                  ('glassVoice',[(8.23,10.82),(12.13,14.55)]),
                  ('bronzeVoice',[(16.44,19.22),(20.14,23.27)])]:
    for a,b in spans:clip(key,'timbres',a,b,.015,.32,peak=.55)
for a,b in [(.06,7.29),(8,16)]:clip('windVoice','umbrales',a,b,.19,.58,peak=.53)
for a,b in [(16,24),(24,32)]:clip('stairVoice','umbrales',a,b,.27,.88,peak=.56)
pack('instrument')
Path('docs/sonora/cortes.json').write_text(json.dumps(manifest,indent=1)+'\n')
