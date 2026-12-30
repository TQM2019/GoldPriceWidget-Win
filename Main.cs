using System;
using System.IO;
using System.Reflection;
using System.Text;
using System.Drawing;
using System.Net;
using System.Net.Http;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly:AssemblyTitle("金价看板")]
[assembly:AssemblyVersion("2.1.2.0")]
static class Boot {
 public static string folder;
 public static bool test;
 public static byte[] Resource(string k){
  using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(k))
  using(var m=new MemoryStream()){s.CopyTo(m);return m.ToArray();}
 }
 public static string Read(string k){return Encoding.UTF8.GetString(Resource(k)).TrimStart('\ufeff');}
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [STAThread] static void Main(string[] args){
  test=args.Length==1&&args[0]=="--test";
  folder=test?Path.Combine(Environment.CurrentDirectory,"check"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"GoldPriceBoard");
  try{
   Directory.CreateDirectory(folder);
   using(var gate=new System.Threading.Mutex(false,test?"GPBoardTest":"GPBoardMain212")){
    bool first;
    try{first=gate.WaitOne(0);}catch(System.Threading.AbandonedMutexException){first=true;}
    if(!first){using(var signal=System.Threading.EventWaitHandle.OpenExisting("GPBoardShow212"))signal.Set();return;}
    AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{
     string k=new AssemblyName(e.Name).Name;
     if(k=="Microsoft.Web.WebView2.Core"||k=="Microsoft.Web.WebView2.WinForms")return Assembly.Load(Resource(k));
     return null;
    };
    SetProcessDPIAware();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
    ServicePointManager.DefaultConnectionLimit=8;
    try{Run();}finally{gate.ReleaseMutex();}
   }
  }catch(Exception ex){Fail(ex);}
 }
 static void Run(){Application.Run(new Board());}
 public static void Fail(Exception ex){
  if(test)File.WriteAllText(Path.Combine(folder,"error.txt"),ex.ToString());
  else MessageBox.Show("启动失败，请检查 Microsoft Edge WebView2 运行时。\n"+ex.Message,"金价看板");
 }
}
class Board:Form {
 const string Home="https://goldboard.invalid/";
 const string Api="https://api.jijinhao.com/";
 const string Fx="https://api.frankfurter.dev/v1/latest?from=USD&to=CNY";
 static readonly string[] codes={"JO_71","JO_92233","JO_9753","JO_92232","JO_92229","JO_76","JO_74"};
 readonly WebView2 view=new WebView2{Dock=DockStyle.Fill};
 readonly HttpClient client=new HttpClient(new HttpClientHandler{AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate,UseCookies=false}){Timeout=TimeSpan.FromSeconds(12),MaxResponseContentBufferSize=6000000};
 readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=20000000};
 readonly HashSet<string> pending=new HashSet<string>();
 readonly NotifyIcon tray=new NotifyIcon();
 readonly Timer poll=new Timer();
 readonly System.Threading.EventWaitHandle signal=new System.Threading.EventWaitHandle(false,System.Threading.EventResetMode.AutoReset,Boot.test?"GPBoardShowTest2":"GPBoardShow212");
 bool mini,closing,ready,simulateOffline;
 Rectangle normal;
 float scale;
 string pos=Path.Combine(Boot.folder,"bounds.txt");
 CoreWebView2 core{get{return view.CoreWebView2;}}
 [DllImport("user32.dll")] static extern bool ReleaseCapture();
 [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h,int m,IntPtr w,IntPtr l);
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int attr,ref int v,int size);
 int P(int v){return (int)Math.Round(v*scale);}
 Size Compact(){return new Size(P(324),P(104));}
 Size Smallest(){return new Size(P(428),P(490));}
 public Board(){
  Text="金价看板";
  FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
  AutoScaleMode=AutoScaleMode.None;BackColor=Color.FromArgb(18,22,31);
  using(var g=CreateGraphics())scale=g.DpiX/96f;
  var iconData=new MemoryStream(Boot.Resource("winIcon"),false);
  Icon=new Icon(iconData,SystemInformation.IconSize);
  iconData.Position=0;
  var smallIcon=new Icon(iconData,SystemInformation.SmallIconSize);
  int corner=2;try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}
  var area=Screen.PrimaryScreen.WorkingArea;MinimumSize=Smallest();
  Width=Math.Min(P(550),area.Width-16);Height=Math.Min(P(694),area.Height-18);
  Left=area.Right-Width-P(20);Top=area.Bottom-Height-P(12);
  try{if(File.Exists(pos)){
   var a=Array.ConvertAll(File.ReadAllText(pos).Split(','),int.Parse);
   var rect=new Rectangle(a[0],a[1],a[2],a[3]);
   if(Screen.FromRectangle(rect).WorkingArea.Contains(rect))Bounds=rect;
  }}catch{}
  normal=Bounds;
  Controls.Add(view);
  tray.Icon=smallIcon;tray.Text=Text;tray.DoubleClick+=delegate{Restore();};tray.BalloonTipClicked+=delegate{Restore();};
  var menu=new ContextMenuStrip();
  menu.Items.Add("显示金价看板",null,(s,e)=>Restore());
  menu.Items.Add("切换迷你模式",null,(s,e)=>{Restore();Post("mini","");});
  menu.Items.Add("刷新行情",null,(s,e)=>Post("refresh",""));
  menu.Items.Add("退出",null,(s,e)=>Close());tray.ContextMenuStrip=menu;
  tray.Visible=!Boot.test;
  var timer=new Timer{Interval=600};timer.Tick+=delegate{if(signal.WaitOne(0))Restore();};timer.Start();
  poll.Tick+=delegate{poll.Stop();Post("poll","");};
  FormClosed+=delegate{
   closing=true;timer.Dispose();poll.Dispose();signal.Dispose();tray.Visible=false;tray.Dispose();smallIcon.Dispose();iconData.Dispose();menu.Dispose();client.Dispose();
   try{var b=mini||WindowState!=FormWindowState.Normal?normal:Bounds;
   File.WriteAllText(pos,string.Join(",",b.X,b.Y,b.Width,b.Height));}catch{}
  };
  ResizeEnd+=delegate{if(!mini&&WindowState==FormWindowState.Normal)normal=Bounds;};
  Shown+=async delegate{
   try{
    var path=Path.Combine(Boot.folder,"sdk2365");Directory.CreateDirectory(path);
    var file=Path.Combine(path,"WebView2Loader.dll");var bytes=Boot.Resource("loader");
    if(!File.Exists(file)||!System.Linq.Enumerable.SequenceEqual(bytes,File.ReadAllBytes(file)))File.WriteAllBytes(file,bytes);
    CoreWebView2Environment.SetLoaderDllFolderPath(path);
    var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Boot.folder,"WebData"));
    if(closing)return;
    await view.EnsureCoreWebView2Async(env);if(closing)return;
    core.Settings.AreDevToolsEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;
    core.Settings.IsZoomControlEnabled=false;core.Settings.IsStatusBarEnabled=false;
    core.Settings.AreBrowserAcceleratorKeysEnabled=false;
    core.NewWindowRequested+=(s,e)=>e.Handled=true;
    core.NavigationStarting+=(s,e)=>{if(e.Uri!=Home)e.Cancel=true;};
    core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
    core.WebResourceRequested+=(s,e)=>{
     bool ok=e.Request.Uri==Home;
     var html=ok?Boot.Read("index").Replace("/*LOGO*/",Convert.ToBase64String(Boot.Resource("brand"))).Replace("/*APP*/",Boot.Read("portfolio")+"\n"+Boot.Read("app")):"";
     e.Response=env.CreateWebResourceResponse(new MemoryStream(Encoding.UTF8.GetBytes(html)),ok?200:404,ok?"OK":"Not found","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
    };
    core.WebMessageReceived+=Message;
    core.Navigate(Home);
    if(Boot.test)await Check();
   }catch(Exception ex){if(!closing){Boot.Fail(ex);Close();}}
  };
 }
 void Restore(){if(!Visible)Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Activate();BringToFront();}
 void Mini(bool value){
  if(value==mini)return;
  if(WindowState!=FormWindowState.Normal)WindowState=FormWindowState.Normal;
  var a=Screen.FromControl(this).WorkingArea;
  if(value)normal=Bounds;
  mini=value;MinimumSize=mini?Compact():Smallest();
  var size=mini?Compact():normal.Size;
  var x=Right-size.Width;var y=Bottom-size.Height;
  Bounds=new Rectangle(Math.Max(a.Left,Math.Min(x,a.Right-size.Width)),Math.Max(a.Top,Math.Min(y,a.Bottom-size.Height)),size.Width,size.Height);
  if(!mini)normal=Bounds;
 }
 void Post(string kind,string text,string key=""){
  if(!closing&&core!=null)core.PostWebMessageAsString(json.Serialize(new{kind,text,key}));
 }
 static string Url(string key){
  if(key=="prices")return Api+"quoteCenter/realTime.htm?codes="+string.Join(",",codes);
  if(key=="fx")return Fx;
  var parts=key.Split('-');if(parts.Length!=2||Array.IndexOf(codes,parts[1])<0)return null;
  string method=parts[0]=="day"?"todayMin":parts[0]=="five"?"fourDaysMin":parts[0]=="long"?"kDataList":null;
  return method==null?null:Api+"sQuoteCenter/"+method+".htm?code="+parts[1]+(method=="kDataList"?"&pageSize=100":"");
 }
 // Public product quotes only. The request never includes holdings or credentials.
 static HttpRequestMessage QuoteRequest(string key){
  var parts=key.Split('-');
  if(parts.Length==2&&(parts[1]=="ICBC"||parts[1]=="CZB")){
   string method=parts[0]=="spot"?"cfGetLatestPriceInfo":parts[0]=="day"?"cfGetPriceTrendChart":parts[0]=="long"?"cfGetQuotesPriceKLine":null;
   if(method==null)return null;
   var item=new Dictionary<string,string>{{"productSku",parts[1]=="ICBC"?"2005453243":"1961543816"}};
   if(parts[0]=="long")item["periodType"]="y1";
   if(parts[0]=="day"){item["appChannel"]="11";item["beginTime"]="";item["priceType"]="buy";}
   var body=new JavaScriptSerializer().Serialize(new{reqData=item});
   return new HttpRequestMessage(HttpMethod.Post,"https://api.jdjygold.com/gw2/generic/hj/h5/m/"+method){Content=new StringContent(body,Encoding.UTF8,"application/json")};
  }
  var url=Url(key);
  return url==null?null:new HttpRequestMessage(HttpMethod.Get,url);
 }
 async Task Fetch(string key){
  if(simulateOffline){Post("error","",key);return;}
  if(!pending.Add(key))return;
  try{
   using(var req=QuoteRequest(key)){
    if(req==null){Post("error","",key);return;}
    req.Headers.UserAgent.ParseAdd("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36");
    if(key!="fx"&&req.Method==HttpMethod.Get)req.Headers.Referrer=new Uri("https://quote.cngold.org/");
    using(var resp=await client.SendAsync(req)){
     resp.EnsureSuccessStatusCode();
     string data=Encoding.UTF8.GetString(await resp.Content.ReadAsByteArrayAsync());
     Post("data",data,key);
    }
   }
  }catch(Exception){Post("error","",key);}finally{pending.Remove(key);}
 }
 async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
  if(closing||e.Source!=Home)return;
  try{
   var msg=e.TryGetWebMessageAsString();int p=msg.IndexOf('|');
   string k=p<0?msg:msg.Substring(0,p),v=p<0?"":msg.Substring(p+1);
   switch(k){
    case "ready":ready=true;break;
    case "interval":
     poll.Stop();
     if(v=="15"||v=="30"||v=="60"||v=="180"){poll.Interval=int.Parse(v)*1000;poll.Start();}
     break;
    case "get":await Fetch(v);break;
    case "drag":case "size":
     if(WindowState==FormWindowState.Normal&&(k=="drag"||!mini)){
      ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)(k=="drag"?2:17),IntPtr.Zero);
     }break;
    case "mini":Mini(v=="1");break;
    case "pin":TopMost=v=="1";break;
    case "close":BeginInvoke(new Action(Close));break;
    case "min":WindowState=FormWindowState.Minimized;break;
    case "max":if(!mini){
     MaximizedBounds=Screen.FromControl(this).WorkingArea;
     if(WindowState==FormWindowState.Normal)normal=Bounds;
     WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;
    }break;
    case "tray":if(!Boot.test)Hide();break;
    case "tip":if(v.Length<64)tray.Text=v;break;
    case "alert":if(!Boot.test&&v.Length<150){tray.ShowBalloonTip(8000,"金价到价提醒",v,ToolTipIcon.Info);}break;
    case "chime":if(!Boot.test)System.Media.SystemSounds.Asterisk.Play();break;
    case "license":BeginInvoke(new Action(()=>MessageBox.Show(this,Boot.Read("license"),"WebView2")));break;
    case "export":
     if(!v.StartsWith("时间,")||v.Length>900000)break;
     BeginInvoke(new Action(()=>{
      try{
       using(var dlg=new SaveFileDialog{Filter="CSV 表格|*.csv",FileName="金价走势-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".csv"}){
        if(dlg.ShowDialog(this)==DialogResult.OK)File.WriteAllText(dlg.FileName,v,new UTF8Encoding(true));
       }
      }catch(Exception){Post("notice","保存失败，请检查文件是否已打开或选择其他位置");}
     }));break;
   }
  }catch(Exception){Post("notice","操作未完成，请重试");}
 }
 async Task Check(){
  using(var icon=Icon.ToBitmap())icon.Save(Path.Combine(Boot.folder,"taskbar.png"),System.Drawing.Imaging.ImageFormat.Png);
  using(var icon=tray.Icon.ToBitmap())icon.Save(Path.Combine(Boot.folder,"tray.png"),System.Drawing.Imaging.ImageFormat.Png);
  for(int i=0;i<140&&!closing;i++){await Task.Delay(120);if(ready&&await core.ExecuteScriptAsync("!!document.querySelector('#plot path[data-line]') && !!state.fx && !!state.quotes.JO_92233")=="true")break;}
  if(closing)return;
  foreach(string page in new[]{"market","world","silver","silverLocal","silverFx","platinum","platinumLocal","platinumFx","five","long","calc","alerts","settings","icbc","czb","entry","holdings","bankSmall","silverSmall","platinumSmall","small","mini"}){
   if(page=="bankSmall"){Size=new Size(P(428),P(490));}
   await core.ExecuteScriptAsync("testPage('"+page+"')");
   bool metal=page.StartsWith("silver")||page.StartsWith("platinum");
   if(metal||page=="world"||page=="five"||page=="long"||page=="icbc"||page=="czb"||page=="bankSmall"){
    for(int i=0;i<65;i++){await Task.Delay(200);if(await core.ExecuteScriptAsync("!pending.size")=="true")break;}
   }
   await Task.Delay(350);
   using(var f=File.Create(Path.Combine(Boot.folder,page+".png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
   if(metal)File.WriteAllText(Path.Combine(Boot.folder,"metals.txt"),await core.ExecuteScriptAsync("testMetal('"+page+"')"));
   if(page=="bankSmall")File.WriteAllText(Path.Combine(Boot.folder,"portfolio.txt"),await core.ExecuteScriptAsync("(()=>{try{return testBook()}catch(e){return e.stack}})()"));
  }
  File.WriteAllText(Path.Combine(Boot.folder,"test.txt"),await core.ExecuteScriptAsync("testApp()"));
  simulateOffline=true;
  await core.ExecuteScriptAsync("toggleMini();state.rules=[{key:keys[1],limit:1,lower:false}];tab('market');if(state.fx)state.fx.at=0;save('rules211',[]);");
  await Task.Delay(300);
  Hide();poll.Stop();poll.Interval=250;poll.Start();
  for(int i=0;i<30;i++){
   await Task.Delay(150);
   if(await core.ExecuteScriptAsync("failure.has('prices')&&failure.has('fx')")=="true")break;
  }
  File.WriteAllText(Path.Combine(Boot.folder,"offline.txt"),await core.ExecuteScriptAsync("({banks:bankLive.size,hiddenPoll:failure.has('prices'),cached:!state.online&&state.quotes.JO_71.price>0&&points.length>10,label:document.querySelector('#health').textContent,silent:state.rules.every(r=>!r.hit)})"));
  Close();
 }
}

