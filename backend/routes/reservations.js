import { Router } from 'express'
import Reservation from '../models/Reservation.js'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.post('/', asyncHandler(async (req, res) => res.status(201).json(await Reservation.create(req.body))))
router.get('/', requireAuth, asyncHandler(async (_req, res) => res.json(await Reservation.find().sort({ createdAt: -1 }))))
router.patch('/:id', requireAuth, asyncHandler(async (req, res) => {
  const item = await Reservation.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!item) return res.status(404).json({ message: 'Reservation not found' })
  res.json(item)
}))
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const item = await Reservation.findByIdAndDelete(req.params.id)
  if (!item) return res.status(404).json({ message: 'Reservation not found' })
  res.json({ message: 'Reservation deleted' })
}))
export default router
