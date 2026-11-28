// Foody Bot — AI Meal Planner core logic
// ---------------------------------------------------------------
// The AI is used for what it is good at: understanding the customer's
// message (people, budget, diet, spice, language) and choosing dishes.
// This file is used for what must be exact: checking that every dish
// exists, taking prices from the database, doing the maths and
// splitting the bill. Nothing the AI says about prices is trusted.
// ---------------------------------------------------------------

export const SPICE_LABELS = ['Not spicy', 'Mild', 'Medium', 'Hot']
const MAX_PEOPLE = 50
const MAX_QTY = 30

const toInt = (value) => {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) ? n : null
}

// Bangla digits (০-৯) -> 0-9, so "৫ জন" works like "5 jon"
export function normalizeDigits(text = '') {
  return String(text).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
}

// ---------- 1. RETRIEVE: give each dish a short reference for the prompt ----------
export function buildMenuIndex(menuItems) {
  const byRef = {}
  const lines = menuItems.map((item, i) => {
    const ref = `d${i + 1}`
    byRef[ref] = item
    const veg = item.isVeg ? 'veg' : 'non-veg'
    const spice = SPICE_LABELS[item.spiceLevel ?? 1]
    return `${ref} | ${item.category} | ${item.name} | ৳${item.price} | ${veg} | spice: ${spice} | ${item.desc}`
  })
  return { byRef, text: lines.join('\n') }
}

export function buildSystemPrompt(menuText, restaurantInfo) {
  return `You are "Foody Bot", the friendly AI meal planner of ${restaurantInfo.name}, a restaurant in Bangladesh.
Restaurant info: ${restaurantInfo.details}

YOUR JOB: help the customer decide what to order. They might be eating alone (solo) or in a group.
You can ONLY recommend dishes from this menu. Refer to dishes by their ref (d1, d2, ...). Prices are in Bangladeshi Taka (৳).

MENU (ref | category | name | price | veg/non-veg | spice | description):
${menuText}

RULES:
- Only use refs that appear in the menu above. Never invent dishes.
- Understand the request: number of people, total budget, vegetarians, people who don't want spicy food, meal time (breakfast/lunch/dinner), cravings.
- If the customer gives a budget, the total of (price x qty) MUST stay within it. Try to use the budget well, but staying under is more important.
- Usually plan about one main dish per person. For groups of 3+, a shared starter is nice if the budget allows.
- In a group, describe sub-groups with special needs in "groups" (e.g. {"label":"Veg friends","count":2,"vegOnly":true}). Put everyone else in an "Others" group. The group counts must add up to "people".
- Each item has "for": either "everyone" (shared by the whole table) or the exact label of one group.
  A dish "for" a vegOnly group must be veg. A dish "for" a noSpicy group must be Not spicy or Mild.
  A dish "for" "everyone" must suit every group (veg if anyone is vegetarian, Not spicy/Mild if anyone avoids spice).
- "reason" is a short, friendly explanation (max 12 words) of why you picked that dish.
- "reply" is 1-2 short friendly sentences. Write it in the SAME language and style as the customer (English, Bangla, or Banglish).
- If the message is not about choosing food (e.g. greeting, opening hours, location), use mode "chat", answer in "reply" and return an empty "items" list.
- If the customer asks to change the previous plan (cheaper, no beef, add dessert, etc.), return the complete new plan.

Respond with ONLY a JSON object in exactly this shape:
{
  "mode": "solo" | "group" | "chat",
  "reply": string,
  "people": number,
  "budget": number | null,
  "groups": [ { "label": string, "count": number, "vegOnly": boolean, "noSpicy": boolean } ],
  "items": [ { "ref": string, "qty": number, "for": string, "reason": string } ]
}
For solo requests use "people": 1 and "groups": [].`
}

