#!/usr/bin/env bash
# 关闭 AI 玩家和 Minecraft 服务端（先让服务端存盘再退出）
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT" || exit 1
source "$ROOT/env.sh"
if [ -f "$ROOT/bot/bot.pid" ]; then kill "$(cat "$ROOT/bot/bot.pid")" 2>/dev/null || true; rm -f "$ROOT/bot/bot.pid"; fi
pkill -f "$ROOT/bot/ai.js" 2>/dev/null || true
rm -f "$ROOT/bot/bot.lock"
if [ -f "$ROOT/server/server.pid" ]; then
  SPID="$(cat "$ROOT/server/server.pid")"
  if kill -0 "$SPID" 2>/dev/null; then
    if [ -d "$ROOT/bot/node_modules/rcon-client" ]; then
      ( cd "$ROOT/bot" && timeout 15 node shutdown.js ) || true
      for i in $(seq 1 15); do kill -0 "$SPID" 2>/dev/null || break; sleep 1; done
    fi
    if kill -0 "$SPID" 2>/dev/null; then kill "$SPID" 2>/dev/null || true; sleep 3; kill -9 "$SPID" 2>/dev/null || true; fi
  fi
  rm -f "$ROOT/server/server.pid"
fi
pkill -f "$ROOT/bot/ai.js" 2>/dev/null || true
pkill -f "$ROOT/server/server.jar" 2>/dev/null || true
echo "Stopped. 存档已保存到 server/world/"
