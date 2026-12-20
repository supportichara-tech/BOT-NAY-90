/* ═══════════════════════════════════════════════════════════
   🍁 𝑰𝑺𝑨𝑮𝑰 ⊰🍁⊱ 𝑻𝑬𝑵𝑮𝑬𝑵 — لعبة أعلام الدول
   📁 /home/container/plugins/game-flag.js
   ✅ مناسبة للهاتف | بدون أسطر فاضية | الكل يلعب والأسرع يفوز
   ✅ تلميح بعد 20 ثانية | زر جولة جديدة | جوائز نقاط
   ═══════════════════════════════════════════════════════════ */

import { prepareWAMessageMedia, generateWAMessageFromContent, proto } from 'baileys';
import fetch from 'node-fetch';

const BOT_NAME = 'BOT ⊰🍁⊱ NAY';
const LINE = '🍁 ━━━━━━━━━━━ 🍁';
const DATA_URL = 'https://raw.githubusercontent.com/ze819/game/master/src/game.js/luffy1.json';

const ROUND_TIME = 60000;  // مدة الجولة
const HINT_TIME = 25000;   // وقت التلميح
const REWARD = 500;        // جائزة قبل التلميح
const REWARD_HINT = 250;   // جائزة بعد التلميح

/* ═══════════════════════════════════════════
   🔧 دوال مساعدة
   ═══════════════════════════════════════════ */
const tag = (jid) => `@${String(jid).split('@')[0]}`;
const react = (conn, m, text) => conn.sendMessage(m.chat, { react: { text, key: m.key } }).catch(() => {});

/* تخزين البيانات مؤقتاً حتى لا تُجلب كل جولة */
let flagsCache = null;
async function getFlags() {
  if (flagsCache?.length) return flagsCache;
  const res = await fetch(DATA_URL);
  const data = await res.json();
  if (!Array.isArray(data) || !data.length) throw new Error('لا توجد بيانات');
  flagsCache = data.filter(x => x?.img && x?.name);
  return flagsCache;
}

async function sendButtons(conn, m, text, list, imageMessage = null) {
  const buttons = list.map(([label, id]) => ({
    name: 'quick_reply',
    buttonParamsJson: JSON.stringify({ display_text: label, id })
  }));

  const msg = generateWAMessageFromContent(m.chat, {
    viewOnceMessage: {
      message: {
        interactiveMessage: proto.Message.InteractiveMessage.fromObject({
          body: { text },
          footer: { text: `⚽ ${BOT_NAME}` },
          header: imageMessage
            ? { hasMediaAttachment: true, imageMessage }
            : { hasMediaAttachment: false },
          nativeFlowMessage: { buttons }
        })
      }
    }
  }, { userJid: conn.user.jid, quoted: m });

  await conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
}

function endGame(conn, chat) {
  const g = conn.flagGame?.[chat];
  if (!g) return;
  clearTimeout(g.hintTimer);
  clearTimeout(g.endTimer);
  delete conn.flagGame[chat];
}

let ROUND_COUNTER = 0;

/* ═══════════════════════════════════════════
   🎯 المعالج
   ═══════════════════════════════════════════ */
