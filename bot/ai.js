/**
 * AI 自己玩 Minecraft —— 规则推进 + 免费大模型决策
 */
const mineflayer = require('mineflayer')
const { pathfinder, Movements, goals } = require('mineflayer-pathfinder')
const mcDataLoader = require('minecraft-data')
const Vec3 = require('vec3').Vec3
const fs = require('fs')
const path = require('path')

const LOG = path.join(__dirname, 'ai.log')
function log(...a) {
  const line = '[' + new Date().toLocaleTimeString('zh-CN') + '] ' + a.join(' ')
  console.log(line)
  try { fs.appendFileSync(LOG, line + '\n') } catch (e) {}
}

let FILE_CFG = {}
try {
  const raw = fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8').replace(/^\uFEFF/, '')
  FILE_CFG = JSON.parse(raw)
} catch (e) {}

const HOST = process.env.MC_HOST || FILE_CFG.host || '127.0.0.1'
const PORT = parseInt(process.env.MC_PORT || FILE_CFG.port || '25565', 10)
const NAME = process.env.MC_NAME || FILE_CFG.name || 'AIBot'
const VERSION = process.env.MC_VERSION || FILE_CFG.version || '1.20.1'

const API_URL = process.env.LLM_URL || FILE_CFG.llmUrl || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
const API_KEY = process.env.LLM_KEY || FILE_CFG.llmKey || ''
const MODEL = process.env.LLM_MODEL || FILE_CFG.model || 'glm-4-flash'
if (!API_KEY) { log('缺少模型密钥'); process.exit(1) }

let mcData = null
let busy = false
let lastAction = ''
let sameActionCount = 0
let lastActionKey = ''

const bot = mineflayer.createBot({ host: HOST, port: PORT, username: NAME, version: VERSION, auth: 'offline' })
bot.loadPlugin(pathfinder)

// 防止同时开两个同名机器人互相踢下线
const LOCK = path.join(__dirname, 'bot.lock')
try {
  if (fs.existsSync(LOCK)) {
    const old = parseInt(fs.readFileSync(LOCK, 'utf8'), 10)
    if (old && old !== process.pid) {
      try { process.kill(old, 0); log('已经有一个机器人在跑了（PID ' + old + '），本次不启动'); process.exit(0) } catch (e) {}
    }
  }
} catch (e) {}
try { fs.writeFileSync(LOCK, String(process.pid)) } catch (e) {}
process.on('exit', () => {
  try { if (parseInt(fs.readFileSync(LOCK, 'utf8'), 10) === process.pid) fs.unlinkSync(LOCK) } catch (e) {}
})

bot.on('kicked', r => log('被踢出:', JSON.stringify(r).slice(0, 200)))
bot.on('error', e => log('连接错误:', e.message))
bot.on('end', r => { log('断开:', r); setTimeout(() => process.exit(1), 3000) })
bot.on('death', () => { log('AI 死了，准备重生'); bot.chat('我死了，等我回来') })
bot.on('spawn', () => { if (mcData) { log('重生了，坐标', fmt(bot.entity.position)); bot.chat('我回来了') } })

bot.on('chat', async (username, message) => {
  if (username === bot.username) return
  if (!message || message.startsWith('进度：')) return
  log(`[玩家说话] ${username}: ${message}`)
  pendingOrder = message
  orderAt = Date.now()
  const reply = await askChat(username, message)
  if (reply) { try { bot.chat(reply.slice(0, 120)) } catch (e) {} }
})

async function askChat(username, message) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20000)
  try {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + API_KEY },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: '你是 Minecraft 里一个自己砍树挖矿的玩家。有人跟你说话，你用一句中文口语回，20字以内，像小学生聊天那样，不要解释不要客气。' },
          { role: 'user', content: `${username} 对你说：${message}\n你现在正在：${recipeHint()}` }
        ],
        temperature: 0.85, max_tokens: 60
      }),
      signal: ctrl.signal
    })
    const j = await r.json()
    const c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content
    return c ? String(c).replace(/\s+/g, ' ').trim() : ''
  } catch (e) { return '' } finally { clearTimeout(timer) }
}

