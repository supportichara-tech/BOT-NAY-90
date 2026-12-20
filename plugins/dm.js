const handler = async (m, { conn, text, usedPrefix, command }) => {
  const devName = 'المطور أيمن الطاهري'
  const botName = 'BOT NAY'

  if (!text || !text.trim()) {
    return m.reply(
      `❌ كتب الرقم ديال الشخص والرسالة.\n` +
        `مثال: *${usedPrefix + command} 212658779326 | السلام*\n` +
        `👤 ${devName} | 🤖 ${botName}`
    )
  }

  const [rawNum, ...msgParts] = text.split('|')
  const number = (rawNum || '').replace(/[^0-9]/g, '')
  const message = msgParts.join('|').trim()

  if (!number || number.length < 8 || number.length > 15) {
    return m.reply(
      `❌ كتب الرقم ديال الشخص بشكل صحيح (رمز الدولة بلا +، مثال: *212658779326*).\n` +
        `👤 ${devName} | 🤖 ${botName}`
    )
  }

  if (!message) {
    return m.reply(
      `❌ كتب الرسالة اللي بغيتي تصيفط بعد علامة *|*.\n` +
        `مثال: *${usedPrefix + command} ${number} | شنو كاين؟*\n` +
        `👤 ${devName} | 🤖 ${botName}`
    )
  }

  const jid = `${number}@s.whatsapp.net`

  try {
    const exists = await conn.onWhatsApp(jid).catch(() => [])
    if (Array.isArray(exists) && exists.length > 0 && !exists[0].exists) {
      return m.reply(
        `⚠️ لم يتم الإرسال بنجاح (الرقم *+${number}* ما مسجلش في واتساب).\n` +
          `👤 ${devName} | 🤖 ${botName}`
      )
    }

    await conn.sendMessage(jid, { text: message })
    return m.reply(
      `✅ تم الإرسال بنجاح إلى *+${number}*.\n` +
        `👤 ${devName} | 🤖 ${botName}`
    )
  } catch (err) {
    return m.reply(
      `❌ لم يتم الإرسال بنجاح إلى *+${number}*.\n` +
        `👤 ${devName} | 🤖 ${botName}`
    )
  }
}

handler.help = ['dm']
handler.tags = ['owner']
handler.command = /^(dm|صيفط)$/i
handler.rowner = true

export default handler
