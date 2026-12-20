import moment from 'moment-timezone'
import os from 'os'
import { readFile } from 'node:fs/promises'

const NEW_DAYS = 30
const STATUS_CACHE_MS = 5 * 60 * 1000

function toFancySerif(str) {
	const map = {
		a: '𝐚', b: '𝐛', c: '𝐜', d: '𝐝', e: '𝐞', f: '𝐟', g: '𝐠', h: '𝐡', i: '𝐢', j: '𝐣',
		k: '𝐤', l: '𝐥', m: '𝐦', n: '𝐧', o: '𝐨', p: '𝐩', q: '𝐪', r: '𝐫', s: '𝐬', t: '𝐭',
		u: '𝐮', v: '𝐯', w: '𝐰', x: '𝐱', y: '𝐲', z: '𝐳',
		A: '𝐀', B: '𝐁', C: '𝐂', D: '𝐃', E: '𝐄', F: '𝐅', G: '𝐆', H: '𝐇', I: '𝐈', J: '𝐉',
		K: '𝐊', L: '𝐋', M: '𝐌', N: '𝐍', O: '𝐎', P: '𝐏', Q: '𝐐', R: '𝐑', S: '𝐒', T: '𝐓',
		U: '𝐔', V: '𝐕', W: '𝐖', X: '𝐗', Y: '𝐘', Z: '𝐙',
		0: '𝟎', 1: '𝟏', 2: '𝟐', 3: '𝟑', 4: '𝟒', 5: '𝟓', 6: '𝟔', 7: '𝟕', 8: '𝟖', 9: '𝟗',
	}
	return String(str).split('').map(c => map[c] || c).join('')
}

const categoryColors = {
	main: '◈', infobot: '◇', ai: '✦', tools: '⚙', downloader: '⇣',
	editor: '❖', sticker: '✧', uploader: '⇡', games: '◉',
	group: '⬡', owner: '⬢',
}

const translations = {
	en: {
		prefix: 'Prefix', uptime: 'Uptime', ram: 'RAM', status: 'Status',
		commands: 'Commands', plugins: 'Plugins', users: 'Users', views: 'Views',
		menuBtn: 'قائمة الأوامر • Menu',
		newBtn: 'الجديد',
		upcomingBtn: 'قادمة • Upcoming',
		ownerBtn: 'رقم المطور',
		tapMenu: 'اختر قسماً من قائمة الأوامر بالأسفل أو اكتب .menu <القسم>',
		notFound: 'القسم غير موجود، تم عرض القائمة الكاملة.',
		empty: '(فارغ)',
		whatsNew: 'الجديد',
		newDesc: 'إضافات آخر',
		days: 'يوم',
		noNew: '(لا توجد أوامر جديدة حالياً)',
		tips: [
			'💡 نصيحة: اكتب .menu <القسم> للانتقال مباشرة لقسم معين.',
			'💡 نصيحة: 🆕 يعني أمراً مضافاً حديثاً.',
			'💡 نصيحة: 🔥 يعني أمراً شائع الاستعمال.',
			'💡 نصيحة: 🔒 يعني أن الأمر له حد استخدام.',
			'💡 نصيحة: 💎 يعني أن الأمر مخصص للعضوية المميزة.',
			'💡 نصيحة: اكتب .menu new لعرض الجديد.',
			'💡 نصيحة: اكتب .lang ar|fr|en لتغيير اللغة.',
		],
	},
	ar: {
		prefix: 'البادئة', uptime: 'مدة التشغيل', ram: 'الذاكرة', status: 'الحالة',
		commands: 'الأوامر', plugins: 'الإضافات', users: 'المستخدمون', views: 'المشاهدات',
		menuBtn: 'قائمة الأوامر • Menu',
		newBtn: 'الجديد',
		upcomingBtn: 'قادمة • Upcoming',
		ownerBtn: 'رقم المطور',
		tapMenu: 'اختر قسماً من قائمة الأوامر بالأسفل أو اكتب .menu <القسم>',
		notFound: 'القسم غير موجود، تم عرض القائمة الكاملة.',
		empty: '(فارغ)',
		whatsNew: 'الجديد',
		newDesc: 'إضافات آخر',
		days: 'يوم',
		noNew: '(لا توجد أوامر جديدة حالياً)',
		tips: [
			'💡 نصيحة: اكتب .menu <القسم> للانتقال مباشرة لقسم معين.',
			'💡 نصيحة: 🆕 يعني أمراً مضافاً حديثاً.',
			'💡 نصيحة: 🔥 يعني أمراً شائع الاستعمال.',
			'💡 نصيحة: 🔒 يعني أن الأمر له حد استخدام.',
			'💡 نصيحة: 💎 يعني أن الأمر مخصص للعضوية المميزة.',
			'💡 نصيحة: اكتب .menu new لعرض الجديد.',
			'💡 نصيحة: اكتب .lang ar|fr|en لتغيير اللغة.',
		],
	},
	fr: {
		prefix: 'Préfixe', uptime: 'Uptime', ram: 'RAM', status: 'Statut',
		commands: 'Commandes', plugins: 'Plugins', users: 'Utilisateurs', views: 'Vues',
		menuBtn: 'قائمة الأوامر • Menu',
		newBtn: 'الجديد',
		upcomingBtn: 'قادمة • Upcoming',
		ownerBtn: 'رقم المطور',
		tapMenu: 'اختر قسماً من قائمة الأوامر بالأسفل',
		notFound: 'Catégorie introuvable, menu complet affiché.',
		empty: '(vide)',
		whatsNew: 'الجديد',
		newDesc: 'Ajouts des derniers',
		days: 'jours',
		noNew: '(aucune nouveauté pour le moment)',
		tips: [
			'💡 Astuce : tapez .menu <catégorie> pour ouvrir une section.',
			'💡 Astuce : 🆕 commande ajoutée récemment.',
			'💡 Astuce : 🔥 commande populaire.',
			'💡 Astuce : 🔒 limite d’utilisation active.',
			'💡 Astuce : 💎 réservé aux membres premium.',
			'💡 Astuce : tapez .menu new pour voir الجديد.',
			'💡 Astuce : tapez .lang ar|fr|en pour changer la langue.',
		],
	},
}

