// plugins/gemini-voices.js — معرض أصوات Gemini + محادثة صوتية (للمطور فقط)
// ============================================================
// .صوت            ← كيصيفط ليك أول 10 أصوات من أصوات Gemini (فويس)
// .صوت المزيد     ← كيصيفط ليك 10 أصوات آخرين
// .صوت الكل       ← كيصيفط ليك الـ 30 صوت كاملين
// .صوت 3          ← كتختار الصوت رقم 3 مباشرة
// (رد Reply على أي صوت واعجبك → كيتسجل فوراً وتقدر تهضر معاه)
// .صوت الحالي     ← الصوت المسجل ديالك
// .صوت تجربة      ← كيحط ليك عينة بصوتك الحالي
// .صوت وقف        ← كيوقف المحادثة الصوتية
// .صوت مفتاح AQ...← تبديل مفتاح Gemini (للمطور)
//
// ملاحظة: Command خاص بالمطور (owner) فقط. غير المطور كيجيه:
// "هاد الميزة غادي تتفتح فالتحديث الجاي".
// ============================================================

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, 'tmp', 'gemini-voices');
const PICKER_FILE = path.join(CACHE_DIR, 'picker.json');

// المفتاح الافتراضي (يقدر يتزاد GEMINI_API_KEY فـ environment ولا .صوت مفتاح ...)
const DEFAULT_KEY = (process.env.GEMINI_FALLBACK_KEY || '');

// موديلات TTS (الليميت ديال الفري تير = 3 طلبات/دقيقة لكل موديل، كنوزعو عليهم)
const TTS_MODELS = [
	'gemini-3.8-flash-lite-tts',
	'gemini-3.1-flash-tts-preview',
	'gemini-3.8-flash-tts',
	'gemini-2.5-flash-preview-tts'
];
const CHAT_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'];
const RPM = 3;
const WINDOW = 61 * 1000;

// 30 صوت ديال Gemini
const VOICES = [
	['Zephyr', 'مشرق وحيوي'],
	['Puck', 'مرح ومتحمس'],
	['Charon', 'رصين ومعلوماتي'],
	['Kore', 'حازم وواثق'],
	['Fenrir', 'حماسي وناري'],
	['Leda', 'شبابي وخفيف'],
	['Orus', 'قوي وواضح'],
	['Aoede', 'رقيق ومنعش'],
	['Callirrhoe', 'هادئ ومرتاح'],
	['Autonoe', 'مشرق وحيوي'],
	['Enceladus', 'دافي وهامس'],
	['Iapetus', 'واضح ونظيف'],
	['Umbriel', 'هادئ ومريح'],
	['Algieba', 'ناعم وسلس'],
	['Despina', 'ناعم ورقيق'],
	['Erinome', 'صافي وواضح'],
	['Algenib', 'خشن ومميز'],
	['Rasalgethi', 'معلوماتي وواثق'],
	['Laomedeia', 'متحمس وحيوي'],
	['Achernar', 'ناعم ورقيق'],
	['Alnilam', 'قوي وحازم'],
	['Schedar', 'متوازن وهادئ'],
	['Gacrux', 'ناضج ورزين'],
	['Pulcherrima', 'جرئ ومباشر'],
	['Achird', 'ودود ولطيف'],
	['Zubenelgenubi', 'عفوي وخفيف'],
	['Vindemiatrix', 'لطيف وحنين'],
	['Sadachbia', 'حيوي ومشرق'],
	['Sadaltager', 'مطّلع وعارف'],
	['Sulafat', 'دافي وحنون']
].map(([name, tag]) => ({ name, tag }));

const SAMPLE_TEXT = 'مرحبا، أنا الصوت الجديد ديالك. هذا هو صوتي، واش عجبك؟';
const GREET_TEXT = 'سير فرحان! أنا الصوت اللي اخترت. دابا تكلم معايا ونجاوبك.';
const OGG = 'audio/ogg; codecs=opus';
const IDLE_MS = 25 * 60 * 1000;
const MAX_HISTORY = 8;

const SOON_MSG = '🔒 هاد الميزة مازال ما تفتحتش. غادي تجي فالتحديث الجاي 🚀';
const NEED_KEY = '⚠️ خاصنا مفتاح Gemini. المطور يقدر يسجلو: *.صوت مفتاح AQ...*';
const BUSY_MSG = '⏳ الصوت ديال جيميني مزدحم دابا، عاود من بعد شوية.';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- المفتاح ----------
function getKey() {
	return global.db?.data?.geminiVoice?.key || process.env.GEMINI_API_KEY || DEFAULT_KEY;
}

