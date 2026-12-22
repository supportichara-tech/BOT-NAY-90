// plugins/news_morocco.js — .خبر_المغرب (نشرة إخبارية شاملة لجميع جهات المملكة المغربية)
// ============================================================================================

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

// ---------------- المسارات والهوية ----------------
const PROJECT_DIR = process.cwd()
const MEDIA_DIR = path.join(PROJECT_DIR, 'media')
const CACHE_DIR = path.join(MEDIA_DIR, 'cache')
const SLIDES_DIR = path.join(MEDIA_DIR, 'slides')
const HISTORY_PATH = path.join(MEDIA_DIR, 'news_history.json')

const BOT_LOGO_PATH = path.join(MEDIA_DIR, 'bot_nay_logo.png')
const DEV_LOGO_PATH = path.join(MEDIA_DIR, 'aymane_logo.png')
const BG_IMAGE_PATH = path.join(MEDIA_DIR, 'news_bg.jpg')
const FONT_PATH = path.join(MEDIA_DIR, 'fonts', 'DejaVuSans-Bold.ttf')

const BOT_NAME = 'BOT NAY'
const DEV_NAME = 'المطور Aymane'
const DEV_INSTA = '@aymane_dahiri90.k'

// ---------------- إعدادات Gemini ----------------
const FALLBACK_KEY = process.env.GEMINI_FALLBACK_KEY || ''
const GEN_HOST = 'https://generativelanguage.googleapis.com/v1beta/models'
const VERTEX_HOST = 'https://aiplatform.googleapis.com/v1/publishers/google/models'

const TEXT_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash']
const TTS_MODELS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts']
const GEMINI_VOICES = ['Charon', 'Puck', 'Aoede', 'Kore', 'Fenrir']

// ---------------- حدود المدة ----------------
const MIN_SEC = 20
const MAX_SEC = 540 // 9 دقائق
const MAX_HISTORY_ITEMS = 180

// ---------------- جهات ومدن المملكة المغربية (12 جهة) ----------------
const MOROCCO_REGIONS = [
    { region: 'الشرق', cities: ['الناظور', 'حاسي بركان', 'بركان', 'وجدة'], accent: '#0ea5e9' },
    { region: 'طنجة تطوان الحسيمة', cities: ['طنجة', 'تطوان', 'الحسيمة', 'شفشاون'], accent: '#38bdf8' },
    { region: 'الرباط سلا القنيطرة', cities: ['الرباط', 'سلا', 'القنيطرة', 'الخميسات'], accent: '#f59e0b' },
    { region: 'الدار البيضاء سطات', cities: ['الدار البيضاء', 'الجديدة', 'سطات', 'المحمدية'], accent: '#ef4444' },
    { region: 'فاس مكناس', cities: ['فاس', 'مكناس', 'تازة', 'إفران'], accent: '#22c55e' },
    { region: 'مراكش آسفي', cities: ['مراكش', 'آسفي', 'الصويرة', 'قلعة السراغنة'], accent: '#f97316' },
    { region: 'بني ملال خنيفرة', cities: ['بني ملال', 'خنيفرة', 'أزيلال', 'خريبكة'], accent: '#14b8a6' },
    { region: 'سوس ماسة', cities: ['أكادير', 'إنزكان', 'تارودانت', 'تيزنيت'], accent: '#eab308' },
    { region: 'درعة تافيلالت', cities: ['الرشيدية', 'ورزازات', 'زاكورة', 'ميدلت'], accent: '#a855f7' },
    { region: 'كلميم واد نون', cities: ['كلميم', 'طانطان', 'سيدي إفني', 'أسا'], accent: '#06b6d4' },
    { region: 'العيون الساقية الحمراء', cities: ['العيون', 'بوجدور', 'طرفاية', 'السمارة'], accent: '#ec4899' },
    { region: 'الداخلة وادي الذهب', cities: ['الداخلة', 'أوسرد'], accent: '#6366f1' }
]

