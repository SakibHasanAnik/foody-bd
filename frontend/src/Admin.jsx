import { useEffect, useMemo, useState } from 'react'
import './Admin.css'
import { api, isAuthenticated, logout as apiLogout } from './api.js'

const IMG = '/assets/img'

const defaultCategories = ['Starters', 'Breakfast', 'Lunch', 'Dinner']

function groupMenu(items) {
  return items.reduce((acc, item) => {
    ;(acc[item.category] ||= []).push(item)
    return acc
  }, Object.fromEntries(defaultCategories.map((category) => [category, []])))
}

function Metric({ label, value, icon }) {
  return <div className="admin-metric"><span className="metric-icon">{icon}</span><div><strong>{value}</strong><span>{label}</span></div></div>
}

function MenuManager({ menu, setMenu }) {
  const [category, setCategory] = useState(Object.keys(menu)[0] || 'Starters')
  const [editingId, setEditingId] = useState(null)
  const emptyForm = { name: '', desc: '', price: '', file: 'menu-item-1.png', isVeg: false, spiceLevel: 1 }
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const items = menu[category] || []

  const startEdit = (item) => {
    setEditingId(item._id)
    setForm({ name: item.name, desc: item.desc, price: item.price, file: item.file, isVeg: Boolean(item.isVeg), spiceLevel: item.spiceLevel ?? 1 })
  }
  const reset = () => { setEditingId(null); setForm(emptyForm) }

  const save = async (event) => {
    event.preventDefault()
    const normalized = { category, name: form.name.trim(), desc: form.desc.trim(), price: Number(form.price), file: form.file.trim(), isVeg: form.isVeg, spiceLevel: Number(form.spiceLevel) }
    if (!normalized.name || !normalized.price) return
    try {
      setSaving(true)
      const saved = editingId ? await api.updateMenuItem(editingId, normalized) : await api.createMenuItem(normalized)
      const next = editingId
        ? { ...menu, [category]: menu[category].map((item) => item._id === editingId ? saved : item) }
        : { ...menu, [category]: [...(menu[category] || []), saved] }
      setMenu(next)
      reset()
    } catch (error) { alert(error.message) } finally { setSaving(false) }
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this menu item?')) return
    try { await api.deleteMenuItem(id); setMenu({ ...menu, [category]: menu[category].filter((item) => item._id !== id) }); if (editingId === id) reset() }
    catch (error) { alert(error.message) }
  }

  return <div className="admin-content-grid menu-manager">
    <section className="admin-panel">
      <div className="panel-heading"><div><span className="panel-eyebrow">CONTENT</span><h2>{editingId ? 'Edit menu item' : 'Add menu item'}</h2></div></div>
      <form className="admin-form" onSubmit={save}>
        <label>Category<select value={category} onChange={(e) => { setCategory(e.target.value); reset() }}>{Object.keys(menu).map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>Item name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Grilled Chicken" required /></label>
        <label>Description<textarea value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} rows="4" placeholder="Short description" required /></label>
        <div className="admin-form-row"><label>Price (৳)<input type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="500" required /></label><label>Image file<input value={form.file} onChange={(e) => setForm({ ...form, file: e.target.value })} placeholder="menu-item-1.png" /></label></div>
        <div className="admin-form-row"><label>Diet (used by Foody Bot)<select value={form.isVeg ? 'veg' : 'nonveg'} onChange={(e) => setForm({ ...form, isVeg: e.target.value === 'veg' })}><option value="nonveg">Non-vegetarian</option><option value="veg">Vegetarian</option></select></label><label>Spice level<select value={form.spiceLevel} onChange={(e) => setForm({ ...form, spiceLevel: Number(e.target.value) })}><option value={0}>Not spicy</option><option value={1}>Mild</option><option value={2}>Medium</option><option value={3}>Hot</option></select></label></div>
        <div className="form-actions"><button className="admin-btn primary" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update item' : 'Add item'}</button>{editingId && <button className="admin-btn ghost" type="button" onClick={reset}>Cancel</button>}</div>
      </form>
    </section>
    <section className="admin-panel">
      <div className="panel-heading"><div><span className="panel-eyebrow">LIVE MENU</span><h2>{category}</h2></div><span className="count-pill">{items.length} items</span></div>
      <div className="admin-item-list">{items.map((item) => <div className="admin-menu-row" key={item._id}><img src={`${IMG}/menu/${item.file}`} alt="" /><div className="admin-menu-main"><strong>{item.name}</strong><p>{item.desc}</p><span>৳{item.price}{item.isVeg ? ' · Veg' : ''} · {['Not spicy', 'Mild', 'Medium', 'Hot'][item.spiceLevel ?? 1]}</span></div><div className="row-actions"><button className="text-btn" onClick={() => startEdit(item)}>Edit</button><button className="text-btn danger" onClick={() => remove(item._id)}>Delete</button></div></div>)}{!items.length && <div className="empty-state">No items in this category yet.</div>}</div>
    </section>
  </div>
}

