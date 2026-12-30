"""Rebuild from the local source, always with a new read-only Blender session."""
from pathlib import Path
from subprocess import run
import os,sys,shutil,json
root=Path(__file__).resolve().parents[1]
os.chdir(root)
(root/'work').mkdir(exist_ok=True)
(root/'public').mkdir(exist_ok=True)
blender=Path(os.environ.get('BLENDER_EXE',r'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'))
model=root.parent/'Taller/Recorrido/Rev15/La-Crypta-Rev15.blend'
def stage(name,*args):
 print(name,*args,flush=True)
 run([sys.executable,'tools/'+name+'.py',*args],check=True)
def scene(name,source=True,extra=()):
 print('Blender',name,flush=True)
 args=[blender,'--background','--factory-startup','--disable-autoexec']
 if source:args.append(model)
 args.extend(['--python-exit-code','1','-P','tools/'+name+'.py'])
 args.extend(extra)
 log_name='furniture-light' if '--furniture' in extra else name
 with open(root/'work'/(log_name+'.log'),'wb') as log:
  run(args,stdout=log,stderr=log,check=True)
lighting_only='--lighting' in sys.argv
if lighting_only:
 meta=json.loads((root/'public/house.json').read_bytes())
 if json.loads((root/'work/size.json').read_bytes())!=[meta['width'],meta['rows']]:
  raise ValueError('El atlas de trabajo no coincide con la casa publicada')
 for name in ('chair-data.json','furniture-data.json'):
  if json.loads((root/'src'/name).read_bytes())['bytes']!=meta['bytes']:
   raise ValueError('Hay que regenerar '+name)
else:
 scene('extract')
 stage('doors')
 stage('adapt')
 stage('atlas')
scene('bake')
scene('bake',extra=('--','--furniture'))
scene('probes')
scene('panoramas',False)
stage('maps','panos')
stage('maps','light','furniture')
if not lighting_only:
 stage('maps')
 stage('pack')
 run(['node','tools/compress.mjs'],check=True)
 run(['node','tools/chair-data.mjs'],check=True)
 stage('nav')
 stage('walk')
 run(['node','tools/routes.mjs'],check=True)
run([shutil.which('npm.cmd'),'run','build'],check=True)

