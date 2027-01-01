let nextPoll;
function send(op,msg){
 if(op==='interval'){
  clearTimeout(nextPoll);
  if(+msg && !document.hidden)nextPoll=setTimeout(()=>refresh(false),+msg*1000);
 }else if(op==='get'){
  const ctrl=new AbortController(), timeout=setTimeout(()=>ctrl.abort(),14000);
  fetch('/'+msg,{cache:'no-store',signal:ctrl.signal}).then(r=>r.text()).then(
    body=>deliver({kind:'data',key:msg,text:body}),
    ()=>deliver({kind:'error',key:msg})
  ).finally(()=>clearTimeout(timeout));
 }
}
document.addEventListener('visibilitychange',()=>{
 clearTimeout(nextPoll);
 if(!document.hidden && prefs.interval)refresh(false);
});
document.addEventListener('touchmove',e=>{
 const plot=$('plot');
 if(plot.contains(e.target)&&plot.onmousemove)plot.onmousemove(e.touches[0]);
},{passive:true});
function widgetStatus(code){
 const labels=['','系统已识别组件，已发出添加请求。请在桌面弹窗中确认。','系统未识别金价看板组件。请重启手机后再试。','系统已识别组件，桌面未接受直接添加请求。请按下方路径手动添加。','系统调用失败，请尝试下方手动添加方式。'];
 document.getElementById('widgetStatusText').textContent=labels[code];
}
