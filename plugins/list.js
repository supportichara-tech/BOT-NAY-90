import { readFile } from 'node:fs/promises'

let handler = async (m, { conn }) => {
  const links = [
    global.instagramUrl ? `Instagram: ${global.instagramUrl}` : '',
    global.source ? `WhatsApp: ${global.source}` : '',
  ].filter(Boolean).join('\n')
  let caption = `✦ *BOT NAY*

بوت واتساب متعدد الخدمات للتحميل، تدبير المجموعات، البحث، الترجمة، ومعالجة الصور والفيديو.

المطور: *${global.author || 'aymane'}*
${links}`
  
  await conn.sendMessage(m.chat, {
    image: await readFile(new URL('../media/bot-nay-menu.png', import.meta.url)),
    gifPlayback: true,
    caption,
    footer: 'BOT NAY',
    buttons: [{ buttonId: '.menu all', buttonText: { displayText: 'All Menu | جميع الأوامر' }, type: 1 }],
    headerType: 1,
    viewOnce: true
  }, { quoted: m })

  await conn.sendMessage(m.chat, {
    audio: { url: 'https://files.catbox.moe/5490j1.opus' },
    mimetype: 'audio/mp4',
    ptt: true
  }, { quoted: m })
}

handler.help = ['list']
handler.command = ['list']
handler.tags =['infobot']
handler.limit = false 
export default handler