// ---------------- مصادر RSS للبحث الحي ----------------
const RSS_FEEDS = [
    { region: 'المغرب', url: 'https://www.hespress.com/feed' },
    { region: 'المغرب', url: 'https://www.mapnews.ma/ar/rss.xml' },
    { region: 'المغرب', url: 'https://feeds.bbci.co.uk/arabic/rss.xml' },
    { region: 'العالم', url: 'https://www.aljazeera.net/aljazeerarxml/rss.xml' }
]

let isGeneratingNews = false

// ---------------- دوال مساعدة ----------------
async function fileExists(p) {
    try { await fs.access(p); return true } catch { return false }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}

function escapeDrawtext(s) {
    return String(s || '')
        .replace(/\\/g, '\\\\')
        .replace(/:/g, '\\:')
        .replace(/'/g, "\\'")
        .replace(/\[/g, '\\[')
        .replace(/\]/g, '\\]')
}

function normalizeText(s = '') {
    return String(s)
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim()
}

function getTodayInfo() {
    const now = new Date()
    const fullDate = now.toLocaleDateString('ar-MA', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'Africa/Casablanca'
    })
    const shortKey = now.toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' })
    return { now, fullDate, shortKey }
}

function getKeys() {
    const raw = [
        process.env.GEMINI_API_KEYS || '',
        process.env.GEMINI_API_KEY || '',
        global.db?.data?.settings?.makeVideo?.key || '',
        FALLBACK_KEY
    ]
        .join(',')
        .split(/[\s,]+/)
        .map(k => k.trim())
        .filter(Boolean)

    return [...new Set(raw)]
}

function parseDurationSec(input = '') {
    const raw = String(input || '').trim().toLowerCase()
    if (!raw) return null

    const secMatch = raw.match(/(\d+)\s*(s|sec|secs|ث|ثانية|ثواني)/)
    if (secMatch) return clampSec(Number(secMatch[1]))

    const minMatch = raw.match(/(\d+)\s*(m|min|mins|د|دقيقة|دقائق)/)
    if (minMatch) return clampSec(Number(minMatch[1]) * 60)

    const numMatch = raw.match(/\b(\d+)\b/)
    if (numMatch) {
        const n = Number(numMatch[1])
        return clampSec(n <= 9 ? n * 60 : n)
    }
    return null
}

function clampSec(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return null
    return Math.max(MIN_SEC, Math.min(MAX_SEC, Math.round(sec)))
}

function formatDuration(sec) {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return m > 0 ? `${m} دقيقة و ${s} ثانية` : `${s} ثانية`
}

// ---------------- سجل منع تكرار الأخبار ----------------
async function loadNewsHistory() {
    try {
        const raw = await fs.readFile(HISTORY_PATH, 'utf8')
        const parsed = JSON.parse(raw)
        return Array.isArray(parsed) ? parsed : []
    } catch {
        return []
    }
}

async function saveNewsHistory(items) {
    await fs.mkdir(MEDIA_DIR, { recursive: true })
    const trimmed = items.slice(-MAX_HISTORY_ITEMS)
    await fs.writeFile(HISTORY_PATH, JSON.stringify(trimmed, null, 2), 'utf8')
}

function hashHeadline(title = '') {
    return crypto.createHash('sha1').update(normalizeText(title).toLowerCase()).digest('hex').slice(0, 16)
}

function detectRegionFromText(text = '') {
    const t = String(text)
    for (const r of MOROCCO_REGIONS) {
        if (t.includes(r.region) || r.cities.some(c => t.includes(c))) {
            return r
        }
    }
    return null
}

