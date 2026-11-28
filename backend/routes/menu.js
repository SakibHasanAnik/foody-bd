import { Router } from 'express'
import MenuItem from '../models/MenuItem.js'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
router.get('/', asyncHandler(async (_req, res) => res.json(await MenuItem.find().sort({ category: 1, createdAt: 1 }))))
router.post('/', requireAuth, asyncHandler(async (req, res) => res.status(201).json(await MenuItem.create(req.body))))
router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!item) return res.status(404).json({ message: 'Menu item not found' })
  res.json(item)
}))
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const item = await MenuItem.findByIdAndDelete(req.params.id)
  if (!item) return res.status(404).json({ message: 'Menu item not found' })
  res.json({ message: 'Menu item deleted' })
}))
export default router
