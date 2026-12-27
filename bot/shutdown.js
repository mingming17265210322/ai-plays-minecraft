const { Rcon } = require('rcon-client')
;(async () => {
  try {
    const rcon = await Rcon.connect({ host: '127.0.0.1', port: 25575, password: 'mcai2026', timeout: 5000 })
    await rcon.send('save-all flush')
    await new Promise(r => setTimeout(r, 1500))
    await rcon.send('stop')
    await rcon.end()
    console.log('服务器已保存并关闭')
  } catch (e) { console.log('关闭失败:', e.message); process.exit(2) }
})()
