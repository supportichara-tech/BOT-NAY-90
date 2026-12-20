import { readFile } from 'node:fs/promises'

let handler = async (m, {conn, text, config}) => {
    if (!text) return m.reply('where is the text ?');

    const channelInviteId = global.channelInviteId;
    const metadata = !config?.cenel?.id && channelInviteId
        ? await conn.newsletterMetadata('invite', channelInviteId).catch(() => null)
        : null;
    const channelId = config?.cenel?.id || metadata?.id;
    if (!channelId) return m.reply('رابط القناة ما متسجلش فالإعدادات.');
    const channelName = config?.cenel?.name || global.namebot || 'BOT NAY';
    const thumbnail = await readFile(new URL('../media/bot-nay-menu.png', import.meta.url));

    await conn.sendMessage(channelId, {
        text: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 9999, 
            isForwarded: true, 
            forwardedNewsletterMessageInfo: {
                newsletterJid: channelId,
                serverMessageId: 20,
                newsletterName: channelName
            },
            externalAdReply: {
                title: global.author || 'aymane',
                body: 'رسالة من BOT NAY',
                thumbnail,
                sourceUrl: global.source || '',
                mediaType: 1
            }
        }
    });

    m.reply('send successfully 😁');
}

handler.help = handler.command = ['send-to-channel'];
handler.tags = ['owner'];
handler.owner = true
export default handler;
