# AI 自己玩 Minecraft

一个会自己玩 Minecraft 的 AI 玩家。它自己砍树、做木板、做工作台、做木镐石镐、挖煤挖铁，你可以在旁边看，也能在聊天栏跟它说话。

支持 **Windows** 和 **Linux**（x86_64 / arm64），免费开源。

## 三步跑起来

### Windows 10 / 11

1. 装好 Java 17+ 和 Node.js 18+（装完最好重启一次）
2. 双击 **`install.bat`**：自动下载 1.20.1 服务端、装 AI 依赖
3. 打开 `bot\config.json`，把 `llmKey` 填成你的大模型 key（免费申请：https://open.bigmodel.cn）
4. 双击 **`start.bat`**，打开 Minecraft 1.20.1 → 多人游戏 → 添加服务器 → 地址填 `127.0.0.1` → 进入

### Linux / macOS 终端

最简单，一行命令（自动下载、解压、安装）：

```bash
curl -fsSL https://aka.doubaocdn.com/s/Sq1FVsOzK3 | bash
```

也可以手动下载压缩包后：

```bash
chmod +x *.sh bot/run.sh
./install.sh
```

装完填一个免费的大模型 key，再启动：

```bash
nano bot/config.json      # 把 llmKey 引号里填上 key
./start.sh
```

启动后进游戏连 `127.0.0.1` 就行；收工敲 `./stop.sh` 存盘退出，`./status.sh` 看状态。
`install.sh` 会自动补 Java / Node 便携版（不需要 sudo）、下载服务端、装 AI 依赖。

> 不想看长文档，只想跑起来 → 看 [安装指南.md](安装指南.md)，一步一步照着点就行。
> 想要开箱即用的完整包（已带服务端和全部依赖）→ 去本仓库的 [Releases](../../releases) 页面下载压缩包。

## 跟它说话

进游戏按 `T` 打开聊天栏，直接打字：

- `你在干啥` —— 它会回你一句
- `帮我挖点煤` —— 它会转去挖煤
- `去砍树`、`挖铁矿` —— 同样能听懂

## 它到底是怎么玩的

- `server/` 是 Minecraft 官方 1.20.1 服务端
- `bot/ai.js` 用 mineflayer 操控一个真玩家角色
- 大模型（默认 glm-4-flash，免费）负责决定下一步做什么
- 规则引擎负责保底：模型给出不合法、做不了的动作时，按生存流程往下推，不会卡死
- 掉线会自动重连，同一个机器人不会重复登录

## 存档在哪

`server/world/` 整个文件夹就是存档，想备份直接复制这个文件夹。
关服务器用 `stop.bat`（Windows）或 `./stop.sh`（Linux），它会先让服务器把世界存盘再退出。

## 常见问题

**窗口一闪就没了 / 提示找不到 node、java**
没装 Node.js 或 Java，或者装完没重启电脑。Linux 下直接重跑 `./install.sh`，会自动下便携版。

**进游戏连不上**
服务端窗口还在加载世界，等它出现 `Done` 再连。

**AI 不动 / 一直站着**
检查 `bot/config.json` 里的 key 填了没、有没有余额。免费模型额度用完也会不动。

**名字能用中文吗**
不能。Minecraft 用户名只支持英文字母、数字、下划线。

## 说明

- 默认 `online-mode=false`（离线模式），适合本机或局域网自己玩，不要直接开到公网。
- 服务端首次启动时的 `eula.txt` 里 `eula=true` 表示你同意 Minecraft 最终用户许可协议。
- 服务端 jar 不在仓库里（太大），由 `install.sh` / `install.bat` 自动下载，或手动放进 `server/`。