// ---------- 3. VERIFY: never trust the AI blindly ----------
export function verifyPlan(raw, byRef) {
  const problems = []
  const mode = ['solo', 'group', 'chat'].includes(raw?.mode) ? raw.mode : 'solo'
  const reply = typeof raw?.reply === 'string' ? raw.reply.slice(0, 600) : ''

  if (mode === 'chat') return { plan: { mode, reply, items: [] }, problems }

  let people = Math.min(MAX_PEOPLE, Math.max(1, toInt(raw?.people) ?? 1))
  const budgetNum = Number(raw?.budget)
  const budget = Number.isFinite(budgetNum) && budgetNum > 0 ? Math.round(budgetNum) : null

  // Groups: keep only valid ones, and make sure the counts add up to `people`
  let groups = (Array.isArray(raw?.groups) ? raw.groups : [])
    .filter((g) => g && typeof g.label === 'string' && g.label.trim() && toInt(g.count) > 0)
    .map((g) => ({ label: g.label.trim().slice(0, 40), count: toInt(g.count), vegOnly: Boolean(g.vegOnly), noSpicy: Boolean(g.noSpicy) }))
  const groupTotal = groups.reduce((sum, g) => sum + g.count, 0)
  if (groupTotal > people) {
    if (people === 1) { people = groupTotal } else { groups = [] }
  } else if (groups.length && groupTotal < people) {
    const others = groups.find((g) => !g.vegOnly && !g.noSpicy)
    if (others) others.count += people - groupTotal
    else groups.push({ label: 'Others', count: people - groupTotal, vegOnly: false, noSpicy: false })
  }
  const groupByLabel = Object.fromEntries(groups.map((g) => [g.label.toLowerCase(), g]))

  // Items: dish must exist, quantity must be sensible, merge duplicates
  const merged = new Map()
  for (const it of Array.isArray(raw?.items) ? raw.items : []) {
    const dish = byRef[String(it?.ref || '').trim()]
    if (!dish) { problems.push(`"${it?.ref}" is not a dish on the menu. Only use refs from the menu.`); continue }
    const qty = Math.min(MAX_QTY, Math.max(1, toInt(it?.qty) ?? 1))
    const forLabel = groupByLabel[String(it?.for || '').toLowerCase()] ? groupByLabel[String(it.for).toLowerCase()].label : 'everyone'
    const key = `${String(dish._id)}|${forLabel}`
    const existing = merged.get(key)
    if (existing) existing.qty += qty
    else merged.set(key, { dish, qty, for: forLabel, reason: typeof it?.reason === 'string' ? it.reason.slice(0, 140) : '' })
  }
  const items = [...merged.values()]
  if (!items.length) problems.push('The plan has no valid dishes. Pick at least one dish from the menu.')

  // Diet / spice rules
  const anyVeg = groups.some((g) => g.vegOnly)
  const anyNoSpicy = groups.some((g) => g.noSpicy)
  for (const it of items) {
    const g = it.for === 'everyone' ? null : groupByLabel[it.for.toLowerCase()]
    const needsVeg = g ? g.vegOnly : anyVeg
    const needsMild = g ? g.noSpicy : anyNoSpicy
    const who = g ? `the "${g.label}" group` : 'everyone (shared)'
    if (needsVeg && !it.dish.isVeg) problems.push(`${it.dish.name} is not vegetarian but is planned for ${who}.`)
    if (needsMild && (it.dish.spiceLevel ?? 1) >= 2) problems.push(`${it.dish.name} is too spicy for ${who}.`)
  }

  // Prices always come from the database, never from the AI
  const lines = items.map((it) => ({
    _id: String(it.dish._id), name: it.dish.name, category: it.dish.category, file: it.dish.file,
    isVeg: Boolean(it.dish.isVeg), spiceLevel: it.dish.spiceLevel ?? 1,
    price: it.dish.price, qty: it.qty, lineTotal: it.dish.price * it.qty, for: it.for, reason: it.reason,
  }))
  const total = lines.reduce((sum, l) => sum + l.lineTotal, 0)
  if (budget && total > budget) problems.push(`The total is ৳${total}, which is over the budget of ৳${budget} by ৳${total - budget}. Make it cheaper.`)

  const resolvedMode = people > 1 ? 'group' : 'solo'
  return { plan: { mode: resolvedMode, reply, people, budget, groups, items: lines, total, split: computeSplit(lines, groups, people, total) }, problems }
}

// ---------- 4. SPLIT THE BILL ----------
// Equal split: total / people.
// Fair split: shared dishes are divided among everyone; a dish ordered for one
// group (e.g. "Veg friends") is divided only among that group's members.
export function computeSplit(lines, groups, people, total) {
  const equal = Math.ceil(total / people)
  if (people < 2 || groups.length < 2) return { equal, fair: null }
  const shared = lines.filter((l) => l.for === 'everyone').reduce((s, l) => s + l.lineTotal, 0)
  const fair = groups.map((g) => {
    const own = lines.filter((l) => l.for === g.label).reduce((s, l) => s + l.lineTotal, 0)
    return { label: g.label, count: g.count, perPerson: Math.ceil(shared / people + own / g.count) }
  })
  return { equal, fair }
}