function t(lang, key) {
	const dict = translations[lang] || translations.ar
	return dict[key] !== undefined ? dict[key] : translations.ar[key]
}

const handler = async (m, { conn, usedPrefix: _p, command, isOwner, args }) => {
	const allTags = {
		main: { title: 'البداية • START', emoji: '◈' },
		infobot: { title: 'معلومات • INFO', emoji: '◇' },
		ai: { title: 'الذكاء • AI', emoji: '✦' },
		tools: { title: 'أدوات • TOOLS', emoji: '⚙' },
		downloader: { title: 'التحميل • DL', emoji: '⇣' },
		editor: { title: 'الميديا • MEDIA', emoji: '❖' },
		sticker: { title: 'الملصقات • STICKER', emoji: '✧' },
		uploader: { title: 'الرفع • UPLOAD', emoji: '⇡' },
		games: { title: 'الألعاب • GAMES', emoji: '◉' },
		group: { title: 'المجموعات • GROUP', emoji: '⬡' },
		owner: { title: 'المطور • OWNER', emoji: '⬢' },
	}

	let teks = (args[0] || '').toLowerCase()
	const showNewOnly = teks === 'new'
	const invalidCategory = teks && !showNewOnly && !Object.keys(allTags).includes(teks)

	if (showNewOnly || !Object.keys(allTags).includes(teks)) teks = 'all'

	const tags = teks === 'all' ? { ...allTags } : { [teks]: allTags[teks] }

	if (!isOwner) delete tags.owner
	if (!m.isGroup) delete tags.group

	try {
		await m.react('📤')

		const now = Date.now()
		global.db.data.users[m.sender] = global.db.data.users[m.sender] || {}
		const user = global.db.data.users[m.sender]
		const lang = ['ar', 'fr', 'en'].includes(user.lang) ? user.lang : 'ar'

		const defaultMenu = {
			before: [
				`╔═══ ✦ ${toFancySerif('BOT NAY')} ✦ ═══╗`,
				`║ ${ucapan()}، %name`,
				`╠══════════════════════╣`,
				`║ 📅 %week · %date`,
				`║ ⌨️ ${t(lang, 'prefix')}: %prefix  |  v%version`,
				`║ ⏱ ${t(lang, 'uptime')}: %uptime`,
				`║ 💾 ${t(lang, 'ram')}: %ram`,
				`║ 📡 ${t(lang, 'status')}: %status`,
				`╠══════════════════════╣`,
				`║ ⚡ ${t(lang, 'commands')}: %totalcmd  •  🧩 ${t(lang, 'plugins')}: %totalplugins`,
				`║ 👥 ${t(lang, 'users')}: %rtotalreg/%totalreg  •  👁 ${t(lang, 'views')}: %views`,
				`╚══════════════════════╝`,
				`%tip`,
				`%readmore`,
			].join('\n'),

			newBefore: [
				`╔═══ 🆕 ${t(lang, 'whatsNew')} ═══╗`,
				`║ ${t(lang, 'newDesc')} ${NEW_DAYS} ${t(lang, 'days')}`,
				`╚════════════════════╝`,
				`%readmore`,
			].join('\n'),

			header: '\n┌─ %emoji *%category* (%count)\n│ `%bar`',
			body: '│ • `%cmd`%flags',
			footer: '└──────────────────────',
			after: `\n\n✨ ${t(lang, 'tapMenu')}`,
		}

		global.db.data.stats = global.db.data.stats || {}
		global.db.data.stats.pluginFirstSeen = global.db.data.stats.pluginFirstSeen || {}
		const firstSeenMap = global.db.data.stats.pluginFirstSeen
		const isFirstBoot = Object.keys(firstSeenMap).length === 0

		const help = Object.entries(global.plugins)
			.filter(([_, p]) => !p.disabled)
			.map(([filename, p]) => {
				if (!(filename in firstSeenMap)) {
					firstSeenMap[filename] = isFirstBoot ? now - (NEW_DAYS + 1) * 86400000 : now
				}
				const isNewBool = now - firstSeenMap[filename] < NEW_DAYS * 86400000
				return {
					help: Array.isArray(p.help) ? p.help : [p.help].filter(Boolean),
					tags: Array.isArray(p.tags) ? p.tags : [p.tags].filter(Boolean),
					prefix: 'customPrefix' in p,
					limit: p.limit ? '🔒' : '',
					premium: p.premium ? '💎' : '',
					owner: p.owner ? '⬢' : '',
					isNew: isNewBool ? '🆕' : '',
					isNewBool,
					popular: p.popular ? '🔥' : '',
				}
			})

		const totalcmd = help.reduce((a, p) => a + p.help.length, 0)
		const totalplugins = help.length
		const totalNew = help.filter(p => p.isNewBool).reduce((a, p) => a + p.help.length, 0)

		const countsByTag = Object.keys(allTags).map(tag =>
			help.filter(p => p.tags.includes(tag)).reduce((a, p) => a + p.help.length, 0)
		)
		const maxCount = Math.max(...countsByTag, 1)

		const rows = [
			...Object.keys(allTags).map(tag => {
				const count = help.filter(p => p.tags.includes(tag)).reduce((a, p) => a + p.help.length, 0)
				return {
					title: `${allTags[tag].emoji} ${allTags[tag].title}`,
					description: `${count} أمر / cmd`,
					id: `${_p + command} ${tag}`,
				}
			}),
			{
				title: `🆕 ${t(lang, 'whatsNew')}`,
				description: `${totalNew} أمر / cmd`,
				id: `${_p + command} new`,
			},
		]

		let text

		if (showNewOnly) {
			const sections = Object.keys(allTags)
				.map(tag => {
					const filtered = help.filter(p => p.tags.includes(tag))
					const list = []
					for (const p of filtered) {
						for (const h of p.help) {
							if (!p.isNewBool) continue
							list.push(p.prefix ? h : `${_p}${h}`)
						}
					}
					list.sort((a, b) => a.localeCompare(b))
					if (!list.length) return ''

					const items = list.map(cmd =>
						defaultMenu.body.replace(/%cmd/g, cmd).replace(/%flags/g, ' 🆕')
					)
					return `${defaultMenu.header
						.replace('%emoji', allTags[tag].emoji)
						.replace('%category', allTags[tag].title)
						.replace('%count', list.length)
						.replace('%bar', '▰'.repeat(10))}\n${items.join('\n')}\n${defaultMenu.footer}`
				})
				.filter(Boolean)

			text = [defaultMenu.newBefore, ...(sections.length ? sections : [`\n${t(lang, 'noNew')}`])].join('\n')
		} else {
			text = [
				defaultMenu.before,
				...Object.keys(tags).map(tag => {
					const filtered = help.filter(p => p.tags.includes(tag))
					const entries = []
					for (const p of filtered) {
						for (const h of p.help) {
							const cmd = p.prefix ? h : `${_p}${h}`
							const flags = [p.isNew, p.popular, p.owner, p.premium, p.limit].filter(Boolean).join(' ')
							entries.push({ cmd, flags: flags ? ` ${flags}` : '' })
						}
					}
					entries.sort((a, b) => a.cmd.localeCompare(b.cmd))

					const items = entries.map(entry =>
						defaultMenu.body.replace(/%cmd/g, entry.cmd).replace(/%flags/g, entry.flags)
					)

					const count = entries.length
					const filled = Math.max(1, Math.round((count / maxCount) * 10))
					const bar = '▰'.repeat(filled) + '▱'.repeat(10 - filled)

					return `${defaultMenu.header
						.replace('%emoji', tags[tag].emoji)
						.replace('%category', tags[tag].title)
						.replace('%count', count)
						.replace('%bar', bar)}\n${items.join('\n') || `│ ${t(lang, 'empty')}`}\n${defaultMenu.footer}`
				}),
				invalidCategory ? `\n⚠️ ${t(lang, 'notFound')}` : '',
				defaultMenu.after,
			]
				.filter(Boolean)
				.join('\n')
		}

		const { registered } = user
		const name = registered ? user.name : await conn.getName(m.sender)
		const uptime = clockString(process.uptime() * 1000)
		const ram = ramUsage()
		const status = await checkStatus()

		const totalreg = Object.keys(global.db.data.users).length
		const rtotalreg = Object.values(global.db.data.users).filter(u => u.registered).length

		global.db.data.stats.menuViews = (global.db.data.stats.menuViews || 0) + 1
		const views = global.db.data.stats.menuViews

		const d = new Date()
		const locale = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-US'
		const week = d.toLocaleDateString(locale, { weekday: 'long' })
		const date = d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })

		const dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000)
		const tipList = t(lang, 'tips')
		const tip = tipList[dayOfYear % tipList.length]

		const replace = {
			'%': '',
			p: _p,
			prefix: _p,
			uptime,
			me: conn.user?.name || global.namebot || 'BOT NAY',
			name,
			week,
			date,
			totalreg,
			rtotalreg,
			totalcmd,
			totalplugins,
			ram,
			status,
			version: global.version || '1.0.0',
			tip,
			views,
			readmore: readMore,
		}

		await conn.sendButton(
			m.chat,
			{
				image: await readFile(new URL('../media/bot-nay-menu.png', import.meta.url)),
				caption: text.replace(new RegExp(`%(${Object.keys(replace).join('|')})`, 'g'), (_, key) => replace[key]),
				footer: `${global.namebot || 'BOT NAY'} • ${new Date().toLocaleTimeString('en-US')}`,
				buttons: [
					{
						name: 'single_select',
						buttonParamsJson: JSON.stringify({
							title: t(lang, 'menuBtn'),
							sections: [{ rows }],
						}),
					},
					{
						name: 'quick_reply',
						buttonParamsJson: JSON.stringify({
							display_text: `🆕 ${t(lang, 'newBtn')}`,
							id: `${_p + command} new`,
						}),
					},
					{
						name: 'quick_reply',
						buttonParamsJson: JSON.stringify({
							display_text: `🚀 ${t(lang, 'upcomingBtn')}`,
							id: `${_p}upcoming`,
						}),
					},
					{
						name: 'quick_reply',
						buttonParamsJson: JSON.stringify({
							display_text: `👑 ${t(lang, 'ownerBtn')}`,
							id: `${_p}owner`,
						}),
					},
				],
			},
			{ quoted: m }
		)

		await m.react('✅')
	} catch (e) {
		console.error(e)
		await m.react('❌')
		m.reply('وقع خطأ أثناء عرض القائمة.')
	}
}

