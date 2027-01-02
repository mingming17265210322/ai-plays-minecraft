#!/usr/bin/env bash
# AI玩MC · Linux 一键安装
# 自动下载压缩包、解压到 ~/mcai-linux，并运行安装脚本。
# 用法：curl -fsSL <本脚本地址> | bash
set -e
URL="${MCM_URL:-https://aka.doubaocdn.com/s/3ULB4jnRSP}"
DIR="${MCM_DIR:-$HOME/mcai-linux}"
echo ""
echo "=== AI 自己玩 Minecraft · Linux 一键安装 ==="
echo "目录：$DIR"
mkdir -p "$DIR"
TMP="$DIR/AI玩MC-Linux版.zip"
echo "正在下载 Linux 版压缩包（约 46 MB）..."
if command -v curl >/dev/null 2>&1; then
  curl -fL --retry 3 --connect-timeout 20 -o "$TMP" "$URL"
elif command -v wget >/dev/null 2>&1; then
  wget -O "$TMP" "$URL"
else
  echo "[错误] 系统里没有 curl 也没有 wget，请先安装其中一个"; exit 1
fi
echo "正在解压..."
cd "$DIR"
if command -v unzip >/dev/null 2>&1; then
  unzip -oq "$TMP"
else
  python3 -m zipfile -e "$TMP" . || { echo "[错误] 没有 unzip，也没有 python3"; exit 1; }
fi
rm -f "$TMP"
if [ -f "$DIR/install.sh" ]; then
  cd "$DIR"
elif [ -f "$DIR/mcai-linux/install.sh" ]; then
  cd "$DIR/mcai-linux"
else
  echo "[错误] 解压后没找到 install.sh"; exit 1
fi
chmod +x *.sh bot/run.sh 2>/dev/null || true
bash ./install.sh