// ---------- OFFLINE MODE (no API key / no internet) ----------
// A simple rule-based planner so the feature still works in a demo
// without internet. It understands English, Banglish and Bangla digits.
const WORD_NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, ek: 1, dui: 2, tin: 3, char: 4, pach: 5, choy: 6, sat: 7, aat: 8 }
const numFrom = (s) => (s == null ? null : WORD_NUMS[s.toLowerCase()] ?? toInt(s))
const NUM = '\\b(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|dui|tin|char|pach|choy|sat|aat)'

export function parseRequest(message) {
  const text = normalizeDigits(message).toLowerCase().replace(/,(?=\d{3})/g, '')
  const peopleMatch = text.match(new RegExp(`${NUM}\\s*(?:jon|jan|জন|people|persons?|friends?|guests?|members?|of us|pax)`)) || text.match(new RegExp(`(?:for|amra|we are|we're|table (?:of|for)|group of|party of)\\s*${NUM}\\b(?!\\s*(?:tk|taka|৳|bdt|\\d))`))
  const budgetMatch = text.match(/(?:৳|tk\.?|taka|bdt|budget(?: is| of)?|under|within|below|moddhe)\s*(\d{2,6})/) || text.match(/(\d{2,6})\s*(?:৳|tk|taka|takar|টাকা|bdt)/)
  const vegMatch = text.match(new RegExp(`${NUM}\\s*(?:(?:are|is|jon|জন)\\s*)?(?:veg|vegetarian|vegan|niramish)`))
  const noSpicyMatch = text.match(new RegExp(`${NUM}\\s*(?:\\w+\\s){0,3}(?:hates?|don'?t like|doesn'?t like|can'?t eat|no)\\s*spic`))
  const noSpicyAny = /(no[ -]?spic|not spicy|non[ -]?spicy|hates? spic|don'?t like spic|doesn'?t like spic|mild|kom jhal|jhal (?:chara|chai na|khai na)|less spicy)/.test(text)
  const wantsSpicy = !noSpicyAny && /(spicy|jhal|hot\b|ঝাল)/.test(text)
  const allVeg = /(i'?m|i am|we are|we're|all|ami)\s*(?:a\s*)?(veg|vegetarian|vegan|niramish)/.test(text) || (/\b(veg|vegetarian|vegan|niramish)\b/.test(text) && !vegMatch)
  const category = /breakfast|nasta|nashta/.test(text) ? 'Breakfast' : /lunch|dupur/.test(text) ? 'Lunch' : /dinner|raat|rat er/.test(text) ? 'Dinner' : null
  const cheaper = /(cheaper|less expensive|kom dam|komao|reduce|lower price|budget kom)/.test(text)
  let people = Math.min(MAX_PEOPLE, Math.max(1, numFrom(peopleMatch?.[1]) ?? 1))
  const vegCount = allVeg ? people : Math.min(people, numFrom(vegMatch?.[1]) ?? 0)
  const noSpicyCount = noSpicyMatch ? Math.min(people, numFrom(noSpicyMatch[1]) ?? 1) : noSpicyAny ? (people === 1 ? 1 : (/(friend|one|someone|ekjon|1 )/.test(text) ? 1 : people)) : 0
  return { people, budget: budgetMatch ? toInt(budgetMatch[1]) : null, vegCount, noSpicyCount, wantsSpicy, category, cheaper }
}

