// ==========================================
// إعدادات روابط المطور Aymane dahiri
// بدّل الروابط هنا بروابطك الحقيقية:
const GROUP_LINK = 'https://chat.whatsapp.com/LXKb7rWtLS81eJsNi1P5YJ?s=cl&p=a&iam=2'
const CHANNEL_LINK = 'https://whatsapp.com/channel/0029VbDzADr8V0tksvlYRE2z'
const DEV_NAME = 'Aymane dahiri'
const BOT_NAME = 'BOT NAY'
const MAX_WARNINGS = 3
// ==========================================

export async function before(m, { conn, isOwner }) {
  // نتجاهلو الرسائل ديال البوت، المطور، والكروبات (بغيناه يخدم غير فالخاص)
  if (m.fromMe || m.isBaileys || m.isGroup || isOwner) return true
  // روابط المجموعات والقنوات كيعالجها autojoin.js
  if (/chat\.whatsapp\.com\/[0-9A-Za-z]{20,}|whatsapp\.com\/channel\/[0-9A-Za-z]{10,}/.test(String(m.text || ''))) return true

  // نتأكدو بلي الشخص ماشي مطور في global.owner
  const senderNumber = m.sender.split('@')[0].replace(/[^0-9]/g, '')
  const isGlobalOwner = (global.owner || []).some(([num]) =>
    String(num).replace(/[^0-9]/g, '') === senderNumber
  )
  if (isGlobalOwner) return true

  // نجهزو قاعدة البيانات ديال المستخدم للتحذيرات
  if (!global.db) global.db = { data: { users: {} } }
  if (!global.db.data) global.db.data = { users: {} }
  if (!global.db.data.users) global.db.data.users = {}
  if (!global.db.data.users[m.sender]) global.db.data.users[m.sender] = {}

  const user = global.db.data.users[m.sender]
  user.dmWarn = (user.dmWarn || 0) + 1
  const currentWarn = user.dmWarn

  // 1. أول حاجة: يصيفط ليه رسالة فالخاص فيها الروابط وتنبيه التحذير والبلوك
  const dmMessage = `🚫 *ممنوع الخاص مع ${BOT_NAME}!*\n\n` +
    `السلام عليكم @${senderNumber}،\n` +
    `الخاص مسدود تماماً. أي رسالة فالخاص كتعطيك تحذير وبلوك مباشر!\n\n` +
    `📌 *استعمل البوت غير فالمجموعة:*\n${GROUP_LINK}\n\n` +
    `📢 *تابع القناة الرسمية:*\n${CHANNEL_LINK}\n\n` +
    `⚠️ *عدد التحذيرات ديالك:* ${currentWarn}/${MAX_WARNINGS}\n` +
    `سيتم إعطاؤك تحذير في المجموعة (إلى كنتي فيها). إلى وصلتي لـ ${MAX_WARNINGS} تحذيرات غيتطرد الرقم ديالك مباشرة!\n\n` +
    `👨‍💻 *المطور:* ${DEV_NAME}`

  try {
    await conn.sendMessage(
      m.chat,
      {
        text: dmMessage,
        mentions: [m.sender]
      },
      { quoted: m }
    )
  } catch (e) {
    console.error('[ANTIDM] خطأ في إرسال رسالة الخاص:', e)
  }

  // 2. ثاني حاجة: يقلب فالكروبات اللي فيها البوت، ويعطيه تحذير أو يطردو إلى وصل 3
  try {
    const allGroups = await conn.groupFetchAllParticipating()
    const groupList = Object.values(allGroups)

    for (const group of groupList) {
      const groupId = group.id
      const participants = group.participants || []
      const targetParticipant = participants.find(p => p.id === m.sender)

      // إلى ما كانش الشخص فهاد الكروب، يدوز للي موراه
      if (!targetParticipant) continue

      const botId = conn.user.id.split(':')[0] + '@s.whatsapp.net'
      const botParticipant = participants.find(p => p.id === botId || p.id.split(':')[0] === conn.user.id.split(':')[0])
      const isBotAdmin = botParticipant?.admin === 'admin' || botParticipant?.admin === 'superadmin'

      if (currentWarn >= MAX_WARNINGS) {
        // طرد مباشر من المجموعة
        await conn.sendMessage(groupId, {
          text: `🚨 *طرد تلقائي (${BOT_NAME})*\n\n` +
            `المستخدم @${senderNumber} تجاوز ${MAX_WARNINGS} تحذيرات بسبب مراسلة البوت في الخاص.\n` +
            `سيتم طرده الآن!\n` +
            `👨‍💻 *المطور:* ${DEV_NAME}`,
          mentions: [m.sender]
        })

        if (isBotAdmin) {
          await conn.groupParticipantsUpdate(groupId, [m.sender], 'remove')
          user.dmWarn = 0 // تصفير التحذيرات من بعد الطرد
        } else {
          await conn.sendMessage(groupId, {
            text: `⚠️ خاصني نكون *مشرف (Admin)* باش نقدر نطرد @${senderNumber}!`,
            mentions: [m.sender]
          })
        }
      } else {
        // إرسال تحذير في المجموعة
        await conn.sendMessage(groupId, {
          text: `⚠️ *تحذير مباشر (${BOT_NAME})*\n\n` +
            `العضو @${senderNumber} راسل البوت في الخاص!\n` +
            `📌 *التحذير:* ${currentWarn}/${MAX_WARNINGS}\n` +
            `إلى وصلتي لـ ${MAX_WARNINGS} تحذيرات غتطرد من المجموعة مباشرة.\n` +
            `👨‍💻 *المطور:* ${DEV_NAME}`,
          mentions: [m.sender]
        })
      }
    }
  } catch (e) {
    console.error('[ANTIDM] خطأ في فحص المجموعات:', e)
  }

  // 3. ثالث حاجة: يبلوكي المستخدم فواتساب ديك الساعة من بعد ما يصيفط ليه الرسالة
  try {
    await new Promise(resolve => setTimeout(resolve, 1500)) // مهلة 1.5 ثانية باش توصلو الرسالة قبل البلوك
    await conn.updateBlockStatus(m.sender, 'block')
  } catch (e) {
    console.error('[ANTIDM] خطأ في البلوك:', e)
  }

  // نوقفو تنفيذ أي أمر آخر فالخاص
  return false
}
