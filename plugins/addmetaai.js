//~ Ahmad tumbuh kembang
let handler = async (m, { conn, text }) => {
  try {
    const groupJid = m.chat;

    if (!groupJid.endsWith("@g.us")) {
      return m.reply("Command ini hanya untuk grup.");
    }

    const res = await conn.groupParticipantsUpdate(
      groupJid,
      ["212698981459@bot"],
      "add",
    );

    m.reply(
      "Sukses add Meta AI ke grup ✅"
    );
  } catch (e) {
    console.error(e);
    m.reply(String(e?.stack || e));
  }
};

handler.command = /^(addmetaai)$/i;
handler.owner = true 
export default handler;
