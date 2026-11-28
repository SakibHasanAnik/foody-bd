# Foody Bot: AI Meal Planner for One or a Group

> Tell Foody Bot who's eating, your budget and what you like. It plans the order from our **real menu** and **splits the bill**.

## The problem
- Customers scroll through the menu and still can't decide what to order.
- Groups have a harder time: different budgets, vegetarians, friends who can't eat spicy food, and then arguing over who pays what.

## What it does
| Customer types | Foody Bot does |
|---|---|
| "Something spicy for dinner" | **Solo:** picks dinner dishes with Medium/Hot spice |
| "I'm vegetarian, under ৳400" | **Solo with limits:** only veg dishes within budget |
| "We're 7 friends, ৳3500, 2 are vegetarian, one hates spicy food" | **Group:** full plan, stays within budget, splits the bill (equal + fair split) |
| "amra 4 jon, 1500 takar moddhe, kom jhal" | Works in **Bangla / Banglish** too (Bangla digits ৪, ১৫০০ also work) |
| *Make it cheaper* button | Re-plans with a lower total |
| *Book a table for 7* button | Pre-fills the existing reservation form with the people count and the planned dishes |

## How it works (Retrieve → Reason → Verify → Respond)

```
Customer message
      │
      ▼
1. RETRIEVE   Express loads the real menu from MongoDB (name, price, veg, spice level)
      │
      ▼
2. REASON     Gemini gets the menu + message and returns JSON:
              people, budget, groups (veg / no-spice), dishes + quantities + reasons
      │
      ▼
3. VERIFY     Our code checks the AI's answer:
              ✔ every dish exists in the database (no made-up food)
              ✔ prices come from the database, never from the AI
              ✔ veg groups only get veg dishes, no-spice groups only get mild dishes
              ✔ total is within budget
              ✘ any problem → sent back to the AI once: "fix these problems"
      │
      ▼
4. RESPOND    Code calculates the total and the bill split → React shows a plan card
```

**Key idea:** AI is used for what it's good at (understanding language and preferences). Code is used for what must be exact (prices, maths, rules). Because the AI is **grounded** in our database, it can't recommend dishes we don't sell or quote wrong prices. This approach is called **Retrieval-Augmented Generation (RAG)**.

### Fair bill split
- **Equal split** = total ÷ people
- **Fair split** = (shared dishes ÷ everyone) + (that group's own dishes ÷ group members)
  So vegetarians don't pay for the steak they didn't eat.

### Offline mode
If there is no `GEMINI_API_KEY`, or the internet or AI fails during a demo, a built-in **rule-based planner** takes over. It understands English, Banglish and Bangla digits, and the same verifier checks its plans. The chat header shows **AI** or **Offline** so it's always clear which one answered.

## Files added / changed
| File | What |
|---|---|
| `backend/utils/mealPlanner.js` | **New.** Prompt building, verification, bill split, offline planner |
| `backend/routes/ai.js` | **New.** `POST /api/ai/plan`: calls Gemini, verifies, retries once, falls back to offline; small rate limiter |
| `backend/models/MenuItem.js` | Added `isVeg` and `spiceLevel` (0–3) |
| `backend/seed.js` | Starter menu now has veg/spice tags (also back-fills an already-seeded database) |
| `backend/server.js` | Registers `/api/ai`; `/api/health` shows `ai: gemini / offline` |
| `backend/.env.example` | `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_RATE_LIMIT_PER_MIN` |
| `frontend/src/FoodyBot.jsx` + `FoodyBot.css` | **New.** Chat widget + plan card |
| `frontend/src/App.jsx` | Shows the bot, "Book a table" pre-fills the form (+ bug fixes, see README) |
| `frontend/src/Admin.jsx` | Admin can set Diet and Spice level for each dish |
| `frontend/src/api.js` | `api.planMeal()` |

## API
`POST /api/ai/plan`
```json
{ "message": "We're 7 friends, ৳3500, 2 vegetarian", "history": [], "context": null }
```
Returns `mode`, `reply`, `people`, `budget`, `groups`, `items[]` (with database prices), `total`, `split { equal, fair[] }`, `source` (`ai` / `offline`), `notes[]`.

## 2-minute demo script
1. Open the site → click **Plan my meal**.
2. *"Something spicy for dinner"* → solo picks with spice tags.
3. *"We're 7 friends, ৳3500, 2 are vegetarian, one hates spicy food"* → group plan, budget bar, equal + fair split.
4. Click **Make it cheaper** → new plan, lower total.
5. *"amra 4 jon, 1500 takar moddhe, kom jhal"* → Bangla/Banglish works.
6. Click **Book a table for 4** → reservation form is pre-filled → submit → show it in the Admin panel.
7. (Bonus) In Admin → Menu, change a dish to Vegetarian → ask the bot again → it uses the new data immediately.
