const {chromium}=require('playwright'),assert=require('node:assert'),fs=require('fs');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 let offline=false,errors=[];
 page.on('pageerror',e=>{errors.push(e);console.error(e)});
 await page.route('**/*',r=>{
 const k=new URL(r.request().url()).pathname.slice(1),time=Date.now()-1000;
 if(k==='index.html')return r.fulfill({contentType:'text/html',body:fs.readFileSync('mobile.html','utf8')});
 if(offline)return r.abort();
 let d={};
 if(k==='prices')for(const code of ['JO_71','JO_76'])d[code]={time,code,q63:code==='JO_71'?906.58:8200,unit:code==='JO_71'?'元/克':'元/千克',q1:900,q2:902,q3:907,q4:899,q70:4.58,q80:.51};
 if(k.startsWith('spot-'))d={success:true,resultData:{code:'00000000',data:{productSku:k.endsWith('ICBC')?'2005453243':'1961543816',buyPrice:910,sellPrice:905,yesterdayPrice:899,time}}};
 if(k==='fx')d={base:'USD',date:'2027-01-01',rates:{CNY:7}};
 if(k==='day-JO_71')d={data:Array.from({length:90},(_,i)=>({price:902+Math.sin(i/6)+i/24,date:time-(90-i)*60000}))};
 return r.fulfill({body:JSON.stringify(d),contentType:'text/plain'});
 });
 await page.goto('https://goldboard.invalid/index.html');await page.waitForTimeout(450);
 const data=await page.evaluate(()=>[state.quotes.ICBC?.sell,state.quotes.ICBC?.price,state.quotes.JO_76?.price,state.quotes.JO_71?.price,lotResult({price:800,weight:10,buyFee:0,sellFee:.4},905).base,points.length]);
 console.log(data);assert.deepEqual(data,[905,910,8.2,906.58,803.22,90]);
 await page.screenshot({path:'screen.png'});
 for(const w of [360,393,440]){await page.setViewportSize({width:w,height:830});for(const id of ['calc','alerts','settings','market']){
 await page.click('[data-page="'+id+'"]',{timeout:2500});console.log(w,id,await page.evaluate(()=>document.querySelector('main').scrollWidth-document.querySelector('main').clientWidth))}}
 offline=true;await page.evaluate(()=>refresh());await page.waitForTimeout(300);
 assert.equal(await page.textContent('#health'),'缓存行情');assert.equal(errors.length,0);console.log('PASS');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
