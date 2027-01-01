from dex import *
from app import pkg
import json
attrs=json.load(open('attrs.json'))
def chunk(t,h,b=b''):return H(t,8+len(h))+I(8+len(h)+len(b))+h+b
def pool(ss):
 b=b'';offset=[]
 for s in ss:
  offset.append(len(b));x=s.encode('utf-16le');b+=H(len(x)//2)+x+H(0)
 return chunk(1,I(len(ss),0,0,28+4*len(ss),0),I(*offset)+b+pad(b))
def value(t,v):return H(8,t<<8)+I(v)
def arsc():
 types=['drawable','layout','id','xml']
 names=['icon','widget','title','quote','refresh','info']
 paths=['res/drawable/icon.png','res/layout/widget.xml','res/xml/info.xml']
 ts=pool(types);ks=pool(names)
 body=ts+ks
 for i,entries in enumerate([[(0,3,0)],[(1,3,1)],[(j,18,0) for j in [2,3,4]],[(5,3,2)]],1):
  n=len(entries)
  body+=chunk(0x202,I(i,n),I(*([0]*n)))
  config=I(64)+bytes(60)
  body+=chunk(0x201,I(i,n,84+4*n)+config,I(*(16*j for j in range(n)))+b''.join(H(8,0)+I(k)+value(t,v) for k,t,v in entries))
 package=chunk(512,I(127)+pkg.encode('utf-16le').ljust(256,b'\0')+I(288,4,288+len(ts),6,0),body)
 return chunk(2,I(1),pool(paths)+package)
def xml(root):
 ss=sorted(attrs,key=attrs.get)
 def s(x):
  if x not in ss:ss.append(x)
  return ss.index(x)
 def node(t,b):return chunk(t,I(1,-1),b)
 ns=I(s('android'),s('http://schemas.android.com/apk/res/android'))
 def encode(tag,props={},*children):
  ident=I(-1,s(tag));a=b''
  for k,v in sorted(props.items(),key=lambda e:attrs.get(e[0],0)):
   t,x=v if isinstance(v,tuple) else (3,s(v)) if isinstance(v,str) else (18,-int(v)) if type(v)==bool else (16,v)
   a+=I(-1 if k=='package' else s('http://schemas.android.com/apk/res/android'),s(k),x if t==3 else -1)+value(t,x)
  return node(258,ident+H(20,20,len(props),0,0,0)+a)+b''.join(encode(*c) for c in children)+node(259,ident)
 b=node(256,ns)+encode(*root)+node(257,ns)
 return chunk(3,b'',pool(ss)+chunk(384,b'',I(*sorted(attrs.values())))+b)
def ref(x):return (1,x)
manifest=xml(('manifest',dict(package=pkg,versionCode=2,versionName='1.1.0'),
 ('uses-sdk',dict(minSdkVersion=26,targetSdkVersion=34)),
 ('uses-permission',dict(name='android.permission.INTERNET')),
 ('application',dict(label='金价看板',theme=ref(0x0103022e),icon=ref(0x7f010000),allowBackup=False,usesCleartextTraffic=False),
 ('activity',dict(name='.Board',exported=True),('intent-filter',{},('action',dict(name='android.intent.action.MAIN')),('category',dict(name='android.intent.category.LAUNCHER')))),
 ('receiver',dict(name='.GoldWidget',label='金价看板 · 国内金',exported=False),('intent-filter',{},('action',dict(name='android.appwidget.action.APPWIDGET_UPDATE'))),('meta-data',dict(name='android.appwidget.provider',resource=ref(0x7f040000)))))))
def dp(x):return (5,x*256+1)
info=xml(('appwidget-provider',dict(minWidth=dp(160),minHeight=dp(110),targetCellWidth=3,targetCellHeight=2,initialLayout=ref(0x7f020000),updatePeriodMillis=1800000,resizeMode=3,widgetCategory=1)))
def line(i,t,size,color):
 return ('TextView',dict(id=ref(0x7f030000+i),layout_width=-1,layout_height=-2,gravity=17,text=t,textSize=(5,size*256+2),textColor=(28,color),padding=dp(2),maxLines=2 if i==1 else 1))
layout=xml(('LinearLayout',dict(layout_width=-1,layout_height=-1,background=(28,0xff151b26),gravity=17,orientation=1,padding=dp(4)),
 line(0,'国内金  ·  Au99.99  元/克',12,0xffe0e6ed),line(1,'加载中…',19,0xffffd38a),line(2,'↻  刷新行情',13,0xffa7c9f8)))