// ---------------- 1. البحث الحي عن الأخبار (RSS + Gemini Search) ----------------
async function fetchLiveRssNews(historySet) {
    const collected = []

    for (const feed of RSS_FEEDS) {
        try {
            const res = await fetch(feed.url, {
                headers: { 'User-Agent': 'BOT-NAY-News/3.0' },
                signal: AbortSignal.timeout(12000)
            })
            if (!res.ok) continue
            const xml = await res.text()
            const itemMatches = [...xml.matchAll(/<item[\s\S]*?<\/item>/gi)].slice(0, 22)

            for (const match of itemMatches) {
                const block = match[0]
                const title = normalizeText(block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '')
                const desc = normalizeText(block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || '')
                const img =
                    block.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] ||
                    block.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
                    block.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ||
                    ''

                if (!title || title.length < 12) continue
                const id = hashHeadline(title)
                if (historySet.has(id)) continue

                const matchedRegion = detectRegionFromText(`${title} ${desc}`)
                collected.push({
                    id,
                    region: matchedRegion?.region || feed.region,
                    cities: matchedRegion?.cities || [],
                    title,
                    summary: desc.slice(0, 240),
                    imageUrl: /^https?:\/\//i.test(img) ? img : ''
                })
            }
        } catch (e) {
            console.warn(`[news_morocco] RSS failed (${feed.url}):`, e?.message || e)
        }
    }

    for (let i = collected.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[collected[i], collected[j]] = [collected[j], collected[i]]
    }

    return collected.slice(0, 12)
}

async function geminiGenerateContent(model, body, timeoutMs = 60000) {
    const keys = getKeys()
    const errors = []

    for (const key of keys) {
        const hosts = key.startsWith('AQ.') ? [VERTEX_HOST, GEN_HOST] : [GEN_HOST, VERTEX_HOST]
        for (const host of hosts) {
            try {
                const url = `${host}/${model}:generateContent?key=${encodeURIComponent(key)}`
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                    signal: AbortSignal.timeout(timeoutMs)
                })
                if (res.ok) return await res.json()
                const txt = await res.text().catch(() => '')
                errors.push(`${host.includes('aiplatform') ? 'VX' : 'GN'} ${res.status}: ${txt.slice(0, 90)}`)
            } catch (e) {
                errors.push(`${host.includes('aiplatform') ? 'VX' : 'GN'}: ${e?.message || 'err'}`)
            }
        }
    }
    throw new Error(errors.slice(-2).join(' | '))
}

