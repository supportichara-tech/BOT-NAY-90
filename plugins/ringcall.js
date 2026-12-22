// plugins/ringcall.js — Private-only timed ring & hangup alarm
// ES2020 only. Usage in PM: .صوني 08:30 | .صوني 5m | .صوني ايقاف

var timers = global.__ringCallTimers || (global.__ringCallTimers = {})

function clearUserTimer(key) {
    if (timers[key]) {
        clearTimeout(timers[key].timeout)
        if (timers[key].interval) clearInterval(timers[key].interval)
        delete timers[key]
    }
}

function parseTargetMs(input) {
    var raw = String(input || '').trim()
    if (!raw) return null

    // Relative duration: 10s, 5m, 1h
    var rel = raw.match(/^(\d+)\s*(s|sec|m|min|h|hr)$/i)
    if (rel) {
        var n = parseInt(rel[1], 10)
        var u = rel[2].toLowerCase()
        var mult = u.indexOf('h') === 0 ? 3600000 : (u.indexOf('m') === 0 ? 60000 : 1000)
        return Date.now() + n * mult
    }

    // Exact clock HH:MM (24h)
    var hm = raw.match(/^(\d{1,2}):(\d{2})$/)
    if (hm) {
        var h = parseInt(hm[1], 10)
        var min = parseInt(hm[2], 10)
        if (h < 0 || h > 23 || min < 0 || min > 59) return null
        var now = new Date()
        var target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, min, 0, 0)
        if (target.getTime() <= now.getTime()) {
            target.setDate(target.getDate() + 1)
        }
        return target.getTime()
    }
    return null
}

async function triggerRingAndHangup(conn, chatId, sender) {
    var pulses = 4
    var count = 0

    // Optional hook if your Baileys fork exposes a call helper
    try {
        if (typeof conn.offerCall === 'function') {
            await conn.offerCall(sender || chatId, false)
        }
    } catch (e) {}

    await conn.sendMessage(chatId, { text: '📞 *مكالمة صوتية واردة...* (جاري الرنين)' })

    timers[chatId].interval = setInterval(async function () {
        count++
        try {
            await conn.sendPresenceUpdate('composing', chatId)
            if (count < pulses) {
                await conn.sendMessage(chatId, { text: '🔔 *ترن... ترن...* (' + count + '/' + pulses + ')' })
            } else {
                clearInterval(timers[chatId].interval)
                try {
                    if (typeof conn.rejectCall === 'function') {
                        await conn.rejectCall(sender || chatId)
                    }
                } catch (e) {}
                await conn.sendMessage(chatId, { text: '📵 *تم إنهاء المكالمة (انقطع الخط).*' })
                delete timers[chatId]
            }
        } catch (e) {}
    }, 2500)
}

let handler = async (m, { text, conn }) => {
    if (m.isGroup) {
        return m.reply('⛔ هاد الأمر كيخدم غير في الخاص.')
    }

    var arg = String(text || '').trim()
    if (!arg || arg === 'ايقاف' || arg === 'stop' || arg === 'الغاء') {
        clearUserTimer(m.chat)
        return m.reply('🔕 تم إيقاف رنين الساعة في الخاص.')
    }

    var targetMs = parseTargetMs(arg)
    if (!targetMs) {
        return m.reply(
            '*منبّه الرنين (الخاص فقط)*\n\n' +
            '• `.mob 07:30` — يرن فالساعة المحددة\n' +
            '• `.صوني 2m` — يرن بعد دقيقتين\n' +
            '• `.صوني ايقاف` — إلغاء المنبّه'
        )
    }

    clearUserTimer(m.chat)
    var delay = Math.max(500, targetMs - Date.now())
    var clock = new Date(targetMs).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

    timers[m.chat] = {
        timeout: setTimeout(function () {
            triggerRingAndHangup(conn, m.chat, m.sender)
        }, delay),
        interval: null
    }

    return m.reply('✅ ضبطت الرنين في الخاص على *' + clock + '*. ملي يوصل الوقت غادي يصوني ويقطع.')
}

handler.help = ['ringcall']
handler.tags = ['tools']
handler.command = ['ringcall', 'صوني']

export default handler
