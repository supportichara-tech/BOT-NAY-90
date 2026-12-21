// aivideo.js — يصايب فيديو بالذكاء الاصطناعي (Gemini Veo) من وصف نصي.
// يحتاج GEMINI_API_KEY صالح وفيه الفوترة مفعلة (Veo خدمة مدفوعة عند Google).
const HOST = 'https://generativelanguage.googleapis.com/v1beta'
const MODEL = process.env.VEO_MODEL || 'veo-3.0-fast-generate-001'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function getKey() {
	return global.geminiKey || process.env.GEMINI_API_KEY || global.db?.data?.settings?.makeVideo?.key || ''
}

async function gjson(url, key, opts = {}) {
	const res = await fetch(url, {
		...opts,
		headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, ...(opts.headers || {}) },
	})
	const body = await res.text()
	if (!res.ok) throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`)
	return JSON.parse(body)
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
	const key = getKey()
	if (!key) return m.reply('ما كاينش مفتاح Gemini. ضيف GEMINI_API_KEY فملف .env ديال البوت.')
	if (!text) return m.reply(`كتب وصف الفيديو. مثال:\n${usedPrefix + command} قطة كتلعب فالثلج`)

	await m.reply('جاري صنع الفيديو بالذكاء الاصطناعي، كيدوز من 1 لـ 3 دقايق...')
	try {
		const op = await gjson(`${HOST}/models/${MODEL}:predictLongRunning`, key, {
			method: 'POST',
			body: JSON.stringify({ instances: [{ prompt: text }], parameters: { aspectRatio: '9:16' } }),
		})
		let done = op
		for (let i = 0; i < 40 && !done.done; i++) {
			await sleep(10000)
			done = await gjson(`${HOST}/${op.name}`, key)
		}
		if (!done.done) throw new Error('الفيديو تأخر بزاف، عاود حاول.')
		if (done.error) throw new Error(done.error.message || 'خطأ من Gemini')
		const uri =
			done.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri ||
			done.response?.generatedVideos?.[0]?.video?.uri
		if (!uri) throw new Error('Gemini ما رجّع حتى فيديو (ممكن الوصف مرفوض).')
		const vid = await fetch(uri, { headers: { 'x-goog-api-key': key } })
		if (!vid.ok) throw new Error('فشل تحميل الفيديو: HTTP ' + vid.status)
		const buffer = Buffer.from(await vid.arrayBuffer())
		await conn.sendMessage(m.chat, { video: buffer, caption: `🎬 ${text}`, mimetype: 'video/mp4' }, { quoted: m })
	} catch (e) {
		m.reply('وقع خطأ فصنع الفيديو: ' + String(e.message || e).slice(0, 250))
	}
}

handler.help = ['aivideo <وصف>']
handler.tags = ['ai']
handler.command = /^(aivideo|فيديو_ذكاء|فيديو_ai|ايفيديو)$/i
export default handler
