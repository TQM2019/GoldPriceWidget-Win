'use strict';
const bankCodes={ICBC:'2005453243',CZB:'1961543816'};
const bankKeys=Object.keys(bankCodes);
const bank=k=>bankKeys.includes(k);
const bankLive=new Set();
function live(k){return bank(k)?bankLive.has(k):!!(state.online&&state.latest?.[k])}
function bankData(data){
 if(data?.success!==true||data.resultData?.code!=='00000000'||!data.resultData.data)throw Error('bank');
 return data.resultData.data;
}
function receiveBank(key,raw){
 const d=bankData(raw),k=key.split('-')[1];
 const time=+d.time,price=+d.buyPrice,sell=+d.sellPrice,prev=+d.yesterdayPrice;
 if(String(d.productSku)!==bankCodes[k]||d.demode===true||!validTime(time)||time<(state.quotes[k]?.time||0)||![price,sell].every(positive))throw Error('invalid quote');
 const q={time,price,sell,prev};
 if(positive(prev)){q.change=price-prev;q.pct=q.change/prev*100}
 state.quotes[k]=q;bankLive.add(k);save('quotes21',state.quotes);checkAlerts({[k]:q});
}
function bankRows(kind,raw){
 const data=bankData(raw);
 const rows=kind==='day'?data.dataList.map(v=>[Date.parse(v.goldPriceTime.replace(' ','T')+'+08:00'),+v.goldPrice]):
 data.line.map(v=>[Date.parse(v.date.slice(0,4)+'-'+v.date.slice(4,6)+'-'+v.date.slice(6,8)+'T00:00:00+08:00'),+v.price]);
 const valid=rows.filter(([t,v])=>validTime(t)&&positive(v)).sort((a,b)=>a[0]-b[0]);
 if(!valid.length)throw Error('no history');
 return valid;
}
function bankStats(q){
 const day=load('day-'+id,null)?.rows||[];
 const prices=day.filter(([t])=>q.time&&cn(t).slice(0,10)===cn(q.time).slice(0,10)).map(v=>v[1]);
 if(prices.length)prices.push(q.price);
 return [['赎回',q.sell],['昨收',q.prev],['分时高',prices.length?Math.max(...prices):null],['分时低',prices.length?Math.min(...prices):null]];
}
function bankFooter(){
 const a=state.quotes.ICBC,b=state.quotes.CZB;
 text('spread','买入价差（工行 − 浙商） '+signed(a?.price-b?.price)+' 元/克');
 $('spread').title='工行 '+clock(a?.time)+'，浙商 '+clock(b?.time);
 text('rate',id==='JO_71'?'银行价来自京东金融':'京东金融 · 手续费另计');
 $('rate').title='实际成交以对应渠道订单为准';
}
function bankSeries(){
 const day=p===0;
 let rows=load((day?'day-':'long-')+id,null)?.rows||[];
 const q=state.quotes[id];
 if(!day)return p===1?rows.slice(-5):rows.filter(v=>v[0]>=rows.at(-1)[0]-[0,0,30,90,365][p]*86400000);
 if(!q||q.time<rows.at(-1)?.[0])return rows;
 const s=new Map(rows.filter(v=>cn(v[0]).slice(0,10)===cn(q.time).slice(0,10)));
 s.set(Math.floor(q.time/60000)*60000,q.price);
 return [...s];
}
function bankCompare(){
 const list=['ICBC','CZB','JO_71'];
 $('compare').innerHTML=list.map(k=>{
  const q=state.quotes[k],cached=!live(k),d=q?clock(q.time):'待更新';
  return '<button class="card'+(k===id?' picked':'')+'" data-jump="'+k+'" title="'+(bank(k)?'买入价':'国内金价')+' · '+d+'"><span>'+(k==='JO_71'?'国内 Au99.99':symbols[k][0])+'</span><div class="between"><strong>¥'+fmt(q?.price)+'</strong></div><span>'+(q&&cached?'缓存 · ':q&&!fresh(q)?'旧 · ':'')+(q?d.slice(6):d)+'</span></button>';
 }).join('');
 bankFooter();
}


