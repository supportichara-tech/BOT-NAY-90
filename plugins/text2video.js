import fs from 'fs'
import path from 'path'
import os from 'os'
import jimp from 'jimp'
import ffmpeg from 'fluent-ffmpeg'

const DEV_NAME = 'Aymane dahiri'
const BOT_NAME = 'BOT NAY'
const GEMINI_API_KEY =
  global.geminiKey ||
  process.env.GEMINI_API_KEY ||
  (process.env.GEMINI_FALLBACK_KEY || '')

async function textToAudio(text) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } }
        }
      }
    })
  })
  if (!response.ok) throw new Error('فشل توليد الصوت من Gemini')
  const data = await response.json()
  const audioData = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data
  if (!audioData) throw new Error('لم يتم العثور على الصوت')
  return Buffer.from(audioData, 'base64')
}

async function createBaseImage(bgUrl) {
  const image = await jimp.read(bgUrl || 'https://telegra.ph/file/24fafa72ead5b57f0abf2.jpg')
  image.resize(720, 1280)
  
  const font = await jimp.loadFont(jimp.FONT_SANS_64_WHITE)
  image.print(font, 50, 1050, BOT_NAME)
  image.print(font, 50, 1150, `المطور: ${DEV_NAME}`)

  const tmpPath = path.join(os.tmpdir(), `base_${Date.now()}.png`)
  await image.writeAsync(tmpPath)
  return tmpPath
}

async function createVideo(imagePath, audioPath) {
  const outputPath = path.join(os.tmpdir(), `video_${Date.now()}.mp4`)
  
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(imagePath)
      .loop()
      .input(audioPath)
      .outputOptions([
        '-c:v libx264',
        '-tune stillimage',
        '-c:a aac',
        '-b:a 192k',
        '-pix_fmt yuv420p',
        '-shortest'
      ])
      .save(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', reject)
  })
}

const handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`عطيني النص. مثال: ${usedPrefix + command} السلام عليكم...`)

  await m.reply('جاري معالجة الصوت وتحويله لفيديو، تسنى شوية...')

  try {
    const audioBuffer = await textToAudio(text)
    const audioPath = path.join(os.tmpdir(), `audio_${Date.now()}.mp3`)
    fs.writeFileSync(audioPath, audioBuffer)

    const imagePath = await createBaseImage()
    const videoPath = await createVideo(imagePath, audioPath)

    await conn.sendMessage(m.chat, {
      video: fs.readFileSync(videoPath),
      caption: `🎥 فيديو بنكهة ${BOT_NAME}\n👨‍💻 المطور: ${DEV_NAME}`
    })

    fs.unlinkSync(audioPath)
    fs.unlinkSync(imagePath)
    fs.unlinkSync(videoPath)
  } catch (err) {
    console.error(err)
    m.reply('وقع خطأ أثناء إنشاء الفيديو.')
  }
}

handler.help = ['text2video']
handler.tags = ['tools']
handler.command = /^(t2v|فيديو)$/i

export default handler
