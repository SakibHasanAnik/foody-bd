import { Router } from 'express'
import MenuItem from '../models/MenuItem.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { buildMenuIndex, buildSystemPrompt, offlinePlan, verifyPlan } from '../utils/mealPlanner.js'

const router = Router()

const RESTAURANT = {
  name: 'Foody BD',
  details: 'Address: 12, Samsur Rahman Road, New Market, Khulna, Bangladesh. Phone: +8801715-480607. Opening hours: Mon-Sat 11AM - 11PM, Sunday closed. Customers can book a table on the website.',
}

// ---- Tiny in-memory rate limiter (protects your free AI quota) ----
const hits = new Map()
function rateLimit(req, res, next) {
  const limit = Number(process.env.AI_RATE_LIMIT_PER_MIN || 15)
  const now = Date.now()
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 60_000)
  if (recent.length >= limit) return res.status(429).json({ message: 'Foody Bot needs a short break. Please try again in a minute.' })
  recent.push(now)
  hits.set(req.ip, recent)
  next()
}

// ---- Call Google Gemini (REST API, no extra npm package needed) ----
async function callGemini(systemPrompt, contents) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
    }),
    signal: AbortSignal.timeout(25_000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data?.error?.message || `Gemini request failed (${response.status})`)
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
  return { text, json: parseJson(text) }
}

function parseJson(text) {
  try { return JSON.parse(text) } catch { /* fall through */ }
  const match = text.match(/\{[\s\S]*\}/)
  if (match) { try { return JSON.parse(match[0]) } catch { /* ignore */ } }
  throw new Error('AI did not return valid JSON')
}

// Previous conversation -> Gemini "contents" format
function historyToContents(history) {
  return (Array.isArray(history) ? history.slice(-8) : [])
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({ role: m.role === 'bot' ? 'model' : 'user', parts: [{ text: m.text.slice(0, 1500) }] }))
}

// POST /api/ai/plan  { message, history?, context? }
router.post('/plan', rateLimit, asyncHandler(async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
  if (!message) return res.status(400).json({ message: 'Please type a message' })
  if (message.length > 500) return res.status(400).json({ message: 'Message is too long (max 500 characters)' })

  // 1. RETRIEVE the real menu from MongoDB
  const menu = (await MenuItem.find().sort({ category: 1, createdAt: 1 }).lean()).map((d, i) => ({ ...d, _ref: `d${i + 1}` }))
  if (!menu.length) return res.status(503).json({ message: 'The menu is empty. Ask the admin to add dishes first.' })
  const { byRef, text: menuText } = buildMenuIndex(menu)

  let result = null
  let source = 'offline'
  let warning = null

  if (process.env.GEMINI_API_KEY) {
    try {
      // 2. REASON with the AI (grounded on the menu)
      const systemPrompt = buildSystemPrompt(menuText, RESTAURANT)
      const contents = [...historyToContents(req.body?.history), { role: 'user', parts: [{ text: message }] }]
      let ai = await callGemini(systemPrompt, contents)
      // 3. VERIFY — if the plan breaks a rule, send the problems back once to fix
      let checked = verifyPlan(ai.json, byRef)
      if (checked.problems.length) {
        const retry = [...contents, { role: 'model', parts: [{ text: ai.text }] }, { role: 'user', parts: [{ text: `Your plan has these problems:\n- ${checked.problems.join('\n- ')}\nFix them and return the complete corrected JSON.` }] }]
        ai = await callGemini(systemPrompt, retry)
        checked = verifyPlan(ai.json, byRef)
      }
      result = checked
      source = 'ai'
    } catch (error) {
      console.error('Gemini error, using offline planner:', error.message)
      warning = 'AI is unavailable right now, so this plan was made by the offline planner.'
    }
  }

  // Offline planner: used when there is no API key or the AI call failed
  let request = null
  if (!result) {
    const offline = offlinePlan(message, menu, req.body?.context)
    request = offline.request
    result = verifyPlan(offline.raw, byRef)
  }

  const { plan, problems } = result
  // Problems that are still left after the retry are shown honestly to the customer
  const notes = problems.filter((p) => !p.includes('is not a dish on the menu'))
  res.json({
    ...plan,
    source,
    warning,
    notes,
    // sent back by the frontend on the next message (used for "make it cheaper" in offline mode)
    context: plan.items?.length ? { request, total: plan.total } : null,
  })
}))

export default router
