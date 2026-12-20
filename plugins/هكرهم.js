import { getConfiguredDeveloperNumbers } from '../core/developer_auth.js';

/* ═══════════════════════════════════════════════════════════
   ⚡ Kickall — إفراغ المجموعة بسرعة البرق (بدون حد للعدد)
   📁 plugins/هكرهم.js
   ✅ يكرر الطرد حتى لا يبقى أحد (مهما كان عدد الأعضاء)
   ✅ دفعات كبيرة متوازية + تقليل تلقائي للسرعة عند حد واتساب
   ✅ يعمل على بوت يوغي وبوت ايساغي تنغن (conn / bot)
   ═══════════════════════════════════════════════════════════ */

const CHUNK_SIZE  = 50;   // أعضاء في كل طلب (يقل تلقائياً عند الفشل)
const CONCURRENCY = 6;    // طلبات متوازية (يقل تلقائياً عند الفشل)
const MAX_ROUNDS  = 40;   // أقصى عدد جولات
const MAX_ZERO    = 3;    // جولات متتالية بدون أي طرد قبل التوقف

const jidNum = (j) => String(j || '').split('@')[0].split(':')[0];

const toChunks = (arr, size) => {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
};

async function runPool(tasks, limit) {
    let i = 0;
    const worker = async () => {
        while (i < tasks.length) await tasks[i++]();
    };
    await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
}

/* يطرد دفعة ويرجع عدد الناجحين */
async function removeBatch(conn, chat, ids) {
    try {
        const res = await conn.groupParticipantsUpdate(chat, ids, 'remove');
        if (!Array.isArray(res)) return ids.length;
        return res.filter(r => String(r?.status) === '200').length;
    } catch {
        return 0;
    }
}

/* أرقام المطورين الموثوقة من لقطة settings.js فقط */
function collectOwnerNums() {
    return new Set(getConfiguredDeveloperNumbers());
}

const handler = async (m, ctx = {}) => {
    const conn = ctx.conn || ctx.bot || ctx.sock || ctx.client;

    const reply = (text) => {
        if (typeof m.reply === 'function') return m.reply(text);
        if (typeof conn?.reply === 'function') return conn.reply(m.chat, text, m);
        return conn.sendMessage(m.chat, { text }, { quoted: m });
    };

    if (!conn) return;
    if (!m.isGroup && !String(m.chat).endsWith('@g.us')) return reply('👥 هذا الأمر للمجموعات فقط.');

    const getMeta = () => conn.groupMetadata(m.chat).catch(() => null);

    /* ── الجولة الأولى: بيانات طازجة للتحقق من الصلاحيات ── */
    let meta = await getMeta();
    let list = meta?.participants?.length ? meta.participants : (ctx.participants || []);
    if (!list.length) return reply('❌ تعذّر جلب أعضاء المجموعة.');

    const botNums = new Set([jidNum(conn.user?.id), jidNum(conn.user?.jid), jidNum(conn.user?.lid)].filter(Boolean));
    const senderNum = jidNum(m.sender);
    const ownerNums = collectOwnerNums();
    const senderIsBotOwner = ctx.isROwner === true;

    const findPart = (num) => list.find(p =>
        [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean).some(x => jidNum(x) === num));

    const isAdminP = (p) => !!p && (p.admin === 'admin' || p.admin === 'superadmin' || p.isAdmin === true || p.isSuperAdmin === true);

    const botPart = [...botNums].map(findPart).find(Boolean);
    if (ctx.isBotAdmin !== true && !isAdminP(botPart)) {
        return reply('🤖 يجب أن أكون *مشرفاً* لتنفيذ هذا الأمر.');
    }

    const senderPart = findPart(senderNum);
    if (!senderIsBotOwner && ctx.isAdmin !== true && !isAdminP(senderPart)) {
        return reply('🎖️ هذا الأمر للمشرفين فقط.');
    }

    const ownerNum = jidNum(meta?.owner);

    const pickTargets = (participants) => participants
        .filter(p => {
            const num = jidNum(p.id);
            if (botNums.has(num) || num === senderNum) return false;                 // البوت وصاحب الأمر
            if (p.admin === 'superadmin' || p.isSuperAdmin || p.isOwner) return false; // منشئ المجموعة
            if (ownerNum && num === ownerNum) return false;
            if (isAdminP(p) && !senderIsBotOwner) return false;                      // المشرفون: لمطور البوت فقط
            return true;
        })
        .map(p => p.id);

    const t0 = Date.now();
    conn.sendMessage(m.chat, { react: { text: '⚡', key: m.key } }).catch(() => {});

    let targets = pickTargets(list);
    if (!targets.length) return reply('🚩 لا يوجد أعضاء يمكن طردهم.');

    const initial = targets.length;
    let removedTotal = 0;
    let chunk = CHUNK_SIZE;
    let conc = CONCURRENCY;
    let zeroStreak = 0;

    /* ── نكرر حتى لا يبقى أحد (لا حد لعدد الأعضاء) ── */
    for (let round = 0; round < MAX_ROUNDS; round++) {
        if (round > 0) {
            meta = await getMeta();
            if (!meta?.participants) break;
            targets = pickTargets(meta.participants);
        }
        if (!targets.length) break;

        let removedNow = 0;
        await runPool(
            toChunks(targets, chunk).map(c => async () => {
                removedNow += await removeBatch(conn, m.chat, c);
            }),
            conc
        );

        removedTotal += removedNow;

        if (removedNow === 0) {
            /* حد واتساب: نخفف السرعة ونعيد */
            if (++zeroStreak >= MAX_ZERO) break;
            chunk = Math.max(5, Math.floor(chunk / 2));
            conc = Math.max(1, conc - 1);
            await new Promise(r => setTimeout(r, 800));
        } else {
            zeroStreak = 0;
        }
    }

    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const left = Math.max(0, initial - removedTotal);

    await reply(
        `✅ *تم الإفراغ* ⚡\n> 👥 طُرد: *${removedTotal}* من *${initial}*\n> ⏱ الوقت: *${secs}* ثانية` +
        (left > 0 ? `\n> ⚠️ تعذّر طرد *${left}* (خرجوا أو حدّ واتساب)` : '')
    );
};

handler.command = ['هكرهم', 'مذكرة', 'kickall', 'طرد_الكل'];
handler.group = true;
handler.admin = true;
handler.botAdmin = true;

export default handler;