// plugins/tv.js — .تلفاز / .tv (قنوات تلفزية عربية، BOT NAY)
// ============================================================
// .تلفاز <اسم القناة>        ← كيبحث فكل الدول العربية
// .تلفاز <اسم القناة> <رمز>  ← كيبحث فدولة معينة فقط، مثال: .تلفاز mbc sa
// .تلفاز قنوات <رمز>         ← لائحة كل قنوات دولة معينة
// .تلفاز دول                 ← لائحة رموز الدول المدعومة
// الرد برقم بعد نتيجة البحث  ← كيصيفط رابط البث ديال القناة
//
// المصدر: iptv-org/iptv (قاعدة بيانات عمومية مفتوحة لروابط بث مباشرة،
// https://github.com/iptv-org/iptv). البوت ما كيستضفش شي حاجة، غير
// كيجيب الرابط وكيصيفطو. الروابط m3u8 (بث مباشر HLS)، تفتح فـ VLC
// ولا المتصفح ولا أي مشغل كيدعم HLS.
// ============================================================

const COUNTRIES = {
    ma: '🇲🇦 المغرب', sa: '🇸🇦 السعودية', eg: '🇪🇬 مصر', ae: '🇦🇪 الإمارات',
    qa: '🇶🇦 قطر', kw: '🇰🇼 الكويت', iq: '🇮🇶 العراق', jo: '🇯🇴 الأردن',
    lb: '🇱🇧 لبنان', tn: '🇹🇳 تونس', dz: '🇩🇿 الجزائر', ly: '🇱🇾 ليبيا',
    sy: '🇸🇾 سوريا', ps: '🇵🇸 فلسطين', om: '🇴🇲 عمان', bh: '🇧🇭 البحرين',
    sd: '🇸🇩 السودان', ye: '🇾🇪 اليمن'
}
const DEFAULT_ORDER = ['ma', 'sa', 'ae', 'eg', 'qa', 'kw', 'iq', 'jo', 'lb', 'dz', 'tn', 'sy', 'ps', 'om', 'bh', 'sd', 'ye', 'ly']
const TTL = 12 * 60 * 60 * 1000 // 12 ساعة
const RESULT_TTL = 10 * 60 * 1000
const MAX_RESULTS = 8

const cache = new Map() // code -> { at, channels: [{name, quality, url}] }
const pending = new Map() // chatId -> { at, results: [{name, quality, country, url}] }

