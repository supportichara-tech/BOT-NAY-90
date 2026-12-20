// plugins/makevideo.js — صانع الفيديو (BOT NAY)
// ============================================================
// أي واحد يكتب:  .اصنع + النص   (ولا .makevideo + النص، ولا رد على رسالة بـ .اصنع)
// البوت كيصايب فيديو عمودي: صوت كيقرا النص + كابشنز كتبان تحت وكتتبع الصوت
// كلمة بكلمة (الكلمة الحالية صفراء) + لوغو البوت فوق + لوغو انستغرام والحساب.
//
// الصوت: Gemini (إلا كان المفتاح مسجل) وإلا Google Translate بلا مفتاح.
// المفتاح (للمالك فقط): .اصنع key <المفتاح>  — ولا متغير GEMINI_API_KEY.
// الخط العربي المرافق: media/fonts/DejaVuSans-Bold.ttf (خاصو يكون كاين).
// ============================================================

import sharp from 'sharp'
import fs from 'node:fs/promises'
import fsSync from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

// ---- إعدادات سهلة التبديل ----
const IG_USER = 'aymane_dahiri90.k'
const MAX_CHARS = 90000000        // أقصى طول للنص
const COOLDOWN_MS = 600000    // دقيقة بين فيديو وفيديو لنفس الشخص
const VOICE = 'Leda'
const W = 720
const H = 1280

let busy = false
const lastUse = new Map()

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const ARABIC = /[؀-ۿݐ-ݿ]/g

// ---------- رسم الخلفية: تدرج + لوغو البوت + أيقونة انستغرام ----------
function gradientRaw(w, h) {
    const raw = Buffer.alloc(w * h * 3)
    const c1 = [13, 15, 46]
    const c2 = [58, 26, 134]
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const t = (x / w * 0.35 + y / h * 0.65)
            const i = (y * w + x) * 3
            raw[i] = c1[0] + (c2[0] - c1[0]) * t
            raw[i + 1] = c1[1] + (c2[1] - c1[1]) * t
            raw[i + 2] = c1[2] + (c2[2] - c1[2]) * t
        }
    }
    return raw
}

async function circlePng(buf, d) {
    const raw = await sharp(buf).resize(d, d, { fit: 'cover', position: 'centre' }).ensureAlpha().raw().toBuffer()
    const r = d / 2
    for (let y = 0; y < d; y++) {
        for (let x = 0; x < d; x++) {
            raw[(y * d + x) * 4 + 3] = Math.round(255 * clamp(r - Math.hypot(x + 0.5 - r, y + 0.5 - r) + 0.5))
        }
    }
    return sharp(raw, { raw: { width: d, height: d, channels: 4 } }).png().toBuffer()
}

async function discPng(d, rgb) {
    const raw = Buffer.alloc(d * d * 4)
    const r = d / 2
    for (let y = 0; y < d; y++) {
        for (let x = 0; x < d; x++) {
            const i = (y * d + x) * 4
            raw[i] = rgb[0]; raw[i + 1] = rgb[1]; raw[i + 2] = rgb[2]
            raw[i + 3] = Math.round(255 * clamp(r - Math.hypot(x + 0.5 - r, y + 0.5 - r) + 0.5))
        }
    }
    return sharp(raw, { raw: { width: d, height: d, channels: 4 } }).png().toBuffer()
}

function roundRectSd(px, py, cx, cy, hx, hy, rad) {
    const qx = Math.abs(px - cx) - (hx - rad)
    const qy = Math.abs(py - cy) - (hy - rad)
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad
}

