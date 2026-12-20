function handler(m, { conn }) {
	const data = global.owner.filter(([id, isCreator]) => id && isCreator);
const links = [
  global.instagramUrl ? `Instagram: ${global.instagramUrl}` : '',
  global.source ? `WhatsApp: ${global.source}` : '',
].filter(Boolean).join('\n');
conn.reply(m.chat, `✦ *BOT NAY*\nالمطور: *${global.author || 'aymane'}*${links ? `\n${links}` : ''}`, m);
return conn.sendContact(
		m.chat,
		data.map(([id, name]) => [id, name]),
		m
	);
}
handler.help = ['owner'];
handler.tags = ['infobot'];
handler.command = ['owner', 'creator'];
export default handler;