let pendingOrder = ''
let orderAt = 0

const ORDER_MAP = [
  ['煤矿', 'coal_ore'], ['煤炭', 'coal_ore'], ['煤', 'coal_ore'],
  ['铁矿', 'iron_ore'], ['铁', 'iron_ore'],
  ['钻石', 'diamond_ore'], ['金矿', 'gold_ore'], ['金子', 'gold_ore'],
  ['石头', 'stone'], ['石', 'stone'],
  ['木头', 'log'], ['原木', 'log'], ['树', 'log'], ['砍', 'log'],
  ['沙子', 'sand']
]

function parseOrder(msg) {
  if (!msg) return null
  const isWork = /挖|开采|采|弄点|找点|搞点|拿点|砍|找些/.test(msg)
  if (!isWork) return null
  for (const [k, v] of ORDER_MAP) {
    if (msg.includes(k)) return { action: 'mine', target: v }
  }
  return null
}

bot.once('spawn', () => {
  mcData = mcDataLoader(bot.version)
  const moves = new Movements(bot, mcData)
  moves.canDig = true
  bot.pathfinder.setMovements(moves)
  log('进入世界，坐标', fmt(bot.entity.position))
  bot.chat('我上线了，自己玩，你不用管我')
  setTimeout(loop, 2500)
})

const fmt = p => `x=${Math.round(p.position ? p.position.x : p.x)} y=${Math.round(p.position ? p.position.y : p.y)} z=${Math.round(p.position ? p.position.z : p.z)}`

const CN = {
  oak_log: '橡木', spruce_log: '云杉木', birch_log: '白桦木', jungle_log: '丛林木',
  acacia_log: '金合欢木', dark_oak_log: '深色橡木', stone: '石头', cobblestone: '圆石',
  coal_ore: '煤矿', iron_ore: '铁矿', dirt: '泥土', sand: '沙子',
  oak_planks: '橡木板', spruce_planks: '云杉木板', birch_planks: '白桦木板',
  crafting_table: '工作台', wooden_pickaxe: '木镐', stone_pickaxe: '石镐',
  wooden_axe: '木斧', stick: '木棍', coal: '煤炭', torch: '火把',
  apple: '苹果', bread: '面包', porkchop: '生猪排', beef: '生牛肉'
}
const cn = n => CN[n] || n

const LOGS = ['oak_log', 'spruce_log', 'birch_log', 'jungle_log', 'acacia_log', 'dark_oak_log']

function invItems() { return bot.inventory.items() }
function count(pred) { return invItems().filter(pred).reduce((s, i) => s + i.count, 0) }
function countName(n) { return count(i => i.name === n) }
function hasLog() { return invItems().find(i => /_log$/.test(i.name)) }
function plankName() {
  const l = hasLog()
  if (l) return l.name.replace(/_log$/, '_planks')
  const p = invItems().find(i => /_planks$/.test(i.name))
  return p ? p.name : 'oak_planks'
}
function totalPlanks() { return count(i => /_planks$/.test(i.name)) }
function woodCount() { return invItems().filter(i => /_log$/.test(i.name)).reduce((s, i) => s + i.count, 0) }

function nearbyBlocks() {
  const map = {}
  const p = bot.entity.position
  for (let dx = -7; dx <= 7; dx++)
    for (let dy = -5; dy <= 5; dy++)
      for (let dz = -7; dz <= 7; dz++) {
        const b = bot.blockAt(p.offset(dx, dy, dz))
        if (b && b.name !== 'air' && b.name !== 'cave_air' && b.name !== 'water')
          map[b.name] = (map[b.name] || 0) + 1
      }
  return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 10)
}

