import os from 'node:os'
import { readFile } from 'node:fs/promises'

const formatUptime = (seconds) => {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return [days && `${days}d`, hours && `${hours}h`, `${minutes}m`].filter(Boolean).join(' ')
}

let handler = async (m, { conn }) => {
  const image = await readFile(new URL('../media/bot-nay-menu.png', import.meta.url))
  const links = [
    global.instagramUrl ? `Instagram: ${global.instagramUrl}` : '',
    global.source ? `WhatsApp: ${global.source}` : '',
  ].filter(Boolean)
  const caption = [
    '✦ *BOT NAY*',
    '',
    `المطور: *${global.author || 'aymane'}*`,
    `مدة التشغيل: ${formatUptime(process.uptime())}`,
    `إصدار Node.js: ${process.version}`,
    `النظام: ${os.platform()}`,
    ...links,
  ].join('\n')

  await conn.sendMessage(m.chat, {
    image,
    caption,
    footer: 'BOT NAY · المغرب',
  }, { quoted: m })
}

handler.help = ['about', 'botinfo', 'botstatus']
handler.tags = ['infobot']
handler.command = /^(about|botinfo|botstatus)$/i

export default handler
