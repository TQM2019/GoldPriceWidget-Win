const fs=require('fs'),vm=require('vm'),assert=require('assert').strict;
const map={},els={};
vm.runInNewContext(fs.readFileSync('full.js','utf8').split('\nsetup();')[0]+
`
const time=Date.now();
receive('prices','var data = '+JSON.stringify({JO_71:{code:'JO_71',unit:'元/克',q63:901,time},JO_76:{code:'JO_76',unit:'元/千克',q63:8200,time}})+';');
assert.equal(state.quotes.JO_76.price,8.2);assert.equal(state.quotes.JO_71.price,901);
receive('spot-ICBC',JSON.stringify({success:true,resultData:{code:'00000000',data:{productSku:'2005453243',buyPrice:910,sellPrice:905,time}}}));
assert.equal(state.quotes.ICBC.sell,905);assert.equal(state.quotes.ICBC.price,910);
assert.equal(lotResult({price:800,weight:10,buyFee:0,sellFee:.4},905).base,803.22);
assert.equal(alertQuote('ICBC_OUT',state.quotes).price,905);
state.rules=[{key:'JO_71',limit:900,lower:false}];
checkAlerts({JO_71:{price:901,time:time-360001}});assert(!state.rules[0].hit);
checkAlerts(state.quotes);assert(state.rules[0].hit);
prefs.interval=0;render=health;pending.add('prices');deliver({kind:'error',key:'prices'});assert($('health').innerHTML.includes('缓存行情'));
assert.equal(load('quotes21',{}).JO_71.price,901);
assert.equal(decodeSeries('day-JO_76',{data:[{date:time,price:9000}]})[0][1],9);
console.log('quotes, silver, bank, position, alerts, cache, history PASS');
`,{assert,console,document:{addEventListener(){},getElementById:k=>els[k]??={}},localStorage:{setItem:(k,v)=>map[k]=v,getItem:k=>map[k]},clearTimeout(){},setTimeout(){}});
