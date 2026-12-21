// plugins/arabicmode-v2.js — Arabic Commands Mode (.arabicmode)
// ============================================================
// v2.2 — Clean header (no box border), media video support
//   - Video path: media/arabicmode_promo.mp4
//   - Safe fallback to text if video is missing
// ES2020 only (panel parser rule). Single file, no keys.
// ============================================================

import fs from 'fs'
import path from 'path'

var MEDIA_VIDEO_NAME = 'arabicmode_promo.mp4'

function getMediaVideoPath() {
    var candidates = [
        path.join(process.cwd(), 'media', MEDIA_VIDEO_NAME),
        path.join(process.cwd(), 'src', 'media', MEDIA_VIDEO_NAME)
    ]
    for (var i = 0; i < candidates.length; i++) {
        if (fs.existsSync(candidates[i])) return candidates[i]
    }
    return null
}

async function sendReplyWithMedia(m, conn, captionText) {
    var videoPath = getMediaVideoPath()
    if (!videoPath || !conn || typeof conn.sendMessage !== 'function') {
        return m.reply(captionText)
    }
    try {
        var buf = fs.readFileSync(videoPath)
        return await conn.sendMessage(m.chat, {
            video: buf,
            caption: captionText,
            mimetype: 'video/mp4'
        }, { quoted: m })
    } catch (e) {
        return m.reply(captionText)
    }
}

