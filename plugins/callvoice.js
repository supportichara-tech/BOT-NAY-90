// plugins/callvoice.js — .صوني عليا (محادثة صوتية بصوت Gemini)
// ============================================================
// .صوني عليا            ← كيصيفط ليك أصوات للتجربة، كل صوت وتحتو رقمو
// .صوني عليا 3          ← كتختار الصوت رقم 3 وكتبدا المحادثة
// .صوني عليا فيديو      ← نفس الشي ولكن الأجوبة كتجيك فيديو (لوغو البوت وانستغرام)
// .صوني عليا فيديو 3    ← فيديو بالصوت رقم 3
// .صوني عليا وقف        ← كيوقف المحادثة
//
// ملاحظة صادقة: هادي محادثة بالرسائل الصوتية (صيفط فويس ولا كتب والبوت
// كيجاوبك بصوت)، ماشي مكالمة واتساب حقيقية. المكالمة الحقيقية خاصها WebRTC
// وماشي متوفرة فالبوت.
// المفتاح: نفس مفتاح Gemini ديال .دير (.دير key <المفتاح>) ولا GEMINI_API_KEY.
// ============================================================

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

const VOICES = [
    ['Leda', 'ليدا'], ['Puck', 'باك'], ['Kore', 'كوري'], ['Charon', 'شارون'],
    ['Fenrir', 'فنرير'], ['Aoede', 'أويدي'], ['Zephyr', 'زيفير'], ['Orus', 'أوروس']
]
const SAMPLE_TEXT = 'مرحبا، أنا بوت ناي. هذا هو صوتي، واش عجبك؟'
const IDLE_MS = 15 * 60 * 1000
const MAX_HISTORY = 8
const SYSTEM =
    'أنت «بوت ناي»، مساعد ودود وخفيف الدم كيهضر بالدارجة المغربية. جاوب بجمل قصيرة ' +
    '(ماكثر من 3 جمل) حيت الجواب غادي يتقرا بصوت. بلا إيموجي، بلا نجوم ولا رموز.'

const GEN = 'https://generativelanguage.googleapis.com/v1beta/models'
const VERTEX = 'https://aiplatform.googleapis.com/v1/publishers/google/models'

const sessions = new Map() // `${chat}|${sender}` -> { voice, video, history, expires, busy }
let videoBusy = false
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- Gemini ----------
function getKey() {
    return process.env.GEMINI_API_KEY || global.db?.data?.settings?.makeVideo?.key || ''
}