async function buildFreshNewsSlides({ customTopic, durationSec, todayInfo, history }) {
    const historySet = new Set(history.map(h => h.id))
    const liveItems = await fetchLiveRssNews(historySet)

    // نضمن تغطية جميع الجهات الـ 12 في الفيديوهات الطويلة، أو 6 فقرات شاملة على الأقل
    const targetSlidesCount = durationSec <= 60 ? 6 : durationSec <= 180 ? 8 : 12
    const colors = [
        '#071324', '#0b1e36', '#0f2942', '#13315c',
        '#1b3b5a', '#1d3557', '#232946', '#1a2639',
        '#16213e', '#0f3460', '#1f2937', '#111827'
    ]

    const allRegionsList = MOROCCO_REGIONS.map(r => `${r.region} (${r.cities.join('، ')})`).join(' | ')
    const rssSummary = liveItems.map((it, idx) => `${idx + 1}. [${it.region}] ${it.title} — ${it.summary}`).join('\n')

    const prompt = `
أنت مقدم نشرة أخبار مغربية شاملة ومتجددة باسم "${BOT_NAME}".
اليوم والتاريخ الإجباري: ${todayInfo.fullDate}.
الموضوع الإضافي: ${customTopic || 'نشرة وطنية شاملة تغطي جميع أنحاء المملكة المغربية'}.

شرط إلزامي: يجب أن تغطي النشرة جميع جهات ومدن المملكة المغربية الـ 12 دون استثناء:
${allRegionsList}

عناوين حية لتجنب التكرار:
${rssSummary || 'لا توجد عناوين RSS متاحة حالياً، قدم متابعة متجددة ومختلفة.'}

أخرج JSON فقط (بدون Markdown) على شكل مصفوفة فيها ${targetSlidesCount} عناصر:
[{"region":"اسم الجهة","title":"عنوان قصير","text":"فقرة إخبارية بالدارجة المغربية تذكر اليوم والتاريخ والمدن التابعة للجهة بدون إيموجي"}]
`.trim()

    let slides = []

    for (const model of TEXT_MODELS) {
        try {
            const json = await geminiGenerateContent(model, {
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                tools: [{ googleSearch: {} }]
            }, 45000)
            const rawText = json?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
            const cleaned = rawText.replace(/```json|```/gi, '').trim()
            const start = cleaned.indexOf('[')
            const end = cleaned.lastIndexOf(']')
            if (start !== -1 && end !== -1) {
                const parsed = JSON.parse(cleaned.slice(start, end + 1))
                if (Array.isArray(parsed) && parsed.length >= 4) {
                    slides = parsed.slice(0, targetSlidesCount).map((item, idx) => {
                        const regObj = MOROCCO_REGIONS[idx % MOROCCO_REGIONS.length]
                        return {
                            region: normalizeText(item.region || regObj.region),
                            title: normalizeText(item.title || `${regObj.region} - ${regObj.cities[0]}`),
                            text: normalizeText(item.text || ''),
                            color: colors[idx % colors.length],
                            accent: regObj.accent,
                            imageUrl: liveItems[idx]?.imageUrl || ''
                        }
                    })
                    break
                }
            }
        } catch (e) {
            console.warn(`[news_morocco] Gemini news ${model} skipped:`, e?.message || e)
        }
    }

    // Fallback يغطي جميع الجهات الـ 12 + يدمج أخبار RSS الحية
    if (!slides.length) {
        const shuffledRegions = [...MOROCCO_REGIONS].sort(() => Math.random() - 0.5)
        const baseSlides = shuffledRegions.map((reg, idx) => {
            const rssMatch = liveItems.find(it => it.region === reg.region) || liveItems[idx]
            const citiesLabel = reg.cities.join('، ')
            const headline = rssMatch
                ? `${reg.region}: ${rssMatch.title.slice(0, 52)}`
                : `${reg.region} (${citiesLabel})`
            const bodyText = rssMatch
                ? `في نشرة ${todayInfo.fullDate} بجهة ${reg.region} (${citiesLabel}): ${rssMatch.title}. ${rssMatch.summary}`
                : `في متابعة يوم ${todayInfo.fullDate} بجهة ${reg.region} التي تضم ${citiesLabel}، تتواصل الأنشطة الاقتصادية والخدمات العمومية والتنقل الجهوي.`

            return {
                region: reg.region,
                title: headline,
                text: bodyText,
                color: colors[idx % colors.length],
                accent: reg.accent,
                imageUrl: rssMatch?.imageUrl || ''
            }
        })

        if (targetSlidesCount < baseSlides.length) {
            // دمج الجهات في شرائح متوازنة باش حتى النشرة القصيرة تذكر كل أنحاء المغرب
            const grouped = []
            const step = Math.ceil(baseSlides.length / targetSlidesCount)
            for (let i = 0; i < baseSlides.length; i += step) {
                const slice = baseSlides.slice(i, i + step)
                grouped.push({
                    region: slice.map(x => x.region).join(' • '),
                    title: `المغرب: ${slice.map(x => x.region).join(' - ')}`.slice(0, 72),
                    text: slice.map(x => x.text).join(' '),
                    color: colors[grouped.length % colors.length],
                    accent: slice[0].accent,
                    imageUrl: slice.find(x => x.imageUrl)?.imageUrl || ''
                })
            }
            slides = grouped.slice(0, targetSlidesCount)
        } else {
            slides = baseSlides.slice(0, targetSlidesCount)
        }
    }

    // ضمان ذكر جميع الجهات الـ 12 في النص الكامل حتى لو كانت المدة قصيرة
    const combinedText = slides.map(s => s.text).join(' ')
    const missingRegions = MOROCCO_REGIONS.filter(r => !combinedText.includes(r.region))
    if (missingRegions.length && slides.length > 0) {
        const extraNote = ` كما تشمل التغطية في ${todayInfo.fullDate} باقي جهات المملكة: ${missingRegions.map(r => `${r.region} (${r.cities[0]})`).join('، ')}.`
        slides[slides.length - 1].text += extraNote
    }

    const newEntries = slides.map(s => ({
        id: hashHeadline(`${s.region}:${s.title}`),
        title: s.title,
        date: todayInfo.shortKey
    }))
    await saveNewsHistory([...history, ...newEntries])

    return slides
}

