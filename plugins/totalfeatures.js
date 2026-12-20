import { readFile } from 'node:fs/promises'

let handler = async (m) => {
	let total = Object.values(global.plugins).filter((v) => v.help && v.tags).length;
const image = await readFile(new URL('../media/bot-nay-menu.png', import.meta.url));
conn.adReply(m.chat, `BOT NAY · عدد الخصائص: ${total}`, image, m, { title: 'BOT NAY' });
};

handler.help = ['totalfeatures'];
handler.tags = ['infobot'];
handler.command = ['totalfeatures','feature'];

export default handler;