// Lots are independent of the quote cache. A failed write never alters the visible book.
const bookChannels={ICBC:'工行积存金',CZB:'浙商积存金',JO_71:'国内 Au99.99',CNY:'国际金折算',manual:'自定义渠道'};
let lots=[],editIndex=-1,confirmIndex=-1;
const safeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grams=w=>Number(w.toFixed(4)).toLocaleString('en-US',{maximumFractionDigits:4})+' 克';
const money=v=>Number.isFinite(v)?'¥'+fmt(v):'—';
const trend=v=>'<span class="'+color(v)+'">'+(Number.isFinite(v)?signed(v)+' 元':'—')+'</span>';
const cell=(k,v)=>'<div><span class="mut">'+k+'</span><b>'+v+'</b></div>';
const shelf=(...cells)=>'<div class="bookshelf">'+cells.join('')+'</div>';
const labelLot=r=>r.channel==='manual'?r.custom:bookChannels[r.channel];
const groupKey=r=>r.channel==='manual'?'manual:'+r.custom:r.channel;
// Prices and weights have 4 decimal places. A fee entered as 0.4 (%) is 4000 ppm.
// Keep costs in 10^-14 yuan and effective weights in 10^-10 g until division.
const scaled4=v=>BigInt(Math.round(v*10000));
const ceilDiv=(a,b)=>(a+b-1n)/b;
function calcBase(costUnits,weightUnits){
 return Number(ceilDiv(costUnits,weightUnits*100n))/100;
}
function lotResult(r,sell){
 const principal=scaled4(r.price)*scaled4(r.weight), buy=scaled4(r.buyFee), out=scaled4(r.sellFee);
 const costUnits=r.mode==='inside'?ceilDiv(principal*1000000000000n,1000000n-buy):principal*(1000000n+buy);
 const weightUnits=scaled4(r.weight)*(1000000n-out);
 const base=calcBase(costUnits,weightUnits),cost=Number(costUnits)/1e14;
 const proceeds=positive(sell)?scaled4(sell)*weightUnits:null;
 const net=proceeds===null?NaN:Number(proceeds)/1e14;
 const gain=proceeds===null?NaN:Number(proceeds-costUnits)/1e14;
 return {costUnits,weightUnits,cost,base,net,buyCharge:Number(costUnits-principal*1000000n)/1e14,sellCharge:proceeds===null?NaN:Number(scaled4(sell)*scaled4(r.weight)*out)/1e14,gain};
}
function lotQuote(r){
 if(r.channel==='manual')return {price:r.manual,desc:r.manual?'手动报价':'未填赎回价'};
 const k=r.channel==='CNY'?keys[1]:r.channel;
 const q=alertQuote(bank(k)?k+'_OUT':r.channel,state.quotes);
 const cached=!live(k)||(r.channel==='CNY'&&!usableFx());
 return {price:r.channel==='CNY'&&q?+q.price.toFixed(2):q?.price,desc:!q?'等待报价':(cached?'缓存 ':fresh(q)?'':'最近 ')+clock(q.time)};
}
function readLot(){
 const n=k=>$(k).validity.badInput?NaN:Number($(k).value);
 const channel=$('channel').value;
 return {channel,date:$('purchaseDate').value,custom:$('customName').value.trim(),manual:channel==='manual'?n('customPrice'):0,price:n('entryPrice'),weight:n('entryWeight'),buyFee:n('entryIn'),sellFee:n('entryOut'),mode:$('feeMode').value,memo:$('memo').value.trim()};
}
function lotError(r){
 const decimal=v=>Number.isFinite(v)&&v>=0&&v<=1e7&&+v.toFixed(4)===v;
 if(!Object.hasOwn(bookChannels,r.channel)||r.channel==='manual'&&!r.custom)return '请填写渠道名称';
 if(!r.date||r.date>cn(Date.now()).slice(0,10))return '请填写有效购入日期，不能晚于今天';
 if(!decimal(r.price)||!decimal(r.weight)||!r.price||!r.weight)return '请输入正数单价和克重，最多保留 4 位小数';
 if(![r.buyFee,r.sellFee].every(v=>decimal(v)&&v<100))return '费率应在 0% 至 100% 之间，不含 100%，最多 4 位小数';
 if(!decimal(r.manual)||r.channel==='manual'&&$('customPrice').value!==''&&!r.manual)return '手动赎回价请填写正数或留空';
 return '';
}
function gapText(base,sell){
 if(!positive(sell))return '等待赎回价';
 const gap=base-sell;
 return gap>1e-8?'还差 '+fmt(gap)+' 元/克':gap< -1e-8?'高出回本价 '+fmt(-gap)+' 元/克':'已到回本价';
}
function previewLot(){
 const r=readLot(),m=r.channel==='manual';
 $('customNameLabel').hidden=$('customPriceLabel').hidden=!m;
 $('quoteFill').style.visibility=m?'hidden':'visible';
 const error=lotError(r),q=lotQuote(r);
 const box=$('entryPreview');box.className='note';
 if(error){box.textContent=error;return}
 const v=lotResult(r,q.price);
 box.innerHTML='<div class="between"><span>回本赎回价</span><strong class="on profit">'+fmt(v.base)+' 元/克</strong></div>'+
 '<div class="between"><span>买入总成本 '+money(v.cost)+'</span><span>购入费 '+money(v.buyCharge)+'</span></div>'+
 '<div class="between"><span>赎回参考 '+money(q.price)+' · '+q.desc+'</span>'+trend(v.gain)+'</div>';
}
function bookMode(mode){
 $('book').hidden=mode!=='list';$('quick').hidden=mode==='list';
 $('showQuick').classList.toggle('on',mode!=='list');$('showBook').classList.toggle('on',mode==='list');
 document.querySelector('main').scrollTop=0;renderBook();
}
function filterBook(chosen){
 const options=new Map(lots.map(r=>[groupKey(r),labelLot(r)]));
 const el=$('bookFilter');el.replaceChildren(new Option('全部渠道',''));
 for(const [k,name] of options)el.add(new Option(name,k));
 el.value=options.has(chosen)?chosen:'';
}
function openLot(i=-1){
 editIndex=i;confirmIndex=-1;
 const selected=$('bookFilter').value;
 const channel=selected|| (bank(id)||id==='JO_71'?id:id===keys[1]?'CNY':'ICBC');
 const r=lots[i]||{channel:channel.startsWith('manual:')?'manual':channel,custom:channel.startsWith('manual:')?channel.slice(7):'',date:cn(Date.now()).slice(0,10),mode:'extra'};
 $('entryTitle').textContent=i<0?'新增持仓':'编辑持仓';
 for(const [k,v] of Object.entries({channel:r.channel,customName:r.custom,purchaseDate:r.date,customPrice:r.manual||'',entryPrice:r.price,entryWeight:r.weight,entryIn:r.buyFee,entryOut:r.sellFee,feeMode:r.mode,memo:r.memo}))$(k).value=v??'';
 $('bookList').hidden=true;$('entryForm').hidden=false;previewLot();document.querySelector('main').scrollTop=0;
}
function closeLot(){
 editIndex=-1;confirmIndex=-1;$('entryForm').hidden=true;$('bookList').hidden=false;
 document.querySelector('main').scrollTop=0;renderBook();
}
function commitBook(items){
 try{localStorage.setItem('portfolio21',JSON.stringify(items));lots=items;return true}
 catch{notice('本机保存失败，请检查可用空间');return false}
}
function renderBook(){
 if(page!=='calc'||$('book').hidden)return;
 if(!$('entryForm').hidden)return previewLot();
 const filter=$('bookFilter').value,scenario=$('scenario'),trial=scenario.value!==''||scenario.validity.badInput;
 const price=+scenario.value,invalid=scenario.validity.badInput||trial&&(!positive(price)||price>1e7||+price.toFixed(4)!==price);
 let costUnits=0n,weight=0,weightUnits=0n,net=0,count=0,missing=0,stale=0;
 const cards=[];
 lots.forEach((r,i)=>{
  if(filter&&groupKey(r)!==filter)return;
  const q=trial?{price:invalid?NaN:price,desc:'试算'}:lotQuote(r);
  const v=lotResult(r,q.price);
  costUnits+=v.costUnits;weight+=r.weight;weightUnits+=v.weightUnits;count++;
  if(q.desc.startsWith('缓存')||q.desc.startsWith('最近'))stale++;
  if(Number.isFinite(v.net))net+=v.net;else missing++;
  const target=bank(r.channel)?r.channel+'_OUT':r.channel;
  const remind=r.channel==='manual'?'':'<button class="on" data-target="'+target+'" data-base="'+v.base+'">回本提醒</button>';
  const actions=confirmIndex===i?'<button data-undo="'+i+'">取消</button><button class="red" data-confirm="'+i+'">确认删除</button>':'<button data-edit="'+i+'">编辑</button><button data-delete="'+i+'">删除</button>';
  cards.push('<div class="card ledgerRow"><div class="between"><h3>'+safeText(labelLot(r))+'</h3><span class="profit">'+trend(v.gain)+'</span></div>'+
   '<div class="note">'+safeText(r.date)+' · '+grams(r.weight)+' × '+fmt(r.price,r.price===+r.price.toFixed(2)?2:4)+' 元/克'+(r.memo?' · '+safeText(r.memo):'')+'</div>'+
   shelf(cell('含费成本',money(v.cost)),cell('赎回参考价',money(q.price)),cell('回本价 · 元/克','<span class="on">'+fmt(v.base)+'</span>'))+
   '<div class="note divider">购入费 '+r.buyFee+'%'+(r.mode==='inside'?'（内扣）':'')+' '+money(v.buyCharge)+'　卖出费 '+r.sellFee+'% '+money(v.sellCharge)+'</div>'+
   '<div class="between"><span class="note">'+q.desc+' · '+gapText(v.base,q.price)+'</span><span>净得 '+money(v.net)+'</span></div>'+
   '<div class="between" style="margin-top:5px"><div>'+remind+'</div><div>'+actions+'</div></div></div>');
 });
 const total=Number(costUnits)/1e14;
 const gain=missing||!count?NaN:Math.abs(net-total)<1e-8?0:net-total;
 $('bookSummary').innerHTML='<div class="between"><span class="mut">'+(trial?'试算':'预计')+'卖出净盈亏</span><span class="mut">'+count+' 笔 · '+grams(weight)+'</span></div>'+
 '<div class="between"><div class="result">'+trend(gain)+'</div><b class="'+color(gain)+'">'+(Number.isFinite(gain)?signed(gain/total*100)+'%':'')+'</b></div>'+
 shelf(cell('买入总成本',money(total)),cell('预计净得',money(missing?NaN:net)),cell('统一回本价 · 元/克','<span class="on">'+(count?fmt(calcBase(costUnits,weightUnits)):'—')+'</span>'))+
 (invalid?'<div class="note divider">试算价须为正数，最多 4 位小数。清空恢复行情。</div>':missing?'<div class="note divider">'+missing+' 笔缺少赎回报价，暂不汇总盈亏。可填写试算价。</div>':stale?'<div class="note divider">'+stale+' 笔使用缓存或较早的报价，请核对报价时间。</div>':'');
 $('lots').innerHTML=cards.join('')||'<div class="card"><h3>还没有持仓</h3><p class="note">点击右上角“新增持仓”，填写渠道、成交价和克重，即可查看回本价和扣费后盈亏。</p></div>';
}
function bindBook(){
 lots=load('portfolio21',[]);filterBook('');
 for(const [k,v] of Object.entries(bookChannels))$('channel').add(new Option(v,k));
 $('showBook').onclick=()=>bookMode('list');$('showQuick').onclick=()=>bookMode('quick');
 $('newLot').onclick=()=>openLot();$('cancelLot').onclick=closeLot;
 $('bookFilter').onchange=()=>{confirmIndex=-1;renderBook()};$('scenario').oninput=renderBook;
 $('entryForm').oninput=previewLot;
 $('quoteFill').onclick=()=>{
  const k=$('channel').value,q=alertQuote(k,state.quotes);
  if(!positive(q?.price))return notice('暂无可用报价');
  $('entryPrice').value=q.price.toFixed(2);previewLot();notice('已填入 '+clock(q.time)+' 的参考价，请核对成交单价');
 };
 $('entryForm').onsubmit=e=>{
  e.preventDefault();
  const r=readLot(),error=lotError(r);if(error)return notice(error);
  const next=lots.slice();if(editIndex<0)next.unshift(r);else next[editIndex]=r;
  if(!commitBook(next))return;
  filterBook($('bookFilter').value?groupKey(r):'');closeLot();notice('持仓已保存在本机');
 };
 $('lots').onclick=e=>{
  const d=e.target.dataset;
  if(d.edit!=null)return openLot(+d.edit);
  if(d.target){tab('alerts');$('watch').value=d.target;$('direction').selectedIndex=0;$('threshold').value=d.base;updateAlerts();notice('已填好回本价，请点击添加提醒');return}
  if(d.confirm!=null&&confirmIndex===+d.confirm){
   if(!commitBook(lots.filter((r,i)=>i!==confirmIndex)))return;
   filterBook($('bookFilter').value);
  }
  confirmIndex=d.delete!=null?+d.delete:-1;renderBook();
 };
}


