import fs from 'fs'
import os from 'os'
import path from 'path'

const DEV_NAME = 'Aymane dahiri'
const BOT_NAME = 'BOT NAY'
const GEMINI_API_KEY =
  global.geminiKey ||
  process.env.GEMINI_API_KEY ||
  (process.env.GEMINI_FALLBACK_KEY || '')

const VOICES = {
  '1': { name: 'Puck', label: 'شبابي وحماسي' },
  '2': { name: 'Aoede', label: 'واضح وهادئ' },
  '3': { name: 'Charon', label: 'عميق ورسمي' },
  '4': { name: 'Fenrir', label: 'قوي ومباشر' }
}

const sessions = new Map()

async function askGeminiAudio(promptText, voiceName = 'Puck') {
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': GEMINI_API_KEY
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: `أنت المساعد الصوتي الرسمي لبوت ${BOT_NAME} للمطور ${DEV_NAME}. جاوب بالدارجة المغربية باختصار ووضوح.`
          }
        ]
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: promptText }]
        }
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName }
          }
        }
      }
    })
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 180)}`)
  }

  const data = await res.json()
  const parts = data?.candidates?.[0]?.content?.parts || []
  const audioPart = parts.find((p) => p?.inlineData?.data)

  if (!audioPart) {
    throw new Error('لم يتم استلام مقطع صوتي من Gemini.')
  }

  return Buffer.from(audioPart.inlineData.data, 'base64')
}

const handler = async (m, { conn, text, usedPrefix, command }) => {
  const isOwner = Boolean(m.fromMe || global.owner?.some(([num]) => m.sender?.includes(num)))
  const isGroup = m.isGroup

  // في الكروبات: يخدم غير مع المطور، ومع رسالة واضحة أن الميزة مازال ما خرجاتش للكروبات
  if (isGroup && !isOwner) {
    return m.reply(
      `⏳ ميزة المكالمات الصوتية ديال *${BOT_NAME}* مازال ما خرجاتش في الكروبات حالياً.\n` +
        `👨‍💻 المطور: *${DEV_NAME}*`
    )
  }

  const cleanText = (text || '').trim()

  // الخطوة 1: اختيار الصوت
  if (!cleanText) {
    sessions.set(m.sender, { step: 'await_voice', createdAt: Date.now() })
    return m.reply(
      `🎙️ *${BOT_NAME}* — نظام المكالمات الصوتية (خاص بالمطور *${DEV_NAME}*)\n` +
        (isGroup ? `⚠️ ملاحظة: هاد الميزة مازال ما خرجاتش للعموم في الكروبات.\n\n` : '\n') +
        `اختار الصوت اللي بغيتني نهضر بيه:\n` +
        `1️⃣ Puck (${VOICES['1'].label})\n` +
        `2️⃣ Aoede (${VOICES['2'].label})\n` +
        `3️⃣ Charon (${VOICES['3'].label})\n` +
        `4️⃣ Fenrir (${VOICES['4'].label})\n\n` +
        `صيفط الرقم (مثلاً: *${usedPrefix + command} 1*) أو اكتب سؤالك مباشرة مع الرقم: *${usedPrefix + command} 1 | شنو كاين؟*`
    )
  }

  const [firstPart, ...rest] = cleanText.split('|')
  const voiceKey = firstPart.trim()
  const directPrompt = rest.join('|').trim()

  if (VOICES[voiceKey] && !directPrompt) {
    sessions.set(m.sender, {
      voice: VOICES[voiceKey].name,
      voiceLabel: VOICES[voiceKey].label,
      step: 'await_prompt'
    })
    return m.reply(
      `📞 تم اختيار الصوت *${VOICES[voiceKey].name}* (${VOICES[voiceKey].label}).\n` +
        `يتصل بيك دابا *${BOT_NAME}*... صيفط الرسالة أو السؤال اللي بغيتي تهضر فيه معاه.\n` +
        `👨‍💻 المطور: *${DEV_NAME}*`
    )
  }

  const session = sessions.get(m.sender)
  const chosenVoice = VOICES[voiceKey]?.name || session?.voice || 'Puck'
  const promptToSend = directPrompt || cleanText

  await m.reply(
    `📞 *${BOT_NAME}* كيتاصل بيك بالصوت *${chosenVoice}*...\n` +
      `👨‍💻 المطور: *${DEV_NAME}*`
  )

  const tmpFile = path.join(os.tmpdir(), `botnay_call_${Date.now()}.wav`)

  try {
    const audioBuffer = await askGeminiAudio(promptToSend, chosenVoice)
    fs.writeFileSync(tmpFile, audioBuffer)

    await conn.sendMessage(
      m.chat,
      {
        audio: fs.readFileSync(tmpFile),
        mimetype: 'audio/wav',
        ptt: true
      },
      { quoted: m }
    )
  } catch (err) {
    await m.reply(
      `❌ ما قدرش *${BOT_NAME}* يكمل الاتصال الصوتي.\n` +
        `السبب: ${err.message}\n` +
        `👨‍💻 المطور: *${DEV_NAME}*`
    )
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile)
    }
  }
}

handler.help = ['call', 'مكالمة']
handler.tags = ['owner']
handler.command = /^(call|voicecall|مكالمة|اتصال)$/i
handler.owner = true

export default handler