function ContactsManager({ contacts, setContacts }) {
  const update = async (id, patch) => { try { const saved = await api.updateContact(id, patch); setContacts(contacts.map((item) => item._id === id ? saved : item)) } catch (e) { alert(e.message) } }
  const remove = async (id) => { if (!window.confirm('Delete this message?')) return; try { await api.deleteContact(id); setContacts(contacts.filter((item) => item._id !== id)) } catch (e) { alert(e.message) } }
  return <section className="admin-panel full-panel"><div className="panel-heading"><div><span className="panel-eyebrow">INBOX</span><h2>Contact messages</h2></div><span className="count-pill">{contacts.length} total</span></div><div className="table-wrap"><table className="admin-table"><thead><tr><th>From</th><th>Subject</th><th>Message</th><th>Status</th><th>Received</th><th></th></tr></thead><tbody>{contacts.map((item) => <tr key={item._id} className={item.status === 'Unread' ? 'is-unread' : ''}><td><strong>{item.name}</strong><span>{item.email}</span></td><td>{item.subject}</td><td className="message-cell">{item.message}</td><td><button className={`status-chip ${item.status.toLowerCase()}`} onClick={() => update(item._id, { status: item.status === 'Unread' ? 'Read' : 'Unread' })}>{item.status}</button></td><td>{new Date(item.createdAt).toLocaleString()}</td><td><button className="text-btn danger" onClick={() => remove(item._id)}>Delete</button></td></tr>)}</tbody></table>{!contacts.length && <div className="empty-state">No contact messages have been submitted yet.</div>}</div></section>
}

function ReservationsManager({ reservations, setReservations }) {
  const update = async (id, status) => { try { const saved = await api.updateReservation(id, status); setReservations(reservations.map((item) => item._id === id ? saved : item)) } catch (e) { alert(e.message) } }
  const remove = async (id) => { if (!window.confirm('Delete this reservation?')) return; try { await api.deleteReservation(id); setReservations(reservations.filter((item) => item._id !== id)) } catch (e) { alert(e.message) } }
  return <section className="admin-panel full-panel"><div className="panel-heading"><div><span className="panel-eyebrow">BOOKINGS</span><h2>Reservation requests</h2></div><span className="count-pill">{reservations.length} total</span></div><div className="table-wrap"><table className="admin-table reservation-table"><thead><tr><th>Guest</th><th>Date</th><th>Time</th><th>Guests</th><th>Note</th><th>Status</th><th>Received</th><th></th></tr></thead><tbody>{reservations.map((item) => <tr key={item._id}><td><strong>{item.name}</strong><span>{item.phone}</span><span>{item.email}</span></td><td>{item.date}</td><td>{item.time}</td><td>{item.people}</td><td className="message-cell">{item.message || '—'}</td><td><select className="status-select" value={item.status} onChange={(e) => update(item._id, e.target.value)}><option>Pending</option><option>Confirmed</option><option>Cancelled</option></select></td><td>{new Date(item.createdAt).toLocaleString()}</td><td><button className="text-btn danger" onClick={() => remove(item._id)}>Delete</button></td></tr>)}</tbody></table>{!reservations.length && <div className="empty-state">No reservation requests have been submitted yet.</div>}</div></section>
}

export function AdminLogin({ onLogin, onHome }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault(); setLoading(true); setError('')
    try { const data = await api.login(email, password); localStorage.setItem('foody_bd_token', data.token); localStorage.setItem('foody_bd_admin', JSON.stringify(data.user)); onLogin() }
    catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  return <div className="admin-login-page"><div className="login-card"><button className="login-brand" onClick={onHome}>Foody BD<span>.</span></button><span className="panel-eyebrow">ADMIN PORTAL</span><h1>Welcome back</h1><p>Sign in to manage the restaurant website.</p><form className="admin-form" onSubmit={submit}><label>Email<input type="email" name="admin-email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required /></label><label>Password<input type="password" name="admin-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>{error && <div className="login-error">{error}</div>}<button className="admin-btn primary wide" type="submit" disabled={loading}>{loading ? 'Signing in...' : 'Login to Admin'}</button></form><button className="back-site-btn" onClick={onHome}>← Back to website</button></div></div>
}

