// plugins/montage.js — .مونتاج (كابشنز كاريوكي على أي فيديو، BOT NAY)
// ============================================================
// رد (quote) على فيديو فيه كلام، وكتب: .مونتاج
// البوت كيسمع الصوت، كيكتب شنو تقال، وكيرجع نفس الفيديو مع كابشن
// كاريوكي تحت: كل كلمة كتتلون بالأصفر مع الصوت بالضبط.
//
// المحرك: Gemini (نفس المفتاح ديال .اصنع). بلا مفتاح ما كيخدمش.
// حدود: فيديو حتى 90 ثانية و40 ميغا.
// توقيت الكلمات تقريبي (كيتوزع حسب طول الكلمة على مدة الصوت)، ماشي
// من تحليل صوتي حقيقي لكل كلمة.
// ============================================================

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

const MAX_SEC = 90
const MAX_BYTES = 40 * 1024 * 1024
const COOLDOWN_MS = 30000
const lastUse = new Map()
let busy = false

const GEN = 'https://generativelanguage.googleapis.com/v1beta/models'
const VERTEX = 'https://aiplatform.googleapis.com/v1/publishers/google/models'

function getKey() {
    return process.env.GEMINI_API_KEY || global.db?.data?.settings?.makeVideo?.key || ''
}

