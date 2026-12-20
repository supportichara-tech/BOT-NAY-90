// APK Downloader Plugin using NexOracle API

import axios from 'axios';

let handler = async (m, { conn, args }) => {
  const appName = args.join(" ");
  if (!appName) {
    return m.reply('المرجو كتابة اسم التطبيق. مثال: \n.apkdownload whatsapp');
  }

  // رسالة انتظار
  const apiKey = process.env.APK_DOWNLOAD_API_KEY || '';
  if (!apiKey) return m.reply('ميزة تحميل APK كتحتاج APK_DOWNLOAD_API_KEY ديالك.');
  await m.reply("⏳ كنقلبو على التطبيق...");

  try {
    const apiUrl = `https://api.nexoracle.com/downloader/apk`;
    const params = {
      apikey: apiKey,
      q: appName
    };

    const response = await axios.get(apiUrl, { params });

    if (!response.data || response.data.status !== 200 || !response.data.result) {
      return m.reply('❌ لم يتم العثور على التطبيق. حاول مرة أخرى.');
    }

    const { name, lastup, package: pkg, size, icon, dllink } = response.data.result;

    // إرسال صورة التطبيق مع رسالة
    await conn.sendMessage(m.chat, {
      image: { url: icon },
      caption: `📦 *جاري تحميل ${name}...*`
    }, { quoted: m });

    const apkRes = await axios.get(dllink, { responseType: 'arraybuffer' });
    const apkBuffer = Buffer.from(apkRes.data, 'binary');

    const caption = `📦 *معلومات التطبيق:*\n\n` +
                    `🔖 *الاسم:* ${name}\n` +
                    `📅 *آخر تحديث:* ${lastup}\n` +
                    `📦 *الحزمة:* ${pkg}\n` +
                    `📏 *الحجم:* ${size}\n\n` +
                    `> 📥 تم التحميل بواسطة BOT NAY`;

    await conn.sendMessage(m.chat, {
      document: apkBuffer,
      mimetype: 'application/vnd.android.package-archive',
      fileName: `${name}.apk`,
      caption
    }, { quoted: m });

    await m.reply("✅ تم إرسال التطبيق بنجاح");

  } catch (error) {
    console.error('خطأ أثناء تحميل التطبيق:', error);
    await m.reply('❌ حصل خطأ أثناء تحميل التطبيق.');
  }
};

handler.help = ['apkdownload'];
handler.tags = ['downloader'];
handler.command = ['apkdownload'];
handler.limit = false;
export default handler;
