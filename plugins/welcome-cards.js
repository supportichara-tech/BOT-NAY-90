// plugins/welcome-cards.js — بطاقات الترحيب وتغييرات المجموعة (BOT NAY)
// ============================================================
// 1) دخول عضو جديد: صورة وحدة فيها جوج تصاور (صورة العضو + صورة البوت)
//    والاسم فالرسالة. كيخدم غير فالمجموعات اللي فيها: .enable welcome
// 2) تغيير اسم/وصف/صورة المجموعة: رسالة فيها الاسم القديم والجديد،
//    الوصف القديم والجديد، وصورة وحدة فيها 3 تصاور:
//    البوت 🔵 + الجديدة 🟢 + القديمة 🔴. كيخدم مع: .enable detect
// 3) أمر التجربة: .welcomecard  (ولا .welcomecard group)
// ملاحظة: كيحتاج sharp (اللي كاين فالبوت). بلا أي مفتاح API.
// ============================================================

import sharp from 'sharp'
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import { WAMessageStubType } from 'baileys'

const BOT = [90, 170, 255]
const NEW = [37, 211, 102]
const OLD = [255, 92, 92]

const cache = new Map() // groupId -> { subject, desc, pic }
const timers = new Map()
const priming = new Set()
const attached = new WeakSet()

const sha = (b) => (b ? crypto.createHash('sha1').update(b).digest('hex') : '')
const clip = (s, n = 300) => {
    s = String(s || '').trim()
    if (!s) return '—'
    return s.length > n ? s.slice(0, n) + '…' : s
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.error('[welcome-cards]', ...a)

async function readMedia(name) {
    try { return await fs.readFile(new URL('../media/' + name, import.meta.url)) } catch { return null }
}

async function getPic(conn, jid) {
    try {
        const r = await conn.profilePictureUrl(jid, 'image', 'buffer')
        if (r instanceof Uint8Array) return Buffer.from(r)
        if (typeof r === 'string' && /^https?:/.test(r)) {
            const res = await fetch(r)
            if (res.ok) return Buffer.from(await res.arrayBuffer())
        }
    } catch { /* no picture */ }
    return null
}

async function picOrAvatar(conn, jid) {
    return (await getPic(conn, jid)) || (await readMedia('avatar_contact.png'))
}

async function botPicture(conn) {
    const m = await readMedia('bot-nay-menu.png')
    if (m) return m
    return picOrAvatar(conn, conn.user?.jid || conn.user?.id)
}

// ---------- رسم الصورة (بلا SVG ولا خطوط، فقط بكسلات) ----------
async function circlePng(buf, d) {
    const raw = await sharp(buf).resize(d, d, { fit: 'cover', position: 'centre' }).ensureAlpha().raw().toBuffer()
    const r = d / 2
    for (let y = 0; y < d; y++) {
        for (let x = 0; x < d; x++) {
            const a = Math.max(0, Math.min(1, r - Math.hypot(x + 0.5 - r, y + 0.5 - r) + 0.5))
            raw[(y * d + x) * 4 + 3] = Math.round(255 * a)
        }
    }
    return sharp(raw, { raw: { width: d, height: d, channels: 4 } }).png().toBuffer()
}

async function discPng(d, rgb) {
    const raw = Buffer.alloc(d * d * 4)
    const r = d / 2
    for (let y = 0; y < d; y++) {
        for (let x = 0; x < d; x++) {
            const a = Math.max(0, Math.min(1, r - Math.hypot(x + 0.5 - r, y + 0.5 - r) + 0.5))
            const i = (y * d + x) * 4
            raw[i] = rgb[0]; raw[i + 1] = rgb[1]; raw[i + 2] = rgb[2]
            raw[i + 3] = Math.round(255 * a)
        }
    }
    return sharp(raw, { raw: { width: d, height: d, channels: 4 } }).png().toBuffer()
}

function gradient(W, H) {
    const raw = Buffer.alloc(W * H * 3)
    const c1 = [13, 15, 46]
    const c2 = [58, 26, 134]
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const t = (x / W + y / H) / 2
            const i = (y * W + x) * 3
            raw[i] = c1[0] + (c2[0] - c1[0]) * t
            raw[i + 1] = c1[1] + (c2[1] - c1[1]) * t
            raw[i + 2] = c1[2] + (c2[2] - c1[2]) * t
        }
    }
    return raw
}

