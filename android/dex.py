import struct,hashlib,zlib
def H(*x):return struct.pack('<'+'H'*len(x),*(i&65535 for i in x))
def I(*x):return struct.pack('<'+'I'*len(x),*(i&0xffffffff for i in x))
def u(i):return bytes([i]) if i<128 else bytes([128+i%128])+u(i>>7)
def pad(x):return bytes(-len(x)%4)
S=set();T=set();P=set();M=set();F=set();C={};B={}
def st(s):S.add(s);return s
def ty(s):T.add(st(s));return s
def field(c,n,t):
 f=ty(c),st(n),ty(t);F.add(f);return f
def short(p):return ''.join('L' if t.startswith(('L','[')) else t for t in p)
def method(c,n,r,*a):
 p=tuple(map(ty,(r,*a)));P.add(p);st(short(p))
 m=ty(c),st(n),p;M.add(m);return m
def cls(c,b):
 C[ty(c)]=ty(b)
 start(c,'<init>','V')
 call(b,'<init>','V',[],[15],mode='d');ret()
def start(c,n,r,*args,static=False):
 global code,labels,tries
 code=[];labels={};tries=[]
 B[method(c,n,r,*args)]=(code,labels,tries,static)
def emit(*x):code.extend(x)
def label(s):labels[s]=len(code)
def branch(s,x=0,y=0,op=0x29):
 i=len(code);l=labels;emit(op+x*256+y*4096,lambda:l[s]-i)
def zero(x,s):branch(s,x,op=0x38)
def nz(x,s):branch(s,x,op=0x39)
def catch(a,b,c):tries.append((a,b,c))
def val(x,k):emit(0x14+x*256,k,k>>16)
def string(x,s):st(s);emit(0x1a+x*256,lambda:si[s])
def typ(op,x,c):ty(c);emit(op+x*256,lambda:ti[c])
def new(x,c):typ(0x22,x,c)
def fld(op,x,y,f):emit(op+256*x+4096*y,lambda:fi[f])
def call(c,n,r,a,v,d=None,mode='v'):
 assert len(v)==len(a)+(mode!='s')+sum(t in ('D','J') for t in a) and len(v)<=5 and all(0<=x<16 for x in v),(c,n,v)
 m=method(c,n,r,*a);op=dict(v=110,s=113,d=112,b=111,i=114)[mode]
 emit(op+len(v)*4096+(v[4]*256 if len(v)==5 else 0),lambda:mi[m],sum(x<<(4*j) for j,x in enumerate(v[:4])))
 if d!=None:emit((12 if r[0] in 'L[' else 11 if r in ('D','J') else 10)+d*256)
def init(x,c,a=[],v=[]):new(x,c);call(c,'<init>','V',a,[x]+v,mode='d')
def ret(x=None):emit(14 if x==None else 17+x*256)
def build():
 global si,ti,mi,fi
 idx=lambda a:{v:i for i,v in enumerate(a)}
 si=idx(sorted(S));ti=idx(sorted(T));pi=idx(sorted(P));fi=idx(sorted(F));mi=idx(sorted(M))
 assert list(mi)==sorted(M,key=lambda m:(ti[m[0]],si[m[1]],pi[m[2]]))
 off=112;maps=[(0,1,0)];head=b''
 for j,(table,size) in enumerate(zip([si,ti,pi,fi,mi,C],[4,4,12,8,8,32]),1):
  head+=I(len(table),off if table else 0)
  if table:maps.append((j,len(table),off))
  off+=len(table)*size
 data=bytearray()
 def put(x,align=False):
  if align:data.extend(pad(data))
  o=off+len(data);data.extend(x);return o
 def group(id,items,fn,align=False):
  a={k:put(fn(k),align) for k in items}
  if a:maps.append((id,len(a),min(a.values())))
  return a
 so=group(0x2002,si,lambda s:u(len(s))+s.encode()+b'\0')
 tl=group(0x1001,sorted(set(p[1:] for p in P if len(p)>1)),lambda a:I(len(a))+H(*(ti[t] for t in a)),True)
 def body(m):
  code,l,tr,static=B[m];n=len(m[2])-static
  x=H(16,n,5,len(tr))+I(0,len(code))+H(*(v() if callable(v) else v for v in code))
  if tr:
   handlers=u(len(tr));x+=pad(x)
   for a,b,c in tr:
    x+=I(l[a])+H(l[b]-l[a],len(handlers));handlers+=b'\0'+u(l[c])
   x+=handlers
  return x
 co=group(0x2001,B,body,True)
 def cd(c):
  fs=[f for f in fi if f[0]==c];ms=[m for m in mi if m[0]==c and m in B]
  ds=[m for m in ms if m[1]=='<init>' or B[m][3]];vs=[m for m in ms if m not in ds]
  x=b'\0'+u(len(fs))+u(len(ds))+u(len(vs))
  for g in [fs,ds,vs]:
   prev=0
   for m in g:
    k=fi[m] if g is fs else mi[m];x+=u(k-prev);prev=k
    x+=u(1) if g is fs else u(65537 if m[1]=='<init>' else 9 if B[m][3] else 1)+u(co[m])
  return x
 for c in C:st(c)
 cs=group(0x2000,sorted(C),cd)
 mo=put(b'',True);maps.append((4096,1,mo));put(I(len(maps))+b''.join(I(*a) for a in maps))
 buf=I(off+len(data),112,0x12345678,0,0,mo)+head+I(len(data),off)
 buf+=I(*so.values())+I(*(si[t] for t in ti))
 for p in pi:buf+=I(si[short(p)],ti[p[0]],tl.get(p[1:],0))
 for c,n,t in fi:buf+=H(ti[c],ti[t])+I(si[n])
 for c,n,p in mi:buf+=H(ti[c],pi[p])+I(si[n])
 for c in cs:buf+=I(ti[c],1,ti[C[c]],0,-1,0,cs[c],0)
 assert len(buf)+32==off
 buf+=data;buf=hashlib.sha1(buf).digest()+buf
 return b'dex\n035\0'+I(zlib.adler32(buf))+buf
