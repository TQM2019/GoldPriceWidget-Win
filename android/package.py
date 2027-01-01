from resources import *
from page import page
from pathlib import Path
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
from io import BytesIO
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization as ser
from cryptography.hazmat.primitives.asymmetric import padding,rsa
import datetime,os,sys
path=Path(sys.argv[1])
keyfile=Path('signing.pem')
if not keyfile.exists():
 with open(os.open(keyfile,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'wb') as f:
  f.write(rsa.generate_private_key(public_exponent=65537,key_size=2048).private_bytes(ser.Encoding.PEM,ser.PrivateFormat.PKCS8,ser.NoEncryption()))
key=ser.load_pem_private_key(keyfile.read_bytes(),None)
cn=x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,'GoldBoard Android Local')])
cert=x509.CertificateBuilder().subject_name(cn).issuer_name(cn).public_key(key.public_key()).serial_number(1).not_valid_before(datetime.datetime(2025,1,1)).not_valid_after(datetime.datetime(2060,1,1)).sign(key,hashes.SHA256()).public_bytes(ser.Encoding.DER)
pub=key.public_key().public_bytes(ser.Encoding.DER,ser.PublicFormat.SubjectPublicKeyInfo)
buf=BytesIO()
with ZipFile(buf,'w') as z:
 for name,data in [('AndroidManifest.xml',manifest),('resources.arsc',arsc()),('classes.dex',build()),('res/xml/info.xml',info),('res/layout/widget.xml',layout),('res/drawable/icon.png',Path('icon.png').read_bytes()),('assets/index.html',page.encode()),('assets/NOTICE.txt',Path('NOTICE.txt').read_bytes())]:
  zi=ZipInfo(name,(2027,1,1,0,0,0))
  if name=='resources.arsc':
   size=-(buf.tell()+30+len(name))%4
   if size:zi.extra=H(0xcafe,size)+bytes(size)
  else:zi.compress_type=ZIP_DEFLATED
  z.writestr(zi,data)
raw=buf.getvalue()
e=raw[-22:];offset=int.from_bytes(e[16:20],'little')
a,b=raw[:offset],raw[offset:-22]
def seq(x):return I(len(x))+x
def sha(x):return hashlib.sha256(x).digest()
def Q(n):return struct.pack('<Q',n)
chunks=[s[i:i+1048576] for s in (a,b,e) for i in range(0,len(s),1048576)]
digest=sha(b'\x5a'+I(len(chunks))+b''.join(sha(b'\xa5'+seq(ch)) for ch in chunks))
alg=I(0x0103)
signed=seq(seq(alg+seq(digest)))+seq(seq(cert))+seq(b'')
sig=key.sign(signed,padding.PKCS1v15(),hashes.SHA256())
signer=seq(signed)+seq(seq(alg+seq(sig)))+seq(pub)
pair=I(0x7109871a)+seq(seq(signer))
size=Q(len(pair)+32)
block=size+Q(len(pair))+pair+size+b'APK Sig Block 42'
path.write_bytes(a+block+b+e[:16]+I(offset+len(block))+e[20:])
print(path,path.stat().st_size,sha(path.read_bytes()).hex())