async function transcribe(audioPath) {
    const key = getKey()
    if (!key) throw new Error('NO_KEY')
    const data = (await fs.readFile(audioPath)).toString('base64')
    const body = {
        contents: [{
            parts: [
                { text: 'فرغ هاد التسجيل الصوتي حرفياً، بنفس اللغة اللي تهضر بيها (دارجة، عربية، فرنسية، أي لغة)، بلا أي تعليق ولا شرح، النص فقط بلا علامات اقتباس.' },
                { inlineData: { mimeType: 'audio/mp3', data } }
            ]
        }]
    }
    const hosts = key.startsWith('AQ.') ? [VERTEX, GEN] : [GEN, VERTEX]
    let last = ''
    for (const host of hosts) {
        for (const model of ['gemini-2.5-flash', 'gemini-2.0-flash']) {
            try {
                const res = await fetch(`${host}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body), signal: AbortSignal.timeout(90000)
                })
                if (!res.ok) { last = String(res.status); continue }
                const j = await res.json()
                const txt = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim()
                if (txt) return txt
                last = 'empty'
            } catch (e) { last = e?.message || 'error' }
        }
    }
    throw new Error('gemini ' + last)
}

// ---------- ASS (كاريوكي + تبقيط لنص طويل) ----------
const assTime = (sec) => {
    const cs = Math.max(0, Math.round(sec * 100))
    const h = Math.floor(cs / 360000)
    const mn = Math.floor((cs % 360000) / 6000)
    const s = Math.floor((cs % 6000) / 100)
    return `${h}:${String(mn).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`
}

function buildAss(text, duration, fontName, w, h) {
    const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
    if (!words.length) throw new Error('EMPTY_TEXT')
    const weight = (word) => word.length + 1 + (/[،,.؟?!:;…]$/.test(word) ? 4 : 0)
    const total = words.reduce((a, word) => a + weight(word), 0)
    const start = 0.1
    const span = Math.max(0.3, duration - start - 0.1)
    let acc = 0
    const timed = words.map((word) => {
        const s = start + (acc / total) * span
        acc += weight(word)
        return { word, s, e: start + (acc / total) * span }
    })
    const groups = []
    let g = []
    let chars = 0
    for (const t of timed) {
        if (g.length && (g.length >= 4 || chars + t.word.length > 26)) { groups.push(g); g = []; chars = 0 }
        g.push(t)
        chars += t.word.length + 1
    }
    if (g.length) groups.push(g)
    const marginV = Math.round(h * 0.09)
    const fontSize = Math.max(22, Math.round(h * 0.052))
    const lines = groups.map((grp, i) => {
        const s = grp[0].s
        const e = i + 1 < groups.length ? groups[i + 1][0].s : duration
        const body = grp.map((t) => `{\\k${Math.max(1, Math.round((t.e - t.s) * 100))}}${t.word} `).join('').trim()
        return `Dialogue: 0,${assTime(s)},${assTime(e)},Cap,,0,0,0,,{\\an2}${body}`
    })
    return [
        '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${w}`, `PlayResY: ${h}`, 'WrapStyle: 2', '',
        '[V4+ Styles]',
        'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding',
        `Style: Cap,${fontName},${fontSize},&H0000D2FF,&H0000FFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,4,1,2,40,40,${marginV},1`,
        '',
        '[Events]', 'Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text',
        ...lines, ''
    ].join('\n')
}

async function findFont() {
    const bundled = new URL('../media/fonts/DejaVuSans-Bold.ttf', import.meta.url)
    try { await fs.access(bundled); return { file: bundled, name: 'DejaVu Sans' } } catch { /* next */ }
    const android = '/system/fonts/NotoNaskhArabic-Regular.ttf'
    try { await fs.access(android); return { file: android, name: 'Noto Naskh Arabic' } } catch { /* next */ }
    throw new Error('FONT_MISSING')
}

async function probe(file) {
    const { stdout } = await run('ffprobe', [
        '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height:format=duration',
        '-of', 'json', file
    ])
    const j = JSON.parse(stdout)
    return {
        width: j.streams?.[0]?.width || 720,
        height: j.streams?.[0]?.height || 1280,
        duration: Number(j.format?.duration || 0)
    }
}

export async function burnCaptions(dir, videoPath, text) {
    const font = await findFont()
    const fontFile = path.join(dir, 'font' + path.extname(String(font.file)))
    await fs.copyFile(font.file, fontFile)
    const { width, height, duration } = await probe(videoPath)
    if (!(duration > 0)) throw new Error('BAD_DURATION')
    await fs.writeFile(path.join(dir, 'sub.ass'), buildAss(text, duration, font.name, width, height), 'utf8')
    const out = path.join(dir, 'out.mp4')
    await run('ffmpeg', [
        '-y', '-v', 'error', '-i', videoPath,
        '-vf', 'ass=sub.ass:fontsdir=.',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out
    ], { cwd: dir, timeout: 240000 })
    return out
}

const USAGE = '🎬 *المونتاج*\n\nرد (quote) على فيديو فيه كلام وكتب:\n.مونتاج\n\nوغادي يرجع ليك نفس الفيديو مع كابشن كاريوكي متزامن مع الصوت.'

let handler = async (m, { conn, isOwner }) => {
    const q = m.quoted
    const isVideo = q && /video/i.test(String(q.mtype || ''))
    if (!isVideo) return m.reply(USAGE)
    if (!getKey()) return m.reply('⚠️ هاد الأمر خاصو مفتاح Gemini. المالك يسجلو بـ: .اصنع key المفتاح')

    const now = Date.now()
    const last = lastUse.get(m.sender) || 0
    if (!isOwner && now - last < COOLDOWN_MS) return m.reply(`⏳ تسنى ${Math.ceil((COOLDOWN_MS - (now - last)) / 1000)} ثانية وعاود.`)
    if (busy) return m.reply('⏳ كاين فيديو آخر كيتصاب دابا، عاود من بعد شوية.')

    busy = true
    lastUse.set(m.sender, now)
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'montage-'))
    try {
        const buf = await q.download()
        if (!buf?.length) throw new Error('NO_VIDEO')
        if (buf.length > MAX_BYTES) return m.reply('⚠️ الفيديو كبير بزاف (أقصى حجم 40 ميغا).')
        const videoPath = path.join(dir, 'in.mp4')
        await fs.writeFile(videoPath, buf)
        const { duration } = await probe(videoPath)
        if (duration > MAX_SEC) return m.reply(`⚠️ الفيديو طويل بزاف (أقصى مدة ${MAX_SEC} ثانية).`)

        await m.reply('🎧 كنسمع الفيديو وكنكتب الكلام...')
        const audioPath = path.join(dir, 'a.mp3')
        await run('ffmpeg', ['-y', '-v', 'error', '-i', videoPath, '-vn', '-ar', '16000', '-ac', '1', '-b:a', '64k', audioPath], { timeout: 60000 })
        const text = await transcribe(audioPath)

        await m.reply('🎬 كنحرق الكابشن دابا...')
        const out = await burnCaptions(dir, videoPath, text)
        await conn.sendMessage(m.chat, {
            video: await fs.readFile(out),
            mimetype: 'video/mp4',
            caption: '✦ BOT NAY ✦\n' + text.slice(0, 200)
        }, { quoted: m })
    } catch (e) {
        console.error('[montage]', e?.message || e)
        lastUse.delete(m.sender)
        const why = {
            NO_KEY: 'المفتاح ناقص.',
            NO_VIDEO: 'ما قدرتش نحمل الفيديو.',
            FONT_MISSING: 'الخط العربي ناقص فـ media/fonts.',
            BAD_DURATION: 'ما قدرتش نقرا مدة الفيديو.',
            EMPTY_TEXT: 'ما سمعتش حتى كلمة فالفيديو.'
        }[e?.message] || 'وقع خطأ. عاود المحاولة بفيديو آخر.'
        await m.reply('❌ ' + why + (isOwner ? `\n🔧 ${String(e?.message || e).slice(0, 160)}` : ''))
    } finally {
        busy = false
        fs.rm(dir, { recursive: true, force: true }).catch(() => {})
    }
}
handler.help = ['montage']
handler.tags = ['tools']
handler.command = ['montage', 'مونتاج']
handler.limit = false

export default handler
