// react_wa_channel.js
import fetch from 'node-fetch';

const API_URL = 'https://foreign-marna-sithaunarathnapromax-9a005c2e.koyeb.app/api/channel/react-to-post';

// ضع التوكن الجديد في متغير بيئة REACT_API_TOKEN (أفضل) أو مباشرة هنا بين علامتي الاقتباس.
// يقبل التوكن بدون كلمة Bearer أو معها.
const RAW_TOKEN = process.env.REACT_API_TOKEN || '';

const BASIC_EMOJIS = ['👍', '❤', '😂', '😮', '😢', '🙏'];

const norm = (e) => e.replace(/\uFE0F/g, '').trim();

function parseLink(link) {
    const m = link.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)/i);
    return m ? { invite: m[1], serverId: m[2] } : null;
}

function splitEmojis(str) {
    return str.split(/[,،\s]+/).map((s) => s.trim()).filter(Boolean);
}

function getToken() {
    return RAW_TOKEN.replace(/^Bearer\s+/i, '').trim();
}

// يرجع { ok, reason }
function checkToken() {
    const t = getToken();
    if (!t) return { ok: false, reason: 'لم يتم وضع توكن (REACT_API_TOKEN).' };
    try {
        const payload = JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString());
        if (payload.exp && payload.exp * 1000 < Date.now()) {
            return { ok: false, reason: `التوكن منتهي منذ ${new Date(payload.exp * 1000).toISOString().slice(0, 10)}.` };
        }
        return { ok: true };
    } catch {
        return { ok: true }; // تنسيق غير JWT، نجرب على أي حال
    }
}