function normalize(s) {
    return String(s || '')
        .replace(/[ً-ْـ]/g, '')
        .replace(/[إأآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .toLowerCase()
        .trim()
}

function parseM3U(text) {
    const lines = text.split(/\r?\n/)
    const out = []
    for (let i = 0; i < lines.length; i++) {
        if (!lines[i].startsWith('#EXTINF')) continue
        const name = lines[i].split(',').slice(1).join(',').trim()
        if (!name) continue
        let url = null
        for (let j = i + 1; j < lines.length && j < i + 6; j++) {
            if (/^https?:\/\//.test(lines[j])) { url = lines[j].trim(); break }
            if (lines[j].startsWith('#EXTINF')) break
        }
        if (url) out.push({ name, url })
    }
    return out
}

async function loadCountry(code) {
    const hit = cache.get(code)
    if (hit && Date.now() - hit.at < TTL) return hit.channels
    const url = `https://raw.githubusercontent.com/iptv-org/iptv/master/streams/${code}.m3u`
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error('http ' + res.status)
    const channels = parseM3U(await res.text())
    cache.set(code, { at: Date.now(), channels })
    return channels
}

function dedupe(list) {
    const seen = new Set()
    const out = []
    for (const c of list) {
        const key = normalize(c.name).replace(/\s*\([^)]*\)\s*/g, '')
        if (seen.has(key)) continue
        seen.add(key)
        out.push(c)
    }
    return out
}

async function searchAll(query, onlyCode) {
    const codes = onlyCode ? [onlyCode] : DEFAULT_ORDER
    const q = normalize(query)
    const hits = []
    for (const code of codes) {
        let channels
        try { channels = await loadCountry(code) } catch { continue }
        for (const c of channels) {
            if (normalize(c.name).includes(q)) hits.push({ ...c, country: code })
        }
        if (!onlyCode && hits.length >= MAX_RESULTS * 3) break
    }
    return dedupe(hits).slice(0, MAX_RESULTS)
}

function fmtQuality(name) {
    const m = /\((\d+p)\)/.exec(name)
    return m ? m[1] : ''
}
function cleanName(name) {
    return name.replace(/\s*\([^)]*\)\s*/g, '').replace(/\s*\[.*?\]\s*/g, '').trim()
}

function countriesList() {
    return '🌍 *الدول المدعومة:*\n' + DEFAULT_ORDER.map((c) => `• ${c} — ${COUNTRIES[c]}`).join('\n') +
        '\n\nمثال: .تلفاز mbc sa'
}

let handler = async (m, { text }) => {
    const raw = String(text || '').trim()
    if (!raw) return m.reply('📺 كتب اسم القناة، مثال:\n.تلفاز mbc\n.تلفاز 2M ma\n.تلفاز دول — للائحة الدول')

    if (/^(دول|countries)$/i.test(raw)) return m.reply(countriesList())

    const qch = /^(قنوات|channels)\s+(\w+)$/i.exec(raw)
    if (qch) {
        const code = qch[2].toLowerCase()
        if (!COUNTRIES[code]) return m.reply('❌ رمز دولة غير معروف. كتب .تلفاز دول للائحة.')
        let channels
        try { channels = dedupe(await loadCountry(code)) } catch { return m.reply('⚠️ ما قدرتش نجيب قنوات هاد الدولة دابا. عاود من بعد.') }
        if (!channels.length) return m.reply('❌ ماكاينش قنوات مسجلة لهاد الدولة.')
        const lines = channels.slice(0, 40).map((c, i) => `${i + 1}. ${cleanName(c.name)}`)
        return m.reply(`📺 *قنوات ${COUNTRIES[code]}* (${channels.length})\n\n${lines.join('\n')}`)
    }

    // اسم القناة [+ رمز دولة اختياري فالأخير]
    const parts = raw.split(/\s+/)
    let onlyCode = null
    if (parts.length > 1 && COUNTRIES[parts[parts.length - 1].toLowerCase()]) {
        onlyCode = parts.pop().toLowerCase()
    }
    const query = parts.join(' ')
    if (query.length < 2) return m.reply('⚠️ كتب على الأقل حرفين من اسم القناة.')

    let results
    try { results = await searchAll(query, onlyCode) } catch { return m.reply('⚠️ وقع خطأ فجلب القنوات. عاود من بعد.') }
    if (!results.length) return m.reply(`❌ ما لقيتش قناة بهاد الاسم${onlyCode ? ' فـ ' + COUNTRIES[onlyCode] : ''}.\nجرب .تلفاز قنوات ${onlyCode || 'ma'} باش تشوف اللائحة.`)

    if (results.length === 1) {
        const c = results[0]
        return m.reply(
            `📺 *${cleanName(c.name)}* ${fmtQuality(c.name) ? '(' + fmtQuality(c.name) + ')' : ''}\n${COUNTRIES[c.country] || ''}\n\n🔗 ${c.url}\n\nافتح الرابط فـ VLC ولا أي مشغل كيدعم HLS.`
        )
    }

    pending.set(m.chat, { at: Date.now(), results })
    const lines = results.map((c, i) => `${i + 1}. ${cleanName(c.name)} ${fmtQuality(c.name) ? '(' + fmtQuality(c.name) + ')' : ''} — ${COUNTRIES[c.country] || c.country}`)
    return m.reply(`📺 *نتائج البحث عن «${query}»:*\n\n${lines.join('\n')}\n\nرد برقم باش تاخد الرابط.`)
}
handler.help = ['tele']
handler.tags = ['internet']
handler.command = ['tv']

handler.before = async function (m) {
    try {
        const t = String(m.text || '').trim()
        if (!/^\d+$/.test(t)) return
        const p = pending.get(m.chat)
        if (!p || Date.now() - p.at > RESULT_TTL) return
        const idx = Number(t) - 1
        if (idx < 0 || idx >= p.results.length) return
        const c = p.results[idx]
        pending.delete(m.chat)
        await m.reply(
            `📺 *${cleanName(c.name)}* ${fmtQuality(c.name) ? '(' + fmtQuality(c.name) + ')' : ''}\n${COUNTRIES[c.country] || ''}\n\n🔗 ${c.url}\n\nافتح الرابط فـ VLC ولا أي مشغل كيدعم HLS.`
        )
    } catch (e) { console.error('[tele]', e?.message || e) }
}

export default handler