// ---------- حالة الليميت ----------
const modelState = new Map();
function stateOf(model) {
	if (!modelState.has(model)) modelState.set(model, { times: [], cooldown: 0 });
	return modelState.get(model);
}

function claimModel(models) {
	const now = Date.now();
	for (const model of models) {
		const s = stateOf(model);
		s.times = s.times.filter((t) => now - t < WINDOW);
		if (s.cooldown > now) continue;
		if (s.times.length >= RPM) continue;
		s.times.push(now);
		return model;
	}
	return null;
}

async function acquireModel(models, maxWait = 45000) {
	const started = Date.now();
	for (;;) {
		const m = claimModel(models);
		if (m) return m;
		const now = Date.now();
		let wait = 15000;
		for (const model of models) {
			const s = stateOf(model);
			s.times = s.times.filter((t) => now - t < WINDOW);
			if (s.cooldown > now) wait = Math.min(wait, s.cooldown - now);
			if (s.times.length) wait = Math.min(wait, s.times[0] + WINDOW - now);
		}
		if (Date.now() - started + wait > maxWait) throw new Error('BUSY');
		await sleep(Math.max(500, wait));
	}
}

// ---------- Gemini ----------
async function callGemini(model, body) {
	const key = getKey();
	if (!key) throw new Error('NO_KEY');
	const res = await fetch(
		`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(90000)
		}
	);
	const raw = await res.text();
	let json = null;
	try {
		json = JSON.parse(raw);
	} catch {
		/* ignore */
	}
	if (!res.ok) {
		const msg = json?.error?.message || raw.slice(0, 200);
		const err = new Error(`${res.status} ${msg}`);
		err.status = res.status;
		err.retry = Number(/retry in ([\d.]+)s/i.exec(msg)?.[1] || 0);
		throw err;
	}
	return json;
}

async function ttsRaw(text, voice, maxWait = 45000) {
	let lastErr = null;
	for (let attempt = 0; attempt < 16; attempt++) {
		let model;
		try {
			model = await acquireModel(TTS_MODELS, maxWait);
		} catch (e) {
			throw lastErr || e;
		}
		try {
			const json = await callGemini(model, {
				contents: [{ parts: [{ text }] }],
				generationConfig: {
					responseModalities: ['AUDIO'],
					speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
				}
			});
			const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
			if (!part) {
				lastErr = new Error('NO_AUDIO');
				continue;
			}
			return { data: Buffer.from(part.inlineData.data, 'base64'), mime: part.inlineData.mimeType || '' };
		} catch (e) {
			lastErr = e;
			if (e?.message === 'NO_KEY') throw e;
			if (e?.status === 429) {
				const s = stateOf(model);
				s.cooldown = Date.now() + Math.max(20, e.retry || 45) * 1000;
				continue;
			}
			if (e?.status === 403 || e?.status === 404) {
				stateOf(model).cooldown = Date.now() + 60 * 60 * 1000;
				continue;
			}
			if (e?.status >= 500) continue;
			throw e;
		}
	}
	throw lastErr || new Error('TTS_FAILED');
}

async function chatGemini(history, parts) {
	let lastErr = null;
	for (const model of CHAT_MODELS) {
		try {
			const json = await callGemini(model, {
				systemInstruction: { parts: [{ text: systemPrompt() }] },
				contents: [...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })), { role: 'user', parts }]
			});
			const out = json?.candidates?.[0]?.content?.parts
				?.map((p) => p.text || '')
				.join('')
				.trim();
			if (out) return out;
		} catch (e) {
			lastErr = e;
			if (e?.message === 'NO_KEY') throw e;
		}
	}
	throw lastErr || new Error('CHAT_FAILED');
}

function systemPrompt() {
	const name = global.namebot || 'البوت';
	return (
		`أنت «${name}»، مساعد ودود وخفيف الدم كتهضر بالدارجة المغربية. ` +
		'جاوب ديما بجمل قصيرة (2 حتى 3 جمل) حيت الجواب غيتقرا بصوت. ' +
		'بلا إيموجي، بلا نجوم، بلا رموز، بلا قوائم ولا عناوين.'
	);
}

// ---------- الصوت: PCM/WAV → OGG Opus ----------
async function toOgg(data, mime) {
	const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'gv-'));
	try {
		let input;
		let args;
		if (/wav/i.test(mime || '')) {
			input = path.join(dir, 'in.wav');
			await fs.writeFile(input, data);
			args = ['-y', '-v', 'error', '-i', input];
		} else {
			const rate = Number(/rate[=:](\d+)/i.exec(mime || '')?.[1] || 24000);
			input = path.join(dir, 'in.pcm');
			await fs.writeFile(input, data);
			args = ['-y', '-v', 'error', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', input];
		}
		const out = path.join(dir, 'out.ogg');
		await run('ffmpeg', [...args, '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', out], { timeout: 120000 });
		return await fs.readFile(out);
	} finally {
		fs.rm(dir, { recursive: true, force: true }).catch(() => {});
	}
}

// عينة صوتية مخزنة (باش المعرض ما يعاودش يتولد كل مرة)
async function sampleOgg(voice) {
	await fs.mkdir(CACHE_DIR, { recursive: true });
	const file = path.join(CACHE_DIR, voice + '.ogg');
	try {
		const buf = await fs.readFile(file);
		if (buf.length > 999) return buf;
	} catch {
		/* generate */
	}
	const { data, mime } = await ttsRaw(SAMPLE_TEXT, voice, 150000);
	const ogg = await toOgg(data, mime);
	await fs.writeFile(file, ogg).catch(() => {});
	return ogg;
}

async function lineOgg(text, voice) {
	const { data, mime } = await ttsRaw(text, voice);
	return await toOgg(data, mime);
}

// ---------- المعرض (msgId → الصوت) ----------
let picker = null;
let pickerDirty = false;

async function loadPicker() {
	if (picker) return picker;
	picker = {};
	try {
		const raw = await fs.readFile(PICKER_FILE, 'utf8');
		const old = JSON.parse(raw);
		const now = Date.now();
		for (const [id, v] of Object.entries(old || {})) {
			if (v && v.voice && now - (v.at || 0) < 6 * 60 * 60 * 1000) picker[id] = v;
		}
	} catch {
		/* no file yet */
	}
	return picker;
}

async function savePicker() {
	try {
		await fs.mkdir(CACHE_DIR, { recursive: true });
		await fs.writeFile(PICKER_FILE, JSON.stringify(picker || {}));
	} catch {
		/* ignore */
	}
}

// ---------- قاعدة البيانات ----------
function userOf(sender) {
	const users = global.db?.data?.users;
	if (!users) return null;
	if (!users[sender]) users[sender] = {};
	return users[sender];
}

function savedVoiceIndex(sender) {
	const u = global.db?.data?.users?.[sender];
	const i = u?.geminiVoice;
	return Number.isInteger(i) && i >= 0 && i < VOICES.length ? i : null;
}

// ---------- جلسات المحادثة ----------
const sessions = new Map(); // `${chat}|${sender}` → { voice, history, expires, busy }
const galleryBusy = new Set();
const sessKey = (m) => `${m.chat}|${m.sender}`;

function activateSession(m, voice) {
	sessions.set(sessKey(m), { voice, history: [], expires: Date.now() + IDLE_MS, busy: false });
}

// ---------- إرسال المعرض ----------
async function sendGallery(conn, m, from, count) {
	const key = m.chat;
	if (galleryBusy.has(key)) return m.reply('⏳ الأصوات مازال كيتصيفطو... تسنى شوية.');
	galleryBusy.add(key);
	try {
		await fs.mkdir(CACHE_DIR, { recursive: true });
		const map = await loadPicker();
		const end = Math.min(from + count, VOICES.length);
		let sent = 0;
		let busy = false;
		const lines = [];
		for (let i = from; i < end; i++) {
			const v = VOICES[i];
			try {
				const ogg = await sampleOgg(v.name);
				const res = await conn.sendMessage(m.chat, { audio: ogg, mimetype: OGG, ptt: true });
				const id = res?.key?.id;
				if (id) map[id] = { voice: v.name, at: Date.now() };
				lines.push(`${i + 1}. ${v.name} — ${v.tag}`);
				sent++;
				pickerDirty = true;
				if (sent % 3 === 0) await savePicker();
				await sleep(400);
			} catch (e) {
				console.error('[gemini-voices] sample', v.name, e?.message || e);
				if (e?.message === 'NO_KEY') {
					await savePicker();
					return m.reply(NEED_KEY);
				}
				if (e?.message === 'BUSY') {
					busy = true;
					break;
				}
			}
		}
		if (pickerDirty) await savePicker();
		if (!sent) return m.reply(busy ? BUSY_MSG : '❌ ما قدرتش نجيب الأصوات دابا. عاود من بعد شوية.');

		let msg = `🎧 *أصوات Gemini* (${from + 1} → ${from + sent})\n\n${lines.join('\n')}\n\n`;
		msg += '👉 *باش تختار:* رد (Reply) على الرسالة الصوتية اللي عجباتك — الاختيار كيتسجل فوراً وكتقدر تهضر معايا.\n';
		msg += '✍️ ولا كتب: *.صوت 3* (الرقم ديال الصوت)';
		if (end < VOICES.length) msg += `\n📁 باقي ${VOICES.length - end} صوت: *.صوت المزيد*`;
		if (busy) msg += '\n⏳ (وقفنا شوية حيت الأصوات مزدحمة — عاود *.صوت المزيد* من بعد 20 ثانية)';
		await conn.sendMessage(m.chat, { text: msg }, { quoted: m });
	} finally {
		galleryBusy.delete(key);
	}
}

// ---------- اختيار الصوت ----------
async function selectVoice(conn, m, idx) {
	const v = VOICES[idx];
	const u = userOf(m.sender);
	if (u) u.geminiVoice = idx;
	activateSession(m, v.name);
	sessions.get(sessKey(m)).expires = Date.now() + IDLE_MS;

	await conn.sendMessage(
		m.chat,
		{
			text:
				`✅ *مختار!* الصوت ديالك دابا: *${v.name}* — ${v.tag}\n\n` +
				'🎙️ تقدر تهضر معايا دابا: صيفط ليا فويس ولا كتب أي حاجة ونجاوبك بصوتك.\n' +
				'⏹️ باش توقف: *.صوت وقف*'
		},
		{ quoted: m }
	);

	try {
		const ogg = await lineOgg(GREET_TEXT, v.name);
		await conn.sendMessage(m.chat, { audio: ogg, mimetype: OGG, ptt: true }, { quoted: m });
	} catch (e) {
		console.error('[gemini-voices] greet', e?.message || e);
	}
}

// ---------- المحادثة الصوتية ----------
async function respond(conn, m, s, isAudio, t) {
	try {
		conn.sendPresenceUpdate?.('recording', m.chat)?.catch?.(() => {});
	} catch {
		/* ignore */
	}
	let parts;
	if (isAudio) {
		const buf = await m.download?.();
		if (!buf?.length) return m.reply('⚠️ ما سمعتش المقطع مزيان. عاود صيفطو.');
		const mime = m.msg?.mimetype || 'audio/ogg; codecs=opus';
		parts = [{ inlineData: { mimeType: mime, data: Buffer.from(buf).toString('base64') } }];
	} else {
		parts = [{ text: t }];
	}

	let answer;
	try {
		answer = await chatGemini(s.history, parts);
	} catch (e) {
		if (e?.message === 'NO_KEY') return m.reply(NEED_KEY);
		if (isAudio) return m.reply('⚠️ ما قدرتش نفهم الرسالة الصوتية. كتب ليا الكتابة والنص عادي.');
		throw e;
	}
	if (answer.length > 600) answer = answer.slice(0, 600);

	s.history.push({ role: 'user', text: isAudio ? '[رسالة صوتية]' : t }, { role: 'model', text: answer });
	if (s.history.length > MAX_HISTORY * 2) s.history.splice(0, s.history.length - MAX_HISTORY * 2);

	let ogg;
	try {
		const { data, mime } = await ttsRaw(answer, s.voice, 75000);
		ogg = await toOgg(data, mime);
	} catch (e) {
		if (e?.message === 'NO_KEY') return m.reply(NEED_KEY);
		if (e?.message === 'BUSY') return m.reply(BUSY_MSG);
		throw e;
	}
	await conn.sendMessage(m.chat, { audio: ogg, mimetype: OGG, ptt: true }, { quoted: m });
}

// ---------- الأمر ----------
let handler = async (m, { conn, text, isOwner, isROwner }) => {
	const isDev = isOwner || isROwner || m.fromMe;
	if (!isDev) return m.reply(SOON_MSG);

	const t = String(text || '').trim();

	if (!t) {
		await m.reply('🎧 كنحضر ليك الأصوات... تسنى شوية.');
		return sendGallery(conn, m, 0, 10);
	}

	if (/^(المزيد|مزيد|more)$/i.test(t)) {
		const u = userOf(m.sender);
		const page = (u?.geminiVoicePage ?? 0) + 1;
		if (u) u.geminiVoicePage = page % Math.ceil(VOICES.length / 10);
		const from = page * 10;
		if (from >= VOICES.length) return sendGallery(conn, m, 0, 10);
		await m.reply('🎧 كنحضر ليك الباقي... تسنى شوية.');
		return sendGallery(conn, m, from, 10);
	}

	if (/^(الكل|كل|all)$/i.test(t)) {
		await m.reply(`🎧 كنحضر ليك الـ ${VOICES.length} صوت كاملين... تقدر تسنى شوية.`);
		return sendGallery(conn, m, 0, VOICES.length);
	}

	if (/^(وقف|ايقاف|إيقاف|stop|off)$/i.test(t)) {
		sessions.delete(sessKey(m));
		return m.reply('✅ وقفنا المحادثة الصوتية. الصوت ديالك باقي محفوظ.');
	}

	if (/^(الحالي|صوتي|current)$/i.test(t)) {
		const i = savedVoiceIndex(m.sender);
		if (i === null) return m.reply('ℹ️ مازال ما اخترتيش حتى صوت. كتب *.صوت* باش تشوف الأصوات.');
		return m.reply(`🎙️ الصوت ديالك: *${VOICES[i].name}* — ${VOICES[i].tag}`);
	}

	if (/^(تجربة|تجربه|اختبار|test)$/i.test(t)) {
		const i = savedVoiceIndex(m.sender);
		if (i === null) return m.reply('ℹ️ مازال ما اخترتيش حتى صوت. كتب *.صوت* باش تشوف الأصوات.');
		try {
			const ogg = await lineOgg(GREET_TEXT, VOICES[i].name);
			return conn.sendMessage(m.chat, { audio: ogg, mimetype: OGG, ptt: true }, { quoted: m });
		} catch (e) {
			if (e?.message === 'NO_KEY') return m.reply(NEED_KEY);
			if (e?.message === 'BUSY') return m.reply(BUSY_MSG);
			throw e;
		}
	}

	const keyMatch = /^(مفتاح|key)\s+(\S+)$/i.exec(t);
	if (keyMatch) {
		if (!global.db.data.geminiVoice) global.db.data.geminiVoice = {};
		global.db.data.geminiVoice.key = keyMatch[2];
		return m.reply('✅ تسجل مفتاح Gemini الجديد.');
	}

	if (/^\d+$/.test(t)) {
		const idx = Number(t) - 1;
		if (!(idx >= 0 && idx < VOICES.length)) return m.reply(`⚠️ اختار رقم من 1 حتى ${VOICES.length}.`);
		return selectVoice(conn, m, idx);
	}

	return m.reply(
		'🎙️ *أصوات Gemini*\n\n' +
			'*.صوت* — شوف أول 10 أصوات\n' +
			'*.صوت المزيد* — 10 أصوات آخرين\n' +
			'*.صوت الكل* — الـ 30 صوت\n' +
			'*.صوت 3* — اختار صوت برقمو\n' +
			'👆 ولا رد (Reply) على أي صوت عجبك\n' +
			'*.صوت الحالي* / *.صوت تجربة* / *.صوت وقف*'
	);
};

// ---------- قبل كل رسالة: رد على صوت = اختيار، ولا محادثة ----------
handler.before = async function (m, ctx = {}) {
	try {
		const { conn, isOwner, isROwner } = ctx;
		if (!m || m.fromMe || m.isBaileys) return;
		const isDev = isOwner || isROwner || m.fromMe;
		if (!isDev) return;

		// 1) رد على رسالة صوتية من المعرض → اختيار فوري
		const qid = m.quoted?.id;
		if (qid) {
			const map = await loadPicker();
			const hit = map[qid];
			if (hit?.voice) {
				const idx = VOICES.findIndex((v) => v.name === hit.voice);
				if (idx >= 0) {
					await selectVoice(conn, m, idx);
					return true;
				}
			}
		}

		// 2) محادثة صوتية نشيطة
		const key = sessKey(m);
		const s = sessions.get(key);
		if (!s) return;
		if (Date.now() > s.expires) {
			sessions.delete(key);
			return;
		}
		if (s.busy) return;

		const isAudio = /audio/i.test(String(m.mtype || ''));
		const t = String(m.text || '').trim();
		if (!isAudio && (!t || global.prefix?.test?.(t))) return;

		s.busy = true;
		s.expires = Date.now() + IDLE_MS;
		try {
			await respond(conn, m, s, isAudio, t);
		} catch (e) {
			console.error('[gemini-voices] reply', e?.message || e);
			try {
				await m.reply(e?.message === 'NO_KEY' ? NEED_KEY : e?.message === 'BUSY' ? BUSY_MSG : '❌ وقع خطأ، عاود المحاولة.');
			} catch {
				/* ignore */
			}
		} finally {
			s.busy = false;
		}
		return true;
	} catch (e) {
		console.error('[gemini-voices] before', e?.message || e);
	}
};

handler.help = ['صوتي'];
handler.tags = ['tools'];
handler.command = ['صوت', 'أصوات', 'اصوات', 'gemvoice', 'voices', 'gvoice'];
handler.limit = false;

export default handler;
