import { useEffect, useRef, useState } from 'react'
import './FoodyBot.css'
import { api } from './api.js'

const SPICE = ['Not spicy', 'Mild', 'Medium', 'Hot']
const SUGGESTIONS = [
  'Something spicy for dinner',
  "I'm vegetarian, under ৳400",
  "We're 7 friends, ৳3500, 2 are vegetarian, one hates spicy food",
  'amra 4 jon, 1500 takar moddhe, kom jhal',
]

const WELCOME = {
  role: 'bot',
  text: "Hi! I'm Foody Bot 👋 Tell me who's eating, your budget and what you like. I'll plan the order from our menu and split the bill. You can write in English or Bangla.",
}

// Short text version of a plan, sent back to the AI so it remembers the conversation
function planSummary(plan) {
  if (!plan?.items?.length) return plan?.reply || ''
  const lines = plan.items.map((i) => `${i.qty}x ${i.name}${i.for !== 'everyone' ? ` (for ${i.for})` : ''}`).join(', ')
  return `${plan.reply}\n[Plan for ${plan.people}: ${lines}. Total ৳${plan.total}${plan.budget ? `, budget ৳${plan.budget}` : ''}]`
}

function PlanCard({ plan, imgBase, onCheaper, onBook, busy }) {
  const over = plan.budget ? plan.total - plan.budget : 0
  const used = plan.budget ? Math.min(100, Math.round((plan.total / plan.budget) * 100)) : null
  const { equal, fair } = plan.split || {}
  return <div className="fb-plan">
    <div className="fb-plan-head">
      <div><span className="fb-eyebrow">{plan.mode === 'group' ? `GROUP PLAN · ${plan.people} PEOPLE` : 'YOUR PICKS'}</span><strong>৳{plan.total.toLocaleString()}</strong></div>
      {plan.budget && <span className={`fb-budget ${over > 0 ? 'over' : ''}`}>{over > 0 ? `৳${over} over budget` : `৳${(plan.budget - plan.total).toLocaleString()} under budget`}</span>}
    </div>
    {used !== null && <div className="fb-meter" aria-label={`${used}% of budget used`}><span style={{ width: `${used}%` }} className={over > 0 ? 'over' : ''} /></div>}

    <ul className="fb-items">{plan.items.map((item) => <li key={`${item._id}-${item.for}`}>
      <img src={`${imgBase}/menu/${item.file}`} alt="" />
      <div className="fb-item-main">
        <div className="fb-item-top"><strong>{item.qty}× {item.name}</strong><span>৳{item.lineTotal.toLocaleString()}</span></div>
        <div className="fb-tags">
          {item.isVeg && <span className="fb-tag veg">Veg</span>}
          <span className={`fb-tag spice-${item.spiceLevel}`}>{item.spiceLevel >= 2 ? '🌶'.repeat(item.spiceLevel - 1) + ' ' : ''}{SPICE[item.spiceLevel]}</span>
          {item.for !== 'everyone' ? <span className="fb-tag who">for {item.for}</span> : plan.people > 1 && <span className="fb-tag who">shared</span>}
        </div>
        {item.reason && <p>{item.reason}</p>}
      </div>
    </li>)}</ul>

    {plan.people > 1 && <div className="fb-split">
      <span className="fb-eyebrow">SPLIT THE BILL</span>
      <div className="fb-split-row"><span>Equal split</span><strong>৳{equal?.toLocaleString()} each</strong></div>
      {fair && <>
        <div className="fb-split-sub">Fair split: shared dishes are split by everyone, each group pays for its own dishes</div>
        {fair.map((g) => <div className="fb-split-row" key={g.label}><span>{g.label} <em>×{g.count}</em></span><strong>৳{g.perPerson.toLocaleString()} each</strong></div>)}
      </>}
    </div>}

    {plan.notes?.length > 0 && <div className="fb-notes">{plan.notes.map((n) => <p key={n}>⚠ {n}</p>)}</div>}

    <div className="fb-actions">
      <button type="button" onClick={onCheaper} disabled={busy}>Make it cheaper</button>
      <button type="button" className="primary" onClick={() => onBook(plan)}>Book a table for {plan.people} →</button>
    </div>
  </div>
}

export default function FoodyBot({ imgBase, onBook }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([WELCOME])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [context, setContext] = useState(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }) }, [messages, busy])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const send = async (text) => {
    const message = text.trim()
    if (!message || busy) return
    const history = messages.slice(1).map((m) => ({ role: m.role, text: m.plan ? planSummary(m.plan) : m.text }))
    setMessages((prev) => [...prev, { role: 'user', text: message }])
    setInput('')
    setBusy(true)
    try {
      const plan = await api.planMeal(message, history, context)
      if (plan.context) setContext(plan.context)
      setMessages((prev) => [...prev, { role: 'bot', text: plan.reply, plan: plan.items?.length ? plan : null, source: plan.source, warning: plan.warning }])
    } catch (error) {
      setMessages((prev) => [...prev, { role: 'bot', text: `Sorry, something went wrong: ${error.message}`, error: true }])
    } finally { setBusy(false) }
  }

  const book = (plan) => {
    const dishes = plan.items.map((i) => `${i.qty}x ${i.name}`).join(', ')
    onBook?.(plan.people, `Foody Bot plan (৳${plan.total}): ${dishes}`)
    setOpen(false)
  }

  const lastSource = [...messages].reverse().find((m) => m.source)?.source

  return <>
    <button type="button" className={`fb-launcher ${open ? 'hidden' : ''}`} onClick={() => setOpen(true)} aria-label="Open Foody Bot meal planner">
      <span className="fb-launcher-icon" aria-hidden="true">✦</span><span>Plan my meal</span>
    </button>

    {open && <section className="fb-panel" role="dialog" aria-label="Foody Bot meal planner">
      <header className="fb-header">
        <div className="fb-avatar" aria-hidden="true">✦</div>
        <div className="fb-title"><strong>Foody Bot</strong><span>AI meal planner · picks only from our real menu</span></div>
        {lastSource && <span className={`fb-source ${lastSource}`} title={lastSource === 'ai' ? 'Powered by Google Gemini' : 'Rule-based planner (no AI key or AI unavailable)'}>{lastSource === 'ai' ? 'AI' : 'Offline'}</span>}
        <button type="button" className="fb-close" onClick={() => setOpen(false)} aria-label="Close">×</button>
      </header>

      <div className="fb-messages" ref={listRef}>
        {messages.map((m, i) => <div key={i} className={`fb-msg ${m.role} ${m.error ? 'error' : ''}`}>
          {m.text && <div className="fb-bubble">{m.text}</div>}
          {m.warning && <div className="fb-warning">{m.warning}</div>}
          {m.plan && <PlanCard plan={m.plan} imgBase={imgBase} busy={busy} onCheaper={() => send('Make it cheaper')} onBook={book} />}
        </div>)}
        {messages.length === 1 && <div className="fb-suggestions">{SUGGESTIONS.map((s) => <button type="button" key={s} onClick={() => send(s)}>{s}</button>)}</div>}
        {busy && <div className="fb-msg bot"><div className="fb-bubble fb-typing" aria-label="Foody Bot is thinking"><span /><span /><span /></div></div>}
      </div>

      <form className="fb-input" onSubmit={(e) => { e.preventDefault(); send(input) }}>
        <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. 5 friends, ৳2500, 1 vegetarian" maxLength={500} aria-label="Message Foody Bot" />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send">➤</button>
      </form>
    </section>}
  </>
}
