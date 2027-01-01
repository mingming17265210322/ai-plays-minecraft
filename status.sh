#!/usr/bin/env bash
# 查看运行状态
ROOT="$(cd "$(dirname "$0")" && pwd)"
echo "== 服务端 =="
if [ -f "$ROOT/server/server.pid" ] && kill -0 "$(cat "$ROOT/server/server.pid")" 2>/dev/null; then echo "运行中（PID $(cat "$ROOT/server/server.pid")）"; else echo "未运行"; fi
echo "== AI 玩家 =="
if [ -f "$ROOT/bot/bot.pid" ] && kill -0 "$(cat "$ROOT/bot/bot.pid")" 2>/dev/null; then echo "运行中（PID $(cat "$ROOT/bot/bot.pid")）"; else echo "未运行"; fi
echo "-- 最近日志 --"
tail -n 8 "$ROOT/bot/ai.log" 2>/dev/null || echo "（还没有日志）"
