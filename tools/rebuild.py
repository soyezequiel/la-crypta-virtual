"""Rebuild from the local source, always with a new read-only Blender session."""
from pathlib import Path
from subprocess import run
import os,sys,shutil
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
 with open(root/'work'/(name+'.log'),'wb') as log:
  run(args,stdout=log,stderr=log,check=True)
scene('extract')
stage('doors')
stage('adapt')
stage('atlas')
scene('bake')
scene('probes')
scene('panoramas',False)
stage('maps','panos')
stage('maps','light')
stage('maps')
stage('pack')
run(['node','tools/compress.mjs'],check=True)
run(['node','tools/chair-data.mjs'],check=True)
stage('nav')
stage('walk')
run(['node','tools/routes.mjs'],check=True)
run([shutil.which('npm.cmd'),'run','build'],check=True)