// items: [{ buf, ring: [r,g,b] }]  (جوج ولا تلاتة)
async function makeCard(items) {
    const three = items.length >= 3
    const W = three ? 1500 : 1200
    const H = three ? 560 : 630
    const centers = three ? [250, 750, 1250] : [330, 870]
    const d = 360
    const t = 10
    const layers = []
    for (let i = 0; i < items.length; i++) {
        const left = Math.round(centers[i] - d / 2 - t)
        const top = Math.round(H / 2 - d / 2 - t)
        layers.push({ input: await discPng(d + 2 * t, items[i].ring), left, top })
        layers.push({ input: await circlePng(items[i].buf, d), left: left + t, top: top + t })
    }
    return sharp(gradient(W, H), { raw: { width: W, height: H, channels: 3 } })
        .composite(layers)
        .jpeg({ quality: 88 })
        .toBuffer()
}

// ---------- الترحيب ----------
const DEFAULT_WELCOME =
    '✦━━ *مرحبا بيك* ━━✦\n\n👋 @user\n📛 الاسم: *@name*\n🏠 المجموعة: *@subject*\n\nنتمنى ليك إقامة طيبة معانا 🌟\nWelcome to the group!'

async function sendWelcome(conn, gid, userJid, chat) {
    const [pic, bot] = await Promise.all([picOrAvatar(conn, userJid), botPicture(conn)])
    const card = await makeCard([
        { buf: pic, ring: NEW },
        { buf: bot, ring: BOT }
    ])
    let subject = ''
    let desc = ''
    try {
        const meta = conn.chats?.[gid]?.metadata || (await conn.groupMetadata(gid))
        subject = meta?.subject || ''
        desc = meta?.desc || ''
    } catch { /* ignore */ }
    let name = userJid.split('@')[0]
    try { name = (await conn.getName(userJid)) || name } catch { /* ignore */ }
    const caption = String(chat?.sWelcome || DEFAULT_WELCOME)
        .replace(/@user/g, '@' + userJid.split('@')[0])
        .replace(/@name/g, name)
        .replace(/@subject/g, subject)
        .replace(/@desc/g, desc)
    await conn.sendMessage(gid, { image: card, caption, mentions: [userJid] })
}

// ---------- تغيير المجموعة ----------
async function sendChange(conn, gid, old, now, flags) {
    const bot = await botPicture(conn)
    const avatar = await readMedia('avatar_contact.png')
    const items = [{ buf: bot, ring: BOT }]
    items.push({ buf: now.pic || avatar, ring: NEW })
    if (flags.pic) items.push({ buf: old.pic || avatar, ring: OLD })
    const card = await makeCard(items)
    const lines = ['✦━━ *تغيير فالمجموعة* ━━✦']
    if (flags.subject) {
        lines.push(`\n✏️ *تغيير الاسم*\n• القديم: ${clip(old.subject, 100)}\n• الجديد: ${clip(now.subject, 100)}`)
    }
    if (flags.desc) {
        lines.push(`\n📝 *تغيير الوصف*\n• القديم: ${clip(old.desc)}\n• الجديد: ${clip(now.desc)}`)
    }
    if (flags.pic) {
        lines.push('\n🖼️ *تغيير الصورة*\nالترتيب: البوت 🔵، الجديدة 🟢، القديمة 🔴')
    }
    await conn.sendMessage(gid, { image: card, caption: lines.join('\n') })
}

async function snapshot(conn, gid) {
    const meta = await conn.groupMetadata(gid)
    return { subject: meta.subject || '', desc: meta.desc || '', pic: await picOrAvatar(conn, gid) }
}

async function prime(conn, gid) {
    if (cache.has(gid) || priming.has(gid)) return
    priming.add(gid)
    try { cache.set(gid, await snapshot(conn, gid)) } catch (e) { log('prime', e?.message) }
    priming.delete(gid)
}