function normalize(word) {
    return String(word || '')
        .replace(/[ً-ْـ]/g, '')
        .replace(/[إأآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .trim()
        .toLowerCase()
}

var PAIRS = [
    ['قائمة', 'menu'], ['منيو', 'menu'], ['أوامر', 'arabicmode'], ['الاوامر', 'arabicmode'],
    ['أخطاء', 'errors'], ['تحديث', 'update'], ['نسخة', 'backup'], ['احصائيات', 'stats'],
    ['ردود', 'adreply'], ['ازرار', 'btnold'],
    ['ملصق', 's'], ['ستيكر', 's'], ['ملصق صوتي', 'stickeraudio'], ['صورة صوتية', 'imageaudio'],
    ['طمس', 'blur'], ['ازالة الخلفية', 'removebg'], ['تحسين', 'upscale'], ['تجويد', 'enhance'],
    ['بورتريه', 'portrait'], ['رسم', 'flux'], ['لقطة', 'framegrabber'],
    ['كلمني', 'callme'], ['مساعد', 'callassistant'], ['مكالمة', 'radiocall'], ['اذان', 'adhan'],
    ['مكالمة جماعية', 'gcall'], ['مكالمة تلفاز', 'tvcall'], ['قنوات', 'tvcall'], ['تلفاز', 'tv'],
    ['روابط القنوات', 'tvlinks'], ['راديو', 'radio'], ['مؤثرات', 'voicefx'], ['مؤثر', 'voicefx'],
    ['رفع الصوت', 'volumebooster'], ['تنقية', 'noiseclean'], ['فصل الصوت', 'stem'],
    ['صوت ذكاء', 'aivoice'], ['استنساخ', 'vc'], ['فوكسا', 'voxavoice'], ['صوتي', 'tovn'],
    ['حارس المكالمات', 'callguard'],
    ['دبلجة', 'dub'], ['دبلجة يوتيوب', 'dub_yt'], ['ترجم', 'audiotranslate'], ['كابشن', 'sub'],
    ['كابشنز', 'videocaptions'], ['ترجمة فيديو', 'videocaptions'], ['استوديو', 'studio'],
    ['مطابقة الفيديو', 'matchvideo'], ['قص', 'trim'], ['ضغط', 'compress'], ['خلط', 'mix'],
    ['بطيء', 'slowed'], ['حرك', 'animate'], ['لقطات', 'autocut'], ['مشاهد', 'broll'],
    ['معلق', 'commentator'], ['تعليق', 'commentary'], ['هيجن', 'heygen'],
    ['تحميل', 'dl'], ['تنزيل', 'ghostdownload'], ['فيديو يوتيوب', 'ytmp4'], ['صوت يوتيوب', 'ytmp3'],
    ['تعليقات', 'ytcomments'], ['ستوري', 'story'], ['ستوريات', 'instagramstory'],
    ['تيليجرام', 'telegram'], ['سناب', 'snap'], ['موسيقى', 'music'], ['شغل', 'play'],
    ['سبوتيفاي', 'spotify'], ['غيتهاب', 'github'], ['ريلز', 'reel'],
    ['ايريتش', 'airich'], ['امازيغي', 'awallm'], ['حل', 'solve'], ['مدرب الانجليزية', 'englishcoach'],
    ['مدرب الفرنسية', 'frenchcoach'], ['مقابلات', 'interviewcoach'], ['امتحانات', 'exammaker'],
    ['رسم بياني', 'graphplotter'], ['دروس', 'doroos'], ['درس', 'dars'], ['دروس مغربية', 'moroccanlessons'],
    ['باك', 'bac'], ['كتب', 'books'], ['رواية', 'novel'], ['مانهوا', 'manhwa'],
    ['اليوم', 'onthisday'], ['مسرحية', 'drama'], ['يومية', 'daycast'], ['بودكاست', 'podcast'],
    ['صباح', 'morningbrief'], ['موجز الصباح', 'morningbrief'], ['اقرأ لي', 'doctovoice'],
    ['نص صوتي', 'audiototxt'],
    ['طقس', 'weather'], ['اخبار', 'akhbar'], ['خرائط', 'maps'], ['صيدلية', 'pharmacie'],
    ['قطار', 'train'], ['مخالفات', 'amendes'], ['انابيك', 'anapec'], ['مباريات', 'concours'],
    ['رخصة', 'permis'], ['بطاقتي', 'bitakati'], ['وثيقتي', 'wati9ati'], ['محروقات', 'mahroukat'],
    ['انوي', 'inwi'], ['كادو', 'kdo'], ['هديتي', 'mykdo'], ['ترند', 'trending'], ['سوق', 'souk'],
    ['تلميذ', 'tilmide'], ['مميز', 'mumayaz'], ['مورس', 'morse'], ['زخرفة', 'zaw9'],
    ['اكتب', 'type'], ['تنبيه', 'remind'], ['مؤقت', 'timer'], ['توقع', 'predict'],
    ['سبيستون', 'spacetoon'], ['ذكريات', 'spacetoonquiz'],
    ['منع الروابط', 'antilink'], ['منع المحتوى', 'antinsfw'], ['كشف', 'antiviewonce'],
    ['ثيم', 'grouptheme'], ['ملخص المجموعة', 'groupwrapped'], ['حارس', 'guard'],
    ['ترحيب', 'welcomerules'], ['قوانين', 'welcomerules'], ['فائز', 'winner'], ['سحب', 'winner'],
    ['درع', 'shield'], ['حماية', 'shield'], ['كتم الجلسة', 'sessionmute'],
    ['محادثة', 'fakechat'], ['فك الحظر', 'unban'],
    ['تطبيقات', 'apkmody'], ['استخرج', 'unzip'], ['تحويل عرض', 'pptxpdf'],
    ['سكريبت', 'script'], ['عقد كراء', 'rentcontract'], ['اصلاح المفاتيح', 'fixkeys'],
    ['فحص القناة', 'checkchannel'], ['قناة صوتية', 'avchannel'], ['منشور قناة', 'avpost'],
    ['مايك', 'promic'], ['تفاعل', 'react'],
    ['فيديو_ذكاء', 'aivideo'], ['ايفيديو', 'aivideo'], ['فيديو', 't2v']
]

var EXPLAIN = {
    menu: ['قائمة', 'كيعرض القائمة الرئيسية ديال البوت: كل الميزات مرتبة في فئات وبأزرار قابلة للمس.', 'كتب .قائمة واختار الفئة اللي بغيتي من الأزرار.', '.قائمة'],
    arabicmode: ['الأوامر العربية', 'كيشعّل وضع الأوامر العربية: البوت كيولي يفهم أوامره بالعربية وكيشرح كل ميزة بالتفصيل.', '.شرح طقس باش نشرح ليك أي ميزة، و.arabicmode list للائحة كاملة، وoff/on للإطفاء والتشغيل.', '.شرح دبلجة'],
    errors: ['الأخطاء', 'كيعرض حالة درع الأخطاء وآخر الأخطاء اللي وقعو في البوت.', 'خاص بالمالك: .أخطاء.', '.أخطاء'],
    update: ['التحديث', 'كيزامن بلاغينات البوت مع آخر نسخة في GitHub.', 'خاص بالمالك: .تحديث check أو .تحديث.', '.تحديث check'],
    backup: ['نسخة احتياطية', 'كيصايب نسخة احتياطية من بيانات البوت.', 'خاص بالمالك: .نسخة.', '.نسخة'],
    stats: ['إحصائيات', 'كيعرض إحصائيات البوت والمستخدمين والمجموعات.', 'كتب .احصائيات.', '.احصائيات'],
    adreply: ['الردود الإعلانية', 'كيتحكم في بطاقة القناة مع ردود البوت.', 'خاص بالمالك: .ردود.', '.ردود'],
    btnold: ['الأزرار القديمة', 'اختبار أزرار واتساب القديمة.', 'كتب .ازرار.', '.ازرار'],
    s: ['الملصق', 'كيحوّل أي صورة ولا فيديو قصير لملصق واتساب.', 'رد على صورة ولا فيديو بـ .ملصق.', '.ملصق'],
    weather: ['الطقس', 'حالة الطقس لأي مدينة.', 'كتب .طقس + المدينة.', '.طقس مراكش'],
    dub: ['الدبلجة', 'كيدبلج أي فيديو ولا أوديو للدارجة المغربية ولا الفصحى.', 'رد على فيديو بـ .دبلجة.', '.دبلجة']
}

var MAP = {}
var AR_OF = {}
for (var i = 0; i < PAIRS.length; i++) {
    MAP[normalize(PAIRS[i][0].replace(/ /g, '_'))] = PAIRS[i][1]
    MAP[normalize(PAIRS[i][0])] = PAIRS[i][1]
    if (!AR_OF[PAIRS[i][1]]) AR_OF[PAIRS[i][1]] = PAIRS[i][0]
}

var PREFIXES = ['.', '!', '/', '#']

// أي ملف جديد يقدر يسجل أمر عربي: global.arabicAliases = { ...(global.arabicAliases||{}), 'اسم_عربي': 'english' }
function extraAliases() {
    var out = {}
    var reg = global.arabicAliases || {}
    for (var k in reg) out[k] = reg[k]
    return out
}
function lookup(word) {
    var w = normalize(word.replace(/ /g, '_'))
    if (MAP[w]) return MAP[w]
    var ex = extraAliases()
    for (var k in ex) if (normalize(k.replace(/ /g, '_')) === w) return ex[k]
    return null
}

function settings() {
    if (!global.db) global.db = { data: { settings: {} } }
    if (!global.db.data) global.db.data = { settings: {} }
    if (!global.db.data.settings) global.db.data.settings = {}
    if (!global.db.data.settings.arabicMode) global.db.data.settings.arabicMode = { off: {} }
    if (!global.db.data.settings.arabicMode.off) global.db.data.settings.arabicMode.off = {}
    return global.db.data.settings.arabicMode
}

function isOff(chatId) { return !!settings().off[chatId] }

function formatExample(ex, arName) {
    var val = String(ex || arName.replace(/ /g, '_')).trim()
    return val.charAt(0) === '.' ? val : '.' + val
}

function explainText(enCmd) {
    var e = EXPLAIN[enCmd]
    if (!e) return null
    var arName = AR_OF[enCmd] || e[0]
    return [
        '*شرح .' + arName.replace(/ /g, '_') + '* (.' + enCmd + ')',
        '',
        '1. *الوظيفة:* ' + e[1],
        '2. *الاستعمال:* ' + e[2],
        '3. *مثال:* `' + formatExample(e[3], arName) + '`'
    ].join('\n')
}

function rewrite(m) {
    try {
        if (!m || typeof m.text !== 'string') return
        if (isOff(m.chat)) return
        var text = m.text
        if (text.length < 2) return
        var prefix = text.charAt(0)
        if (PREFIXES.indexOf(prefix) === -1) return
        var rest = text.slice(1)
        var match = rest.match(/^(\S+)([\s\S]*)$/)
        if (!match) return
        var word = match[1]
        var args = (match[2] || '').trim()
        if (normalize(word) === normalize('شرح')) {
            var targetWord = args.split(/\s+/)[0]
            if (targetWord) m.text = prefix + 'arabicmode شرح ' + targetWord
            return
        }
        if (!/[؀-ۿ]/.test(word)) return
        var target = lookup(word) || MAP[normalize(word)]
        if (!target) return
        if (target === 'arabicmode') { m.text = prefix + 'arabicmode list'; return }
        if (args === 'شرح' || args === '?' || args === 'مساعدة') {
            m.text = prefix + 'arabicmode شرح ' + word
            return
        }
        m.text = prefix + target + (match[2] || '')
    } catch (e) { }
}

function isAdminParticipant(participants, sender) {
    var cleanSender = String(sender || '').split('@')[0].split(':')[0]
    for (var i = 0; i < participants.length; i++) {
        var p = participants[i]
        var pId = String(p.id || '').split('@')[0].split(':')[0]
        var pLid = String(p.lid || '').split('@')[0].split(':')[0]
        if ((p.id === sender || p.lid === sender || (cleanSender && (pId === cleanSender || pLid === cleanSender)))
            && (p.admin === 'admin' || p.admin === 'superadmin')) {
            return true
        }
    }
    return false
}

let handler = async (m, { conn, text, isOwner }) => {
    var arg = String(text || '').trim()
    var low = arg.toLowerCase()
    if (low === 'off' || low === 'on') {
        var allowed = !!isOwner
        if (!allowed && m.isGroup) {
            try {
                var meta = await conn.groupMetadata(m.chat)
                allowed = isAdminParticipant(meta.participants || [], m.sender)
            } catch (e) { allowed = false }
        }
        if (!allowed) return m.reply('غير المالك أو مشرفي المجموعة يمكنهم تغيير وضع الأوامر العربية.')
        var s = settings()
        if (low === 'off') s.off[m.chat] = true
        else delete s.off[m.chat]
        return m.reply(low === 'off'
            ? 'تم إيقاف وضع الأوامر العربية في هذه المحادثة. لتفعيله: `.arabicmode on`'
            : 'تم تفعيل وضع الأوامر العربية. مثال: `.طقس مراكش`')
    }
    if (arg.indexOf('شرح') === 0) {
        var wanted = arg.slice('شرح'.length).trim().split(/\s+/)[0] || ''
        if (!wanted) return m.reply('اكتب اسم الأمر المراد شرحه، مثال: `.شرح طقس`')
        var en = null
        if (EXPLAIN[wanted.toLowerCase()]) en = wanted.toLowerCase()
        else en = MAP[normalize(wanted.replace(/ /g, '_'))] || MAP[normalize(wanted)] || null
        if (en && explainText(en)) return m.reply(explainText(en))
        if (en) return m.reply('*.' + en + '* — الأمر متاح، والشرح التفصيلي غير مضاف له بعد.')
        return m.reply('لم يتم العثور على الأمر: `' + wanted + '`')
    }
    if (low === 'list' || arg === 'قائمة') {
        var SECTIONS = [
            ['القائمة والإدارة', ['menu','arabicmode','errors','update','backup','stats','adreply','btnold']],
            ['الصور والملصقات', ['s','stickeraudio','imageaudio','blur','removebg','upscale','enhance','portrait','solve','flux','framegrabber']],
            ['المكالمات والراديو', ['callme','callassistant','radiocall','adhan','gcall','tvcall','tv','tvlinks','radio']],
            ['الصوت', ['voicefx','volumebooster','noiseclean','stem','aivoice','vc','voxavoice','tovn','callguard']],
            ['الفيديو', ['dub','dub_yt','audiotranslate','sub','videocaptions','studio','matchvideo','trim','compress','mix','slowed','animate','autocut','broll','commentator','commentary','heygen']],
            ['التحميل', ['dl','ghostdownload','ytmp4','ytmp3','ytcomments','story','instagramstory','telegram','snap','music','play','spotify','github','reel']],
            ['التعليم والقراءة', ['airich','awallm','englishcoach','frenchcoach','interviewcoach','exammaker','graphplotter','doroos','dars','moroccanlessons','bac','books','novel','manhwa','onthisday','drama','daycast','podcast','morningbrief','doctovoice','audiototxt']],
            ['خدمات مغربية', ['weather','akhbar','maps','pharmacie','train','amendes','anapec','concours','permis','bitakati','wati9ati','mahroukat','inwi','kdo','mykdo','trending','souk','tilmide','mumayaz']],
            ['النصوص والألعاب', ['morse','zaw9','type','remind','timer','predict','spacetoon','spacetoonquiz']],
            ['المجموعات والحماية', ['antilink','antinsfw','antiviewonce','grouptheme','groupwrapped','guard','welcomerules','winner','shield','sessionmute','fakechat','unban']]
        ]
        var SEC_OF = {}
        for (var a = 0; a < SECTIONS.length; a++) {
            for (var b = 0; b < SECTIONS[a][1].length; b++) SEC_OF[SECTIONS[a][1][b]] = a
        }
        var groups = []
        for (var g = 0; g <= SECTIONS.length; g++) groups.push([])
        var seen = {}
        var total = 0
        for (var j = 0; j < PAIRS.length; j++) {
            var key = PAIRS[j][0] + '|' + PAIRS[j][1]
            if (seen[key]) continue
            seen[key] = true
            var gi = SEC_OF[PAIRS[j][1]] === undefined ? SECTIONS.length : SEC_OF[PAIRS[j][1]]
            total++
            groups[gi].push(total + '. *.' + PAIRS[j][0].replace(/ /g, '_') + '* → `.' + PAIRS[j][1] + '`')
        }
        var known = {}
        for (var q = 0; q < PAIRS.length; q++) known[normalize(PAIRS[q][0].replace(/ /g, '_'))] = 1
        var more = []
        var ex = extraAliases()
        for (var ek in ex) { if (!known[normalize(ek)]) { known[normalize(ek)] = 1; more.push([ek, ex[ek]]) } }
        try {
            var plugs = global.plugins || {}
            for (var pk in plugs) {
                var cmd = plugs[pk] && plugs[pk].command
                var arr = Array.isArray(cmd) ? cmd : []
                for (var ci = 0; ci < arr.length; ci++) {
                    var c = String(arr[ci])
                    if (/[؀-ۿ]/.test(c) && !known[normalize(c)]) { known[normalize(c)] = 1; more.push([c, c]) }
                }
            }
        } catch (e) { }
        for (var mi = 0; mi < more.length; mi++) {
            total++
            groups[SECTIONS.length].push(total + '. *.' + String(more[mi][0]).replace(/ /g, '_') + '*' + (more[mi][1] !== more[mi][0] ? ' → `.' + more[mi][1] + '`' : ''))
        }
        var lines = [
            '*دليل الأوامر العربية — المطور Aymane* (' + total + ')',
            'الحالة: ' + (isOff(m.chat) ? 'مُعطّل' : 'مُفعّل'),
            'الشرح: `.شرح طقس` أو `.طقس شرح`',
            ''
        ]
        for (var k = 0; k < groups.length; k++) {
            if (!groups[k].length) continue
            var secTitle = k < SECTIONS.length ? SECTIONS[k][0] : 'أدوات متنوعة'
            lines.push('*' + (k + 1) + ' — ' + secTitle + '*')
            lines.push(groups[k].join('\n'))
            lines.push('')
        }
        return sendReplyWithMedia(m, conn, lines.join('\n').trim())
    }
    var intro = [
        '*وضع الأوامر العربية — المطور Aymane*',
        '',
        '1. *الحالة:* ' + (isOff(m.chat) ? 'مُعطّل' : 'مُفعّل'),
        '2. *أمثلة:* `.طقس مراكش` • `.قائمة` • `.دبلجة`',
        '3. *الشرح:* `.شرح دبلجة` أو `.طقس شرح`',
        '4. *القائمة:* `.arabicmode list`',
        '5. *التحكم:* `.arabicmode off / on`'
    ].join('\n')
    return sendReplyWithMedia(m, conn, intro)
}

handler.help = ['arabicmode']
handler.tags = ['main']
handler.command = ['arabicmode']

handler.before = async function (m) { rewrite(m) }

export default handler