handler.help = ['menu']
handler.tags = ['main']
handler.command = /^(menu|help|\?)$/i

export default handler

const more = String.fromCharCode(8206)
const readMore = more.repeat(4001)

function clockString(ms) {
	const d = Math.floor(ms / 86400000)
	const h = Math.floor(ms / 3600000) % 24
	const m = Math.floor(ms / 60000) % 60
	const s = Math.floor(ms / 1000) % 60
	const parts = [h, m, s].map(v => v.toString().padStart(2, '0')).join(':')
	return d > 0 ? `${d}d ${parts}` : parts
}

function ramUsage() {
	const used = process.memoryUsage().rss
	const total = os.totalmem()
	return `${(used / 1024 / 1024).toFixed(0)}MB / ${(total / 1024 / 1024 / 1024).toFixed(1)}GB`
}

function ucapan() {
	const hour = Number(moment.tz('Africa/Casablanca').format('HH'))
	if (hour < 5) return 'ليلة سعيدة'
	if (hour < 12) return 'صباح الخير'
	if (hour < 18) return 'مساء الخير'
	return 'مساء النور'
}

async function checkStatus() {
	global.db.data.stats = global.db.data.stats || {}
	const cache = global.db.data.stats.statusCache
	if (cache && Date.now() - cache.checkedAt < STATUS_CACHE_MS) {
		return cache.result
	}

	const services = [
		{ name: 'WhatsApp', check: async () => true },
		{ name: 'Database', check: async () => !!(global.db && global.db.data) },
	]

	const results = {}
	for (const s of services) {
		try {
			results[s.name] = (await s.check()) ? '🟢' : '🔴'
		} catch {
			results[s.name] = '🔴'
		}
	}

	const resultText = Object.entries(results).map(([k, v]) => `${v} ${k}`).join(' | ')
	global.db.data.stats.statusCache = { checkedAt: Date.now(), result: resultText }
	return resultText
}
