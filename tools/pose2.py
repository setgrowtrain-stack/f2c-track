import json,struct,numpy as np,sys
src='/home/claude/setgrowtrain-stack/fit2compete/vendor/anatomy.bin'
b=open(src,'rb').read();hl=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+hl]);o=4+hl
nv,ni=h['nv'],h['ni']
P=np.frombuffer(b,'<f4',nv*3,o).reshape(-1,3).astype(np.float64).copy()
rest=b[o+nv*12:]   # fiber + indices unchanged
def ss(e0,e1,x):
    t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
def rotz(p,piv,ang,w):
    a=np.radians(ang)*w; c,s=np.cos(a),np.sin(a)
    x=p[:,0]-piv[0]; y=p[:,1]-piv[1]
    q=p.copy(); q[:,0]=piv[0]+x*c-y*s; q[:,1]=piv[1]+x*s+y*c; return q
def rot(p,piv,ang,w):
    a=np.radians(ang)*w; c,s=np.cos(a),np.sin(a)
    y=p[:,1]-piv[1]; z=p[:,2]-piv[2]
    q=p.copy(); q[:,1]=piv[1]+y*c-z*s; q[:,2]=piv[2]+y*s+z*c; return q
A=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
pose=dict(abL=0,abR=0,habL=0,habR=0,roll=0,ground=0,lean=-42,hipL=-65,kneeL=105,ankleL=-10,hipR=38,kneeR=12,ankleR=35,shR=-75,elR=-80,shL=55,elL=-45); pose.update(A)
x,y=P[:,0],P[:,1]; ax=np.abs(x)
arm=ss(.158,.185,ax)*(y<1.47)*(y>.6)
leg=(1-arm)*(ax<.2)
Q=P.copy()
for side,sg in (('L',1),('R',-1)):
    m=(np.sign(x)==sg)
    # legs: ankle, knee, hip (child first)
    lw=leg*m
    hip=np.array([.09*sg,.90,-.02]); kn=np.array([.085*sg,.50,-.01]); an=np.array([.08*sg,.085,-.03])
    Q=np.where(lw[:,None]>0, rot(Q,an,pose['ankle'+side],lw*ss(.13,.06,y)), Q)
    Q=np.where(lw[:,None]>0, rot(Q,kn,pose['knee'+side],lw*ss(.56,.44,y)), Q)
    Q=np.where(lw[:,None]>0, rot(Q,hip,pose['hip'+side],lw*ss(1.0,.84,y)), Q)
    if pose['hab'+side]: Q=np.where(lw[:,None]>0, rotz(Q,hip,sg*pose['hab'+side],lw*ss(1.0,.84,y)), Q)
    aw=arm*m
    sh=np.array([.18*sg,1.40,-.04]); el=np.array([.225*sg,1.11,-.04])
    Q=np.where(aw[:,None]>0, rot(Q,el,pose['el'+side],aw*ss(1.17,1.05,y)), Q)
    Q=np.where(aw[:,None]>0, rot(Q,sh,pose['sh'+side],aw*ss(1.46,1.30,y)), Q)
    if pose['ab'+side]: Q=np.where(aw[:,None]>0, rotz(Q,sh,sg*pose['ab'+side],aw*ss(1.46,1.30,y)), Q)
Q=rot(Q,np.array([0,.90,-.02]),pose['lean'],1.0)
if pose['roll']: Q=rotz(Q,np.array([0,.90,-.02]),pose['roll'],1.0)
if pose['ground']:
    Q[:,1]-=Q[:,1].min(); c=(Q.min(0)+Q.max(0))/2; Q[:,0]-=c[0]; Q[:,2]-=c[2]
open('posed.bin','wb').write(b[:o]+Q.astype('<f4').tobytes()+rest)
print('ok',Q.min(0).round(2),Q.max(0).round(2))