async function sendViaApi(postLink, reacts) {
    const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ post_link: postLink, reacts }),
    });
    const body = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`);
    try { return JSON.parse(body); } catch { return { message: body }; }
}

async function sendDirect(conn, channelJid, serverId, emoji) {
    await conn.newsletterReactMessage(channelJid, serverId, emoji);
}

// كل الحسابات المتصلة: البوت الرئيسي + البوتات الفرعية (global.conns)
function getAccounts(conn) {
    const all = [conn, ...(Array.isArray(global.conns) ? global.conns : [])];
    const seen = new Set();
    return all
        .map((c) => c?.sock || c?.conn || c) // قد يكون الـ socket داخل كائن
        .filter((c) => {
            if (!c || !c.user || typeof c.newsletterReactMessage !== 'function') return false;
            const rs = c.ws?.socket?.readyState ?? c.ws?.readyState;
            if (rs === 2 || rs === 3) return false; // مغلق أو يُغلق
            const id = (c.user.jid || c.user.id || '').split(':')[0].split('@')[0];
            if (!id || seen.has(id)) return false;
            seen.add(id);
            return true;
        });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MODE_LABEL = {
    ALL: 'الكل (كل الإيموجيات)',
    BASIC: 'افتراضي فقط (👍 ❤️ 😂 😮 😢 🙏)',
    NONE: 'بدون تفاعلات',
};

let handler = async (m, { text, conn }) => {
    if (!text) {
        return m.reply(`*⚠️ استخدام خاطئ.*\n\n*مثال:*\n.ارسال https://whatsapp.com/channel/0029VbDzADr8V0tksvlYRE2z | ❤️,👍,😮`);
    }

    const parts = text.split('|').map((p) => p.trim());
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return m.reply(`*⚠️ تنسيق غير صحيح.*\nافصل بين الرابط والإيموجيات بعلامة *|*`);
    }

    const [postLink, reactsStr] = parts;
    const parsed = parseLink(postLink);
    if (!parsed) {
        return m.reply('*⚠️ الرابط غير صحيح.* يجب أن يكون بالشكل:\nhttps://whatsapp.com/channel/0029VbD2LYO3mFY2L9H5lB3u/POST_ID');
    }

    let emojis = splitEmojis(reactsStr);
    if (!emojis.length) return m.reply('*⚠️ لم أجد أي إيموجي.*');

    // 1) فحص وضع القناة
    let meta;
    try {
        meta = await conn.newsletterMetadata('invite', parsed.invite);
    } catch (e) {
        return m.reply(`*❌ تعذر جلب معلومات القناة.*\nتأكد من الرابط.\n_${String(e.message).split('\n')[0]}_`);
    }

    const mode = (
        meta?.reaction_codes?.value ||
        meta?.reaction_codes ||
        meta?.thread_metadata?.settings?.reaction_codes?.value ||
        'UNKNOWN'
    ).toString().toUpperCase();

    let report = `*📢 القناة:* ${meta?.name || parsed.invite}\n*⚙️ وضع التفاعلات:* ${MODE_LABEL[mode] || 'غير معروف'}\n`;

    if (mode === 'NONE') {
        return m.reply(report + '\n*❌ التفاعلات معطلة في هذه القناة.* غيّرها من إعدادات القناة.');
    }

    // 2) التحقق من الإيموجي حسب الوضع
    if (mode === 'BASIC') {
        const allowed = emojis.filter((e) => BASIC_EMOJIS.includes(norm(e)));
        const rejected = emojis.filter((e) => !BASIC_EMOJIS.includes(norm(e)));
        if (rejected.length) {
            report += `\n*🚫 مرفوضة (القناة في الوضع الافتراضي):* ${rejected.join(' ')}\n_غيّر الوضع إلى "كل الإيموجيات" لاستخدامها._\n`;
        }
        if (!allowed.length) {
            return m.reply(report + '\n*❌ لا يوجد أي إيموجي مسموح للإرسال.*');
        }
        emojis = allowed;
    }

    await m.reply(report + `\n*⏳ جاري إرسال:* ${emojis.join(' ')}`);

    // 3) الإرسال من البوت الرئيسي + كل البوتات الفرعية
    // كل حساب يضع تفاعلاً واحداً فقط، فنوزع الإيموجيات على الحسابات بالتناوب
    const accounts = getAccounts(conn);
    let okCount = 0;
    const lines = [];

    for (let i = 0; i < accounts.length; i++) {
        const acc = accounts[i];
        const num = (acc.user.jid || acc.user.id || '').split(':')[0].split('@')[0];
        const label = i === 0 ? 'الرئيسي' : `فرعي ${i}`;
        const emoji = emojis[i % emojis.length];
        try {
            await acc.newsletterReactMessage(meta.id, parsed.serverId, emoji);
            okCount++;
            lines.push(`✅ ${label} (${num}): ${emoji}`);
        } catch (e) {
            console.error(`Reaction error [${label}]:`, e);
            lines.push(`❌ ${label} (${num}): ${String(e.message).split('\n')[0]}`);
        }
        await sleep(700 + Math.floor(Math.random() * 600)); // تأخير بسيط لتجنب الحظر
    }

    // الخدمة الخارجية (اختيارية): تعمل فقط إذا كان التوكن صالحاً
    let apiLine = '';
    const tok = checkToken();
    if (tok.ok) {
        try {
            const result = await sendViaApi(postLink, emojis.join(','));
            apiLine = `\n✅ الخدمة الخارجية: ${result.message || 'تم'}`;
        } catch (e) {
            apiLine = `\n❌ الخدمة الخارجية: ${e.message.split('\n')[0]}`;
        }
    } else {
        apiLine = `\nℹ️ الخدمة الخارجية متخطاة: ${tok.reason}`;
    }

    return m.reply(
        `*${okCount === accounts.length ? '✅' : okCount ? '⚠️' : '❌'} تم الإرسال من ${okCount}/${accounts.length} حساب*\n\n` +
        lines.join('\n') + apiLine
    );
};

handler.help = ['.ارسال <رابط المنشور> | <الإيموجيات>'];
handler.tags = ['owner'];
handler.command = /^(ارسال|تفاعل)$/i;
handler.rowner = true;

export default handler;