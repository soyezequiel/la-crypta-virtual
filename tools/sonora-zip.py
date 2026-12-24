"""Package the production site and testable offline sound guide. No application secrets or user data."""
import hashlib
from pathlib import Path
import zipfile

archive=Path('La-Crypta-Web.zip')
dist=Path('dist')
assert (dist/'index.html').is_file()
assert (dist/'firma.html').is_file()
banks=sorted((dist/'assets').glob('*.mp3'))
assert len(banks)==7
for file in banks:
    source=Path('src/audio')/(file.name.split('-')[0]+'.mp3')
    assert file.read_bytes()==source.read_bytes(),file
launcher="""@echo off
setlocal
cd /d "%~dp0"
set "CRYPTA_PRIVATE=1"
node launch.mjs --open
if errorlevel 1 pause
"""
guide="""LA CRYPTA · Buenos Aires

Extraé todo el ZIP y abrí "Abrir La Crypta.cmd".
Necesitás Node.js (probado con Node 24) y un navegador con WebGL 2.
También podés ejecutar node launch.mjs y abrir http://127.0.0.1:5188/
Dejá abierta la consola mientras estés en la casa.

El recorrido individual y los audios son locales. Para postnet, pagos,
ranking y la sala en línea se necesita conexión. No se incluyen datos personales.

En computadora usá WASD para avanzar, el mouse para mirar, E para interactuar,
Espacio para saltar y Esc para pausar. En pantalla táctil, usá el círculo
para caminar, arrastrá para mirar y tocá el botón de acción.

En Ajustes > Mezcla de ambiente regulá pasos, objetos y juegos, máquinas y
exterior. Música y Ambiente se regulan de forma independiente. La laptop
tiene prioridad frente a la música de la tarima.

Para escuchar con auriculares, empezá con un volumen moderado.
Probá saltar frente al cristalero, caminar por las lajas y el césped,
subir por la escalera, usar el metegol y dejar el lavarropas en marcha.
En el jardín de noche, quedate quieto unos segundos. En el montaje de evento,
acercate al brasero para avivar el fuego o a la tarima para escuchar la pieza.

MÚSICA INTERACTIVA · Explorar a solas

Probá Tocar con los pasos en Ajustes. Cada cambio de material o aterrizaje
puede sumar una frase. La alfombra deja un descanso. Alterná entre el césped
y las lajas o pasá del parquet a la cerámica. En la escalera, subí dos
peldaños distintos y frená. Abrí el paso desde la entrada al jardín
por el comedor, cerrá una puerta y escuchá cómo se corta el aire.

En el billar, la madera acompaña el taco y el cristal anuncia una tronera.
El bronce responde al encender el neón o arrancar el lavarropas. En la
tarima, caminá y después quedate quieto para cambiar el balance de las capas.

Abrí Escucha.html para hacer una prueba a ciegas sin iniciar el servidor.
"""
staging=archive.with_suffix('.new.zip')
with zipfile.ZipFile(staging,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for f in sorted(dist.rglob('*')):
        if f.is_file():z.write(f,f.as_posix())
    for f in ['wall-bundle.mjs','launch.mjs']:
        z.write(f)
    z.write('docs/sonora/Escucha.html','Escucha.html')
    z.writestr('Abrir La Crypta.cmd',launcher.replace('\n','\r\n').encode('ascii'))
    z.writestr('LEEME.txt',guide.replace('\n','\r\n').encode('utf-8-sig'))
with zipfile.ZipFile(staging) as z:
    assert z.testzip() is None
    assert sum(n.endswith('.mp3') for n in z.namelist())==7
    assert all(not n.endswith(('.dat','.ndjson','.env')) for n in z.namelist())
    print('verified',len(z.namelist()),'files')
staging.replace(archive)
print(archive.stat().st_size,'bytes',hashlib.sha256(archive.read_bytes()).hexdigest())