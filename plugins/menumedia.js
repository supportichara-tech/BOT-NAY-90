// plugins/menumedia.js — Owner DM media intro after menu commands (ES2020 ESM)
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { isBotOwner } from './botguard.js'

const MAX_BYTES = 25 * 1024 * 1024
const ALLOWED = {
    'audio/mpeg': { ext: 'mp3', kind: 'audio' },
    'audio/mp4': { ext: 'm4a', kind: 'audio' },
    'audio/ogg': { ext: 'ogg', kind: 'audio' },
    'video/mp4': { ext: 'mp4', kind: 'video' }
}
const sentLocks = global.__menuMediaLocks || (global.__menuMediaLocks = new Map())

function ensureDb() {
    if (!global.db) global.db = { data: { settings: {} } }
    if (!global.db.data) global.db.data = { settings: {} }
    if (!global.db.data.settings) global.db.data.settings = {}
    return global.db.data.settings
}

function mediaDir() {
    const dir = path.join(process.cwd(), 'media')
    fs.mkdirSync(dir, { recursive: true })
    return dir
}

function sha256Buf(buf) {
    return crypto.createHash('sha256').update(buf).digest('hex')
}

function isMenuTrigger(m) {
    const txt = String((m && m.text) || '').trim().toLowerCase()
    return /^[.!#/]?(menu|قائمة|منيو)(\s|$)/.test(txt) || /^[.!#/]?arabicmode\s+(list|قائمة)\b/.test(txt)
}

async function sendSavedMedia(conn, chatId, quoted) {
    const settings = ensureDb()
    const meta = settings.menuMedia
    if (!meta || !meta.path) return
    const resolved = path.resolve(process.cwd(), meta.path)
    if (!resolved.startsWith(path.resolve(process.cwd(), 'media') + path.sep)) return
    if (!fs.existsSync(resolved)) return
    const buf = fs.readFileSync(resolved)
    if (meta.sha256 && sha256Buf(buf) !== meta.sha256) return
    if (meta.kind === 'video') {
        await conn.sendMessage(chatId, { video: buf, mimetype: meta.mimetype || 'video/mp4', caption: 'موسيقى القائمة' }, { quoted: quoted })
    } else {
        await conn.sendMessage(chatId, { audio: buf, mimetype: meta.mimetype || 'audio/mpeg', ptt: meta.mimetype === 'audio/ogg' }, { quoted: quoted })
    }
}

let handler = async (m, { conn, text, isOwner }) => {
    if (m.isGroup) return m.reply('هذا الأمر يعمل في الخاص فقط.')
    if (!isBotOwner(m, conn, isOwner)) return m.reply('خاص بالمالك فقط.')

    const settings = ensureDb()
    const arg = String(text || '').trim().toLowerCase()

    if (arg === 'حالة' || arg === 'status') {
        const cur = settings.menuMedia
        return m.reply(cur ? ('مفعّل: ' + cur.path + ' (' + cur.size + ' bytes)') : 'لا يوجد ملف محفوظ.')
    }
    if (arg === 'معاينة' || arg === 'preview') {
        await sendSavedMedia(conn, m.chat, m)
        return
    }
    if (arg === 'حذف' || arg === 'off' || arg === 'clear') {
        const cur = settings.menuMedia
        if (cur && cur.path) {
            const p = path.resolve(process.cwd(), cur.path)
            if (p.startsWith(path.resolve(process.cwd(), 'media') + path.sep) && fs.existsSync(p)) {
                try { fs.unlinkSync(p) } catch (_) {}
            }
        }
        delete settings.menuMedia
        return m.reply('تم حذف ملف القائمة.')
    }

    const q = m.quoted ? m.quoted : m
    const mime = String((q && (q.mimetype || (q.msg && q.msg.mimetype))) || '').split(';')[0].trim().toLowerCase()
    const spec = ALLOWED[mime]
    if (!spec || typeof q.download !== 'function') {
        return m.reply('رد على ملف صوتي أو فيديو (mp3, ogg, m4a, mp4) بالأمر .موسيقى_القائمة')
    }

    const buf = await q.download()
    if (!buf || !Buffer.isBuffer(buf) || buf.length === 0 || buf.length > MAX_BYTES) {
        return m.reply('الملف غير صالح أو يتجاوز الحد المسموح.')
    }

    const safeName = 'menu_intro.' + spec.ext
    const finalPath = path.join(mediaDir(), safeName)
    const tmpPath = path.join(mediaDir(), '.tmp_' + Date.now() + '_' + safeName)
    fs.writeFileSync(tmpPath, buf)
    fs.renameSync(tmpPath, finalPath)

    settings.menuMedia = {
        path: path.join('media', safeName),
        kind: spec.kind,
        mimetype: mime,
        size: buf.length,
        sha256: sha256Buf(buf),
        updatedAt: Date.now()
    }
    return m.reply('تم حفظ ملف القائمة بنجاح (' + safeName + ').')
}

handler.all = async function (m, { conn }) {
    try {
        if (!m || !m.chat || !conn || typeof conn.sendMessage !== 'function') return
        if (!isMenuTrigger(m)) return
        const key = m.chat + ':' + (m.id || m.key && m.key.id || '')
        const now = Date.now()
        const prev = sentLocks.get(key) || 0
        if (now - prev < 8000) return
        sentLocks.set(key, now)
        setTimeout(async () => {
            try { await sendSavedMedia(conn, m.chat, m) } catch (_) {}
        }, 1200)
    } catch (_) {}
}

handler.help = ['menumedia']
handler.tags = ['owner']
handler.command = ['menumedia', 'موسيقى_القائمة']

export default handler
