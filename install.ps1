# AI 自己玩 Minecraft —— 一键安装脚本
# 作用：检查环境、下载服务端、装好 AI 依赖。跑完只要填个 key 就能玩。
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

Write-Host ""
Write-Host "=== AI 自己玩 Minecraft · 安装 ===" -ForegroundColor Cyan
Write-Host ""

# 1. Node.js
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "[错误] 没装 Node.js" -ForegroundColor Red
  Write-Host "       去 https://nodejs.org/zh-cn 下 LTS 版，装完重启电脑再运行本脚本"
  exit 1
}
Write-Host ("[OK] Node.js " + (node -v))

# 2. Java
$java = Get-Command java -ErrorAction SilentlyContinue
if (-not $java) {
  Write-Host "[错误] 没装 Java" -ForegroundColor Red
  Write-Host "       去 https://adoptium.net/zh-CN/temurin/releases/?version=17 下 JDK 17+，装完重启电脑"
  exit 1
}
$ErrorActionPreference = 'Continue'
$javaVer = (java -version 2>&1 | Select-Object -First 1)
$ErrorActionPreference = 'Stop'
Write-Host ("[OK] Java " + $javaVer)

# 3. 服务端 server.jar
$serverDir = Join-Path $root 'server'
if (-not (Test-Path $serverDir)) { New-Item -ItemType Directory -Path $serverDir | Out-Null }
$jar = Join-Path $serverDir 'server.jar'
if (Test-Path $jar) {
  Write-Host "[OK] 服务端已存在，跳过下载"
} else {
  Write-Host "正在下载 Minecraft 1.20.1 官方服务端（约 46 MB）..."
  $url = 'https://piston-data.mojang.com/v1/objects/84194a2f286ef7c14ed7ce0090dba59902951553/server.jar'
  try {
    Invoke-WebRequest -Uri $url -OutFile $jar -UseBasicParsing -TimeoutSec 600
    Write-Host ("[OK] 服务端下载完成 " + [math]::Round((Get-Item $jar).Length/1MB,1) + " MB")
  } catch {
    Write-Host "[错误] 服务端下载失败：网络问题，换个时间再试，或手动下载下面的文件放进 server 文件夹：" -ForegroundColor Red
    Write-Host $url
    exit 1
  }
}

# 4. 同意 EULA
Set-Content -Path (Join-Path $serverDir 'eula.txt') -Value 'eula=true' -Encoding ASCII

# 5. AI 依赖
Write-Host "正在安装 AI 依赖（第一次约 1-3 分钟）..."
Push-Location (Join-Path $root 'bot')
try {
  $ErrorActionPreference = 'Continue'
  npm install --registry=https://registry.npmmirror.com --no-audit --no-fund 2>&1 | Out-Null
  $ErrorActionPreference = 'Stop'
  Write-Host "[OK] 依赖装好了"
} catch {
  Write-Host "[错误] 依赖安装失败，检查网络后重跑本脚本" -ForegroundColor Red
  Pop-Location
  exit 1
}
Pop-Location

# 6. 检查 key
$cfgPath = Join-Path $root 'bot\config.json'
$keyOk = $false
if (Test-Path $cfgPath) {
  try {
    $cfg = Get-Content $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($cfg.llmKey -and $cfg.llmKey.Trim().Length -gt 0) { $keyOk = $true }
  } catch {}
}

Write-Host ""
if ($keyOk) {
  Write-Host "=== 全部就绪 ===" -ForegroundColor Green
  Write-Host "现在双击 start.bat 就能玩"
} else {
  Write-Host "=== 还差最后一步：填大模型 key ===" -ForegroundColor Yellow
  Write-Host "1) 打开 https://open.bigmodel.cn 注册（手机号，免费）"
  Write-Host "2) 左边点「API Keys」→「创建 API Key」，复制那串字符"
  Write-Host "3) 用记事本打开 bot\config.json，把 llmKey 后面两个引号中间粘贴进去"
  Write-Host "4) 保存，然后双击 start.bat"
}
Write-Host ""