let handler = async (m, { conn, command }) => {
  conn.flagGame = conn.flagGame || {};
  const chat = m.chat;

  /* ─── الإجابة بالأزرار ─── */
  if (command.startsWith('اجاب_')) {
    const [, r, i] = command.split('_');
    const game = conn.flagGame[chat];

    if (!game || game.round !== Number(r)) {
      return conn.reply(chat, '⌛ *هذه الجولة انتهت*\n🔄 اكتب .علم لجولة جديدة', m);
    }

    const idx = Number(i);
    if (!(idx >= 1 && idx <= 4)) return;

    if (game.tried.has(m.sender)) {
      return conn.sendMessage(chat, {
        text: `🚫 ${tag(m.sender)} جاوبت مسبقاً، انتظر الجولة القادمة`,
        mentions: [m.sender]
      }, { quoted: m });
    }
    game.tried.add(m.sender);

    /* ❌ خاطئة */
    if (game.options[idx - 1] !== game.correct) {
      await react(conn, m, '❌');
      return conn.sendMessage(chat, {
        text: `❌ ${tag(m.sender)} إجابة خاطئة، خرجت من الجولة`,
        mentions: [m.sender]
      }, { quoted: m });
    }

    /* ✅ صحيحة */
    const gain = game.hinted ? REWARD_HINT : REWARD;
    const users = global.db.data.users;
    if (!users[m.sender]) users[m.sender] = {};
    users[m.sender].points = (users[m.sender].points || 0) + gain;
    const total = users[m.sender].points;
    const { correct } = game;
    endGame(conn, chat);

    await react(conn, m, '✅');
    await conn.sendMessage(chat, {
      text: `${LINE}\n🏆 ${tag(m.sender)} أصاب!\n🌍 الدولة: *${correct}*\n💎 +${gain} نقطة ⟫ رصيدك ${total}\n${LINE}`,
      mentions: [m.sender]
    }, { quoted: m });
    return sendButtons(conn, m, '⚽ *جولة جديدة؟*', [['🔄 علم جديد', '.علم']]);
  }

  /* ─── بدء جولة جديدة ─── */
  try {
    if (conn.flagGame[chat]) {
      await react(conn, m, '⏳');
      return conn.reply(chat, '⚠️ *فيه جولة شغالة الآن*\n🎯 جاوب عليها أولاً', m);
    }

    const flags = await getFlags();
    const { img, name } = flags[Math.floor(Math.random() * flags.length)];

    /* ثلاثة خيارات مضللة بدون تكرار */
    const options = [name];
    let guard = 0;
    while (options.length < 4 && guard++ < 200) {
      const n = flags[Math.floor(Math.random() * flags.length)].name;
      if (!options.includes(n)) options.push(n);
    }
    options.sort(() => Math.random() - 0.5);

    const media = await prepareWAMessageMedia({ image: { url: img } }, { upload: conn.waUploadToServer });

    const round = ++ROUND_COUNTER;
    const game = { round, correct: name, options, tried: new Set(), hinted: false };
    conn.flagGame[chat] = game;

    const buttons = options.map((opt, i) => [`🌍 ${opt}`, `.اجاب_${round}_${i + 1}`]);
    const text =
      `${LINE}\n` +
      `🚩 *خمّن العلم*\n` +
      `❓ لأي دولة هذا العلم؟\n` +
      `⏱️ ${ROUND_TIME / 1000} ثانية ⟫ 💎 ${REWARD} نقطة\n` +
      `👥 الكل يلعب والأسرع يفوز\n` +
      `${LINE}`;

    await react(conn, m, '🏁');
    await sendButtons(conn, m, text, buttons, media.imageMessage);

    /* 💡 تلميح */
    game.hintTimer = setTimeout(async () => {
      if (conn.flagGame[chat] !== game) return;
      game.hinted = true;
      const letters = name.replace(/\s/g, '').length;
      try {
        await conn.reply(chat, `💡 *تلميح*\n🔤 تبدأ بحرف *${name[0]}*\n🔢 عدد حروفها ${letters}\n💎 الجائزة صارت ${REWARD_HINT}\n⏳ باقي ${(ROUND_TIME - HINT_TIME) / 1000} ثانية`, m);
      } catch {}
    }, HINT_TIME);

    /* ⏰ نهاية الوقت */
    game.endTimer = setTimeout(async () => {
      if (conn.flagGame[chat] !== game) return;
      endGame(conn, chat);
      try {
        await conn.reply(chat, `${LINE}\n⏰ *انتهى الوقت!*\n🌍 الدولة: *${name}*\n${LINE}`, m);
        await sendButtons(conn, m, '⚽ *جولة جديدة؟*', [['🔄 علم جديد', '.علم']]);
      } catch {}
    }, ROUND_TIME);

  } catch (e) {
    console.error('[ISAGI-Flag] خطأ:', e);
    endGame(conn, chat);
    await react(conn, m, '❌');
    conn.reply(chat, '❌ *حدث خطأ أثناء بدء اللعبة*\n📌 حاول مرة أخرى لاحقاً', m);
  }
};

handler.help = ['علم'];
handler.tags = ['game'];
handler.command = /^(علم|اعلام|اجاب_\d+_\d)$/i;

export default handler;