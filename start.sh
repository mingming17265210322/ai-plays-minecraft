#!/usr/bin/env bash
# 启动 Minecraft 服务端 + AI 玩家（后台运行）
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT" || exit 1
source "$ROOT/env.sh"
if [ ! -s "$ROOT/server/server.jar" ]; then echo "[错误] 还没装好：先运行 ./install.sh"; exit 1; fi
if [ ! -d "$ROOT/bot/node_modules/mineflayer" ]; then echo "[错误] AI 依赖没装：先运行 ./install.sh"; exit 1; fi
if [ -z "${LLM_KEY:-}" ] && ! node -e "const c=require('./bot/config.json');process.exit(c.llmKey&&String(c.llmKey).trim()?0:1)" 2>/dev/null; then
  echo "[错误] 还没填大模型 key：编辑 bot/config.json，把 llmKey 填上"; exit 1
fi
if [ -f "$ROOT/server/server.pid" ] && kill -0 "$(cat "$ROOT/server/server.pid")" 2>/dev/null; then
  echo "[跳过] 服务端已经在跑了（PID $(cat "$ROOT/server/server.pid")）"
else
  cd "$ROOT/server" || exit 1
  : > "$ROOT/server/console.log"
  nohup java -Xms1G -Xmx2G -jar server.jar nogui >> "$ROOT/server/console.log" 2>&1 &
  echo $! > "$ROOT/server/server.pid"
  echo "服务端启动中（PID $(cat "$ROOT/server/server.pid")）..."
fi
WAITED=0
while [ "$WAITED" -lt 120 ]; do
  if grep -q 'Done (' "$ROOT/server/console.log" 2>/dev/null; then break; fi
  if ! kill -0 "$(cat "$ROOT/server/server.pid")" 2>/dev/null; then
    echo "[错误] 服务端启动失败，看日志：$ROOT/server/console.log"; tail -n 15 "$ROOT/server/console.log" 2>/dev/null; exit 1
  fi
  sleep 2; WAITED=$((WAITED + 2))
done
if [ "$WAITED" -ge 120 ]; then echo "[提示] 等了 120 秒还在加载，第一次生成世界会慢一点"
else echo "[OK] 服务端已就绪，用时 ${WAITED}s"; fi
if [ -f "$ROOT/bot/bot.pid" ] && kill -0 "$(cat "$ROOT/bot/bot.pid")" 2>/dev/null; then
  echo "[跳过] AI 循环已经在跑了（PID $(cat "$ROOT/bot/bot.pid")）"
else
  cd "$ROOT/bot" || exit 1
  nohup bash "$ROOT/bot/run.sh" >> "$ROOT/bot/bot-console.log" 2>&1 &
  echo $! > "$ROOT/bot/bot.pid"
  sleep 1
  echo "[OK] AI 玩家已启动（PID $(cat "$ROOT/bot/bot.pid")）"
fi
echo ""
echo "全部启动完成：打开 Minecraft Java 版 1.20.1，多人游戏 -> 添加服务器 -> 地址填 127.0.0.1"
echo "日志：tail -f server/console.log / tail -f bot/ai.log ；关闭：./stop.sh"
