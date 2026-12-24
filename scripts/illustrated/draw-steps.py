"""python3 scripts/illustrated/draw-steps.py NAME OUTDIR : the other step and the mid-step, made only from the one whole authored drawing of each depth walk.
The legs are mirrored under his own body along the least visible seam, and he is made as tall as when he stands facing
you (56) or away (72), so he does not grow as he sets off. Writes OUTDIR/<name>-<tile>.png
Run it on the sheet from before 24 December 2026 (git): run on its own result it only softens 80 and 96 again."""
import sys,cv2,numpy as np
T=320
def sheet(name):
    p=f'public/dogs/motion/{name}-motion.webp'
    s=cv2.imread(p,-1).astype(np.float32)/255;s[...,:3]*=s[...,3:];return lambda i:s[i//12*T:(i//12+1)*T,i%12*T:(i%12+1)*T].copy()
def shift(a,dx,dy=0):return cv2.warpAffine(a,np.float32([[1,0,dx],[0,1,dy]]),(T,T))
def seam(cost,lo,hi):
    """one row per column, moving at most 2 rows at a time, through the smallest difference"""
    c=cost[lo:hi].copy();back=np.zeros_like(c,int);n=len(c)
    for x in range(1,T):
        p=np.pad(c[:,x-1],2,constant_values=1e9);w=np.stack([p[k:k+n]+abs(k-2)*.02 for k in range(5)]);k=w.argmin(0);back[:,x]=np.arange(n)+k-2;c[:,x]+=w[k,np.arange(n)]
    y=int(c[:,-1].argmin());total=c[y,-1];o=[]
    for x in range(T-1,-1,-1):o.append(y);y=back[y,x]
    return np.array(o[::-1])+lo,total
def under(body,legs,lo,hi):
    d=cv2.GaussianBlur(np.abs(body-legs).mean(2),(0,0),1.5);y,c=seam(d*d*100+d,lo,hi)
    k=np.clip((np.arange(T)[:,None]-y[None])/5+.5,0,1)[...,None].astype(np.float32);return body*(1-k)+legs*k,c,y
# found by eye: a scrap of the lifted leg left between the planted ones (half width, from this row down), and a wider stance
CLEAR={('mali',80):(9,.725,.86),('hachiku',80):(8,.615,.80),('hachiku',96):(11,.56,.80)}
WIDE={('expo',96):4}
def make(a,key,lo=.42,hi=.74):
    ys,xs=np.where(a[...,3]>.3);lo,hi=[int(ys.min()+(ys.max()-ys.min())*v) for v in(lo,hi)]
    best=min((under(a,shift(a[:,::-1],dx),lo,hi)[1],dx) for dx in range(-70,71,2));dx=best[1]
    m=shift(a[:,::-1],dx);other,c,y=under(a,m,lo,hi)
    if key in WIDE:dx=WIDE[key];m=shift(a[:,::-1],dx)
    axis=(T-1+dx)/2;foot=np.where(a[ys.max()-4,:,3]>.3)[0].mean();left=foot<axis
    k=np.clip((np.arange(T)-axis)/2+.5,0,1)[None,:,None].astype(np.float32);both=a*(1-k)+m*k if left else m*(1-k)+a*k
    if key in CLEAR:
        w,top,end=CLEAR[key];x=np.abs(np.arange(T)-axis)[None];y=np.arange(T)[:,None];gone=(np.clip((w-x)/1.5+.5,0,1)*np.clip((y-top*T+(x/w)**2*-6)/2+.5,0,1)*(y<end*T)).astype(np.float32)
        rim=cv2.GaussianBlur(cv2.dilate(gone,np.ones((4,4))),(0,0),.7)[...,None]*.75;both[...,:3]=both[...,:3]*(1-rim)+both[...,3:]*np.float32([.24,.36,.52])*rim;both*=1-gone[...,None]   # and the new edge gets his outline
    # paw of the lifted leg may poke across the middle: keep only what hangs together with a planted foot or the body
    n,l,st,_=cv2.connectedComponentsWithStats((both[...,3]>.25).astype(np.uint8));big=1+st[1:,4].argmax();both*=cv2.dilate((l==big).astype(np.uint8),np.ones((3,3)))[...,None]
    mid,c2,_=under(a,both,lo,hi);return other,mid,(dx,round(float(c),2),round(float(c2),2))
def tall(a):y=np.where(a[...,3]>.3)[0];return y.min(),y.max()
def fit(t,model):
    (a,b),(c,d)=tall(t),tall(model);s=(d-c)/(b-a);x=np.where(t[...,3]>.3)[1];mid=(x.min()+x.max())/2
    return cv2.warpAffine(t,np.float32([[s,0,mid-s*mid],[0,s,b-s*b]]),(T,T),flags=cv2.INTER_AREA if s<1 else cv2.INTER_LINEAR)
def save(n,i,t):
    o=t.copy();o[...,:3]/=np.maximum(o[...,3:],.004);cv2.imwrite(f'{sys.argv[2]}/{n}-{i}.png',(o*255).clip(0,255).round().astype(np.uint8))
if __name__=='__main__':
    name=sys.argv[1];g=sheet(name)
    for l,m1,r,m2,stand in((80,84,88,92,56),(96,100,104,108,72)):
        other,mid,_=make(g(l),(name,l))
        for i,t in((l,g(l)),(m1,mid),(r,other),(m2,mid)):save(name,i,fit(t,g(stand)))
