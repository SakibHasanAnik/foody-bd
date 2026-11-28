import 'dotenv/config'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { connectDB } from './config/db.js'
import User from './models/User.js'
import MenuItem from './models/MenuItem.js'

// [name, description, price, isVeg, spiceLevel (0 = not spicy, 1 = mild, 2 = medium, 3 = hot)]
const categories = {
  Starters: [
    ['Vegetable Pakora', 'Mixed vegetable fritters in gram flour batter, served with tamarind chutney', '150', true, 1],
    ['Chingri Bora', 'Crispy fritters of local bagda prawn with onion and green chilli', '280', false, 2],
    ['Beguni & Piyaju', 'Eggplant slices and lentil-onion fritters, the classic Bengali snack plate', '140', true, 1],
    ['Chicken Shami Kabab', 'Two pan-fried kababs of minced chicken and chana dal, with salad', '220', false, 1],
    ['Fuchka', 'Eight crisp shells with spiced potato, egg and our sour tok water', '120', false, 2],
    ['Kakra Fry', 'Sundarbans mud crab tossed with garlic, onion and dry chilli', '450', false, 3]
  ],
  Breakfast: [
    ['Paratha & Dim Bhaji', 'Two layered parathas with a masala omelette and a cup of tea', '120', false, 1],
    ['Luchi & Alur Dom', 'Four soft luchis with slow-cooked potato curry', '140', true, 1],
    ['Bhuna Khichuri & Dim', 'Rice and moong dal cooked with ghee, served with egg curry', '220', false, 1],
    ['Chira, Doi & Khejur Gur', 'Flattened rice with homemade yogurt and date palm molasses', '130', true, 0],
    ['Beef Nehari & Naan', 'Overnight-cooked beef shank curry with two tandoor naans', '320', false, 2],
    ['Bhapa Pitha', 'Steamed rice cakes filled with khejur gur and fresh coconut', '100', true, 0]
  ],
  Lunch: [
    ['Chui Jhal Mutton', 'Khulna\'s famous mutton curry cooked with chui jhal stems and whole garlic, served with rice', '650', false, 3],
    ['Galda Chingri Malaikari', 'Giant river prawn in a mild coconut milk gravy, served with rice', '850', false, 1],
    ['Ilish Bhapa', 'Hilsa steamed in mustard paste and green chilli, served with rice', '550', false, 2],
    ['Bhetki Macher Jhol', 'Bhetki fish in a light tomato and cumin curry, served with rice', '420', false, 1],
    ['Shobji Thali', 'Rice, dal, two seasonal vegetables, aloo bhorta and salad', '220', true, 1],
    ['Kacchi Biryani', 'Mutton and aromatic rice cooked together in a sealed pot, with borhani', '380', false, 1]
  ],
  Dinner: [
    ['Chui Jhal Beef Bhuna', 'Beef cooked down slowly with chui jhal until thick and dark, served with rice or paratha', '550', false, 3],
    ['Morog Polao', 'Fragrant polao with a full piece of chicken roast and a boiled egg', '350', false, 1],
    ['Tandoori Chicken & Naan', 'Half chicken marinated in yogurt and spices, cooked in the tandoor', '450', false, 2],
    ['Rupchanda Fry', 'Whole pomfret fried crisp with turmeric and chilli, served with rice and dal', '600', false, 1],
    ['Dal Tarka & Naan', 'Yellow lentils finished with garlic and ghee tadka, with two naans and mixed vegetables', '250', true, 1],
    ['Chicken Rezala', 'Chicken in a mild white gravy of yogurt, cashew and cardamom, served with polao', '420', false, 1]
  ]
}

async function seed() {
  await connectDB()
  const email = (process.env.ADMIN_EMAIL || 'admin@foodybd.com').toLowerCase()
  const password = process.env.ADMIN_PASSWORD || 'admin123'
  const passwordHash = await bcrypt.hash(password, 12)
  await User.findOneAndUpdate({ email }, { email, passwordHash, role: 'admin' }, { upsert: true, new: true, setDefaultsOnInsert: true })

  if (process.argv.includes('--reset-menu')) {
    const removed = await MenuItem.deleteMany({})
    console.log(`Removed ${removed.deletedCount} old menu items`)
  }

  if (await MenuItem.countDocuments() === 0) {
    const items = []
    for (const [category, values] of Object.entries(categories)) values.forEach(([name, desc, price, isVeg, spiceLevel], i) => items.push({ category, name, desc, price: Number(price), isVeg, spiceLevel, file: `menu-item-${(i % 6) + 1}.png` }))
    await MenuItem.insertMany(items)
    console.log(`Seeded ${items.length} menu items`)
  } else {
    // Menu already exists (seeded before Foody Bot was added): fill in the new
    // isVeg / spiceLevel tags for the starter dishes without touching anything else.
    let tagged = 0
    for (const [category, values] of Object.entries(categories)) {
      for (const [name, , , isVeg, spiceLevel] of values) {
        const result = await MenuItem.updateMany({ category, name, isVeg: { $exists: false } }, { $set: { isVeg, spiceLevel } })
        tagged += result.modifiedCount
      }
    }
    console.log(`Menu already contains data; skipped menu seed${tagged ? ` (added diet/spice tags to ${tagged} items)` : ''}`)
  }
  console.log(`Admin ready: ${email}`)
  await mongoose.connection.close()
}
seed().catch((error) => { console.error(error); process.exit(1) })
