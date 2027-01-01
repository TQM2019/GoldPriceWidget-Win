import hashlib,struct,zlib,sys,zipfile
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding
def num(x,i=0,n=4):return int.from_bytes(x[i:i+n],'little')
def pop(x):
 n=num(x);assert n<=len(x)-4
 return x[4:n+4],x[n+4:]
def one(x):
 a,b=pop(x);assert not b;return a
def sha(x):return hashlib.sha256(x).digest()
def size(n):return struct.pack('<I',n)
path=sys.argv[1];raw=Path(path).read_bytes()
end=raw[-22:];cd=num(end,16);assert raw[cd-16:cd]==b'APK Sig Block 42'
start=cd-num(raw,cd-24,8)-8
assert num(raw,start,8)==cd-start-8 and num(raw,start+8,8)==cd-start-40
assert num(raw,start+16)==0x7109871a
signer=one(one(raw[start+20:cd-24]))
signed,tail=pop(signer);sigs,pub=pop(tail)
dg,other=pop(signed);cert,extra=pop(other);assert one(extra)==b''
assert num(one(sigs))==num(one(dg))==259
key=x509.load_der_x509_certificate(one(cert)).public_key()
assert one(pub)==key.public_bytes(__import__('cryptography.hazmat.primitives.serialization',fromlist=['Encoding']).Encoding.DER,__import__('cryptography.hazmat.primitives.serialization',fromlist=['PublicFormat']).PublicFormat.SubjectPublicKeyInfo)
key.verify(one(one(sigs)[4:]),signed,padding.PKCS1v15(),hashes.SHA256())
parts=[raw[:start],raw[cd:-22],end[:16]+size(start)+end[20:]]
assert max(map(len,parts))<1048576
assert one(one(dg)[4:])==sha(b'\x5a'+size(3)+b''.join(sha(b'\xa5'+size(len(x))+x) for x in parts))
z=zipfile.ZipFile(path);assert z.testzip()==None
a=z.getinfo('resources.arsc');assert not a.compress_type and (a.header_offset+30+len(a.filename)+len(a.extra))%4==0
def chunks(x):
 assert num(x,4)==len(x);i=num(x,2,2)
 while i<len(x):
  n=num(x,i+4);assert n>=8 and n%4==0 and i+n<=len(x)
  yield x[i:i+n];i+=n
for f in ['AndroidManifest.xml','res/layout/widget.xml','res/xml/info.xml']:
 nodes=list(chunks(z.read(f)));pool=nodes[0]
 def get(i):
  pos=num(pool,20)+num(pool,28+4*i)
  return pool[pos+2:pos+2+num(pool,pos,2)*2].decode('utf-16le')
 stack=[];tags=[]
 for x in nodes:
  if num(x,0,2)==258:
   tag=get(num(x,20));stack.append(tag);tags.append(tag)
   assert len(x)==36+20*num(x,28,2)
  if num(x,0,2)==259:assert stack.pop()==get(num(x,20))
 assert not stack
 print(f,tags)
p=list(chunks(z.read('resources.arsc')))[1];assert num(p,8)==127
assert [num(x,8) for x in chunks(p) if num(x,0,2)==513]==[1,2,3,4]
d=z.read('classes.dex')
assert num(d,32)==len(d) and zlib.adler32(d[12:])==num(d,8) and hashlib.sha1(d[32:]).digest()==d[12:32]
assert num(d,96)==4
off=num(d,52);sections=[struct.unpack_from('<III',d,off+4+12*i) for i in range(num(d,off))]
assert [x[2] for x in sections]==sorted(set(x[2] for x in sections))
def uleb(i):
 n=0;s=0
 while True:
  v=d[i];n|=(v&127)<<s;i+=1
  if v<128:return n,i
  s+=7
strings=[]
for i in range(num(d,56)):
 length,pos=uleb(num(d,num(d,60)+4*i));s=d[pos:d.index(0,pos)].decode()
 assert len(s)==length;strings.append(s)
assert strings==sorted(set(strings))
for i in range(4):
 pos=num(d,num(d,100)+32*i+24)
 counts=[]
 for j in range(4):
  count,pos=uleb(pos);counts.append(count)
 for j in range(sum(counts[:2])*2):_,pos=uleb(pos)
 for j in range(sum(counts[2:])):
  _,pos=uleb(pos);_,pos=uleb(pos);c,pos=uleb(pos)
  assert c%4==0
  ins=struct.unpack_from('<%dH'%num(d,c+12),d,c+16)
  k=0;targets=set();starts=set()
  while k<len(ins):
   starts.add(k);op=ins[k]&255
   if op in (41,56,57,61):targets.add(k+((ins[k+1]+32768)%65536-32768))
   if op in (110,111,112,113,114):assert ins[k+1]<num(d,88)
   k+=1 if op in (10,11,12,14,15,17) else 3 if op in (20,110,111,112,113,114) else 2
  assert k==len(ins) and targets<=starts
print('PASS APK v2 signature, content digests, ZIP CRC, resource alignment, XML, DEX integrity and branches')
