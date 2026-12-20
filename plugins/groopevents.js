import jimp from 'jimp'

const DEV_NAME = 'Aymane dahiri'
const BOT_NAME = 'BOT NAY'
const DEFAULT_PIC = 'https://telegra.ph/file/24fafa72ead5b57f0abf2.jpg'
const GEMINI_API_KEY =
  global.geminiKey ||
  process.env.GEMINI_API_KEY ||
  (process.env.GEMINI_FALLBACK_KEY || '')

const groupCache = new Map()

async function generateSmartCaption(promptText, fallbackText) {
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 7000)

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `أنت مساعد ذكي لبوت ${BOT_NAME} ديال المطور ${DEV_NAME}. اكتب رسائل قصيرة، ذكية، وودية بالدارجة المغربية مع احترام المنشنات والمعلومات المعطاة بلا اختراع.`
            }
          ]
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: promptText }]
          }
        ]
      })
    })

    clearTimeout(timeout)
    if (!res.ok) return fallbackText

    const data = await res.json()
    const text = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p?.text || '')
      .join('')
      .trim()

    return text || fallbackText
  } catch {
    return fallbackText
  }
}

async function safeProfilePic(conn, jid) {
  if (!jid) return DEFAULT_PIC
  try {
    return (await conn.profilePictureUrl(jid, 'image')) || DEFAULT_PIC
  } catch {
    return DEFAULT_PIC
  }
}

async function mergePicturesSideBySide(oldPic, newPic) {
  const img1 = await jimp.read(oldPic || DEFAULT_PIC)
  const img2 = await jimp.read(newPic || DEFAULT_PIC)

  img1.resize(300, 300)
  img2.resize(300, 300)

  const merged = new jimp(600, 300)
  merged.composite(img1, 0, 0)
  merged.composite(img2, 300, 0)

  return merged.getBufferAsync(jimp.MIME_JPEG)
}

export async function participantsUpdate(m) {
  const { conn, participants, action, id } = m || {}
  if (!conn || !id || !Array.isArray(participants) || !participants.length) return

  const meta = (await conn.groupMetadata(id).catch(() => null)) || {}
  const groupName = meta.subject || 'القروب'
  const groupDesc = meta.desc || 'لا يوجد وصف.'

  groupCache.set(id, {
    subject: groupName,
    desc: groupDesc,
    pic: await safeProfilePic(conn, id)
  })

  for (const rawJid of participants) {
    const jid = typeof rawJid === 'string' ? rawJid : rawJid?.id
    if (!jid) continue

    const profilePic = await safeProfilePic(conn, jid)
    const mentionName = `@${jid.split('@')[0]}`

    if (action === 'add') {
      const fallbackWelcome =
        `✨ *مرحباً بك ${mentionName} في ${groupName}* ✨\n\n` +
        `📝 *الوصف:*\n${groupDesc}\n\n` +
        `📌 *القوانين:*\n` +
        `1. الاحترام المتبادل.\n` +
        `2. ممنوع السب أو السبام.\n` +
        `3. ممنوع نشر الروابط بلا إذن.\n\n` +
        `🤖 *${BOT_NAME}* — 👨‍💻 المطور: *${DEV_NAME}*`

      const welcomeText = await generateSmartCaption(
        `صيغ ترحيب ذكي ومختصر بالدارجة لعضو جديد ${mentionName} دخل لمجموعة "${groupName}". حافظ على هاد الوصف:\n${groupDesc}\nوزيد قوانين مختصرة واختم بـ ${BOT_NAME} و ${DEV_NAME}.`,
        fallbackWelcome
      )

      await conn.sendMessage(id, {
        image: { url: profilePic },
        caption: welcomeText,
        mentions: [jid]
      })
    } else if (action === 'remove') {
      const fallbackLeave =
        `👋 *وداعاً ${mentionName}*\n\n` +
        `غادر المجموعة *${groupName}*.\n` +
        `🤖 *${BOT_NAME}* — 👨‍💻 المطور: *${DEV_NAME}*`

      const leaveText = await generateSmartCaption(
        `صيغ رسالة وداع قصيرة وذكية بالدارجة للعضو ${mentionName} اللي خرج من مجموعة "${groupName}" واختم بـ ${BOT_NAME} و ${DEV_NAME}.`,
        fallbackLeave
      )

      await conn.sendMessage(id, {
        image: { url: profilePic },
        caption: leaveText,
        mentions: [jid]
      })
    }
  }
}

