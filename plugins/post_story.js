// plugins/post_story.js — نشر صورة أو فيديو أو نص في ستوري واتساب (للمطور فقط)
// ============================================================================
// الأمثلة:
//   .ستوري سلام من المطور Aymane
//   .ستوري (بالرد على صورة + نص)
//   .ستوري (بالرد على فيديو + نص)
// ============================================================================

const STATUS_JID = 'status@broadcast'
const OWNER_NUMBERS = ['212698981459'] // زيد أرقام أخرى إلا بغيتي

function normalizeDigits(jid = '') {
    return String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
}

function isOwnerSender(m, conn) {
    if (m.fromMe) return true
    const senderNum = normalizeDigits(m.sender || m.key?.participant || '')
    const botNum = normalizeDigits(conn?.user?.id || conn?.user?.lid || '')
    const owners = new Set([
        ...OWNER_NUMBERS.map(normalizeDigits),
        botNum,
        ...(Array.isArray(global.owner) ? global.owner.flat().map(normalizeDigits) : [])
    ].filter(Boolean))
    return owners.has(senderNum)
}

function pickBackgroundColor(text = '') {
    const palette = ['#0a192f', '#13315c', '#1b3b5a', '#0f2942', '#231942']
    let hash = 0
    for (let i = 0; i < text.length; i++) {
        hash = (hash * 31 + text.charCodeAt(i)) >>> 0
    }
    return palette[hash % palette.length]
}

async function getStatusRecipients(conn, m) {
    const set = new Set()
    const botJid = conn?.user?.id ? `${normalizeDigits(conn.user.id)}@s.whatsapp.net` : ''
    if (botJid) set.add(botJid)
    if (m.sender && String(m.sender).endsWith('@s.whatsapp.net')) set.add(m.sender)

    try {
        if (conn?.groupFetchAllParticipating) {
            const groups = await conn.groupFetchAllParticipating()
            for (const g of Object.values(groups || {})) {
                for (const p of g?.participants || []) {
                    const jid = p?.id || p?.jid || ''
                    if (jid.endsWith('@s.whatsapp.net')) set.add(jid)
                }
            }
        }
    } catch {
        // نتجاهل إلا ما قدرش يجيب الكروبات
    }

    return [...set]
}

let handler = async (m, { conn, text, command }) => {
    if (!isOwnerSender(m, conn)) {
        return m.reply('⛔ هاد الأمر خاص بالمطور Aymane فقط.')
    }

    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q)?.mimetype || ''
    const caption = String(text || q?.text || '').trim()

    try {
        const statusJidList = await getStatusRecipients(conn, m)
        const sendOpts = statusJidList.length ? { statusJidList } : {}

        // 1. نشر صورة في الستوري
        if (/image\/(jpe?g|png|webp)/i.test(mime)) {
            const media = await q.download()
            if (!media?.length) return m.reply('❌ ما قدرتش نحمّل الصورة.')

            await conn.sendMessage(
                STATUS_JID,
                {
                    image: media,
                    caption: caption || undefined
                },
                sendOpts
            )
            return m.reply('✅ تنشرات الصورة في الستوري بنجاح.')
        }

        // 2. نشر فيديو في الستوري
        if (/video\/(mp4|3gpp|quicktime|x-matroska)/i.test(mime)) {
            const media = await q.download()
            if (!media?.length) return m.reply('❌ ما قدرتش نحمّل الفيديو.')

            await conn.sendMessage(
                STATUS_JID,
                {
                    video: media,
                    mimetype: 'video/mp4',
                    caption: caption || undefined
                },
                sendOpts
            )
            return m.reply('✅ تنشر الفيديو في الستوري بنجاح.')
        }

        // 3. نشر نص فقط في الستوري
        if (caption) {
            await conn.sendMessage(
                STATUS_JID,
                {
                    text: caption,
                    backgroundColor: pickBackgroundColor(caption),
                    font: 1
                },
                sendOpts
            )
            return m.reply('✅ تنشر النص في الستوري بنجاح.')
        }

        return m.reply(
            `📌 طريقة الاستعمال:\n` +
            `• رد على صورة + اكتب \`.${command} نص\`\n` +
            `• رد على فيديو + اكتب \`.${command} نص\`\n` +
            `• أو اكتب \`.${command} نصك هنا\``
        )
    } catch (err) {
        console.error('[post_story]', err)
        return m.reply(`❌ فشل النشر في الستوري:\n${err?.message || err}`)
    }
}

handler.help = ['ستوري <نص>', 'نشر_ستوري']
handler.tags = ['owner']
handler.command = ['ستوري', 'نشر_ستوري', 'story', 'setstatus']
handler.owner = true

export default handler
