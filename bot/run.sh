#!/usr/bin/env bash
# AI 玩家守护循环：掉线 / 崩溃后 5 秒自动重连
cd "$(dirname "$0")" || exit 1
while true; do
  node "$(pwd)/ai.js"
  echo "[run.sh] AI 退出，5 秒后重连..."
  sleep 5
done