async function gcall(model, body) {
    const key = getKey()
    if (!key) throw new Error('NO_KEY')
    const hosts = key.startsWith('AQ.') ? [VERTEX, GEN] : [GEN, VERTEX]
    let last = ''
    for (const host of hosts) {
        try {
            const res = await fetch(`${host}/${model}:generateContent?key=${process.env.GEMINI_FALLBACK_KEY || ""}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(60000)
            })
            if (res.ok) return await res.json()
            last = String(res.status)
        } catch (e) { last = e?.message || 'error' }
    }
    throw new Error('gemini ' + last)
}

async function tts(text, voice) {
    let last = null
    for (const model of ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts']) {
        try {
            const j = await gcall(model, {
                contents: [{ parts: [{ text }] }],
                generationConfig: {
                    responseModalities: ['AUDIO'],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
                }
            })
            const part = j?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
            if (!part) throw new Error('no audio')
            const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1] || 24000)
            return { pcm: Buffer.from(part.inlineData.data, 'base64'), rate }
        } catch (e) { last = e; if (e?.message === 'NO_KEY') throw e }
    }
    throw last || new Error('tts failed')
}

async function chat(history, parts) {
    const contents = [...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })), { role: 'user', parts }]
    let last = null
    for (const model of ['gemini-2.5-flash', 'gemini-2.0-flash']) {
        try {
            const j = await gcall(model, { systemInstruction: { parts: [{ text: SYSTEM }] }, contents })
            const out = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim()
            if (out) return out
        } catch (e) { last = e; if (e?.message === 'NO_KEY') throw e }
    }
    throw last || new Error('chat failed')
}

// ---------- الصوت ----------
async function pcmToFile(dir, pcm, rate, name, args) {
    const raw = path.join(dir, name + '.pcm')
    const out = path.join(dir, name)
    await fs.writeFile(raw, pcm)
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', raw, ...args, out], { timeout: 120000 })
    return out
}

const toOgg = (dir, pcm, rate, name = 'v.ogg') =>
    pcmToFile(dir, pcm, rate, name, ['-c:a', 'libopus', '-b:a', '32k', '-ar', '48000'])
const toWav = (dir, pcm, rate) => pcmToFile(dir, pcm, rate, 'voice.wav', ['-ar', '44100'])

async function sampleOgg(voice) {
    const cacheDir = path.join(process.cwd(), 'tmp', 'voice-samples')
    await fs.mkdir(cacheDir, { recursive: true })
    const file = path.join(cacheDir, voice + '.ogg')
    try { return await fs.readFile(file) } catch { /* generate */ }
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cv-'))
    try {
        const { pcm, rate } = await tts(SAMPLE_TEXT, voice)
        const buf = await fs.readFile(await toOgg(dir, pcm, rate))
        await fs.writeFile(file, buf)
        return buf
    } finally { fs.rm(dir, { recursive: true, force: true }).catch(() => {}) }
}

// ---------- الأمر ----------
const NEED_KEY = '⚠️ هاد الأمر خاصو مفتاح Gemini. المالك يسجلو بـ: .دير key المفتاح'
const OGG = 'audio/ogg; codecs=opus'

async function listVoices(conn, m) {
    await m.reply('🎙️ كنحضر ليك الأصوات، تسنى شوية. اختار واحد بـ *.صوني عليا* + رقمو.')
    let sent = 0
    for (let i = 0; i < VOICES.length; i++) {
        try {
            const buf = await sampleOgg(VOICES[i][0])
            await conn.sendMessage(m.chat, { audio: buf, mimetype: OGG, ptt: true }, { quoted: m })
            await conn.sendMessage(m.chat, { text: `🎙️ ${VOICES[i][1]}\n*.صوني عليا ${i + 1}*\nفيديو: .صوني عليا فيديو ${i + 1}` })
            sent++
            await sleep(500)
        } catch (e) {
            if (e?.message === 'NO_KEY') return m.reply(NEED_KEY)
            console.error('[callvoice] sample', VOICES[i][0], e?.message)
        }
    }
    if (!sent) await m.reply('❌ ما قدرتش نجيب الأصوات دابا. عاود من بعد.')
}

let handler = async (m, { conn, text, command }) => {
    let t = String(text || '').trim().replace(/^عليا\s*/, '')
    // .هضر / .تكلم / .talk بلا شي: كتبدا المحادثة مباشرة بآخر صوت مختار
    if (!t && /^(هضر|تكلم|talk)$/i.test(String(command || ''))) t = String((global.db?.data?.users?.[m.sender]?.callVoice ?? 0) + 1)
    const key = `${m.chat}|${m.sender}`
    if (/^(وقف|ايقاف|stop)$/i.test(t)) {
        sessions.delete(key)
        return m.reply('✅ وقفنا المحادثة.')
    }
    const video = /^(فيديو|video)(?=\s|$)/i.test(t)
    if (video) t = t.replace(/^(فيديو|video)\s*/i, '')
    const num = /^\d+$/.test(t) ? Number(t) : null
    if (!getKey()) return m.reply(NEED_KEY)

    const users = global.db?.data?.users
    const saved = users?.[m.sender]?.callVoice
    if (num === null && !video) return listVoices(conn, m)

    let idx = num !== null ? num - 1 : saved ?? 0
    if (!(idx >= 0 && idx < VOICES.length)) return m.reply(`⚠️ اختار رقم من 1 حتى ${VOICES.length}.`)
    if (users?.[m.sender]) users[m.sender].callVoice = idx

    sessions.set(key, { voice: VOICES[idx][0], video, history: [], expires: Date.now() + IDLE_MS, busy: false })
    return m.reply(
        `📞 بدينا! غنجاوبك بصوت *${VOICES[idx][1]}* ${video ? '(فيديو)' : ''}.\n` +
        'صيفط ليا فويس ولا كتب، وغنجاوبك.\nباش توقف: *.صوني عليا وقف*'
    )
}

async function respond(conn, m, s, isAudio, t) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cv-'))
    try {
        conn.sendPresenceUpdate?.(s.video ? 'composing' : 'recording', m.chat).catch?.(() => {})
        let parts
        if (isAudio) {
            const buf = await m.download()
            if (!buf?.length) return
            parts = [{ inlineData: { mimeType: 'audio/ogg', data: Buffer.from(buf).toString('base64') } }]
        } else parts = [{ text: t }]
        const answer = await chat(s.history, parts)
        s.history.push({ role: 'user', text: isAudio ? '[رسالة صوتية]' : t }, { role: 'model', text: answer })
        if (s.history.length > MAX_HISTORY * 2) s.history.splice(0, s.history.length - MAX_HISTORY * 2)
        const { pcm, rate } = await tts(answer, s.voice)
        if (!s.video) {
            const ogg = await fs.readFile(await toOgg(dir, pcm, rate))
            return await conn.sendMessage(m.chat, { audio: ogg, mimetype: OGG, ptt: true }, { quoted: m })
        }
        if (videoBusy) return await m.reply('⏳ كاين فيديو آخر كيتصاب، عاود من بعد شوية.')
        videoBusy = true
        try {
            const wav = await toWav(dir, pcm, rate)
            const { renderVideo } = await import('./makevideo.js')
            const { file } = await renderVideo(dir, answer, wav)
            await conn.sendMessage(m.chat, { video: await fs.readFile(file), mimetype: 'video/mp4', caption: '✦ BOT NAY ✦' }, { quoted: m })
        } finally { videoBusy = false }
    } finally { fs.rm(dir, { recursive: true, force: true }).catch(() => {}) }
}

handler.before = async function (m, { conn }) {
    try {
        if (m.fromMe || m.isBaileys) return
        const key = `${m.chat}|${m.sender}`
        const s = sessions.get(key)
        if (!s) return
        if (Date.now() > s.expires) { sessions.delete(key); return }
        const isAudio = /audio/i.test(String(m.mtype || ''))
        const t = String(m.text || '').trim()
        if (!isAudio && (!t || /^[.!/#]/.test(t))) return
        if (s.busy) return
        s.busy = true
        s.expires = Date.now() + IDLE_MS
        try { await respond(conn, m, s, isAudio, t) } finally { s.busy = false }
    } catch (e) {
        console.error('[callvoice]', e?.message || e)
        try { await m.reply(e?.message === 'NO_KEY' ? NEED_KEY : '❌ وقع خطأ، عاود المحاولة.') } catch { /* ignore */ }
    }
}

handler.help = ['soni']
handler.tags = ['tools']
handler.command = ['soni', 'صوني', 'صوني_عليا', 'callvoice', 'هضر', 'تكلم', 'talk']
handler.limit = false

export default handler
