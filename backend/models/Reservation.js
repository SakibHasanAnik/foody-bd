import mongoose from 'mongoose'

const reservationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: { type: String, required: true, trim: true },
  date: { type: String, required: true },
  time: { type: String, required: true },
  people: { type: Number, required: true, min: 1, max: 50 },
  message: { type: String, default: '', trim: true },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Cancelled'], default: 'Pending' },
}, { timestamps: true })

export default mongoose.model('Reservation', reservationSchema)