// أيقونة انستغرام مرسومة بالبكسلات (تدرج + إطار + دائرة + نقطة)
async function instagramIcon(S) {
    const stops = [[0, [254, 211, 115]], [0.35, [241, 82, 69]], [0.6, [217, 46, 127]], [0.8, [155, 54, 183]], [1, [81, 94, 207]]]
    const grad = (t) => {
        for (let i = 1; i < stops.length; i++) {
            if (t <= stops[i][0]) {
                const k = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])
                return stops[i - 1][1].map((c, j) => c + (stops[i][1][j] - c) * k)
            }
        }
        return stops[stops.length - 1][1]
    }
    const raw = Buffer.alloc(S * S * 4)
    const c = S / 2
    const stroke = S * 0.075
    for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
            const px = x + 0.5
            const py = y + 0.5
            const shape = clamp(0.5 - roundRectSd(px, py, c, c, c, c, S * 0.26))
            const g = grad(clamp((x / S + (1 - y / S)) / 2))
            const outline = clamp(0.5 - (Math.abs(roundRectSd(px, py, c, c, S * 0.33, S * 0.33, S * 0.2)) - stroke / 2))
            const ring = clamp(0.5 - (Math.abs(Math.hypot(px - c, py - c) - S * 0.2) - stroke / 2))
            const dot = clamp(0.5 - (Math.hypot(px - S * 0.72, py - S * 0.28) - S * 0.048))
            const white = Math.max(outline, ring, dot)
            const i = (y * S + x) * 4
            raw[i] = g[0] + (255 - g[0]) * white
            raw[i + 1] = g[1] + (255 - g[1]) * white
            raw[i + 2] = g[2] + (255 - g[2]) * white
            raw[i + 3] = Math.round(255 * shape)
        }
    }
    return sharp(raw, { raw: { width: S, height: S, channels: 4 } }).png().toBuffer()
}

async function makeBackground(outFile) {
    let logo = null
    try { logo = await fs.readFile(new URL('../media/bot-nay-menu.png', import.meta.url)) } catch { /* no logo */ }
    const layers = []
    if (logo) {
        const d = 300
        const t = 10
        layers.push({ input: await discPng(d + 2 * t, [90, 170, 255]), left: Math.round(W / 2 - d / 2 - t), top: 110 - t })
        layers.push({ input: await circlePng(logo, d), left: Math.round(W / 2 - d / 2), top: 110 })
    }
    layers.push({ input: await instagramIcon(120), left: Math.round(W / 2 - 60), top: 480 })
    await sharp(gradientRaw(W, H), { raw: { width: W, height: H, channels: 3 } })
        .composite(layers)
        .png()
        .toFile(outFile)
}

// ---------- الصوت ----------
async function getKey() {
    if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY
    return global.db?.data?.settings?.makeVideo?.key || ''
}

async function ttsGemini(text, key) {
    const bodyOf = () => JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } }
        }
    })
    const models = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts']
    const hosts = key.startsWith('AQ.')
        ? ['https://aiplatform.googleapis.com/v1/publishers/google/models', 'https://generativelanguage.googleapis.com/v1beta/models']
        : ['https://generativelanguage.googleapis.com/v1beta/models', 'https://aiplatform.googleapis.com/v1/publishers/google/models']
    let lastErr = ''
    for (const host of hosts) {
        for (const model of models) {
            try {
                const res = await fetch(`${host}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: bodyOf(),
                    signal: AbortSignal.timeout(60000)
                })
                if (!res.ok) { lastErr = `${res.status}`; continue }
                const j = await res.json()
                const part = j?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
                if (!part) { lastErr = 'no audio'; continue }
                const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1] || 24000)
                return { pcm: Buffer.from(part.inlineData.data, 'base64'), rate }
            } catch (e) { lastErr = e?.message || 'error' }
        }
    }
    throw new Error('gemini: ' + lastErr)
}

function splitForGoogle(text) {
    const out = []
    let cur = ''
    for (const piece of text.split(/(?<=[.!؟?،,:;])\s+|\s+/)) {
        if ((cur + ' ' + piece).trim().length > 180) { if (cur) out.push(cur.trim()); cur = piece } else cur = (cur + ' ' + piece).trim()
    }
    if (cur) out.push(cur.trim())
    return out
}

async function ttsGoogle(text, dir) {
    const ar = (text.match(ARABIC) || []).length > text.length * 0.3
    const tl = ar ? 'ar' : 'en'
    const files = []
    let n = 0
    for (const chunk of splitForGoogle(text)) {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(chunk)}`
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) })
        if (!res.ok) throw new Error('google tts ' + res.status)
        const f = path.join(dir, `g${n++}.mp3`)
        await fs.writeFile(f, Buffer.from(await res.arrayBuffer()))
        files.push(f)
    }
    const list = path.join(dir, 'list.txt')
    await fs.writeFile(list, files.map((f) => `file '${f}'`).join('\n'))
    const out = path.join(dir, 'voice.wav')
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-ar', '44100', '-ac', '1', out], { timeout: 120000 })
    return out
}