function nearbyEntities() {
  const out = []
  for (const id in bot.entities) {
    const e = bot.entities[id]
    if (e === bot.entity || !e.position) continue
    const d = e.position.distanceTo(bot.entity.position)
    if (d < 16 && out.length < 6) out.push(`${e.name}(${Math.round(d)}m)`)
  }
  return out
}

function gameTime() {
  const t = bot.time.timeOfDay
  if (t < 11000) return '白天'
  if (t < 13000) return '黄昏'
  if (t < 23000) return '夜晚'
  return '清晨'
}

function getState() {
  return [
    `坐标 ${fmt(bot.entity)}`,
    `血 ${Math.round(bot.health)}/20 饿 ${Math.round(bot.food)}/20 时间${gameTime()}`,
    `背包 ${invItems().map(i => `${cn(i.name)}x${i.count}`).join(', ') || '空'}`,
    `附近 ${nearbyBlocks().map(([n, c]) => `${cn(n)}x${c}`).join(', ') || '无'}`,
    `生物 ${nearbyEntities().join(', ') || '无'}`,
    `建议 ${recipeHint()}`,
    `上一动作 ${lastAction || '无'}`
  ].join('\n')
}

function recipeHint() {
  if (!woodCount() && totalPlanks() < 4) return '先砍树拿木头'
  if (woodCount() && totalPlanks() < 4) return '把木头合成木板'
  if (countName('crafting_table') === 0 && !findTable()) return '合成工作台并放下'
  if (countName('stick') < 2) return '合成木棍'
  if (countName('wooden_pickaxe') === 0 && countName('stone_pickaxe') === 0) return '合成木镐'
  if (countName('stone_pickaxe') === 0) return '挖石头再合成石镐'
  if (countName('coal') < 4) return '挖煤'
  if (countName('torch') === 0) return '做火把'
  if (countName('iron_ore') + countName('raw_iron') < 3) return '挖铁矿'
  return '扩建：造个房子、开矿洞'
}

function findTable() {
  const id = mcData.blocksByName['crafting_table'] && mcData.blocksByName['crafting_table'].id
  if (id === undefined) return null
  return bot.findBlock({ matching: id, maxDistance: 6 })
}

