import json,subprocess,sys,os
sys.path.insert(0,'/home/claude/core'); from frames import F
os.chdir('/home/claude/pose'); only=sys.argv[1:]
for name,(cam,fr) in F.items():
    if only and name not in only: continue
    for i,p in enumerate(fr):
        subprocess.run(['python3','pose2.py',json.dumps(p)],check=True,capture_output=True)
        subprocess.run(['python3','shot.py',cam,'/home/claude/core/raw/%s-%d.png'%(name,i)],check=True,capture_output=True)
    print(name,len(fr),flush=True)
