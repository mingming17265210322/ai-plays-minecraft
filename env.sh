#!/usr/bin/env bash
# 公共环境：优先用系统自带的 Java / Node，没有就用 install.sh 下到 .runtime 里的便携版
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -x "$ROOT/.runtime/node/bin/node" ]; then
  export PATH="$ROOT/.runtime/node/bin:$PATH"
fi
if [ -x "$ROOT/.runtime/java/bin/java" ]; then
  export JAVA_HOME="$ROOT/.runtime/java"
  export PATH="$JAVA_HOME/bin:$PATH"
fi
# 系统里装了 JDK 17 但默认 java 还是旧版本时，自动找一下常见路径
if [ -z "${JAVA_HOME:-}" ]; then
  for d in /usr/lib/jvm/*17* /usr/lib/jvm/*-17-* "$HOME"/.jdks/*17*; do
    if [ -x "$d/bin/java" ]; then export JAVA_HOME="$d"; export PATH="$d/bin:$PATH"; break; fi
  done
fi