function findBlockOf(names, maxDist = 48) {
  const ids = names.map(n => mcData.blocksByName[n] && mcData.blocksByName[n].id).filter(x => x !== undefined)
  if (!ids.length) return null
  return bot.findBlock({ matching: ids, maxDistance: maxDist })
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

/* ---------------- 动作执行 ---------------- */

async function goToBlock(b, timeout = 20000) {
  const p = b.position
  return Promise.race([
    bot.pathfinder.goto(new goals.GoalGetToBlock(p.x, p.y, p.z)),
    sleep(timeout).then(() => { throw new Error('走路超时') })
  ])
}

async function mineBlock(name) {
  let b = null
  if (name === 'log' || LOGS.includes(name) || /_log$/.test(name)) b = findBlockOf(LOGS)
  else b = findBlockOf([name])
  if (!b) { lastAction = `附近没有${cn(name)}`; log(lastAction); return false }
  lastAction = `去挖${cn(b.name)}`
  log(lastAction)
  try { await goToBlock(b) } catch (e) { log('走不过去', e.message); return false }
  try {
    if (!bot.canDigBlock(b)) { log('这个挖不动'); return false }
    await bot.dig(b)
    log('挖到', cn(b.name))
    return true
  } catch (e) { log('挖失败', e.message); return false }
}

async function craftItem(itemName, times = 1) {
  // 纠正木板的品类
  if (itemName === 'planks' || /_planks$/.test(itemName)) {
    const l = hasLog()
    itemName = l ? l.name.replace(/_log$/, '_planks') : 'oak_planks'
  }
  const it = mcData.itemsByName[itemName]
  if (!it) { log('没有这个物品:', itemName); return false }
  const table = findTable()
  const needTable = ['wooden_pickaxe', 'stone_pickaxe', 'wooden_axe', 'stone_axe', 'wooden_sword', 'furnace', 'chest', 'iron_pickaxe'].includes(itemName)
  if (needTable && !table) { log('要合成' + cn(itemName) + '得先有工作台'); return false }
  const recipes = bot.recipesFor(it.id, null, 1, table || null)
  if (!recipes.length) { log('合不了' + cn(itemName)); return false }
  const recipe = recipes[0]
  // 真正检查材料，同时算出最多能做几次
  const need = {}
  let maxTimes = Math.min(times, 4)
  for (const d of recipe.delta) {
    if (d.count < 0) need[d.id] = (need[d.id] || 0) - d.count
  }
  for (const id in need) {
    const have = bot.inventory.count(parseInt(id, 10), null)
    if (have < need[id]) {
      const nm = mcData.items[id] ? mcData.items[id].name : id
      log(`材料不够：${cn(nm)} 要${need[id]}个，有${have}个`)
      return false
    }
    maxTimes = Math.min(maxTimes, Math.floor(have / need[id]))
  }
  maxTimes = Math.max(1, maxTimes)
  lastAction = `合成${cn(itemName)}`
  log(lastAction)
  try {
    await bot.craft(recipe, maxTimes, table || null)
    log('合成好了', cn(itemName))
    return true
  } catch (e) { log('合成失败:', e.message); return false }
}

async function placeTable() {
  const it = invItems().find(i => i.name === 'crafting_table')
  if (!it) return false
  lastAction = '放下工作台'
  log(lastAction)
  try {
    await bot.equip(it, 'hand')
    const base = bot.entity.position.floored()
    const offs = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    for (const [dx, dz] of offs) {
      const target = base.offset(dx, 0, dz)
      const below = bot.blockAt(target.offset(0, -1, 0))
      const here = bot.blockAt(target)
      if (below && below.name !== 'air' && here && here.name === 'air') {
        await bot.placeBlock(below, new Vec3(0, 1, 0))
        log('工作台放好了')
        return true
      }
    }
    log('找不到地方放工作台')
    return false
  } catch (e) { log('放工作台失败:', e.message); return false }
}

async function attackNearest(name) {
  const t = Object.values(bot.entities).find(e =>
    e !== bot.entity && e.name === name && e.position &&
    e.position.distanceTo(bot.entity.position) < 24)
  if (!t) { lastAction = `附近没有${name}`; return false }
  lastAction = `打${name}`
  log(lastAction)
  try {
    await Promise.race([bot.pathfinder.goto(new goals.GoalFollow(t, 1)), sleep(8000)])
    for (let i = 0; i < 8 && t.isValid; i++) { bot.attack(t); await sleep(600) }
    return true
  } catch (e) { log('打不过:', e.message); return false }
}

/* ---------------- 规则推进（模型不靠谱时兜底） ---------------- */

function ruleAction() {
  if (!woodCount() && totalPlanks() < 4) {
    const b = findBlockOf(LOGS)
    if (b) return { action: 'mine', target: 'log' }
    return { action: 'wander' }
  }
  if (woodCount() >= 1 && totalPlanks() < 4) return { action: 'craft', item: plankName(), count: 4 }
  if (countName('crafting_table') === 0 && !findTable()) return { action: 'craft', item: 'crafting_table', count: 1 }
  if (countName('crafting_table') > 0 && !findTable()) return { action: 'place', item: 'crafting_table' }
  if (countName('stick') < 2) return { action: 'craft', item: 'stick', count: 4 }
  if (countName('wooden_pickaxe') === 0 && countName('stone_pickaxe') === 0) return { action: 'craft', item: 'wooden_pickaxe', count: 1 }
  if (countName('cobblestone') < 3 && countName('stone_pickaxe') === 0) return { action: 'mine', target: 'stone' }
  if (countName('stone_pickaxe') === 0 && countName('cobblestone') >= 3) return { action: 'craft', item: 'stone_pickaxe', count: 1 }
  if (countName('coal') < 4) return { action: 'mine', target: 'coal_ore' }
  if (countName('torch') === 0 && countName('coal') >= 1) return { action: 'craft', item: 'torch', count: 4 }
  return { action: 'mine', target: 'iron_ore' }
}

/* ---------------- 执行 ---------------- */

async function runAction(a) {
  if (!a || !a.action) return
  const key = JSON.stringify(a)
  sameActionCount = (key === lastActionKey) ? sameActionCount + 1 : 1
  lastActionKey = key

  switch (a.action) {
    case 'idle': lastAction = '待命'; return
    case 'wander': {
      const x = bot.entity.position.x + (Math.random() * 30 - 15)
      const z = bot.entity.position.z + (Math.random() * 30 - 15)
      lastAction = '四处走走找资源'
      log(lastAction)
      try { await Promise.race([bot.pathfinder.goto(new goals.GoalNear(x, Math.round(bot.entity.position.y), z, 3)), sleep(15000)]) }
      catch (e) { log('走不动') }
      return
    }
    case 'goto': {
      const x = Number(a.x), z = Number(a.z)
      if (!isFinite(x) || !isFinite(z)) return
      lastAction = `走向${Math.round(x)},${Math.round(z)}`
      log(lastAction)
      try { await Promise.race([bot.pathfinder.goto(new goals.GoalNear(x, Math.round(bot.entity.position.y), z, 2)), sleep(20000)]) }
      catch (e) {}
      return
    }
    case 'mine': return mineBlock(a.target)
    case 'craft': return craftItem(a.item, Math.max(1, Math.min(8, Number(a.count) || 1)))
    case 'place': if (a.item === 'crafting_table') return placeTable(); return
    case 'attack': return attackNearest(a.target)
    case 'dig_down': {
      lastAction = '往下挖'
      log(lastAction)
      for (let i = 0; i < 10; i++) {
        const below = bot.blockAt(bot.entity.position.offset(0, -1, 0))
        if (!below || below.name === 'air' || below.name === 'bedrock') break
        try { await bot.dig(below) } catch (e) { break }
      }
      return
    }
    default: lastAction = `不认识的动作 ${a.action}`; log(lastAction)
  }
}

/* ---------------- 模型 ---------------- */

const TOOLS = `可用动作（一次一个，只输出一行 JSON）：
{"action":"mine","target":"方块英文名"}      去挖最近的那种方块
{"action":"craft","item":"物品英文名","count":数字}  合成物品
{"action":"place","item":"crafting_table"}   放下工作台
{"action":"attack","target":"生物英文名"}    去打生物
{"action":"goto","x":数字,"z":数字}          走到坐标
{"action":"dig_down"}                        往下挖
{"action":"wander"}                          到处走走找资源
{"action":"idle"}                            待命`

const SYS = `你是 Minecraft 生存模式里的一个玩家，你要自己活下去、慢慢发展。
要求：
1. 只输出一行 JSON，不要解释，不要 markdown。
2. 依照"建议"那一行做，那是最该干的事。
3. target/item 必须是英文 ID（例：oak_log、stone、coal_ore、planks 不行要用 oak_planks、cow）。禁止中文，禁止编造名字。
4. 上一个动作失败了就换别的，别重复。
5. 天黑或危险时先自保。
${TOOLS}`

async function askLLM(state) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 30000)
  try {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + API_KEY },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'system', content: SYS }, { role: 'user', content: state + '\n\n下一步？' }],
        temperature: 0.5, max_tokens: 200
      }),
      signal: ctrl.signal
    })
    const txt = await r.text()
    if (!r.ok) { log('模型错误', r.status); return null }
    const j = JSON.parse(txt)
    let c = j.choices && j.choices[0].message && j.choices[0].message.content
    if (!c) return null
    const m = String(c).match(/\{[\s\S]*?\}/)
    if (!m) return null
    return JSON.parse(m[0].replace(/'/g, '"'))
  } catch (e) { return null } finally { clearTimeout(timer) }
}

