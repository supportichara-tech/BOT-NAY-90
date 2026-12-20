// ==========================================
// إعدادات المطور Aymane dahiri — BOT NAY
const GROUP_INVITE_LINK = 'https://chat.whatsapp.com/LXKb7rWtLS81eJsNi1P5YJ?s=cl&p=a&iam=2'
const CHANNEL_LINK = 'https://whatsapp.com/channel/0029VbDzADr8V0tksvlYRE2z'
const DEV_NAME = 'Aymane dahiri'
const BOT_NAME = 'BOT NAY'
// ==========================================

function extractInviteCode(link) {
  const match = String(link || '').match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/)
  return match ? match[1] : null
}

function extractChannelCode(link) {
  const match = String(link || '').match(/whatsapp\.com\/channel\/([A-Za-z0-9]+)/)
  return match ? match[1] : null
}

async function resolveGroupJid(conn) {
  if (global.botNayGroupJid) return global.botNayGroupJid

  const code = extractInviteCode(GROUP_INVITE_LINK)
  if (!code) throw new Error('رابط المجموعة غير صالح')

  try {
    const info = await conn.groupGetInviteInfo(code)
    if (info?.id) {
      global.botNayGroupJid = info.id
      return info.id
    }
  } catch {
    // نكمل بالبحث في المجموعات المشاركة
  }

  const groups = await conn.groupFetchAllParticipating().catch(() => ({}))
  for (const g of Object.values(groups)) {
    if (g?.subject && GROUP_INVITE_LINK.includes(g.id)) return g.id
  }

  throw new Error('ما قدرتش نجبد JID ديال المجموعة، تأكد أن البوت داخل ليها')
}

async function resolveChannelJid(conn) {
  if (global.botNayChannelJid) return global.botNayChannelJid

  const code = extractChannelCode(CHANNEL_LINK)
  if (!code) throw new Error('رابط القناة غير صالح')

  if (typeof conn.newsletterMetadata === 'function') {
    const meta = await conn.newsletterMetadata('invite', code)
    if (meta?.id) {
      global.botNayChannelJid = meta.id
      return meta.id
    }
  }

  throw new Error('خاصك تحط NEWSLETTER JID ديال القناة فـ global.botNayChannelJid')
}

const handler = async (m, { conn }) => {
  if (m.isGroup) return

  if (!m.quoted) {
    return m.reply(
      `⚠️ *${DEV_NAME}*، دير رد (Reply) على التصويرة أو البوست اللي صيفطتي في الخاص وعاد اكتب *.نشر*.`
    )
  }

  const quotedMessage = m.getQuotedObj ? await m.getQuotedObj() : m.quoted

  try {
    const groupJid = await resolveGroupJid(conn)
    await conn.sendMessage(groupJid, { forward: quotedMessage })

    let channelStatus = '✅ القناة'
    try {
      const channelJid = await resolveChannelJid(conn)
      await conn.sendMessage(channelJid, { forward: quotedMessage })
    } catch (chErr) {
      channelStatus = `⚠️ القناة ما تنشرش فيها دابا (${chErr.message})`
    }

    await m.reply(
      `✅ *تم النشر!*\n` +
        `• المجموعة: تم\n` +
        `• ${channelStatus}\n` +
        `🤖 *${BOT_NAME}* | 👨‍💻 *${DEV_NAME}*`
    )
  } catch (err) {
    console.error('[BROADCAST ERROR]:', err)
    await m.reply(`❌ *وقع خطأ:* ${err.message}`)
  }
}

handler.help = ['broadcast']
handler.tags = ['owner']
handler.command = /^(نشر|broadcast)$/i
handler.owner = true

export default handler
