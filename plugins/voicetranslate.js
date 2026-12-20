// plugins/voicetranslate.js — Voice-cloned audio translation (ES2020 ESM)
import fs from 'fs'
import path from 'path'
import os from 'os'
import { execFile } from 'child_process'

const MAX_BYTES = 16 * 1024 * 1024
const activeJobs = new Set()
const userCooldown = new Map()

function runFfmpeg(args, timeoutMs = 25000) {
    return new Promise((resolve, reject) => {
        execFile('ffmpeg', args, { timeout: timeoutMs }, (err, stdout, stderr) => {
            if (err) return reject(new Error('ffmpeg_failed'))
            resolve({ stdout, stderr })
        })
    })
}

async function fetchWithTimeout(url, opts, timeoutMs = 30000) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
        const res = await fetch(url, Object.assign({}, opts, { signal: ctrl.signal }))
        return res
    } finally {
        clearTimeout(timer)
    }
}

let handler = async (m, { text, conn }) => {
    if (m && m.__blockGuard) return
    const parts = String(text || '').trim().split(/\s+/).filter(Boolean)
    const targetLang = (parts[0] || 'en').toLowerCase()
    const style = parts[1] || 'natural'

    const senderKey = (m.chat || '') + ':' + (m.sender || '')
    const now = Date.now()
    if ((userCooldown.get(senderKey) || 0) > now) {
        return m.reply('انتظر قليلاً قبل إرسال طلب ترجمة صوتية آخر.')
    }
    if (activeJobs.size >= 2) {
        return m.reply('الخادم مشغول حالياً بمعالجة صوتية، حاول بعد قليل.')
    }

    const q = m.quoted ? m.quoted : m
    if (!q || typeof q.download !== 'function') {
        return m.reply('رد على رسالة صوتية أو مقطع صوتي/فيديو بالأمر: .ترجم_صوت en')
    }

    const apiUrl = process.env.VOICE_CLONE_API_URL || ''
    const apiKey = process.env.VOICE_CLONE_API_KEY || ''
    const sttKey = process.env.STT_API_KEY || ''
    const trKey = process.env.TRANSLATE_API_KEY || ''
    if (!apiUrl || !apiKey || !sttKey || !trKey) {
        return m.reply('إعدادات الترجمة الصوتية غير مكتملة (تحقق من متغيرات البيئة VOICE_CLONE_API_URL و VOICE_CLONE_API_KEY و STT_API_KEY و TRANSLATE_API_KEY).')
    }

    const jobId = 'vt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), jobId + '-'))
    activeJobs.add(jobId)
    userCooldown.set(senderKey, now + 15000)

    try {
        const rawBuf = await q.download()
        if (!rawBuf || !Buffer.isBuffer(rawBuf) || rawBuf.length === 0 || rawBuf.length > MAX_BYTES) {
            return m.reply('الملف الصوتي غير صالح أو كبير جداً.')
        }

        const inPath = path.join(tmpDir, 'input.bin')
        const wavPath = path.join(tmpDir, 'ref_mono.wav')
        const oggPath = path.join(tmpDir, 'out.ogg')
        fs.writeFileSync(inPath, rawBuf)

        await runFfmpeg(['-y', '-i', inPath, '-ac', '1', '-ar', '16000', wavPath])

        const form = new FormData()
        form.append('audio', new Blob([fs.readFileSync(wavPath)], { type: 'audio/wav' }), 'ref_mono.wav')
        form.append('target_lang', targetLang)
        form.append('style', style)
        form.append('stt_key', sttKey)
        form.append('translate_key', trKey)

        const res = await fetchWithTimeout(apiUrl, {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + apiKey },
            body: form
        }, 45000)

        if (!res.ok) {
            return m.reply('تعذر إتمام الترجمة الصوتية حالياً.')
        }

        const outBuf = Buffer.from(await res.arrayBuffer())
        const outIn = path.join(tmpDir, 'out_raw.bin')
        fs.writeFileSync(outIn, outBuf)
        await runFfmpeg(['-y', '-i', outIn, '-c:a', 'libopus', '-b:a', '48k', oggPath])

        await conn.sendMessage(m.chat, {
            audio: fs.readFileSync(oggPath),
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true
        }, { quoted: m })
    } catch (_) {
        return m.reply('حدث خطأ أثناء معالجة الترجمة الصوتية.')
    } finally {
        activeJobs.delete(jobId)
        try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch (_) {}
    }
}

handler.help = ['voicetranslate']
handler.tags = ['ai']
handler.command = ['voicetranslate', 'vtranslate', 'ترجم_صوت']

export default handler
