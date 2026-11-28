import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { connectDB } from './config/db.js'
import authRoutes from './routes/auth.js'
import menuRoutes from './routes/menu.js'
import contactRoutes from './routes/contacts.js'
import reservationRoutes from './routes/reservations.js'
import aiRoutes from './routes/ai.js'

const app = express()
const PORT = process.env.PORT || 5000

// Allow the site(s) listed in CLIENT_URL (comma-separated) plus any localhost port during development
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((o) => o.trim()).filter(Boolean)
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return callback(null, true)
    callback(new Error(`CORS: ${origin} is not allowed`))
  },
}))
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'foody-bd-api', ai: process.env.GEMINI_API_KEY ? 'gemini' : 'offline' }))
app.use('/api/auth', authRoutes)
app.use('/api/menu', menuRoutes)
app.use('/api/contacts', contactRoutes)
app.use('/api/reservations', reservationRoutes)
app.use('/api/ai', aiRoutes) // Foody Bot — AI meal planner

app.use((err, _req, res, _next) => {
  console.error(err)
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') })
  if (err.code === 11000) return res.status(409).json({ message: 'A record with that value already exists' })
  res.status(500).json({ message: 'Internal server error' })
})

connectDB().then(() => app.listen(PORT, () => console.log(`API running at http://localhost:${PORT}`))).catch((error) => { console.error('Database connection failed:', error.message); process.exit(1) })