export async function groupUpdate(m) {
  const { conn, id, desc, subject, pictogram } = m || {}
  if (!conn || !id) return

  const meta = (await conn.groupMetadata(id).catch(() => null)) || {}
  const prev = groupCache.get(id) || {
    subject: meta.subject || 'غير معروف',
    desc: meta.desc || 'لا يوجد',
    pic: DEFAULT_PIC
  }

  const currentPic = await safeProfilePic(conn, id)

  if (pictogram || (prev.pic && currentPic && prev.pic !== currentPic && currentPic !== DEFAULT_PIC)) {
    try {
      const oldPic = pictogram?.old || prev.pic || DEFAULT_PIC
      const newPic = pictogram?.new || currentPic || DEFAULT_PIC
      const buffer = await mergePicturesSideBySide(oldPic, newPic)

      const caption = await generateSmartCaption(
        `اكتب تعليقاً قصيراً وذكياً على تغيير صورة المجموعة (القديمة يسار والجديدة يمين) مع ذكر ${BOT_NAME} و ${DEV_NAME}.`,
        `🖼️ *تم تغيير صورة القروب*\n(القديمة ⬅️ والجديدة ➡️)\n🤖 *${BOT_NAME}* — 👨‍💻 *${DEV_NAME}*`
      )

      await conn.sendMessage(id, { image: buffer, caption })
      prev.pic = newPic
    } catch (e) {
      console.error('[GROOPEVENTS] خطأ في دمج الصور:', e)
    }
  }

  if (subject && subject !== prev.subject) {
    const oldSubject = prev.subject
    const fallbackSubject =
      `🏷️ *تغيير اسم القروب*\n\n` +
      `القديم: *${oldSubject}*\n` +
      `الجديد: *${subject}*\n` +
      `🤖 *${BOT_NAME}* — 👨‍💻 *${DEV_NAME}*`

    const text = await generateSmartCaption(
      `علّق باختصار على تغيير اسم المجموعة من "${oldSubject}" إلى "${subject}" مع ذكر ${BOT_NAME} و ${DEV_NAME}.`,
      fallbackSubject
    )

    await conn.sendMessage(id, { text })
    prev.subject = subject
  }

  if (desc && desc !== prev.desc) {
    const oldDesc = prev.desc
    const fallbackDesc =
      `📝 *تحديث وصف القروب*\n\n` +
      `القديم:\n${oldDesc}\n\n` +
      `الجديد:\n${desc}\n` +
      `🤖 *${BOT_NAME}* — 👨‍💻 *${DEV_NAME}*`

    const text = await generateSmartCaption(
      `لخّص بذكاء شنو تبدّل في وصف المجموعة من:\n${oldDesc}\nإلى:\n${desc}\nمع ذكر ${BOT_NAME} و ${DEV_NAME}.`,
      fallbackDesc
    )

    await conn.sendMessage(id, { text })
    prev.desc = desc
  }

  groupCache.set(id, {
    subject: meta.subject || prev.subject,
    desc: meta.desc || prev.desc,
    pic: currentPic
  })
}

export function attachGroupEvents(conn) {
  if (!conn?.ev || conn.__groopeventsAttached) return
  conn.__groopeventsAttached = true

  conn.ev.on('group-participants.update', async (update) => {
    try {
      await participantsUpdate({ ...update, conn })
    } catch (e) {
      console.error('[GROOPEVENTS] participants.update:', e)
    }
  })

  conn.ev.on('groups.update', async (updates) => {
    for (const update of updates || []) {
      try {
        await groupUpdate({ ...update, conn })
      } catch (e) {
        console.error('[GROOPEVENTS] groups.update:', e)
      }
    }
  })
}
