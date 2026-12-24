"""Build the editable audio library separately from the visitor download."""
import hashlib
import json
import zipfile
from pathlib import Path

docs=Path('docs/sonora')
audio=Path('src/audio')
root=Path('work/sonora')
takes={}
for name in ['barrio','casa','detalles','juegos','musica','instrumento']:
    takes.update(json.loads((docs/(name+'.json')).read_text(encoding='utf8')))
assert len(takes)==25
files=[docs/f for f in ['README.md','Escucha.html','Catalogo.html','auditoria.html']]
files.extend(sorted(docs.glob('*.json')))
files.extend(root/'originals'/(name+'.wav') for name in [*takes,'paño-anterior'])
for ext in ['json','mp3']:
    files.extend(sorted((root/'baseline/audio').glob('*.'+ext)))
    files.extend(sorted(audio.glob('*.'+ext)))
files.extend(Path(f) for f in ['tools/sound-pack.py','tools/sonora-levels.py','src/sample-levels.json','review/Escenario.wav','review/Escenario.mp3'])
manifest=json.loads((docs/'cortes.json').read_text())
for key,items in manifest.items():
    cues=json.loads((audio/(key+'.json')).read_text())
    assert {k:len(v) for k,v in items.items()}=={k:len(v) for k,v in cues.items()}
    for events in items.values():
        for src,_,_ in events:
            assert src.startswith('legacy-') or root/'originals'/(src+'.wav') in files
archive=Path('La-Crypta-Sound.zip')
stage=archive.with_suffix('.new.zip')
with zipfile.ZipFile(stage,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
    sums=[]
    for file in files:
        data=file.read_bytes()
        sums.append(hashlib.sha256(data).hexdigest()+'  '+file.as_posix())
        z.write(file,file.as_posix())
    z.writestr('SHA256.txt','\n'.join(sums)+'\n')
    z.writestr('LEEME.txt',('La Crypta · Biblioteca de audio\n\nAbrí docs/sonora/README.md para consultar el catálogo, los prompts y las mediciones.\nEn work/sonora/originals están los WAV y en src/audio los siete bancos del juego.\nAbrí docs/sonora/Catalogo.html para oír cada variante y docs/sonora/Escucha.html para la prueba a ciegas.\n').encode('utf-8-sig'))
with zipfile.ZipFile(stage) as z:
    assert z.testzip() is None
    assert not any(f.endswith('.dat') for f in z.namelist())
    print(len(z.namelist()),'files')
stage.replace(archive)
print(archive.stat().st_size,'bytes',hashlib.sha256(archive.read_bytes()).hexdigest())
