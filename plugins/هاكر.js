import { Buffer } from 'buffer'

let handler = async (m, { conn }) => {

const html = `<!DOCTYPE html>
<html lang="ar" dir="ltr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>⚠️ HACKER TERMINAL v3.0</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; -webkit-tap-highlight-color: transparent; }
  body { 
    background: #000; 
    color: #00ff00; 
    font-family: 'Courier New', Courier, monospace; 
    display: flex; 
    justify-content: center; 
    align-items: center; 
    min-height: 100vh; 
    overflow: hidden;
  }

  /* خلفية المطر (Matrix) باستخدام CSS فقط (بدون جافاسكريبت) */
  .matrix-bg {
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    z-index: 1;
    background: repeating-linear-gradient(0deg, rgba(0,255,0,0.15) 0px, rgba(0,255,0,0.15) 1px, transparent 1px, transparent 15px);
    animation: matrixFall 1s linear infinite;
    opacity: 0.4;
    pointer-events: none;
  }

  @keyframes matrixFall {
    0% { background-position: 0 0; }
    100% { background-position: 0 15px; }
  }

  /* نافذة الـ CMD */
  .terminal {
    position: relative;
    z-index: 10;
    width: 95%;
    max-width: 500px;
    background: rgba(0, 0, 0, 0.85);
    border: 2px solid #00ff00;
    border-radius: 10px;
    box-shadow: 0 0 20px #00ff00;
    overflow: hidden;
    padding-bottom: 10px;
  }

  .title-bar {
    background: #003300;
    color: #fff;
    padding: 8px;
    font-size: 12px;
    display: flex;
    justify-content: space-between;
    border-bottom: 1px solid #00ff00;
  }

  .body {
    padding: 15px;
    font-size: 11px;
    line-height: 1.6;
    text-align: left;
    height: 320px;
    overflow: hidden;
    position: relative;
  }

  /* مؤشر الكتابة الوامض (CSS Animation) */
  .cursor {
    display: inline-block;
    width: 8px;
    height: 12px;
    background: #00ff00;
    animation: blink 0.8s infinite;
    vertical-align: middle;
    margin-left: 3px;
  }

  @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }

  /* ألوان الأسطر */
  .cmd { color: #ffffff; opacity: 0; animation: fadeIn 0.1s forwards; }
  .success { color: #00ff00; font-weight: bold; opacity: 0; animation: fadeIn 0.1s forwards; }
  .warning { color: #ffcc00; opacity: 0; animation: fadeIn 0.1s forwards; }
  .error { color: #ff5555; opacity: 0; animation: fadeIn 0.1s forwards; }
  .prompt { color: #ffcc00; font-weight: bold; opacity: 0; animation: fadeIn 0.1s forwards; }

  /* ظهور الأسطر تدريجياً مع تأخير زمني (محاكاة الكتابة الحية) */
  .line1 { animation-delay: 0.5s; }
  .line2 { animation-delay: 1.5s; }
  .line3 { animation-delay: 2.5s; }
  .line4 { animation-delay: 3.5s; }
  .line5 { animation-delay: 4.5s; }
  .line6 { animation-delay: 5.5s; }
  .line7 { animation-delay: 6.5s; }
  .line8 { animation-delay: 7.5s; }
  .line9 { animation-delay: 8.5s; }
  .line10 { animation-delay: 9.5s; }
  .line11 { animation-delay: 10.5s; }
  .line12 { animation-delay: 11.5s; }
  .line13 { animation-delay: 12.5s; }
  .line14 { animation-delay: 13.5s; }
  .line15 { animation-delay: 14.5s; }
  .line16 { animation-delay: 15.5s; }

  @keyframes fadeIn {
    0% { opacity: 0; transform: translateY(5px); }
    100% { opacity: 1; transform: translateY(0); }
  }

  /* تأثير تداخل النصوص (الغلط) لمحاكاة الشاشات الحقيقية */
  .glitch-effect {
    animation: glitch 0.3s infinite;
  }

  @keyframes glitch {
    0%, 100% { text-shadow: 2px 0 #ff00ff, -2px 0 #00ffff; transform: translateX(0); }
    25% { text-shadow: -2px 0 #ff00ff, 2px 0 #00ffff; transform: translateX(1px); }
    50% { text-shadow: 2px 0 #ff00ff, -2px 0 #00ffff; transform: translateX(-1px); }
    75% { text-shadow: -2px 0 #ff00ff, 2px 0 #00ffff; transform: translateX(2px); }
  }

</style>
</head>
<body>

<div class="matrix-bg"></div>

<div class="terminal">
  <div class="title-bar">
    <span>System: HACKER_TERMINAL.exe</span>
    <span>[X]</span>
  </div>
  <div class="body">
    
    <!-- سطر الأوامر الأول (يظهر بعد 0.5 ثانية) -->
    <p class="cmd line1">Initializing hacking tools... <span class="cursor"></span></p>
    <p class="success line2">Accessing Mainframe... <span class="glitch-effect">[OK]</span></p>
    <p class="success line3">Bypassing Firewall... [OK]</p>
    <p class="warning line4">Injecting payload... [WAIT]</p>
    <p class="success line5">Decrypting Hacker Manifesto... [SUCCESS]</p>
    
    <!-- البيان (يظهر تدريجياً) -->
    <p class="prompt line6">&gt; I am a hacker, enter my world...</p>
    <p class="cmd line7">Another one got caught today, it's all over the papers. "Teenager Arrested in Computer Crime Scandal"</p>
    <p class="cmd line8">Damn kids. They're all alike. But did you, in your three-piece psychology, ever take a look behind the eyes of the hacker?</p>
    <p class="prompt line9">&gt; They're all alike...</p>
    <p class="cmd line10">Mine is a world that begins with school... I'm smarter than most of the other kids, this crap they teach us bores me...</p>
    <p class="cmd line11">I made a discovery today. I found a computer. Wait a second, this is cool. It does what I want it to.</p>
    <p class="cmd line12">You build atomic bombs, you wage wars, you murder, cheat, and lie to us, yet we're the criminals.</p>
    <p class="prompt line13">&gt; Yes, I am a criminal.</p>
    <p class="cmd line14">My crime is that of curiosity. My crime is that of judging people by what they say and think, not what they look like.</p>
    <p class="prompt line15">&gt; I am a hacker, and this is my manifesto.</p>
    <p class="success line16">[ACCESS GRANTED] - You may stop this individual, but you can't stop us all... after all, we're all alike.</p>

  </div>
</div>

</body>
</html>`;

const data = Buffer.from(JSON.stringify({
  "response_id": "hacker-manifesto-tool",
  "sections": [
    {
      "view_model": {
        "primitive": {
          "__typename": "GenAIaeacdsnwHtmlPrimitive",
          "payload": html,
          "trusted_sources": ["nixel.dev"]
        },
        "__typename": "GenAISingleLayoutViewModel"
      }
    }
  ]
})).toString('base64')

await conn.relayMessage(
  m.chat,
  {
    senderKeyDistributionMessage: {
      groupId: "120363411834515372@g.us",
      axolotlSenderKeyDistributionMessage: "MwjFpdmVBBANGiB6lEux/Pnhi0j1sT2PewNb+d2iFIIK3egN99JnX95hhSIhBVobwYQxWomLnL5p2iRRMh9ieu2dCUF/kntmSsbUKrw2"
    },
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      botMetadata: {
        messageDisclaimerText: "",
        botResponseId: "hacker-manifesto-response",
        verificationMetadata: {
          proofs: [
            {
              version: 1,
              useCase: 1,
              signature: "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LVZlcmlmaWNhdGlvblNpZ25hdHVyZS5NZXRhZGF0YeN55YRyad2+ZA==",
              certificateChain: [
                "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LUNlcnRpZmljYXRlQ2hhaW4uTWV0YWRhdGEOvtJr968bbpKdZreOTwkk9aPN++XPE60RfuzNLkXXc7LE8BOkJOWRpo2oNXaRJ3uCNJ43HY3A+oetnvHSfcxWqmvvTSrBOI5V1NOD6RMsZ/st1XVPUx83AGps1l5jYBOYzqMNy6un2tToJ2Bt9bXRo29tWLZTu8m7TNY/hISwVpVc5tjSet5U7btPN+dMIx2UvykB1jcbWGsdklheeuz8RXSStNXzeaGvsf1lpZ/ugLE4b2BdmlRNKrY6zLE4qFtRYQoS7axOyQX+4QUyN2m9bfm7urQmn+QRSXJwMO7X5kAJJLbkVGJFt9Pm9VXPwQVrK2aaqiXlpusj+7DfDw00OULmYMmZDTqXM0nUVLxj13z0LhMQoQhhNG8utdUn4uKOFceliTZ/xiP+A54GnX9620641bqw3ctfh9NNXPsTEK8hAUD7FDqUhVntHmoEYYEHq8X1tHHZYP49/f2iezTiE8AUaoZo42/jIWQIKohOGNUib2hEqMkW8NsR8vPihvNuqPc0zKZcl6359YFQdjiiW8kCRD/rsDOr9v1eYLFZKYloFyzFqEgj+jcG/V47elOjShJ5CCPwatXwP6HIloVwtgygFsnOFmCg6Ojoivfoz8Nw1qxFwg5OU2cq/1WbWNELKnaFg4eUWCAIJ/3ZIJsEPkgemZxGhE+hdiNn9dkQYBJs1kx2BxdIkJmQ9vJSKkrMz6lTxZM3IJ9mhmKS6zYdU1ppeAao0/ayte997DQParb/AHLN79g0iW1ad0z8ir5jAl0q3a+UZPTSa4YiSqC2PZ/gfxG5wvL2mKmeKowG0RXjmEp5iNxrni+T/HRLZOoH7y0DQ24nMCPg",
                "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LUNlcnRpZmljYXRlQ2hhaW4uTWV0YWRhdGHsL0Ccm0ELINFZ2IaBhKaeWnVuh0o6nZLCioCn9xpSADzwIS5VCWO+1eVXT2atJOyf7FYlpB0/JA3Us+aQtekuIkHu/zBXijORZ4ClF4+sF3cSTNg6gY/+6iwLK/zs3bMg+GeJrcI65vXfs95Shxlb2Rd5GRT2/2yBmR6Zkf5QwMJuptUHWtM26WY7/xlkEKGFYDZVqOSylusiOzSALa815zC6dCiHoJNLBEKMlaZZQOk57/+OYoU5zzTaEgLhyvNFHSyAlyLQ3SGFtVHAaJZHSmmSPyJowCOB+92Gkk6SWVMsk6FbU8QJWFtlhzV/W/gZ7WzUlS/AKgN0th9/cq20ToFkW7X9c+rtYavufmuieqFhXgaMD8AGsoN9QC/HzNC9D1nydPfFYEUr9BHVy2nF5gM58Y59r2rT8p5LPARIkUp8g+5DLhyW0tdZFZ1305o4AHCayZnp5rjcU2Xi/c1Qf/djBGakmijlMs4aMzKJYD0c4Q8jdI7sNyd876K2wRD+L6KeD2QB3PtCS4P7BWAl5gh5CJ6ZBrwcaKXZqcSjEwm52MqVCgYZdapAaNYUy/QndttjLOG0wxxwuX1hIhMjPnIKZR1kwnqD5EqlHpilrnojRZvjVGN4zEKmilS8rNstt4HHs/D849W+Q6LRVWiWMs0cT2IugrX+Skxd8En7Gq52UEmuVBrSTpN+UpIu20NsVb9lsvuYh3XO441606tOEY2eKcZJdTtqrOTNqbbTk0zVn1yhbOCvmfctBNDhTwaC5QMi0P9wjU5XI9SBtkdQLizc5oqpoiHeqgb8+aJHVLcbgIJ/KLZKtRWFDfzRNM02Csx4etUUapVd2NA/L0oMs/O5T9sVj9FBJ7q99GWr3PVmxJb36mHZLXC4k1gGN9swE0LtzYsUdT5tUo9ri/hS3W/SM+F1p4Kh4QIgRcG3ciIHGN44bnDh3HDCz0fDnzKYw0bclMxZPctEyJ5gEOPF6OAkjD9dEaRGq/tEPf1k9Aub+v2dEjnfrYWAm4E5Zfhs2Xh0CT0k+SzhgKd0K/46ChJ20G5+blwpIvahvTVS68+aVIX6CwXs4tcVx6FnmVsMOOkIasfaqQLZYbNBkuLoZnQAq4j8yRekrQ=="
              ]
            }
          ]
        }
      }
    },
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages: [
            {
              messageType: 2,
              messageText: "⚠️ اختراق النظام... جاري تشغيل بيان الهاكر!"
            }
          ],
          unifiedResponse: { data },
          contextInfo: {
            isForwarded: true,
            forwardedAiBotMessageInfo: {
              botJid: "867051314767696@bot"
            },
            forwardOrigin: 4
          }
        }
      }
    }
  },
  {}
)

}

handler.help = ['هاكر', 'hacker', 'بيان']
handler.tags = ['أدوات']
handler.command = /^(هاكر|hacker|بيان|manifesto)$/i

export default handler