// ---------------- 2. تحضير التصاور للشرائح ----------------
async function downloadImageSafe(url, outPath) {
    try {
        const res = await fetch(url, {
            headers: { 'User-Agent': 'BOT-NAY-Media/3.0' },
            signal: AbortSignal.timeout(10000)
        })
        if (!res.ok) return false
        const buf = Buffer.from(await res.arrayBuffer())
        if (buf.length < 4096) return false
        await fs.writeFile(outPath, buf)
        return true
    } catch {
        return false
    }
}

async function prepareSlideImages(dir, slides) {
    const localSlides = []
    if (await fileExists(SLIDES_DIR)) {
        const files = (await fs.readdir(SLIDES_DIR)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort()
        for (const f of files) localSlides.push(path.join(SLIDES_DIR, f))
    }

    const resolved = []
    for (let i = 0; i < slides.length; i++) {
        const s = slides[i]
        if (localSlides.length) {
            resolved.push({ type: 'image', path: localSlides[i % localSlides.length] })
            continue
        }
        if (s.imageUrl) {
            const dlPath = path.join(dir, `slide_img_${i}.jpg`)
            if (await downloadImageSafe(s.imageUrl, dlPath)) {
                resolved.push({ type: 'image', path: dlPath })
                continue
            }
        }
        if (await fileExists(BG_IMAGE_PATH)) {
            resolved.push({ type: 'image', path: BG_IMAGE_PATH })
            continue
        }
        resolved.push({ type: 'color', color: s.color })
    }
    return resolved
}

// ---------------- 3. توليد الصوت (Gemini TTS مع Fallback لمحلي) ----------------
function splitTextForTts(text, maxChars = 240) {
    const parts = String(text).split(/(?<=[.،؛!\n؟])\s+/).map(s => s.trim()).filter(Boolean)
    const chunks = []
    let cur = ''
    for (const p of parts) {
        if ((cur + ' ' + p).length > maxChars && cur) {
            chunks.push(cur.trim())
            cur = p
        } else {
            cur = cur ? `${cur} ${p}` : p
        }
    }
    if (cur.trim()) chunks.push(cur.trim())
    return chunks
}

async function callGeminiTts(model, voice, text) {
    const body = {
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
        }
    }
    const json = await geminiGenerateContent(model, body, 55000)
    const part = json?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data)
    if (!part) throw new Error('No inlineData audio')
    const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1] || 24000)
    return { pcm: Buffer.from(part.inlineData.data, 'base64'), rate }
}

async function findLocalAudio() {
    for (const name of ['news_audio.mp3', 'news_audio.ogg', 'news_audio.wav']) {
        const p = path.join(MEDIA_DIR, name)
        if (await fileExists(p)) return p
    }
    return null
}

