const handler = async (m, { conn, text, usedPrefix, command, isOwner }) => {
	global.db.data.upcomingCmds = global.db.data.upcomingCmds || []
	const list = global.db.data.upcomingCmds

	// أمر المطور: إضافة أو إدارة الأوامر القادمة
	if (/^(upcomingcmd|قائمة_قادمة)$/i.test(command)) {
		if (!isOwner) return m.reply('⛔ هاد الأمر خاص بالمطور فقط.')

		const input = (text || '').trim()
		if (!input) {
			return m.reply(
				`📌 طريقة الاستعمال (في الخاص مع البوت):\n` +
				`• إضافة: *${usedPrefix + command} اسم_الأمر | شرح الأمر*\n` +
				`• حذف برقم: *${usedPrefix + command} del 1*\n` +
				`• مسح الكل: *${usedPrefix + command} clear*`
			)
		}

		if (/^clear$/i.test(input)) {
			global.db.data.upcomingCmds = []
			await m.react('✅')
			return m.reply('🗑️ تم مسح قائمة الأوامر القادمة.')
		}

		const delMatch = input.match(/^del\s+(\d+)$/i)
		if (delMatch) {
			const idx = Number(delMatch[1]) - 1
			if (idx < 0 || idx >= list.length) {
				return m.reply('❌ الرقم غير موجود في القائمة.')
			}
			const removed = list.splice(idx, 1)[0]
			await m.react('✅')
			return m.reply(`✅ تم حذف *${removed.name}* من القائمة.`)
		}

		const [rawName, ...descParts] = input.split('|')
		const name = (rawName || '').trim()
		const desc = descParts.join('|').trim() || 'قريباً في التحديث القادم'

		if (!name) return m.reply('⚠️ اكتب اسم الأمر قبل |')

		list.push({
			name,
			desc,
			date: new Date().toLocaleDateString('ar-MA'),
		})

		await m.react('✅')
		return m.reply(`✨ تمت إضافة *${name}* إلى الأوامر القادمة مع الشرح.`)
	}

	// عرض الأوامر القادمة للناس (مربوط بزر menu.js)
	if (!list.length) {
		return m.reply('✨ لا توجد أوامر جديدة قادمة حالياً. ترقبوا التحديثات!')
	}

	let msg = `🚀 *الأوامر التي ستُضاف قريباً — BOT NAY*\n\n`
	list.forEach((item, i) => {
		msg += `*${i + 1}. ${item.name}*\n`
		msg += `   📝 الشرح: ${item.desc}\n`
		msg += `   📅 ${item.date}\n\n`
	})

	if (typeof conn.sendButton === 'function') {
		await conn.sendButton(
			m.chat,
			{
				text: msg.trim(),
				footer: global.namebot || 'BOT NAY',
				buttons: [
					{
						name: 'quick_reply',
						buttonParamsJson: JSON.stringify({
							display_text: '🔙 القائمة الرئيسية',
							id: `${usedPrefix}menu`,
						}),
					},
				],
			},
			{ quoted: m }
		)
	} else {
		await m.reply(msg.trim())
	}
}

handler.help = ['upcoming', 'upcomingcmd']
handler.tags = ['main', 'owner']
handler.command = /^(upcoming|قادمة|upcomingcmd|قائمة_قادمة)$/i

export default handler