export function offlinePlan(message, menuItems, previous = null) {
  let req = parseRequest(message)
  // "make it cheaper" re-uses the previous request with a lower budget
  if (req.cheaper && previous?.request) {
    req = { ...previous.request, budget: Math.max(100, Math.floor((previous.total || previous.request.budget || 1000) * 0.8)) }
  }
  const { people, budget, vegCount, noSpicyCount, wantsSpicy, category } = req

  // Build groups: veg people, no-spice people, everyone else
  const groups = []
  if (vegCount > 0 && vegCount < people) groups.push({ label: 'Veg friends', count: vegCount, vegOnly: true, noSpicy: false })
  const remainingAfterVeg = people - (vegCount < people ? vegCount : 0)
  const mildCount = Math.min(noSpicyCount, remainingAfterVeg)
  if (mildCount > 0 && mildCount < people) groups.push({ label: 'No-spice', count: mildCount, vegOnly: false, noSpicy: true })
  const others = people - groups.reduce((s, g) => s + g.count, 0)
  if (groups.length && others > 0) groups.push({ label: 'Others', count: others, vegOnly: false, noSpicy: false })
  const everyoneVeg = vegCount >= people
  const everyoneMild = noSpicyCount >= people

  const fits = (dish, g) => {
    const veg = g ? g.vegOnly : everyoneVeg
    const mild = g ? g.noSpicy : everyoneMild
    return (!veg || dish.isVeg) && (!mild || (dish.spiceLevel ?? 1) <= 1)
  }
  // Mains: the asked meal time, otherwise lunch/dinner dishes
  const mainsPool = menuItems.filter((d) => (category ? d.category === category : ['Lunch', 'Dinner'].includes(d.category)))
  const pool = mainsPool.length ? mainsPool : menuItems
  const perPerson = budget ? budget / people : Infinity
  const items = []
  let spent = 0
  const ref = (dish) => dish._ref

  const pickFor = (g, count) => {
    let candidates = pool.filter((d) => fits(d, g))
    if (!candidates.length) candidates = menuItems.filter((d) => fits(d, g))
    if (!candidates.length) return
    if (wantsSpicy && !(g?.noSpicy)) {
      const spicy = candidates.filter((d) => (d.spiceLevel ?? 1) >= 2 && d.price <= perPerson)
      if (spicy.length) candidates = spicy
    }
    // With a budget: best dishes that fit the per-person share. Without one: mid-priced dishes first.
    const prices = candidates.map((d) => d.price).sort((a, b) => a - b)
    const median = prices[Math.floor(prices.length / 2)]
    const affordable = candidates.filter((d) => d.price <= perPerson)
      .sort((a, b) => (Number.isFinite(perPerson) ? b.price - a.price : Math.abs(a.price - median) - Math.abs(b.price - median)))
    const ranked = affordable.length ? affordable : [...candidates].sort((a, b) => a.price - b.price)
    for (let i = 0; i < count; i++) {
      const dish = ranked[i % Math.min(ranked.length, 3)]
      items.push({ ref: ref(dish), qty: 1, for: g ? g.label : 'everyone', reason: reasonFor(dish, g, wantsSpicy) })
      spent += dish.price
    }
  }
  if (groups.length) groups.forEach((g) => pickFor(g, g.count))
  else pickFor(null, people)

  // Shared starter for groups of 3+, if it fits in the budget
  if (people >= 3) {
    const starter = menuItems.filter((d) => d.category === 'Starters' && fits(d, null) && (d.isVeg || vegCount === 0) && (d.spiceLevel ?? 1) <= (noSpicyCount ? 1 : 3))
      .sort((a, b) => a.price - b.price).find((d) => !budget || spent + d.price <= budget)
    if (starter) { items.push({ ref: ref(starter), qty: Math.max(1, Math.round(people / 4)), for: 'everyone', reason: 'A shared starter for the whole table' }); spent += starter.price }
  }

  // If still over budget, swap the most expensive dishes for cheaper ones of the same kind
  if (budget) {
    let guard = 0
    while (guard++ < 50) {
      const total = items.reduce((s, it) => s + menuItems.find((d) => d._ref === it.ref).price * it.qty, 0)
      if (total <= budget) break
      const expensive = [...items].sort((a, b) => menuItems.find((d) => d._ref === b.ref).price - menuItems.find((d) => d._ref === a.ref).price)[0]
      const current = menuItems.find((d) => d._ref === expensive.ref)
      const g = groups.find((x) => x.label === expensive.for) || null
      const cheaper = menuItems.filter((d) => d.price < current.price && fits(d, g) && (current.category === 'Starters') === (d.category === 'Starters')).sort((a, b) => b.price - a.price)[0]
      if (cheaper) expensive.ref = cheaper._ref
      else if (expensive.for === 'everyone' && current.category === 'Starters') items.splice(items.indexOf(expensive), 1)
      else break
    }
  }

  const reply = people > 1
    ? `Here's a plan for your group of ${people}${budget ? ` within ৳${budget}` : ''}${vegCount ? `, with veg dishes for ${vegCount === people ? 'everyone' : vegCount}` : ''}${noSpicyCount ? ' and mild options for no-spice eaters' : ''}.`
    : `Here are my picks for you${budget ? ` under ৳${budget}` : ''}${everyoneVeg ? ' (all vegetarian)' : ''}${wantsSpicy ? ' — nice and spicy 🌶️' : ''}.`

  return { raw: { mode: people > 1 ? 'group' : 'solo', reply, people, budget, groups, items }, request: req }
}

function reasonFor(dish, g, wantsSpicy) {
  if (g?.vegOnly) return 'Vegetarian and filling'
  if (g?.noSpicy) return `${SPICE_LABELS[dish.spiceLevel ?? 1]} — easy on the spice`
  if (wantsSpicy && (dish.spiceLevel ?? 1) >= 2) return `${SPICE_LABELS[dish.spiceLevel]} spice, just like you asked`
  return dish.desc.length > 60 ? `${dish.desc.slice(0, 57)}...` : dish.desc
}