export function PrivateRoute({ children, onRedirect }) {
  const [checked, setChecked] = useState(false)
  useEffect(() => { if (!isAuthenticated()) onRedirect('/admin/login'); else setChecked(true) }, [onRedirect])
  return checked ? children : null
}

export function AdminDashboard({ onNavigate }) {
  const [tab, setTab] = useState('overview')
  const [menu, setMenu] = useState(Object.fromEntries(defaultCategories.map((c) => [c, []])))
  const [contacts, setContacts] = useState([])
  const [reservations, setReservations] = useState([])
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    try {
      setLoading(true)
      const [menuItems, contactItems, reservationItems] = await Promise.all([api.getMenu(), api.getContacts(), api.getReservations()])
      setMenu(groupMenu(menuItems)); setContacts(contactItems); setReservations(reservationItems)
    } catch (e) { alert(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { refresh() }, [])

  const unread = useMemo(() => contacts.filter((item) => item.status === 'Unread').length, [contacts])
  const pending = useMemo(() => reservations.filter((item) => item.status === 'Pending').length, [reservations])
  const totalMenuItems = useMemo(() => Object.values(menu).reduce((sum, items) => sum + items.length, 0), [menu])
  const doLogout = () => { apiLogout(); onNavigate('/admin/login') }
  const stats = [{ label: 'Menu items', value: totalMenuItems, icon: '☷' }, { label: 'Unread messages', value: unread, icon: '✉' }, { label: 'Pending reservations', value: pending, icon: '◷' }, { label: 'Total reservations', value: reservations.length, icon: '✓' }]

  if (loading) return <div className="admin-login-page"><div className="login-card"><h1>Loading dashboard...</h1><p>Connecting to the backend and MongoDB.</p></div></div>

  return <div className="admin-shell"><aside className="admin-sidebar"><div className="sidebar-brand">Foody BD<span>.</span></div><p className="sidebar-caption">Restaurant Admin</p><nav className="admin-nav">{[["overview", '▦', 'Overview'], ["menu", '☷', 'Menu'], ["messages", '✉', 'Contact messages'], ["reservations", '◷', 'Reservations']].map(([id, icon, label]) => <button className={tab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}><span>{icon}</span>{label}{id === 'messages' && unread > 0 && <em>{unread}</em>}{id === 'reservations' && pending > 0 && <em>{pending}</em>}</button>)}</nav><button className="sidebar-site-link" onClick={() => onNavigate('/')}>← View website</button></aside><section className="admin-main"><header className="admin-topbar"><div><span className="panel-eyebrow">FOODY BD / ADMIN</span><h1>{tab === 'overview' ? 'Dashboard' : tab === 'menu' ? 'Menu management' : tab === 'messages' ? 'Contact messages' : 'Reservations'}</h1></div><div className="admin-user"><span>Administrator</span><button onClick={doLogout}>Logout</button></div></header><div className="admin-page">{tab === 'overview' && <><div className="metrics-grid">{stats.map((metric) => <Metric key={metric.label} {...metric} />)}</div><div className="admin-content-grid overview-grid"><section className="admin-panel"><div className="panel-heading"><div><span className="panel-eyebrow">LATEST</span><h2>Recent reservations</h2></div><button className="text-btn" onClick={() => setTab('reservations')}>Manage all →</button></div>{reservations.slice(0, 5).map((item) => <div className="mini-row" key={item._id}><div className="avatar">{item.name?.charAt(0)?.toUpperCase() || 'G'}</div><div><strong>{item.name}</strong><span>{item.date} · {item.time} · {item.people} guests</span></div><span className={`status-label ${item.status.toLowerCase()}`}>{item.status}</span></div>)}{!reservations.length && <div className="empty-state">No reservations yet.</div>}</section><section className="admin-panel"><div className="panel-heading"><div><span className="panel-eyebrow">LATEST</span><h2>Recent messages</h2></div><button className="text-btn" onClick={() => setTab('messages')}>Open inbox →</button></div>{contacts.slice(0, 5).map((item) => <div className="mini-row" key={item._id}><div className="avatar">{item.name?.charAt(0)?.toUpperCase() || 'C'}</div><div><strong>{item.name}</strong><span>{item.subject}</span></div><span className={`status-label ${item.status.toLowerCase()}`}>{item.status}</span></div>)}{!contacts.length && <div className="empty-state">No contact messages yet.</div>}</section></div></>}{tab === 'menu' && <MenuManager menu={menu} setMenu={setMenu} />}{tab === 'messages' && <ContactsManager contacts={contacts} setContacts={setContacts} />}{tab === 'reservations' && <ReservationsManager reservations={reservations} setReservations={setReservations} />}</div></section></div>
}
