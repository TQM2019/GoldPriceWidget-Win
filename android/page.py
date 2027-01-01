from pathlib import Path
from base64 import b64encode
def read(s):return Path(s).read_text()
js=read('assets/portfolio.js')+'\n'+read('assets/app.js').split('function testMetal')[0]+'\nsetup();'
js=js.replace("const send=(op,msg='')=>chrome.webview.postMessage(op+'|'+msg);",read('mobile.js')).replace("chrome.webview.addEventListener('message',e=>{","const deliver=message=>{").replace('JSON.parse(e.data)','message').replace(' render();\n});\nfunction health',' render();\n};\nfunction health')
page=read('assets/index.html').replace('<title>','<meta name="viewport" content="width=device-width,initial-scale=1"><title>').replace("img-src data:","img-src data:; connect-src 'self'").replace('</style>',read('mobile.css')+'</style>').replace('/*LOGO*/',b64encode(Path('assets/logo.svg').read_bytes()).decode()).replace('/*APP*/',js)
page=page.replace('保持程序运行或隐藏到托盘即可监测。','仅在看板位于前台时监测，桌面组件不触发提醒。').replace('通知受 Windows 系统设置影响。','').replace('金价看板 · 2.1.2','金价看板 · Android 1.1  /  基于 Windows 2.1.2').replace('自动刷新<select','前台刷新<select').replace('立即刷新 (F5)','立即刷新').replace('偏好设置</h2>','偏好设置</h2><div class="card"><h3>桌面小组件</h3><a href="/pin" style="display:block;margin-top:12px;background:var(--gold);color:var(--bg);padding:12px;border-radius:12px;text-decoration:none;text-align:center;font-weight:600">添加到桌面</a><p class="note" id="widgetStatusText" role="status">点击后检查系统是否识别组件，并向桌面申请添加。</p><p class="note">若没有弹窗，请在桌面双指捏合 → 添加小部件 → 搜索 → 安卓小部件，找到「金价看板」。</p></div><p class="note">国内金报价时间为北京时间，点组件下方可手动刷新。持仓仅保存在本机。</p>')
if __name__=='__main__':
 Path('mobile.html').write_text(page);Path('full.js').write_text(js)