async function makeVoice(text, dir) {
    const key = await getKey()
    if (key) {
        try {
            const { pcm, rate } = await ttsGemini(text, key)
            const raw = path.join(dir, 'voice.pcm')
            const out = path.join(dir, 'voice.wav')
            await fs.writeFile(raw, pcm)
            await run('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', raw, '-ar', '44100', out], { timeout: 120000 })
            return { wav: out, engine: 'Gemini' }
        } catch (e) { console.error('[makevideo] gemini failed:', e?.message) }
    }
    return { wav: await ttsGoogle(text, dir), engine: 'Google' }
}

// ---------- الكابشنز (ASS) ----------
const assTime = (sec) => {
    const cs = Math.max(0, Math.round(sec * 100))
    const h = Math.floor(cs / 360000)
    const m = Math.floor((cs % 360000) / 6000)
    const s = Math.floor((cs % 6000) / 100)
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`
}

function buildAss(text, duration, fontName) {
    const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
    const weight = (w) => w.length + 1 + (/[،,.؟?!:;…]$/.test(w) ? 4 : 0)
    const total = words.reduce((a, w) => a + weight(w), 0)
    const start = 0.15
    const span = Math.max(0.5, duration - start - 0.1)
    let acc = 0
    const timed = words.map((w) => {
        const s = start + (acc / total) * span
        acc += weight(w)
        return { w, s, e: start + (acc / total) * span }
    })
    const groups = []
    let g = []
    let chars = 0
    for (const t of timed) {
        if (g.length && (g.length >= 3 || chars + t.w.length > 22)) { groups.push(g); g = []; chars = 0 }
        g.push(t)
        chars += t.w.length + 1
    }
    if (g.length) groups.push(g)
    const lines = groups.map((grp, i) => {
        const s = grp[0].s
        const e = i + 1 < groups.length ? groups[i + 1][0].s : duration
        const body = grp.map((t) => `{\\k${Math.max(1, Math.round((t.e - t.s) * 100))}}${t.w} `).join('').trim()
        return `Dialogue: 0,${assTime(s)},${assTime(e)},Cap,,0,0,0,,{\\an5\\pos(${W / 2},960)}${body}`
    })
    return [
        '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${W}`, `PlayResY: ${H}`, 'WrapStyle: 0', '',
        '[V4+ Styles]',
        'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding',
        `Style: Cap,${fontName},58,&H0000D2FF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,0,5,50,50,50,1`,
        `Style: IG,${fontName},40,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,0,5,40,40,40,1`,
        '',
        '[Events]', 'Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text',
        `Dialogue: 0,${assTime(0)},${assTime(duration + 1)},IG,,0,0,0,,{\\an5\\pos(${W / 2},640)}@${IG_USER}`,
        ...lines, ''
    ].join('\n')
}

// ---------- التركيب ----------
async function findFont() {
    const bundled = new URL('../media/fonts/DejaVuSans-Bold.ttf', import.meta.url)
    if (fsSync.existsSync(bundled)) return { file: bundled, name: 'DejaVu Sans' }
    const android = '/system/fonts/NotoNaskhArabic-Regular.ttf'
    if (fsSync.existsSync(android)) return { file: android, name: 'Noto Naskh Arabic' }
    throw new Error('FONT_MISSING')
}

async function probeDuration(file) {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
    return Number(String(stdout).trim())
}