function valid(a) {
  if (!a || !a.action) return false
  if (['idle', 'wander', 'dig_down'].includes(a.action)) return true
  if (a.action === 'mine') {
    if (!a.target) return false
    if (a.target === 'log') return true
    if (/^[a-z_]+$/.test(a.target) && mcData.blocksByName[a.target]) return true
    return false
  }
  if (a.action === 'craft') {
    if (!a.item || !/^[a-z_]+$/.test(a.item)) return false
    let name = a.item
    if (name === 'planks' || /_planks$/.test(name)) {
      const l = hasLog()
      name = l ? l.name.replace(/_log$/, '_planks') : 'oak_planks'
    }
    const it = mcData.itemsByName[name]
    if (!it) return false
    const needTable = ['wooden_pickaxe', 'stone_pickaxe', 'wooden_axe', 'stone_axe', 'wooden_sword', 'furnace', 'chest', 'iron_pickaxe'].includes(name)
    const table = findTable()
    if (needTable && !table) return false
    const recipes = bot.recipesFor(it.id, null, 1, table || null)
    if (!recipes.length) return false
    for (const d of recipes[0].delta) {
      if (d.count < 0 && bot.inventory.count(d.id, null) < -d.count) return false
    }
    return true
  }
  if (a.action === 'place') return a.item === 'crafting_table'
  if (a.action === 'attack') {
    const MOBS = ['cow', 'pig', 'sheep', 'chicken', 'rabbit', 'zombie', 'skeleton', 'creeper', 'spider']
    return MOBS.includes(a.target)
  }
  if (a.action === 'goto') return isFinite(Number(a.x)) && isFinite(Number(a.z))
  return false
}