async function generateAudioForDuration(dir, slides, durationSec) {
    const script = slides.map(s => s.text).join(' ')
    const chunks = splitTextForTts(script, 220).slice(0, 10)
    const pcmList = []
    let sampleRate = 24000
    let usedLabel = ''

    for (const chunk of chunks) {
        let ok = null
        for (const model of TTS_MODELS) {
            for (const voice of GEMINI_VOICES) {
                try {
                    ok = await callGeminiTts(model, voice, chunk)
                    usedLabel = `Gemini TTS (${model}/${voice})`
                    break
                } catch {
                    await sleep(400)
                }
            }
            if (ok) break
        }
        if (!ok) break
        sampleRate = ok.rate
        pcmList.push(ok.pcm)
    }

    const finalWav = path.join(dir, 'news_audio.wav')
    if (pcmList.length > 0) {
        const pcmPath = path.join(dir, 'tts.pcm')
        const rawWav = path.join(dir, 'tts_raw.wav')
        await fs.writeFile(pcmPath, Buffer.concat(pcmList))
        await run('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', String(sampleRate), '-ac', '1', '-i', pcmPath, '-ar', '44100', rawWav], { timeout: 120000 })
        await run('ffmpeg', ['-y', '-v', 'error', '-stream_loop', '-1', '-i', rawWav, '-t', String(durationSec), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '1', finalWav], { timeout: 120000 })
        return { wavPath: finalWav, mode: usedLabel }
    }

    // احتياطي مجاني بلا مفتاح: Google Translate TTS (عربي فصيح)
    try {
        const small = splitTextForTts(script, 170).slice(0, 14)
        const mp3s = []
        for (let i = 0; i < small.length; i++) {
            const url = 'https://translate.google.com/translate_tts?ie=UTF8&client=tw-ob&tl=ar&q=' + encodeURIComponent(small[i])
            const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
            if (!r.ok) throw new Error('tts http ' + r.status)
            const f = path.join(dir, `gt_${i}.mp3`)
            await fs.writeFile(f, Buffer.from(await r.arrayBuffer()))
            mp3s.push(f)
        }
        if (mp3s.length) {
            const list = path.join(dir, 'gt_list.txt')
            await fs.writeFile(list, mp3s.map(f => `file '${f}'`).join('\n'))
            const joined = path.join(dir, 'gt_all.mp3')
            await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joined], { timeout: 120000 })
            await run('ffmpeg', ['-y', '-v', 'error', '-stream_loop', '-1', '-i', joined, '-t', String(durationSec), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '1', finalWav], { timeout: 120000 })
            return { wavPath: finalWav, mode: 'Google TTS (احتياطي)' }
        }
    } catch (e) {
        console.error('[news] fallback tts failed:', e?.message || e)
    }

    const localAudio = await findLocalAudio()
    if (localAudio) {
        await run('ffmpeg', ['-y', '-v', 'error', '-stream_loop', '-1', '-i', localAudio, '-t', String(durationSec), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '1', finalWav], { timeout: 120000 })
        return { wavPath: finalWav, mode: `محلي (${path.basename(localAudio)})` }
    }

    await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(durationSec), finalWav], { timeout: 120000 })
    return { wavPath: finalWav, mode: 'صامت (كوتا TTS منتهية)' }
}

