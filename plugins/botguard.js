// plugins/botguard.js — Bot-level security shield (ES2020 ESM)
const WINDOW_MS = 10000
const MAX_HITS = 8
const COOLDOWN_MS = 25000
const MAX_TEXT_LEN = 8000

function normId(jid) {
    return String(jid || '').split('@')[0].split(':')[0].replace(/\D+/g, '')
}

function maskId(val) {
    const s = String(val || '')
    if (s.length <= 4) return '****'
    return s.slice(0, 2) + '***' + s.slice(-2)
}

function ensureGuardDb() {
    if (!global.db) global.db = { data: { settings: {} } }
    if (!global.db.data) global.db.data = { settings: {} }
    if (!global.db.data.settings) global.db.data.settings = {}
    if (!global.db.data.settings.botGuard) {
        global.db.data.settings.botGuard = { strict: false, blocked: {}, logs: [] }
    }
    const g = global.db.data.settings.botGuard
    if (!g.blocked) g.blocked = {}
    if (!Array.isArray(g.logs)) g.logs = []
    return g
}

function recordLog(g, event, actor) {
    try {
        g.logs.push({ ts: Date.now(), event: event, actor: maskId(normId(actor) || actor) })
        if (g.logs.length > 100) g.logs.splice(0, g.logs.length - 100)
    } catch (_) {}
}

export function isBotOwner(m, conn, isOwner) {
    if (isOwner) return true
    const senderNum = normId(m && m.sender)
    const decoded = conn && typeof conn.decodeJid === 'function' && m && m.sender ? normId(conn.decodeJid(m.sender)) : ''
    const owners = Array.isArray(global.owner) ? global.owner : []
    for (let i = 0; i < owners.length; i++) {
        const entry = Array.isArray(owners[i]) ? owners[i][0] : owners[i]
        const oNum = normId(entry)
        if (oNum && (oNum === senderNum || (decoded && oNum === decoded))) return true
    }
    return false
}

const hitsMap = global.__botGuardHits || (global.__botGuardHits = new Map())

let handler = async (m, { conn, text, isOwner }) => {
    const g = ensureGuardDb()
    if (!isBotOwner(m, conn, isOwner)) return m.reply('خاص بالمالك فقط.')

    const parts = String(text || '').trim().split(/\s+/).filter(Boolean)
    const sub = (parts[0] || 'حالة').toLowerCase()
    const arg = parts[1] || ''

    if (sub === 'حالة' || sub === 'status') {
        return m.reply([
            '*حالة حماية البوت*',
            'الوضع الصارم: ' + (g.strict ? 'مفعّل' : 'معطّل'),
            'المحظورون: ' + Object.keys(g.blocked).length,
            'السجلات: ' + g.logs.length
        ].join('\n'))
    }
    if (sub === 'صارم' || sub === 'strict') {
        if (arg === 'on' || arg === 'off') {
            g.strict = arg === 'on'
            recordLog(g, 'strict_' + arg, m.sender)
            return m.reply('تم تحديث الوضع الصارم: ' + arg)
        }
        return m.reply('الاستعمال: .حماية_البوت صارم on/off')
    }
    if (sub === 'حظر' || sub === 'ban') {
        const num = normId(arg)
        if (!num) return m.reply('أدخل رقم أو JID صحيح.')
        g.blocked[num] = Date.now()
        recordLog(g, 'ban', num)
        return m.reply('تم حظر ' + maskId(num))
    }
    if (sub === 'فك' || sub === 'unban') {
        const num = normId(arg)
        if (!num) return m.reply('أدخل رقم أو JID صحيح.')
        delete g.blocked[num]
        recordLog(g, 'unban', num)
        return m.reply('تم فك الحظر عن ' + maskId(num))
    }
    if (sub === 'سجلات' || sub === 'logs') {
        const last = g.logs.slice(-15).map((x, i) => (i + 1) + '. ' + x.event + ' (' + x.actor + ')')
        return m.reply(last.length ? '*آخر السجلات*\n' + last.join('\n') : 'لا توجد سجلات.')
    }
    return m.reply('الأوامر: حالة | صارم on/off | حظر <num> | فك <num> | سجلات')
}

handler.before = async function (m, { conn, isOwner }) {
    try {
        if (!m || !m.sender) return
        if (typeof m.__hops === 'number' && m.__hops > 3) {
            m.__blockGuard = true
            return
        }
        m.__hops = (m.__hops || 0) + 1
        if (typeof m.text === 'string' && m.text.length > MAX_TEXT_LEN) {
            m.text = m.text.slice(0, MAX_TEXT_LEN)
        }
        if (isBotOwner(m, conn, isOwner)) return
        const g = ensureGuardDb()
        const num = normId(m.sender)
        if (num && g.blocked[num]) {
            m.__blockGuard = true
            return
        }
        const now = Date.now()
        const key = (m.chat || 'dm') + ':' + (num || m.sender)
        const entry = hitsMap.get(key) || { ts: [], until: 0 }
        if (entry.until > now) {
            m.__blockGuard = true
            return
        }
        entry.ts = entry.ts.filter((t) => now - t < WINDOW_MS)
        entry.ts.push(now)
        if (entry.ts.length > MAX_HITS) {
            entry.until = now + (g.strict ? COOLDOWN_MS * 2 : COOLDOWN_MS)
            recordLog(g, 'flood_cooldown', m.sender)
            m.__blockGuard = true
        }
        hitsMap.set(key, entry)
    } catch (_) {}
}

handler.help = ['botguard']
handler.tags = ['owner']
handler.command = ['botguard', 'حماية_البوت']

export default handler