/* ---------------- 主循环 ---------------- */

async function loop() {
  if (!bot.entity) return setTimeout(loop, 2000)
  if (busy) return setTimeout(loop, 1000)
  busy = true
  try {
    // 自动进食
    if (bot.food < 15) {
      const food = invItems().find(i => /bread|apple|porkchop|beef|chicken|mutton|cooked/.test(i.name))
      if (food) { try { await bot.equip(food, 'hand'); await bot.consume() } catch (e) {} }
    }
    let state = getState()
    if (pendingOrder && Date.now() - orderAt < 120000) {
      state += `\n玩家刚对你说：${pendingOrder}（如果是让你做事，优先做）`
    }
    let decision = null
    if (pendingOrder && Date.now() - orderAt < 120000) {
      const od = parseOrder(pendingOrder)
      if (od) { decision = od; pendingOrder = ''; log('按玩家的话去做:', JSON.stringify(od)) }
    }
    if (!decision) decision = await askLLM(state)
    if (!valid(decision) || sameActionCount >= 3) {
      if (decision && !valid(decision)) log('模型给的动作无效，改用规则')
      decision = ruleAction()
    }
    log('执行:', JSON.stringify(decision))
    await runActionGuarded(decision)
  } catch (e) {
    log('循环异常:', e.message)
  }
  busy = false

  // 每 12 步播报一次
  stepCount++
  if (stepCount % 12 === 0) {
    try { bot.chat('进度：' + recipeHint()) } catch (e) {}
  }
  setTimeout(loop, 800)
}

let stepCount = 0
let failStreak = 0

async function runActionGuarded(a) {
  const ok = await runAction(a)
  if (a && a.action !== 'idle') {
    if (ok === false) failStreak++
    else failStreak = 0
  }
  if (failStreak >= 5) {
    log('连着失败太多次，换个地方找活路')
    failStreak = 0
    await runAction({ action: 'wander' })
  }
}

process.on('uncaughtException', e => log('未捕获:', e.message))
process.on('unhandledRejection', e => log('未处理的拒绝:', e && e.message))