// ---------------- 4. ترجمة ASS (RTL لتحت) ----------------
function formatAssTime(sec) {
    const h = Math.floor(sec / 3600)
    const m = Math.floor((sec % 3600) / 60)
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec % 1) * 100)
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function buildAssSubtitles(slides, durationSec) {
    const perSlide = durationSec / slides.length
    const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: NewsSub,DejaVu Sans,32,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,2,2,40,40,56,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`
    const rows = slides.map((s, i) => {
        const start = i * perSlide
        const end = (i + 1) * perSlide
        const txt = String(s.text || '').slice(0, 190).replace(/[{}]/g, '')
        return `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},NewsSub,,0,0,0,,\u202B${txt}\u202C`
    })
    return header + rows.join('\n')
}

// ---------------- 5. مونتاج الفيديو مع الكاش + اللوغوات + شريط متحرك ----------------
async function buildBaseVideoCached(dir, slides, visualSlides, durationSec, todayKey) {
    await fs.mkdir(CACHE_DIR, { recursive: true })
    const sig = crypto
        .createHash('md5')
        .update(JSON.stringify({ todayKey, durationSec, titles: slides.map(s => s.title), visualSlides }))
        .digest('hex')
        .slice(0, 12)
    const cachedPath = path.join(CACHE_DIR, `news_ma_${todayKey}_${durationSec}s_${sig}.mp4`)
    if (await fileExists(cachedPath)) return { videoPath: cachedPath, fromCache: true }

    const hasFont = await fileExists(FONT_PATH)
    const fontOpt = hasFont ? `:fontfile='${escapeDrawtext(FONT_PATH)}'` : ''
    const perSlide = durationSec / slides.length
    const parts = []

    for (let i = 0; i < slides.length; i++) {
        const s = slides[i]
        const v = visualSlides[i]
        const partOut = path.join(dir, `part_${i}.mp4`)
        const input = v.type === 'image'
            ? ['-loop', '1', '-i', v.path]
            : ['-f', 'lavfi', '-i', `color=c=${v.color}:s=1280x720:r=5:d=${perSlide.toFixed(2)}`]

        const zoomExpr = i % 2 === 0
            ? `scale=1360:765,crop=w=1280:h=720:x='(iw-ow)*t/${Math.max(1, perSlide)}':y='(ih-oh)/2'`
            : `scale=1360:765,crop=w=1280:h=720:x='(iw-ow)*(1-t/${Math.max(1, perSlide)})':y='(ih-oh)/2'`

        const vf =
            (v.type === 'image' ? `${zoomExpr},` : `scale=1280:720,`) +
            `drawbox=x=0:y=0:w=1280:h=96:color=#050d1a@0.90:t=fill,` +
            `drawbox=x=0:y=96:w=1280:h=6:color=${s.accent}@0.95:t=fill,` +
            `drawbox=x=0:y=538:w=1280:h=182:color=#050d1a@0.86:t=fill,` +
            `drawtext=text='${escapeDrawtext(s.region)}'${fontOpt}:fontcolor=${s.accent}:fontsize=24:x=40:y=142:box=1:boxcolor=#050d1a@0.85:boxborderw=8,` +
            `drawtext=text='${escapeDrawtext(s.title)}'${fontOpt}:fontcolor=white:fontsize=30:x=(w-text_w)/2:y=200:box=1:boxcolor=#000000@0.65:boxborderw=12`

        await run('ffmpeg', ['-y', '-v', 'error', ...input, '-vf', vf, '-t', String(perSlide), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', partOut], { timeout: 240000 })
        parts.push(partOut)
    }

    const listFile = path.join(dir, 'concat.txt')
    await fs.writeFile(listFile, parts.map(p => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'))
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-c:v', 'copy', '-movflags', '+faststart', cachedPath], { timeout: 180000 })

    return { videoPath: cachedPath, fromCache: false }
}

async function muxFinalVideo(dir, baseVideoPath, wavPath, assPath, durationSec, todayInfo, slides) {
    const hasBotLogo = await fileExists(BOT_LOGO_PATH)
    const hasDevLogo = await fileExists(DEV_LOGO_PATH)
    const hasFont = await fileExists(FONT_PATH)
    const fontOpt = hasFont ? `:fontfile='${escapeDrawtext(FONT_PATH)}'` : ''

    const inputs = ['-i', baseVideoPath, '-i', wavPath]
    const filters = ['[0:v]copy[v0]']
    let lastV = 'v0'
    let nextIdx = 2

    const topBarText = escapeDrawtext(`${BOT_NAME} | المغرب من طنجة للكويرة | ${todayInfo.fullDate}`)
    const tickerText = escapeDrawtext(slides.map(s => `• ${s.region}: ${s.title}`).join('   ') + `   • ${DEV_INSTA}`)

    filters.push(
        `[${lastV}]drawtext=text='${topBarText}'${fontOpt}:fontcolor=white:fontsize=20:x=22:y=36,` +
        `drawbox=x=0:y=676:w=1280:h=44:color=#991b1b@0.92:t=fill,` +
        `drawtext=text='${tickerText}'${fontOpt}:fontcolor=white:fontsize=20:x=w-mod(t*95\\,w+tw):y=688[v1]`
    )
    lastV = 'v1'

    if (hasBotLogo) {
        inputs.push('-i', BOT_LOGO_PATH)
        const idx = nextIdx++
        filters.push(`[${idx}:v]scale=66:66[bl];[${lastV}][bl]overlay=W-w-20:14[v2]`)
        lastV = 'v2'
    }
    if (hasDevLogo) {
        inputs.push('-i', DEV_LOGO_PATH)
        const idx = nextIdx++
        filters.push(`[${idx}:v]scale=62:62[dl];[${lastV}][dl]overlay=W-w-98:16[v3]`)
        lastV = 'v3'
    }

    const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:')
    filters.push(`[${lastV}]ass='${escapedAss}'[vout]`)

    const outPath = path.join(dir, 'news_final.mp4')
    await run('ffmpeg', [
        '-y', '-v', 'error', ...inputs,
        '-filter_complex', filters.join(';'),
        '-map', '[vout]', '-map', '1:a',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '64k',
        '-movflags', '+faststart',
        '-t', String(durationSec),
        outPath
    ], { timeout: 300000 })

    return outPath
}

// ---------------- 6. الأمر الرئيسي ----------------
let handler = async (m, { conn, text }) => {
    const rawText = String(text || '').trim()
    const durationSec = parseDurationSec(rawText)

    if (!durationSec) {
        return m.reply(
            `📰 *نشرة أخبار المملكة المغربية — ${BOT_NAME}*\n` +
            `تغطية شاملة لجميع الجهات الـ 12 (من الشمال إلى الصحراء المغربية)\n` +
            `اختار المدة باش نبداو:\n` +
            `• \`.خبر_المغرب 30ث\`\n` +
            `• \`.خبر_المغرب 2د\`\n` +
            `• \`.خبر_المغرب 5د\``
        )
    }

    if (isGeneratingNews) {
        return m.reply('⏳ كاينة نشرة قيد التحضير دابا، تسنى شوية.')
    }

    isGeneratingNews = true
    const customTopic = rawText.replace(/^\d+\s*(s|sec|secs|ث|ثانية|ثواني|m|min|mins|د|دقيقة|دقائق)?/i, '').trim()
    const todayInfo = getTodayInfo()
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'news-morocco-all-'))

    try {
        const history = await loadNewsHistory()
        const slides = await buildFreshNewsSlides({ customTopic, durationSec, todayInfo, history })
        const visualSlides = await prepareSlideImages(dir, slides)

        const [{ videoPath: baseVideoPath, fromCache }, { wavPath, mode }] = await Promise.all([
            buildBaseVideoCached(dir, slides, visualSlides, durationSec, todayInfo.shortKey),
            generateAudioForDuration(dir, slides, durationSec)
        ])

        const assPath = path.join(dir, 'subs.ass')
        await fs.writeFile(assPath, buildAssSubtitles(slides, durationSec), 'utf8')

        const finalVideo = await muxFinalVideo(dir, baseVideoPath, wavPath, assPath, durationSec, todayInfo, slides)
        const videoBuffer = await fs.readFile(finalVideo)

        await conn.sendMessage(m.chat, {
            video: videoBuffer,
            mimetype: 'video/mp4',
            caption:
                `📰 *نشرة أخبار المملكة المغربية — ${BOT_NAME}*\n` +
                `🗺️ تغطية: *الجهات الـ 12 (الشرق، الشمال، الوسط، الجنوب)*\n` +
                `📅 التاريخ: *${todayInfo.fullDate}*\n` +
                `⏱️ المدة: *${formatDuration(durationSec)}*\n` +
                `⚡ الكاش: ${fromCache ? 'نعم' : 'جديد'}\n` +
                `🔊 الصوت: ${mode}\n` +
                `👨‍💻 ${DEV_NAME} (${DEV_INSTA})`
        }, { quoted: m })
    } catch (e) {
        console.error('[news_morocco]', e)
        await m.reply(`❌ خطأ: ${e?.message || e}`)
    } finally {
        isGeneratingNews = false
        await fs.rm(dir, { recursive: true, force: true }).catch(() => {})
    }
}

handler.help = ['خبر_المغرب <مدة>', 'خبر عالم']
handler.tags = ['news', 'tools']
handler.command = ['خبر_المغرب', 'خبر', 'اخبار', 'news']
handler.limit = false

export default handler