export async function renderVideo(dir, text, wav) {
    const font = await findFont()
    const fontFile = path.join(dir, 'font' + path.extname(String(font.file)))
    await fs.copyFile(font.file, fontFile)
    const duration = await probeDuration(wav)
    if (!(duration > 0) || duration > 75) throw new Error('BAD_DURATION')
    await makeBackground(path.join(dir, 'bg.png'))
    await fs.writeFile(path.join(dir, 'sub.ass'), buildAss(text, duration, font.name), 'utf8')
    await run('ffmpeg', [
        '-y', '-v', 'error',
        '-loop', '1', '-framerate', '24', '-i', 'bg.png',
        '-i', path.basename(wav),
        '-vf', 'ass=sub.ass:fontsdir=.,format=yuv420p',
        '-t', String(duration + 0.6),
        '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'stillimage', '-crf', '28',
        '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', 'out.mp4'
    ], { cwd: dir, timeout: 240000 })
    return { file: path.join(dir, 'out.mp4'), duration }
}

// ---------- الأمر ----------
const USAGE =
    '🎬 *صانع الفيديو*\n\nكتب الأمر وبعده النص، والبوت كيصايب فيديو بصوت وكابشنز:\n' +
    '.اصنع مرحبا بيكم فبوت ناي\n\nولا رد على أي رسالة نصية بـ .اصنع\n' +
    `(أقصى طول: ${MAX_CHARS} حرف)`

let handler = async (m, { conn, text, isOwner }) => {
    let t = String(text || '').trim()

    const km = /^key\s+(\S+)$/i.exec(t)
    if (km) {
        if (!isOwner) return m.reply('⛔ هاد الأمر خاص بالمالك فقط.')
        if (!global.db.data.settings) global.db.data.settings = {}
        global.db.data.settings.makeVideo = { key: km[1] }
        return m.reply('✅ تسجل المفتاح. مسح رسالتك دابا باش ما يبقاش ظاهر فالمحادثة.')
    }

    if (!t && m.quoted?.text) t = String(m.quoted.text).trim()
    if (!t) return m.reply(USAGE)
    if (t.length > MAX_CHARS) return m.reply(`⚠️ النص طويل (${t.length}). أقصى طول ${MAX_CHARS} حرف.`)

    const now = Date.now()
    const last = lastUse.get(m.sender) || 0
    if (!isOwner && now - last < COOLDOWN_MS) {
        return m.reply(`⏳ تسنى ${Math.ceil((COOLDOWN_MS - (now - last)) / 1000)} ثانية وعاود.`)
    }
    if (busy) return m.reply('⏳ كاين فيديو آخر كيتصاب دابا، عاود من بعد شوية.')

    busy = true
    lastUse.set(m.sender, now)
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mkvideo-'))
    try {
        await m.reply('🎬 كنصايب ليك الفيديو، تسنى شوية...')
        const { wav, engine } = await makeVoice(t, dir)
        const { file, duration } = await renderVideo(dir, t, wav)
        const video = await fs.readFile(file)
        await conn.sendMessage(m.chat, {
            video,
            mimetype: 'video/mp4',
            caption: `✦ BOT NAY ✦\n⏱️ ${Math.round(duration)}s · 🎙️ ${engine}`
        }, { quoted: m })
    } catch (e) {
        console.error('[makevideo]', e?.message || e)
        lastUse.delete(m.sender)
        const why = e?.message === 'FONT_MISSING'
            ? 'الخط العربي ناقص: حط الملف DejaVuSans-Bold.ttf فـ media/fonts.'
            : 'وقع خطأ فصناعة الفيديو. عاود المحاولة من بعد.'
        await m.reply('❌ ' + why + (isOwner ? `\n🔧 ${String(e?.message || e).slice(0, 160)}` : ''))
    } finally {
        busy = false
        fs.rm(dir, { recursive: true, force: true }).catch(() => {})
    }
}

handler.help = ['makevideo']
handler.tags = ['tools']
handler.command = ['makevideo', 'اصنع', 'صنع_فيديو']
handler.limit = false

export default handler
