#!/usr/bin/env bash
# AI 自己玩 Minecraft · Linux 一键安装脚本
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT" || exit 1
CYAN='\033[36m'; GREEN='\033[32m'; YELLOW='\033[33m'; RED='\033[31m'; RESET='\033[0m'
say()  { printf "${CYAN}%s${RESET}\n" "$*"; }
ok()   { printf "${GREEN}[OK]${RESET} %s\n" "$*"; }
warn() { printf "${YELLOW}[提示]${RESET} %s\n" "$*"; }
err()  { printf "${RED}[错误]${RESET} %s\n" "$*"; }
say ""; say "=== AI 自己玩 Minecraft · Linux 安装 ==="; say ""
if command -v curl >/dev/null 2>&1; then DL_TOOL="curl"
elif command -v wget >/dev/null 2>&1; then DL_TOOL="wget"
else err "系统里没有 curl 也没有 wget，先装一个：sudo apt install -y curl"; exit 1; fi
dl() { if [ "$DL_TOOL" = "curl" ]; then curl -fL --retry 3 --connect-timeout 20 -o "$2" "$1"; else wget -O "$2" --tries=3 "$1"; fi; }
mkdir -p "$ROOT/.runtime"
source "$ROOT/env.sh"
ARCH="$(uname -m)"
case "$ARCH" in
  x86_64|amd64) NODE_ARCH="x64"; JAVA_ARCH="x64" ;;
  aarch64|arm64) NODE_ARCH="arm64"; JAVA_ARCH="aarch64" ;;
  *) NODE_ARCH=""; JAVA_ARCH="" ;;
esac
node_major() { command -v node >/dev/null 2>&1 && node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0; }
NM="$(node_major)"
if [ "${NM:-0}" -ge 18 ] 2>/dev/null; then ok "Node.js $(node -v)"
else
  warn "没找到 Node.js 18+，尝试自动下载便携版（约 25 MB）..."
  if [ -n "$NODE_ARCH" ]; then
    NODE_VER="v20.18.1"; NODE_DIR="$ROOT/.runtime/node"; mkdir -p "$NODE_DIR"; TMP_TAR="$ROOT/.runtime/node.tar.xz"
    if dl "https://nodejs.org/dist/$NODE_VER/node-$NODE_VER-linux-$NODE_ARCH.tar.xz" "$TMP_TAR"; then
      tar -xJf "$TMP_TAR" -C "$NODE_DIR" --strip-components=1 && rm -f "$TMP_TAR"
      export PATH="$NODE_DIR/bin:$PATH"; ok "Node.js $(node -v)（便携版）"
    else err "Node.js 下载失败，请手动安装 Node.js 18+"; exit 1; fi
  else err "不支持的系统架构 $ARCH"; exit 1; fi
fi
java_major() { command -v java >/dev/null 2>&1 || { echo 0; return; }; v="$(java -version 2>&1 | head -1 | sed -n 's/.*version "\([^"]*\)".*/\1/p')"; case "$v" in 1.*) echo "${v#1.}" | cut -d. -f1 ;; *) echo "${v%%.*}" ;; esac; }
JM="$(java_major)"
if [ "${JM:-0}" -ge 17 ] 2>/dev/null; then ok "$(java -version 2>&1 | head -1)"
else
  warn "没找到 Java 17+，尝试自动下载便携版 JRE（约 45 MB）..."
  if [ -n "$JAVA_ARCH" ]; then
    JAVA_DIR="$ROOT/.runtime/java"; mkdir -p "$JAVA_DIR"; TMP_JAVA="$ROOT/.runtime/java.tar.gz"
    if dl "https://api.adoptium.net/v3/binary/latest/17/ga/linux/$JAVA_ARCH/jre/hotspot/normal/eclipse" "$TMP_JAVA"; then
      tar -xzf "$TMP_JAVA" -C "$JAVA_DIR" --strip-components=1 && rm -f "$TMP_JAVA"
      export JAVA_HOME="$JAVA_DIR"; export PATH="$JAVA_DIR/bin:$PATH"; ok "$(java -version 2>&1 | head -1)（便携版）"
    else err "Java 下载失败，请手动安装 Java 17+"; exit 1; fi
  else err "不支持的系统架构 $ARCH"; exit 1; fi
fi
mkdir -p "$ROOT/server"; JAR="$ROOT/server/server.jar"
if [ -s "$JAR" ]; then ok "服务端已存在，跳过下载"
else
  say "正在下载 Minecraft 1.20.1 官方服务端（约 46 MB）..."
  URL="https://piston-data.mojang.com/v1/objects/84194a2f286ef7c14ed7ce0090dba59902951553/server.jar"
  if dl "$URL" "$JAR.part" && [ -s "$JAR.part" ]; then mv "$JAR.part" "$JAR"; ok "服务端下载完成 $(du -h "$JAR" | cut -f1)"
  else rm -f "$JAR.part"; err "服务端下载失败，检查网络后重试"; exit 1; fi
fi
echo "eula=true" > "$ROOT/server/eula.txt"; ok "已同意 EULA"
say "正在安装 AI 依赖（第一次约 1-3 分钟）..."
cd "$ROOT/bot" || exit 1
if [ -d node_modules/mineflayer ] && [ -d node_modules/rcon-client ]; then ok "AI 依赖已存在"
else
  if ! npm install --registry=https://registry.npmmirror.com --no-audit --no-fund; then
    warn "国内镜像失败，换官方源重试..."
    if ! npm install --registry=https://registry.npmjs.org --no-audit --no-fund; then err "AI 依赖安装失败"; cd "$ROOT"; exit 1; fi
  fi
  ok "依赖装好了"
fi
cd "$ROOT" || exit 1
chmod +x "$ROOT"/*.sh "$ROOT/bot/run.sh" 2>/dev/null || true
KEY_OK=0
[ -n "${LLM_KEY:-}" ] && KEY_OK=1
if [ "$KEY_OK" = "0" ] && [ -f "$ROOT/bot/config.json" ]; then
  if node -e "const c=require('./bot/config.json');process.exit(c.llmKey&&String(c.llmKey).trim()?0:1)" 2>/dev/null; then KEY_OK=1; fi
fi
echo ""
if [ "$KEY_OK" = "1" ]; then printf "${GREEN}=== 全部就绪 ===${RESET}\n"; echo "现在运行 ./start.sh 就能玩"
else
  printf "${YELLOW}=== 还差最后一步：填大模型 key ===${RESET}\n"
  echo "1) 打开 https://open.bigmodel.cn 注册（手机号，免费）"
  echo "2) 左边点「API Keys」→「创建 API Key」，复制那串字符"
  echo "3) 编辑 bot/config.json，把 llmKey 后面两个引号中间粘贴进去"
  echo "4) 保存后运行 ./start.sh"
fi
echo ""
