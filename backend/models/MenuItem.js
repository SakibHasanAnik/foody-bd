import mongoose from 'mongoose'

const menuItemSchema = new mongoose.Schema({
  category: { type: String, required: true, enum: ['Starters', 'Breakfast', 'Lunch', 'Dinner'] },
  name: { type: String, required: true, trim: true },
  desc: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  file: { type: String, default: 'menu-item-1.png', trim: true },
  // Used by Foody Bot (AI meal planner) so diet / spice filters are reliable
  isVeg: { type: Boolean, default: false },
  spiceLevel: { type: Number, min: 0, max: 3, default: 1 }, // 0 = not spicy, 1 = mild, 2 = medium, 3 = hot
}, { timestamps: true })

export default mongoose.model('MenuItem', menuItemSchema)
