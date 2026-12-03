$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$build = Join-Path $root 'build'
$dist = Join-Path $root 'dist'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'

Remove-Item $build -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $build, $dist | Out-Null
$ico = Join-Path $build 'jarvis.ico'

Write-Host '1/3 Icon...'
& (Join-Path $PSScriptRoot 'make-icon.ps1') -Out $ico -PngDir (Join-Path $root 'public')

Write-Host '2/3 Jarvis.exe...'
& $csc /nologo /target:winexe /optimize+ "/win32icon:$ico" `
  /r:System.Windows.Forms.dll /r:System.Management.dll /r:System.Web.Extensions.dll `
  "/out:$build\Jarvis.exe" (Join-Path $PSScriptRoot 'Launcher.cs')
if ($LASTEXITCODE -ne 0) { throw 'Compiling Jarvis.exe failed.' }

Write-Host '3/3 Jarvis-Setup.exe...'
$res = @(
  "/resource:$build\Jarvis.exe,Jarvis.exe",
  "/resource:$ico,jarvis.ico",
  "/resource:$root\server.js,server.js",
  "/resource:$root\agenda.js,agenda.js",
  "/resource:$root\meetings.js,meetings.js",
  "/resource:$root\transcribe.js,transcribe.js",
  "/resource:$root\summary.js,summary.js",
  "/resource:$root\providers.js,providers.js",
  "/resource:$root\connector.js,connector.js",
  "/resource:$root\tools.js,tools.js",
  "/resource:$root\focus.js,focus.js",
  "/resource:$root\public\index.html,index.html",
  "/resource:$root\public\style.css,style.css",
  "/resource:$root\public\app.js,app.js",
  "/resource:$root\public\sphere.js,sphere.js",
  "/resource:$root\public\notes.js,notes.js",
  "/resource:$root\public\focus-ui.js,focus-ui.js",
  "/resource:$root\public\templates-ui.js,templates-ui.js",
  "/resource:$root\public\tools-ui.js,tools-ui.js",
  "/resource:$root\public\mail-ui.js,mail-ui.js",
  "/resource:$root\public\i18n.js,i18n.js",
  "/resource:$root\public\i18n-es.js,i18n-es.js",
  "/resource:$root\public\i18n-pt.js,i18n-pt.js",
  "/resource:$root\public\i18n-ru.js,i18n-ru.js",
  "/resource:$root\public\i18n-zh.js,i18n-zh.js",
  "/resource:$root\public\i18n-ja.js,i18n-ja.js",
  "/resource:$root\public\i18n-hi.js,i18n-hi.js",
  "/resource:$root\public\i18n-bn.js,i18n-bn.js",
  "/resource:$root\public\i18n-ar.js,i18n-ar.js",
  "/resource:$root\languages.js,languages.js",
  "/resource:$root\mailer.js,mailer.js",
  "/resource:$root\public\manifest.webmanifest,manifest.webmanifest",
  "/resource:$root\public\icon-192.png,icon-192.png",
  "/resource:$root\public\icon-512.png,icon-512.png"
)
$target = Join-Path $dist 'Jarvis-Setup.exe'
& $csc /nologo /target:winexe /optimize+ "/win32icon:$ico" `
  /r:System.Windows.Forms.dll /r:System.Management.dll /r:System.Drawing.dll /r:Microsoft.CSharp.dll /r:System.Core.dll `
  @res "/out:$target" (Join-Path $PSScriptRoot 'Setup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Compiling the installer failed.' }

Write-Host "Done: $target"
