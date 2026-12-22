// autojoin.js — أي واحد يصيفط للبوت فالخاص رابط مجموعة ولا قناة واتساب:
// البوت كيدخل للمجموعة / كيتابع القناة وكيجاوب بالنتيجة.
const GROUP_RE = /chat\.whatsapp\.com\/([0-9A-Za-z]{20,})/
const CHANNEL_RE = /whatsapp\.com\/channel\/([0-9A-Za-z]{10,})/

export async function before(m, { conn }) {
	try {
		if (m.fromMe || m.isBaileys || m.isGroup) return true
		const text = String(m.text || '')
		const g = text.match(GROUP_RE)
		const c = text.match(CHANNEL_RE)
		if (!g && !c) return true

		if (g) {
			try {
				const jid = await conn.groupAcceptInvite(g[1])
				let name = ''
				try { name = (await conn.groupMetadata(jid)).subject } catch {}
				await m.reply('✅ دخلت للمجموعة' + (name ? ': *' + name + '*' : '') + '.')
			} catch (e) {
				const msg = String(e?.message || e)
				if (/already|conflict|409/i.test(msg)) await m.reply('ℹ️ أنا ديجا فهاد المجموعة.')
				else await m.reply('❌ ما قدرتش ندخل: الرابط منتهي ولا ملغي ولا المجموعة مغلقة.')
			}
		}
		if (c) {
			try {
				const meta = await conn.newsletterMetadata('invite', c[1])
				await conn.newsletterFollow(meta.id)
				await m.reply('✅ تابعت القناة' + (meta?.name ? ': *' + meta.name + '*' : '') + '.')
			} catch (e) {
				await m.reply('❌ ما قدرتش نتابع القناة: ' + String(e?.message || e).slice(0, 120))
			}
		}
	} catch {}
	return true
}
