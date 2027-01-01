'use strict';
const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s));
const send=(op,msg='')=>chrome.webview.postMessage(op+'|'+msg);
const paths={
 refresh:'M20 10a8 8 0 1 0-1.3 7 M20 4v6h-6',pin:'M8 3h8l-1 7 4 4v1H5v-1l4-4zM12 15v7',
 mini:'M2 4h20v16H2z M12 11h7v6h-7z',tray:'M3 16v4h18v-4 M12 3v12m-5-5 5 5 5-5',
 min:'M4 12h16',max:'M5 5h14v14H5z',close:'M5 5l14 14M5 19 19 5',
 market:'M3 4v16h18M6 14l5-5 4 3 6-8',calc:'M5 2h14v20H5z M8 6h8M8 11h1m3 0h1m3 0h.1M8 15h1m3 0h1m3 0h.1M8 18h1m3 0h1m3 0h.1',
 alerts:'M5 11a7 7 0 1 1 14 0v3l2 3H3l2-3zM10 20q2 3 4 0M12 2v2',
 settings:'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h9m4 0h3 M11 4h4v4h-4zM6 10h4v4H6zM13 16h4v4h-4z'
};
function icon(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
const symbols={
 JO_71:['国内黄金','上海金交所 · Au99.99','元/克',2],
 JO_92233:['国际黄金','国际现货黄金 · XAU','美元/盎司',2],
 JO_9753:['黄金 T+D','上海金交所 · Au(T+D)','元/克',2],
 JO_92232:['现货白银','国际现货白银 · XAG','美元/盎司',3],
 JO_92229:['现货铂金','国际现货铂金 · XPT','美元/盎司',2]
};
symbols.ICBC=['工行积存金','工行积存金 · 买入价','元/克',2];
symbols.CZB=['浙商积存金','浙商积存金 · 买入价','元/克',2];
symbols.JO_76=['国内白银','上海金交所 · Ag99.99','元/克',3];
symbols.JO_74=['国内铂金','上海金交所 · Pt99.95','元/克',2];
const metals=[
 {local:'JO_71',spot:'JO_92233',code:'Au99.99',name:'金',alert:'CNY',setting:'convert'},
 {local:'JO_76',spot:'JO_92232',code:'Ag99.99',name:'白银',alert:'XAG_CNY',setting:'silverCny'},
 {local:'JO_74',spot:'JO_92229',code:'Pt99.95',name:'铂金',alert:'XPT_CNY',setting:'platinumCny'}
];
const bySpot=Object.fromEntries(metals.map(m=>[m.spot,m]));
const byAlert=Object.fromEntries(metals.map(m=>[m.alert,m.spot]));
const groupFor=k=>metals.find(m=>m.spot===k||m.local===k)||metals[0];
const topTab=k=>k==='JO_76'?'JO_92232':k==='JO_74'?'JO_92229':k;
// Normalize the feed once at ingestion, including candlesticks and intraday samples.
const quoteScale=k=>k==='JO_76'?0.001:1;
const keys=Object.keys(symbols),periods=['分时','五日','1月','3月','1年'],OZ=31.1034768;
const save=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data))}catch(e){notice('本地存储空间不足')}};
function load(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
const prefs=Object.assign({id:keys[0],period:0,interval:60,theme:0,colors:0,pinned:true,convert:0,mini:false,candles:false,chime:false},load('prefs211',load('prefs21',load('prefs',{}))));
const state={quotes:load('quotes21',load('quotes',{})),fx:load('fx',null),rules:load('rules211',load('rules21',load('rules',[]))),last:load('last',0),online:false};
let id=prefs.id,p=prefs.period,page='market',points=[],pending=new Set(),failure=new Set(),toastTimer;
const store=()=>save('prefs211',prefs);
function notice(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500)}
const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const signed=(n,d=2)=>(n>0?'+':'')+fmt(n,d),color=x=>!x?'':(x>0)!==!!prefs.colors?'red':'green';
const cn=t=>new Date(+t+28800000).toISOString().replace('T',' ').slice(0,19);
const clock=t=>t?cn(t).slice(5):'—';
const text=(k,v)=>$(k).textContent=v;
const metric=(name,v)=>'<div class="metric"><span class="mut">'+name+'</span><b>'+v+'</b></div>';
const positive=x=>Number.isFinite(x)&&x>0;
const ratio=()=>state.fx?.rate/OZ;
const converted=()=>!!bySpot[id]&&prefs[bySpot[id].setting]===1;
const factor=()=>converted()?ratio():1;
const unit=()=>converted()?'元/克':symbols[id][2];
const digits=()=>symbols[id][3];
const validTime=x=>Number.isFinite(x)&&x>1000000000000&&x<Date.now()+600000;
function request(k){
 if(pending.has(k))return;
 pending.add(k);failure.delete(k);send('get',k);
}
function schedule(){send('interval',prefs.interval)}
function refresh(force=true){
 if(pending.has('prices')){if(force)notice('正在更新行情');return}
 send('interval',0);request('prices');bankKeys.forEach(k=>request('spot-'+k));
 if(force||failure.has('fx')||!state.fx||Date.now()-state.fx.at>1800000)request('fx');
 historyFetch(force);health();
}
function historyFetch(force){
 for(const kind of bank(id)?(p===0?['day']:['day','long']):p===1?['day','five']:p>1?['long']:['day']){
  const k=kind+'-'+id,cache=load(k,null);
  if(!cache||Date.now()-cache.at>(kind==='day'?55000:1800000)||force)request(k);
 }
}
function parseFeed(raw){
 const body=raw.trim().replace(/^var\s+\w+\s*=\s*/,'').replace(/;\s*$/,'');
 return JSON.parse(body);
}
function decodeSeries(k,data){
 const kind=k.split('-')[0];
 if(bank(k.split('-')[1]))return bankRows(kind,data);
 const list=kind==='long'?data.data[0].slice(-380):kind==='five'?data.flat():data.data;
 const rows=list.filter(x=>validTime(x.date)&&positive(kind==='long'?x.close:x.price)).map(x=>kind==='long'?[x.date,x.close,x.open,x.high,x.low]:[x.date,x.price]);
 if(!rows.length)throw Error('empty');
 const scale=quoteScale(k.split('-')[1]);
 return scale===1?rows:rows.map(([t,...prices])=>[t,...prices.map(v=>Number.isFinite(v)?v*scale:null)]);
}
function receive(k,raw){
 const d=parseFeed(raw);
 if(k.startsWith('spot-'))return receiveBank(k,d);
 if(k==='prices'){
  const updates={};
  for(const key of keys){
   if(bank(key))continue;
   const q=d[key];
   if(!q||q.code!==key||q.unit!==(key==='JO_76'?'元/千克':symbols[key][2])||!positive(q.q63)||!validTime(q.time)||q.time<(state.quotes[key]?.time||0))continue;
   const amount=v=>Number.isFinite(v)?v*quoteScale(key):null;
   updates[key]={time:q.time,price:amount(q.q63),prev:amount(q.q2),open:amount(q.q1),high:amount(q.q3),low:amount(q.q4),change:amount(q.q70),pct:q.q80};
  }
  if(!Object.keys(updates).length)throw Error('missing');
  Object.assign(state.quotes,updates);state.online=true;state.latest=updates;state.last=Date.now();
  save('quotes21',state.quotes);save('last',state.last);checkAlerts(updates);
 }else if(k==='fx'){
  const rate=d.rates?.CNY;if(!positive(rate)||d.base!=='USD'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date))throw Error('fx');
  state.fx={rate,date:d.date,at:Date.now()};save('fx',state.fx);
  if(!pending.has('prices')&&state.online)checkAlerts(state.latest);
 }else save(k,{at:Date.now(),rows:decodeSeries(k,d)});
}
chrome.webview.addEventListener('message',e=>{
 const {kind,text:body,key:k}=JSON.parse(e.data);
 if(kind==='mini')return toggleMini();
 if(kind==='poll')return refresh(false);
 if(kind==='refresh')return refresh();
 if(kind==='notice')return notice(body);
 if(!pending.has(k))return;
 pending.delete(k);
 try{if(kind==='error')throw Error('offline');receive(k,body)}
 catch{failure.add(k);if(k==='prices')state.online=false;if(k.startsWith('spot-'))bankLive.delete(k.split('-')[1])}
 if(k==='prices')schedule();
 render();
});
function health(){
 const q=state.quotes[id],loading=pending.has(bank(id)?'spot-'+id:'prices');
 const cached=!live(id)||(converted()&&failure.has('fx'));
 const delayed=q&&Date.now()-q.time>300000;
 const label=loading?'刷新中':cached?(q?'缓存行情':'连接失败'):delayed?'最近报价':'已更新';
 $('health').innerHTML='<i class="dot" style="color:'+(loading?'var(--gold)':cached?'#f39967':delayed?'var(--mut)':'#40c9a1')+'"></i>'+label;
 $('health').title='最近成功获取行情 '+clock(state.last);
 text('mName',symbols[id][0]+' · '+unit()+'  '+(cached?label:q?(delayed?'旧 ':'')+clock(q.time).slice(6,11):label));
}
function metalCompare(m){
 const domestic=state.quotes[m.local],world=state.quotes[m.spot],est=world?.price*ratio();
 const dp=symbols[m.spot][3],metal=m.name;
 const cards=[
  [m.local,'国内 '+m.code,domestic?.price,'¥','元/克',false],
  [m.spot,'国际现货'+metal,world?.price,'$','美元/盎司',false],
  [m.spot,'国际'+metal+'折算',est,'¥','元/克',true]
 ];
 $('compare').innerHTML=cards.map(([key,name,value,currency,u,fx])=>{
  const q=state.quotes[key],selected=id===key&&converted()===fx;
  const cached=!live(key)||(fx&&failure.has('fx'));
  const info=!positive(value)?'待更新':cached?'缓存':fx?'折算':!fresh(q)?clock(q.time).slice(6,11):null;
  const detail=info||signed(q.pct)+'%';
  return '<button class="card'+(selected?' picked':'')+'" data-jump="'+key+'" data-fx="'+Number(fx)+'" title="'+name+' · '+u+' · '+clock(q?.time)+'"><span>'+name+'</span><div class="between"><strong>'+currency+fmt(value,dp)+'</strong></div><div class="compareUnit"><span>'+u+'</span><span class="'+(info?'':color(q.pct))+'">'+(info==='折算'?'':detail)+'</span></div></button>';
 }).join('');
 const partial=!live(m.local)||!live(m.spot)||failure.has('fx');
 text('spread',metal+'价差  '+signed(domestic?.price-est,dp)+' 元/克'+(partial&&domestic&&est?' · 含缓存':''));
 $('spread').title='国内 '+m.code+' '+clock(domestic?.time)+' 减国际'+metal+'折算价 '+clock(world?.time)+'（北京时间）';
 text('rate','美元兑人民币  '+fmt(state.fx?.rate,4)+' · '+(state.fx?state.fx.date.slice(5):'待更新')+(failure.has('fx')?' 缓存':''));
 $('rate').title='Frankfurter 每日参考汇率，非盘中实时汇率';
}
function render(){
 const q=state.quotes[id]||{},m=factor(),dp=digits(),coin=unit()==='元/克'?'¥':'$';
 const value=fmt(q.price*m,dp),move=signed(q.change*m,dp),pct=signed(q.pct)+'%';
 $('headline').innerHTML='<strong>'+symbols[id][1]+'</strong>';
 text('price',coin+value);text('unit',unit()+(converted()?' · 折算':''));
 $('change').className=color(q.change);$('change').innerHTML=(q.price?move+'<span>'+pct+'</span>':'—')+'<small>'+clock(q.time)+'</small>';
 $('stats').innerHTML=(bank(id)?bankStats(q):[['今开',q.open],['昨收',q.prev],['最高',q.high],['最低',q.low]]).map(([n,v])=>'<div><span>'+n+'</span><b>'+fmt(positive(v)?v*m:NaN,dp)+'</b></div>').join('');
 $('art').style.filter=groupFor(id)!==metals[0]?'grayscale(1)':'';
 text('mPrice',coin+value);text('mChange',q.price?move+'   '+pct:'—');$('mChange').className=color(q.change);
 send('tip',symbols[id][0]+' '+coin+value+' '+unit()+' '+clock(q.time));
 if(bank(id)||id===keys[0])bankCompare();
 else metalCompare(groupFor(id));
 $('miniChoice').value=id;
 all('#symbols button').forEach(b=>b.classList.toggle('chosen',b.dataset.id===topTab(id)));
 all('#periods button').forEach((b,i)=>b.classList.toggle('chosen',i===p));
 $('candles').style.display=p>=2&&!bank(id)?'inline-flex':'none';
 $('candles').classList.toggle('on',prefs.candles);
 health();draw();calc();updateAlerts();source();renderBook();
}
function source(){
 $('source').innerHTML=metric('最近获取 · 北京时间',state.last?cn(state.last):'—')+keys.map(key=>metric(symbols[key][0],clock(state.quotes[key]?.time)+(live(key)?'':state.quotes[key]?' · 缓存':''))).join('')+metric('Frankfurter · 美元兑人民币',state.fx?fmt(state.fx.rate,4)+' · '+state.fx.date:'—');
}
function series(){
 if(bank(id))return bankSeries();
 const q=state.quotes[id];
 const key=(p<(bank(id)?1:2)?'day':'long')+'-'+id;
 let a=load(key,null)?.rows||[];
 if(p===1)a=(load('five-'+id,null)?.rows||[]).concat(a);
 const m=factor();
 if(!positive(m))return [];
 if(p>=2){
  if(!a.length)return [];
  const since=a.at(-1)[0]-[0,0,30,90,365][p]*86400000;
  return a.filter(x=>x[0]>=since&&(!prefs.candles||(x.length===5&&x.slice(1).every(positive)))).map(([t,...v])=>[t,...v.map(x=>x*m)]);
 }
 const map=new Map(a);
 if(q&&(!a.length||q.time>=a.at(-1)[0]))map.set(Math.floor(q.time/60000)*60000,q.price);
 return Array.from(map).sort((a,b)=>a[0]-b[0]).map(([t,v])=>[t,v*m]);
}
function draw(){
 points=series();
 const el=$('plot'),w=el.clientWidth,h=el.clientHeight;
 const key=(p<(bank(id)?1:2)?'day':'long')+'-'+id;
 const stale=failure.has(key)||(!bank(id)&&p===1&&failure.has('five-'+id))||!live(id)||(converted()&&failure.has('fx'));
 const candle=!bank(id)&&p>=2&&prefs.candles;
 const tag=stale?'缓存 / 部分数据':pending.has(key)?'更新中':bank(id)?(p===0?'买入分时':p===1?'近五个报价日':'每日价格') :p<2?'分时价格':(candle?'日 K':'日线')+(points.length?' 至 '+cn(points.at(-1)[0]).slice(5,10):'');
 text('chartnote',tag+' · '+unit()+(converted()?' · 同一汇率':''));
 const first=points[0]?.[1],last=points.at(-1)?.[1];
 text('tip',points.length>1?'区间 '+signed((last/first-1)*100)+'%':'');
 $('tip').className='mut '+color(last-first);
 if(points.length<2){
  $('spark').innerHTML='';el.innerHTML='<div class="empty">'+(converted()&&!state.fx?'等待可用汇率':pending.has(key)?'正在获取历史行情…':'暂无走势数据，点击刷新重试')+'</div>';return;
 }
 const vals=points.map(a=>a[1]),lo=Math.min(...(candle?points.map(a=>a[4]):vals)),hi=Math.max(...(candle?points.map(a=>a[3]):vals)),span=Math.max(.02,hi-lo);
 const low=lo-span*.08,high=hi+span*.08;
 const compress=Math.max(1,Math.ceil(points.length/900));
 let subset=[];
 for(let i=0;i<points.length;i+=compress){
   const group=vals.slice(i,i+compress);
   subset.push(i+group.indexOf(Math.min(...group)),i+group.indexOf(Math.max(...group)));
 }
 subset=[...new Set([0,...subset,points.length-1])].sort((a,b)=>a-b);
 function path(W,H){return subset.map((i,j)=>(j?'L':'M')+(i*W/(points.length-1)).toFixed(1)+','+((high-vals[i])*H/(high-low)).toFixed(1)).join('')}
 const gold='var(--gold)';
 $('spark').innerHTML='<svg viewBox="0 0 90 39"><path d="'+path(90,39)+'" fill="none" stroke="'+gold+'" stroke-width="1.7"/></svg>';
 if(w<=120||h<=50)return;
 const inset=candle?Math.min(6,(w-62)/points.length*.45):0;
 const W=w-62-inset*2,H=h-33;
 const at=i=>{let s=cn(points[i][0]);return p===0?s.slice(11,16):s.slice(5,10)};
 let svg='<svg><defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#e5b357" stop-opacity=".32"/><stop offset="1" stop-color="#e5b357" stop-opacity="0"/></linearGradient></defs><g transform="translate(3 9)">';
 const n=H<105?2:4;
 for(let i=0;i<=n;i++){
  const y=i*H/n;
  svg+='<path d="M0 '+y+'h'+W+'" stroke="var(--line)" stroke-dasharray="4 4"/><text x="'+(w-4)+'" y="'+(y+4)+'" text-anchor="end">'+fmt(high-i*(high-low)/n,digits())+'</text>';
 }
 for(let i=0;i<5;i++){
  let ix=Math.round(i*(points.length-1)/4);
  svg+='<text x="'+(i*W/4)+'" y="'+(H+19)+'" text-anchor="'+(!i?'start':i===4?'end':'middle')+'">'+at(ix)+'</text>';
 }
 let line=path(W,H),end=(high-last)*H/(high-low);
 if(candle){
  const y=v=>(high-v)*H/(high-low),bw=Math.max(1,Math.min(12,W/points.length*.7));
  svg+='<g transform="translate('+inset+' 0)">';
  points.forEach(([,c,o,highDay,lowDay],i)=>{
   const x=i*W/(points.length-1),tone=c===o?gold:'var(--'+(color(c-o)==='red'?'up':'down')+')';
   svg+='<path d="M'+x+' '+y(highDay)+'V'+y(lowDay)+'" stroke="'+tone+'"/><rect x="'+(x-bw/2)+'" y="'+Math.min(y(c),y(o))+'" width="'+bw+'" height="'+Math.max(1,Math.abs(y(c)-y(o)))+'" fill="'+tone+'"/>';
  });
  svg+='</g>';
 }else svg+='<path d="'+line+'L'+W+' '+H+'H0Z" fill="url(#fade)"/><path data-line d="'+line+'" fill="none" stroke="'+gold+'" stroke-width="1.7" stroke-linejoin="round"/><circle cx="'+W+'" cy="'+end+'" r="6" fill="'+gold+'" opacity=".2"/><circle cx="'+W+'" cy="'+end+'" r="3" fill="'+gold+'"/>';
 svg+='<g id="cursor" visibility="hidden"><line stroke="var(--mut)" stroke-dasharray="3 3" y2="'+H+'"/><circle r="4" fill="'+gold+'" stroke="var(--bg)" stroke-width="1.5"/></g></g></svg><div hidden id="probe"></div>';
 el.innerHTML=svg;
 el.onmousemove=e=>{
   const cursor=$('cursor');if(!cursor)return;
   const ix=Math.max(0,Math.min(points.length-1,Math.round((e.clientX-el.getBoundingClientRect().left-3-inset)/W*(points.length-1))));
   const x=inset+W*ix/(points.length-1),[t,v,o,hi,lo]=points[ix];
   cursor.setAttribute('visibility','visible');cursor.setAttribute('transform','translate('+x+' 0)');
   cursor.lastChild.setAttribute('cy',(high-v)*H/(high-low));
   const probe=$('probe');probe.hidden=false;
   probe.innerHTML=cn(t).slice(0,p<(bank(id)?1:2)?16:10)+'<br><b>'+fmt(v,digits())+' '+unit()+'</b>';
   if(candle)probe.innerHTML+='<br>开 '+fmt(o,digits())+'<br>高 '+fmt(hi,digits())+'<br>低 '+fmt(lo,digits());
   probe.style.left=(x>W/2?Math.max(0,x-probe.offsetWidth-10):x+12)+'px';
 };
 el.onmouseleave=()=>{if($('probe')){$('probe').hidden=true;$('cursor').setAttribute('visibility','hidden')}};
}
const fields=['basis','manual','weight','cost','purity','deduct','fee','remember'];
function estimate(price,w,c,purity,cut,fee){
 if(!positive(price)||!positive(w)||!positive(purity)||purity>100||[c,cut,fee].some(v=>!Number.isFinite(v)||v<0))return null;
 const net=w*(price*purity/100-cut),spent=w*c+fee;
 if(net<0||![net,spent].every(Number.isFinite))return null;
 return {net,spent,base:(spent/w+cut)*100/purity,gain:net-spent};
}
function calc(){
 const ix=$('basis').selectedIndex;
 $('manual').disabled=ix!==2;
 if(ix!==2){
  const val=ix===3?state.quotes.ICBC?.sell:ix===4?state.quotes.CZB?.sell:ix?state.quotes.JO_92233?.price*ratio():state.quotes.JO_71?.price;
  $('manual').value=positive(val)?val.toFixed(2):'';
 }
 const input=k=>$(k).validity.badInput?NaN:Number($(k).value);
 const x=estimate(...fields.slice(1,7).map(input)),cost=input('cost')>0;
 text('value',x?'¥'+fmt(x.net):'—');
 $('calcOut').innerHTML=!x?'<p class="note">请填写有效单价、重量和含金量，扣费不能超过折算单价。</p>':
  metric('买入总成本',cost?'¥'+fmt(x.spent):'—')+metric('估算盈亏',cost?'<span class="'+color(x.gain)+'">'+signed(x.gain)+' 元 / '+signed(x.gain/x.spent*100)+'%</span>':'—')+metric('保本单价',cost?fmt(x.base)+' 元/克':'—');
}
function restoreCalc(){
 const data=load('inputs21',load('inputs',{purity:100}));
 for(const k of fields){
  const b=$(k);
  if(k in data){if(b.tagName==='SELECT')b.selectedIndex=data[k];else b.value=data[k]}
  b.oninput=()=>{
   calc();
   if($('remember').selectedIndex)save('inputs21',Object.fromEntries(fields.map(f=>[f,$(f).tagName==='SELECT'?$(f).selectedIndex:$(f).value])));
   else save('inputs21',{purity:100});
  }
 }
 $('fill').onclick=()=>{$('basis').selectedIndex=id==='ICBC'?3:id==='CZB'?4:id===keys[1]?1:0;$('basis').oninput();notice('已选择'+$('basis').selectedOptions[0].text)};
}
const instruments={...symbols,ICBC:['工行积存金 · 买入','','元/克',2],ICBC_OUT:['工行积存金 · 赎回','','元/克',2],CZB:['浙商积存金 · 买入','','元/克',2],CZB_OUT:['浙商积存金 · 赎回','','元/克',2],CNY:['国际金折算','','元/克',2],XAG_CNY:['国际白银折算','','元/克',3],XPT_CNY:['国际铂金折算','','元/克',2]};
function alertQuote(key,quotes){
 if(key.endsWith('_OUT')){const q=quotes[key.split('_')[0]];return q&&positive(q.sell)?{time:q.time,price:q.sell}:null}
 if(!byAlert[key])return quotes[key];
 const base=quotes[byAlert[key]];
 if(base&&positive(ratio()))return {time:base.time,price:base.price*ratio()};
}
function alertStatus(r){
 if(r.hit)return '已触发 · '+clock(r.hit)+' · '+fmt(r.at,instruments[r.key][3]);
 if(!prefs.interval)return '仅手动刷新时检查';
 if(byAlert[r.key]&&!usableFx())return '等待汇率更新';
 const k=byAlert[r.key]||r.key.split('_OUT')[0],q=alertQuote(r.key,state.quotes);
 return live(k)&&q&&fresh(q)?'监测中':'等待新报价';
}
const usableFx=()=>state.fx&&!pending.has('fx')&&!failure.has('fx')&&Date.now()-Date.parse(state.fx.date)<=5*86400000;
const fresh=q=>Date.now()-q.time<=300000&&q.time<=Date.now()+60000;
function updateAlerts(){
 const key=$('watch').value,q=alertQuote(key,state.quotes);
 text('watchNote','参考报价 '+fmt(q?.price,instruments[key][3])+' '+instruments[key][2]+' · '+clock(q?.time)+(byAlert[key]?' · 按每日汇率折算':''));
 $('threshold').placeholder='目标价（'+instruments[key][2]+'）';
 $('rules').innerHTML=state.rules.map((r,i)=>'<div class="metric"><div>'+instruments[r.key][0]+(r.lower?' ≤ ':' ≥ ')+fmt(r.limit,instruments[r.key][3])+' '+instruments[r.key][2]+'<div class="note">'+alertStatus(r)+'</div></div><div>'+(r.hit?'<button data-rearm="'+i+'">重启</button>':'')+'<button data-remove="'+i+'">删除</button></div></div>').join('')||'<p class="note">暂无提醒。可为每个品种分别设置上限和下限。</p>';
}
function checkAlerts(quotes){
 let notices=[];
 for(const r of state.rules){
  if(byAlert[r.key]&&!usableFx())continue;
  const q=alertQuote(r.key,quotes);
  if(!q||r.hit||!fresh(q))continue;
  const price=Number(q.price.toFixed(instruments[r.key][3]));
  if(r.lower?price<=r.limit:price>=r.limit){
   r.hit=Date.now();r.at=price;
   notices.push(instruments[r.key][0]+' '+fmt(price,instruments[r.key][3])+' '+instruments[r.key][2]);
  }
 }
 if(notices.length){
  save('rules211',state.rules);const msg=notices[0]+(notices.length>1?' 等 '+notices.length+' 条提醒':' 已到价');
  send('alert',msg);if(prefs.chime)send('chime');notice(msg);
 }
}
function bindAlerts(){
 $('watch').innerHTML=Object.keys(instruments).map(k=>'<option value="'+k+'">'+instruments[k][0]+'</option>').join('');
 $('watch').onchange=updateAlerts;
 $('add').onclick=()=>{
  const key=$('watch').value,limit=Number(Number($('threshold').value).toFixed(instruments[key][3])),lower=!!$('direction').selectedIndex;
  if(!positive(limit)||limit>1e8)return notice('请输入合理的目标价格');
  if(state.rules.some(r=>!r.hit&&r.limit===limit&&r.key===key&&r.lower===lower))return notice('已有相同的提醒');
  state.rules.unshift({key,limit,lower});save('rules211',state.rules);$('threshold').value='';updateAlerts();notice('已添加提醒，下一次联网报价开始监测');refresh();
 };
 $('rules').onclick=e=>{
  let d=e.target.dataset;
  if(d.remove!=null)state.rules.splice(+d.remove,1);
  else if(d.rearm!=null){state.rules[+d.rearm].hit=0;refresh()}
  else return;
  save('rules211',state.rules);updateAlerts();
 };
}
function prefsUI(){
 document.body.classList.toggle('light',!!prefs.theme);
 document.documentElement.style.colorScheme=prefs.theme?'light':'dark';
 $('pinned').checked=prefs.pinned;$('chime').checked=prefs.chime;
 all('[data-act=pin]').forEach(b=>b.classList.toggle('on',prefs.pinned));
 send('pin',prefs.pinned?'1':'0');
 for(const key of ['interval','theme','colors','convert','pinned','chime']){
  const b=$(key);
  if(key==='interval')b.value=prefs[key];else if(b.tagName==='SELECT')b.selectedIndex=prefs[key];
  b.onchange=()=>{
   prefs[key]=b.type==='checkbox'?b.checked:key==='interval'?+b.value:b.selectedIndex;store();
   if(key==='interval')schedule();
   prefsUI();render();
  }
 }
}
function select(key,period,fx){
 id=key;p=period;prefs.id=id;prefs.period=p;if(fx!=null&&bySpot[id]){prefs[bySpot[id].setting]=fx;$('convert').selectedIndex=prefs.convert}
 store();historyFetch(false);render();
}
function tab(name){
 page=name;all('section').forEach(el=>el.classList.toggle('active',el.id===page));
 all('nav button').forEach(el=>el.classList.toggle('on',el.dataset.page===page));
 document.querySelector('main').scrollTop=0;
 if(page==='alerts')$('watch').value=converted()?bySpot[id].alert:id;render();
}
function toggleMini(){
 prefs.mini=!document.body.classList.contains('tiny');store();
 document.body.classList.toggle('tiny',prefs.mini);send('mini',prefs.mini?'1':'0');requestAnimationFrame(draw);
}
function csv(){
 const header=p<2||bank(id)?'时间,品种,价格':'时间,品种,收盘价,开盘价,最高价,最低价';
 return [header+',单位,周期,折算汇率',...points.map(([t,...values])=>[
  cn(t).slice(0,p<(bank(id)?1:2)?16:10),symbols[id][0],...values.map(v=>positive(v)?v.toFixed(digits()):''),
  unit(),periods[p],converted()?state.fx.rate:''
 ].join(','))].join('\r\n');
}
function setup(){
 restoreCalc();bindAlerts();bindBook();
 $('symbols').innerHTML=['ICBC','CZB',...keys.slice(0,5)].map((k,i)=>'<button data-id="'+k+'">'+[symbols.ICBC[0],symbols.CZB[0],'国内金','国际金','金 T+D','白银','铂金'][i]+'</button>').join('');
 for(const key of ['ICBC','CZB',...keys.slice(0,5),'JO_76','JO_74'])$('miniChoice').add(new Option(symbols[key][0],key));
 $('miniChoice').onchange=()=>select($('miniChoice').value,p);
 $('periods').innerHTML=periods.map((n,i)=>'<button data-period="'+i+'">'+n+'</button>').join('');
 $('export').innerHTML=icon('tray');
 $('candles').onclick=()=>{prefs.candles=!prefs.candles;store();render()};
 $('export').onclick=()=>points.length?send('export',csv()):notice('暂无数据');
 $('license').onclick=()=>send('license');
 document.querySelector('nav').innerHTML=Object.entries({market:'行情',calc:'持仓',alerts:'提醒',settings:'设置'}).map(([k,v])=>'<button data-page="'+k+'">'+icon(k)+v+'</button>').join('');
 all('[data-act]').forEach(b=>b.innerHTML=icon(b.dataset.act));
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.id)select(d.id,p);
  if(d.period!=null)select(id,+d.period);
  if(d.jump)select(d.jump,p,d.fx==null?null:+d.fx);
  if(d.page)tab(d.page);
  if(d.act==='refresh')refresh();
  else if(d.act==='pin'){prefs.pinned=!prefs.pinned;store();prefsUI()}
  else if(d.act==='mini')toggleMini();
  else if(d.act)send(d.act);
 });
 all('[data-drag]').forEach(a=>{
  a.onmousedown=e=>{if(e.button===0&&!e.target.closest('button,select'))send('drag')};
  a.ondblclick=e=>{if(!e.target.closest('button,select')){if(prefs.mini)toggleMini();else send('max')}};
 });
 $('resize').onmousedown=e=>{if(!e.button)send('size')};
 window.onkeydown=e=>{if(e.key==='F5'){e.preventDefault();refresh()}else if(e.key==='Escape'){if(prefs.mini)toggleMini();else tab('market')}};
 new ResizeObserver(draw).observe($('plot'));
 prefsUI();tab('market');if(prefs.mini)toggleMini();refresh(false);send('ready');
}
function testMetal(pageName){
 const label=$('compare').textContent;
 const checks=window.metalChecks||(window.metalChecks={});
 const isSilver=pageName.startsWith('silver'),m=isSilver?metals[1]:metals[2];
 const q=state.quotes[m.local],spot=state.quotes[m.spot],dp=isSilver?3:2;
 const est=spot.price*state.fx.rate/31.1034768;
 const cards=all('#compare strong').map(b=>b.textContent);
 const active=all('#compare button').findIndex(b=>b.classList.contains('picked'));
 const expect=pageName.endsWith('Local')?0:pageName.endsWith('Fx')?2:1;
 checks[pageName]={
  cards:cards.join('|')===['¥'+fmt(q.price,dp),'$'+fmt(spot.price,dp),'¥'+fmt(est,dp)].join('|'),
  labels:label.includes(m.code)&&label.includes(m.name)&&!label.includes('Au99.99')&&!label.includes('现货金'),
  spread:$('spread').textContent.includes(signed(q.price-est,dp)),
  active:active===expect&&$('price').textContent===cards[expect]&&document.querySelector('#symbols .chosen').dataset.id===m.spot,
  chart:points.length>0&&points.every(v=>v[1]>0&&v[1]<(isSilver?500:50000)),
  unit:unit()===(expect===1?'美元/盎司':'元/克'),
  noOverflow:all('#compare button,.compareUnit').every(el=>el.scrollWidth<=el.clientWidth+1)
 };
 if(pageName.endsWith('Fx')){
  tab('alerts');checks[pageName].alert=$('watch').value===m.alert&&Math.abs(alertQuote(m.alert,state.quotes).price-est)<1e-8;tab('market');
 }
 checks.units=decodeSeries('long-JO_76',{data:[[{date:Date.now(),open:10000,high:12000,low:9000,close:11000}]]})[0].slice(1).join(',')==='11,10,12,9';
 return checks;
}
function testPage(name){
 if(name.startsWith('silver')||name.startsWith('platinum')){
  if(name.endsWith('Local'))all('#compare button')[0].click();
  else if(name.endsWith('Fx'))all('#compare button')[2].click();
  else {
   const metal=name.startsWith('silver')?keys[3]:keys[4];
   tab('market');document.querySelector('#symbols [data-id="'+metal+'"]').click();
   if(p!==0)select(metal,0);
   all('#compare button')[1].click();
  }
  $('toast').hidden=true;
  return;
 }
 if(name==='icbc'){tab('market');select('ICBC',0);return}
 if(name==='czb'){window.icbcN=points.length;select('CZB',3);return}
 if(name==='entry'){
  window.czbN=points.length;tab('calc');bookMode('list');openLot();
  $('channel').value='CZB';$('entryPrice').value=750;$('entryWeight').value=5;$('entryIn').value=0.2;$('entryOut').value=0.4;
  previewLot();return;
 }
 if(name==='holdings'){
  $('entryForm').requestSubmit();openLot();$('channel').value='ICBC';$('entryPrice').value=780;$('entryWeight').value=10;$('entryOut').value=0.5;
  $('entryForm').requestSubmit();$('toast').hidden=true;return
 }
 if(name==='bankSmall'){tab('market');select('CZB',0);return}
 if(name==='small')select(keys[0],0);

 if(name==='world'){select(keys[1],0,1);return}
 if(name==='five'){select(keys[1],1,0);return}
 if(name==='long'){prefs.candles=true;select(keys[0],3);return}
 if(name==='calc'){bookMode('quick');window.dailyCheck={n:points.length,fields:csv().split('\n')[1]?.split(',').length};select(keys[0],0);$('weight').value=10;$('cost').value=680}
 if(name==='small')tab('market');else if(name==='mini')toggleMini();else tab(name);
}
function testBook(){
 const result={icbc:window.icbcN,czb:window.czbN,day:points.length,quotes:[state.quotes.ICBC,state.quotes.CZB]};
 const trio=['ICBC','CZB','JO_71'];
 result.switching=trio.every(k=>{
   document.querySelector('#symbols [data-id="'+k+'"]').click();
   return id===k&&load('prefs211',{}).id===k&&all('#compare button').map(b=>b.dataset.jump).join()===trio.join();
 });
 $('miniChoice').value='CZB';$('miniChoice').onchange();result.miniChoice=id==='CZB';
 const r=lots[1],v=lotResult(r,800);
 result.math=lots.length===2&&v.cost===3757.5&&v.base===754.52&&v.net===3984&&v.gain===226.5;
 result.boundary=lotResult(r,754.51).gain<0&&lotResult(r,754.52).gain>=0;
 result.inside=Math.abs(lotResult({...r,mode:'inside'},800).cost-3750/0.998)<1e-6;
 result.exact=lotResult({...r,price:800,buyFee:0,sellFee:0},800).base===800;
 result.persist=load('portfolio21',[]).length===2;
 result.negative=!!lotError({...r,buyFee:-1})&&!!lotError({...r,sellFee:100})&&!!lotError({...r,weight:0});
 result.sources=lotQuote(r).price===state.quotes.CZB.sell&&lotQuote(lots[0]).price===state.quotes.ICBC.sell;
 tab('calc');$('scenario').value=800;renderBook();
 result.combined=$('bookSummary').innerText.includes('386.50');
 $('bookFilter').value='CZB';renderBook();
 result.filter=document.querySelectorAll('.ledgerRow').length===1&&$('bookSummary').innerText.includes('226.50');
 document.querySelector('[data-target]').click();result.prefill=$('watch').value==='CZB_OUT'&&+$('threshold').value===v.base;
 state.rules=[{key:'CZB_OUT',lower:false,limit:v.base}];
 const test=sell=>checkAlerts({CZB:{price:900,sell,time:Date.now()}});
 test(754.51);result.noEarly=!state.rules[0].hit;test(754.52);result.trigger=!!state.rules[0].hit;
 tab('calc');document.querySelector('[data-edit]').click();$('entryWeight').value=2;$('entryForm').requestSubmit();result.edited=lots[1].weight===2;
 document.querySelector('[data-delete]').click();document.querySelector('[data-confirm]').click();result.deleted=lots.length===1&&lots[0].channel==='ICBC';
 openLot();$('channel').value='manual';$('customName').value='另一渠道';$('entryPrice').value=751;$('entryWeight').value=0.0123;
 $('entryForm').requestSubmit();$('scenario').value='';renderBook();
 result.custom=lots[0].custom==='另一渠道'&&$('bookSummary').innerText.includes('缺少赎回报价');
 commitBook([]);tab('market');select(keys[0],0);return result;
}
function testApp(){
 const a=estimate(800,10,650,99,5,100);
 state.rules=[{key:keys[0],limit:800,lower:false},{key:keys[0],limit:700,lower:true},{key:'CNY',limit:1,lower:false}];
 const test=(price,time)=>checkAlerts({JO_71:{price,time},JO_92233:{price:3500,time}});
 test(801,Date.now()-600000);const stale=state.rules.every(r=>!r.hit);
 test(800,Date.now());test(805,Date.now());test(700,Date.now());
 const alerts=state.rules.map(r=>r.at);
 return {daily:window.dailyCheck,online:state.online,quoteCount:Object.keys(state.quotes).length,fx:state.fx?.date,fail:[...failure],rows:points.length,math:a.net===7870&&a.spent===6600&&a.gain===1270,exportRows:csv().split('\n').length,stale,alerts};
}
setup();




