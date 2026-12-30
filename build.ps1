$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
 node --check portfolio.js
 if($LASTEXITCODE){ throw "Portfolio JavaScript error" }
 node --check app.js
 if($LASTEXITCODE){ throw 'JavaScript error' }
 $sdk='sdk'
 if(!(Test-Path "$sdk/lib/net45/Microsoft.Web.WebView2.Core.dll")){
        Invoke-WebRequest -UseBasicParsing 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2365.46/microsoft.web.webview2.1.0.2365.46.nupkg' -OutFile sdk.zip
        if((Get-FileHash sdk.zip).Hash -ne '1B0146D842344B8462520FB38AD8EFF46E52031C19B955376C227BEC619FAEFD'){throw 'SDK checksum failed'}
        Expand-Archive -LiteralPath sdk.zip -DestinationPath $sdk -Force
 }
 $flags=@('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/win32icon:my_icon.ico','/res:my_icon.ico,winIcon','/res:art/small.svg,brand','/out:GoldPriceWidget-v2.1.2.exe','/r:System.Net.Http.dll','/r:System.Web.Extensions.dll','/res:index.html,index','/res:app.js,app','/res:portfolio.js,portfolio',"/res:$sdk/LICENSE.txt,license","/res:$sdk/runtimes/win-x64/native/WebView2Loader.dll,loader")
 foreach($n in 'Microsoft.Web.WebView2.Core','Microsoft.Web.WebView2.WinForms'){
   $flags+="/r:$sdk/lib/net45/$n.dll"
   $flags+="/res:$sdk/lib/net45/$n.dll,$n"
 }
 & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" @flags Main.cs
 if($LASTEXITCODE){ throw 'Build failed' }
} finally {Pop-Location}