async function announce(conn, gid) {
    try {
        const now = await snapshot(conn, gid)
        const old = cache.get(gid)
        cache.set(gid, now)
        const chat = global.db?.data?.chats?.[gid]
        if (!old || !chat?.detect) return
        const flags = {
            subject: old.subject !== now.subject,
            desc: old.desc !== now.desc,
            pic: sha(old.pic) !== sha(now.pic)
        }
        if (!flags.subject && !flags.desc && !flags.pic) return
        await sendChange(conn, gid, old, now, flags)
    } catch (e) { log('announce', e?.message) }
}

function schedule(conn, gid) {
    clearTimeout(timers.get(gid))
    timers.set(gid, setTimeout(() => announce(conn, gid), 2500))
}

// ---------- ربط الأحداث بالاتصال الحالي ----------
function attach(conn) {
    if (!conn?.ev?.on || attached.has(conn)) return
    attached.add(conn)

    conn.ev.on('group-participants.update', async ({ id, participants, action }) => {
        try {
            if (action !== 'add') return
            const chat = global.db?.data?.chats?.[id]
            if (!chat?.welcome) return
            const me = String(conn.user?.jid || conn.user?.id || '').split(':')[0].split('@')[0]
            for (const p of participants || []) {
                const raw = typeof p === 'string' ? p : p?.phoneNumber || p?.id
                if (!raw) continue
                const jid = conn.getJid ? conn.getJid(raw) : raw
                if (String(jid).split('@')[0] === me) continue
                await sendWelcome(conn, id, jid, chat)
            }
        } catch (e) { log('welcome', e?.message) }
    })

    conn.ev.on('groups.update', (ups) => {
        for (const u of ups || []) {
            if (u?.id && (u.subject !== undefined || u.desc !== undefined)) schedule(conn, u.id)
        }
    })
    conn.ev.on('contacts.update', (ups) => {
        for (const u of ups || []) {
            if (String(u?.id || '').endsWith('@g.us') && u.imgUrl) schedule(conn, u.id)
        }
    })
    conn.ev.on('messages.upsert', ({ messages }) => {
        for (const m of messages || []) {
            const gid = m?.key?.remoteJid
            if (m?.messageStubType === WAMessageStubType.GROUP_CHANGE_ICON && String(gid).endsWith('@g.us')) {
                schedule(conn, gid)
            }
        }
    })

    // تحضير الذاكرة للمجموعات اللي مفعل فيها الترحيب ولا الرصد (بهدوء، وحدة وحدة)
    ;(async () => {
        await sleep(15000)
        const chats = global.db?.data?.chats || {}
        for (const gid of Object.keys(chats)) {
            if (gid.endsWith('@g.us') && (chats[gid].detect || chats[gid].welcome)) {
                await prime(conn, gid)
                await sleep(2000)
            }
        }
    })().catch(() => {})
}

// ---------- أمر التجربة ----------
let handler = async (m, { conn, text }) => {
    if (!m.isGroup) return m.reply('هاد الأمر كيخدم غير فالمجموعات.')
    if (String(text || '').trim() === 'group') {
        const snap = await snapshot(conn, m.chat)
        const old = { subject: 'الاسم القديم', desc: 'الوصف القديم', pic: await readMedia('avatar_contact.png') }
        return sendChange(conn, m.chat, old, snap, { subject: true, desc: true, pic: true })
    }
    return sendWelcome(conn, m.chat, m.sender, global.db?.data?.chats?.[m.chat])
}
handler.help = ['welcomecard']
handler.tags = ['group']
handler.command = ['welcomecard', 'بطاقة_ترحيب']

handler.all = async function (m) {
    try {
        attach(this)
        if (m?.isGroup && m.chat && global.db?.data?.chats?.[m.chat]?.detect) prime(this, m.chat)
    } catch { /* never break the bot */ }
}

global.welcomeCards = true
try { attach(global.conn) } catch { /* attached on first message */ }

export default handler
