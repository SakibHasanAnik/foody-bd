# Foody BD – Restaurant Website with AI Meal Planner

A full-stack **MERN** web app for a restaurant in Khulna, Bangladesh. Customers can browse the live menu, book a table, send a message and ask **Foody Bot**, an AI meal planner, what to order. The owner manages everything from a secure admin panel.

![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?logo=google&logoColor=white)

> Built as my Industrial Training final project.

---

## Table of contents

- [Features](#features)
- [Foody Bot: the AI meal planner](#foody-bot-the-ai-meal-planner)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Database models](#database-models)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Future improvements](#future-improvements)
- [Author](#author)

---

## Features

### For customers
- **Live menu** loaded from the database, in Starters, Breakfast, Lunch and Dinner tabs (24 Khulna dishes such as Chui Jhal Mutton and Galda Chingri Malaikari)
- **Table booking** form, saved as a pending reservation
- **Contact form** for questions and feedback
- **Foody Bot**, which plans an order for one person or a group within a budget and splits the bill
- Reviews slider, photo gallery with lightbox, video modal and back-to-top button
- Responsive layout for phone, tablet and desktop

### For the admin
- Login at a private URL (`/admin/login`) with JWT authentication
- **Dashboard** with counts of menu items, unread messages, and pending and total reservations
- **Menu manager** to add, edit and delete dishes, including price, image, veg tag and spice level
- **Messages**: read, mark as read or unread, delete
- **Reservations**: confirm, cancel or delete bookings

---

## Foody Bot: the AI meal planner

Customers type a request in plain language, and Foody Bot builds an order from the **real menu**:

| Customer types | Foody Bot does |
| --- | --- |
| `Something spicy for dinner` | Picks dinner dishes with medium or hot spice |
| `I'm vegetarian, under ৳400` | Veg dishes only, within budget |
| `We're 7 friends, ৳3500, 2 are vegetarian, one hates spicy food` | Full group plan within budget, with equal and fair bill split |
| `amra 4 jon, 1500 takar moddhe, kom jhal` | Understands Bangla and Banglish, including Bangla digits |

Two buttons on every plan: **Make it cheaper** re-plans at a lower total, and **Book a table for N** fills the reservation form with the people count and the chosen dishes.

### How it works: Retrieve → Reason → Verify → Respond

1. **Retrieve**: the server loads the current menu from MongoDB and gives each dish a short reference (`d1`, `d2`, ...).
2. **Reason**: Google Gemini receives the menu and the conversation, and returns a plan as **JSON** (people, budget, groups, dishes, quantities).
3. **Verify**: the code checks the AI's answer. Every dish must exist, prices come from the database (never from the AI), veg and no-spice groups only get suitable dishes, and the total must fit the budget. If anything is wrong, the problems are sent back to the AI once to fix.
4. **Respond**: the code calculates the total and the bill split, and React shows a plan card.

The AI handles language and preferences; the code handles prices, maths and rules. Because the bot is grounded in the database, it can't recommend dishes the restaurant doesn't sell or quote wrong prices.

**Fair bill split:** shared dishes are divided among everyone, and dishes ordered for one group (for example, vegetarians) are divided only among that group.

**Offline mode:** without a Gemini API key, or if the AI call fails, a rule-based planner takes over, so the feature always works. The chat shows an **AI** or **Offline** badge.

More detail in [FOODY-BOT.md](FOODY-BOT.md).

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, plain CSS (Grid, Flexbox, media queries), Fetch API |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB Atlas |
| Authentication | JSON Web Tokens (`jsonwebtoken`), password hashing (`bcryptjs`) |
| AI | Google Gemini API (REST), with a rule-based fallback |
| Tools | dotenv, cors, nodemon |

---

## Architecture

```
┌────────────────────────┐   HTTP + JSON   ┌──────────────────────────┐   Mongoose   ┌────────────────┐
│  Frontend (React)      │ ──────────────▶ │  Backend (Express API)   │ ───────────▶ │ MongoDB Atlas  │
│  localhost:5173        │ ◀────────────── │  localhost:5000          │ ◀─────────── │                │
│  • Public website      │                 │  • CORS, JSON parser     │              └────────────────┘
│  • Foody Bot widget    │                 │  • requireAuth (JWT)     │    HTTPS     ┌────────────────┐
│  • Admin panel         │                 │  • Routes + models       │ ───────────▶ │ Google Gemini  │
└────────────────────────┘                 │  • mealPlanner logic     │  (optional)  │ API            │
                                           └──────────────────────────┘              └────────────────┘
```

The browser never talks to the database or Gemini directly. Only the backend holds the database password, the JWT secret and the API key.

---

## Project structure

```
.
├── backend/
│   ├── server.js            # Express app: CORS, JSON, routes, error handler
│   ├── seed.js              # Creates the admin account and the starter menu
│   ├── .env.example         # Template for backend settings
│   ├── config/db.js         # MongoDB connection
│   ├── middleware/auth.js   # requireAuth: verifies the JWT
│   ├── models/              # User, MenuItem, Reservation, Contact
│   ├── routes/              # auth, menu, reservations, contacts, ai
│   └── utils/
│       ├── asyncHandler.js  # Passes async errors to the error handler
│       └── mealPlanner.js   # Foody Bot: prompt, verification, bill split, offline planner
├── frontend/
│   ├── index.html
│   ├── .env.example         # VITE_API_URL
│   ├── public/assets/img/   # Images
│   └── src/
│       ├── main.jsx         # React entry point
│       ├── App.jsx          # Router + public website
│       ├── Admin.jsx        # Login, protected route, dashboard
│       ├── FoodyBot.jsx     # AI chat widget
│       └── api.js           # All backend calls
├── FOODY-BOT.md             # Deep dive into the AI meal planner
└── README.md
```

---

## Getting started

### Prerequisites
- [Node.js](https://nodejs.org/) 20.19 or newer
- A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or MongoDB installed locally
- Optional: a free [Gemini API key](https://aistudio.google.com/apikey)

### 1. Clone the repository

```bash
git clone https://github.com/SakibHasanAnik/foody-bd.git
cd foody-bd
```

### 2. Set up the backend

```bash
cd backend
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Edit `backend/.env` with your MongoDB connection string, a JWT secret and an admin email and password (see [Environment variables](#environment-variables)). If you use Atlas, add your IP address under **Network Access**.

```bash
npm run seed              # creates the admin account and 24 menu dishes
npm run dev               # API at http://localhost:5000
```

### 3. Set up the frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev               # site at http://localhost:5173
```

### 4. Open the app
- Website: `http://localhost:5173`
- Admin panel: `http://localhost:5173/admin/login`, using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`
- Health check: `http://localhost:5000/api/health`

### Useful scripts

| Folder | Command | What it does |
| --- | --- | --- |
| backend | `npm run dev` | Starts the API with auto-restart (nodemon) |
| backend | `npm start` | Starts the API with Node |
| backend | `npm run seed` | Creates or resets the admin account; adds the menu if it is empty |
| backend | `npm run seed:reset-menu` | Deletes all menu items and loads the starter menu again |
| frontend | `npm run dev` | Starts the Vite dev server |
| frontend | `npm run build` | Builds the production files into `dist/` |
| frontend | `npm run preview` | Serves the production build locally |

---

## Environment variables

### `backend/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port (default `5000`) |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Long random string used to sign login tokens |
| `CLIENT_URL` | No | Allowed frontend origin(s) for CORS, comma-separated (default `http://localhost:5173`) |
| `ADMIN_EMAIL` | Yes | Admin login email, created by `npm run seed` |
| `ADMIN_PASSWORD` | Yes | Admin login password, stored as a bcrypt hash |
| `GEMINI_API_KEY` | No | Google Gemini key; leave empty to use the offline planner |
| `GEMINI_MODEL` | No | Gemini model name |
| `AI_RATE_LIMIT_PER_MIN` | No | Foody Bot requests allowed per IP per minute (default `15`) |

### `frontend/.env`

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Backend URL, e.g. `http://localhost:5000/api` |

Never commit your `.env` files. They are listed in `.gitignore`.

---

## API reference

Base URL: `http://localhost:5000/api`. 🔒 = requires the header `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | | Server status and AI mode |
| POST | `/auth/login` | | Admin login, returns a JWT (valid 8 hours) |
| GET | `/menu` | | All menu items |
| POST | `/menu` | 🔒 | Add a menu item |
| PUT | `/menu/:id` | 🔒 | Update a menu item |
| DELETE | `/menu/:id` | 🔒 | Delete a menu item |
| POST | `/reservations` | | Create a booking |
| GET | `/reservations` | 🔒 | List bookings, newest first |
| PATCH | `/reservations/:id` | 🔒 | Update status: `Pending`, `Confirmed`, `Cancelled` |
| DELETE | `/reservations/:id` | 🔒 | Delete a booking |
| POST | `/contacts` | | Send a contact message |
| GET | `/contacts` | 🔒 | List messages, newest first |
| PATCH | `/contacts/:id` | 🔒 | Mark `Read` or `Unread` |
| DELETE | `/contacts/:id` | 🔒 | Delete a message |
| POST | `/ai/plan` | | Foody Bot meal plan (rate-limited) |

<details>
<summary>Example: Foody Bot request and response</summary>

```http
POST /api/ai/plan
Content-Type: application/json

{ "message": "We're 4 friends, ৳1500, 1 is vegetarian", "history": [] }
```

```json
{
  "mode": "group",
  "reply": "Here's a plan for your group of 4 within ৳1500, with veg dishes for 1.",
  "people": 4,
  "budget": 1500,
  "groups": [
    { "label": "Veg friends", "count": 1, "vegOnly": true, "noSpicy": false },
    { "label": "Others", "count": 3, "vegOnly": false, "noSpicy": false }
  ],
  "items": [
    { "name": "Dal Tarka & Naan", "price": 250, "qty": 1, "lineTotal": 250, "for": "Veg friends" },
    { "name": "Morog Polao", "price": 350, "qty": 1, "lineTotal": 350, "for": "Others" },
    { "name": "Dal Tarka & Naan", "price": 250, "qty": 1, "lineTotal": 250, "for": "Others" },
    { "name": "Shobji Thali", "price": 220, "qty": 1, "lineTotal": 220, "for": "Others" },
    { "name": "Beguni & Piyaju", "price": 140, "qty": 1, "lineTotal": 140, "for": "everyone" }
  ],
  "total": 1210,
  "split": {
    "equal": 303,
    "fair": [
      { "label": "Veg friends", "count": 1, "perPerson": 285 },
      { "label": "Others", "count": 3, "perPerson": 309 }
    ]
  },
  "source": "offline"
}
```

This is real output from the offline planner with the starter menu. Some fields (`_id`, `reason`, image file, `notes`) are left out for readability.
</details>

---

## Database models

| Model | Main fields | Rules |
| --- | --- | --- |
| **User** | `email`, `passwordHash`, `role` | Email is unique; only the role `admin` exists |
| **MenuItem** | `category`, `name`, `desc`, `price`, `file`, `isVeg`, `spiceLevel` | Category is Starters, Breakfast, Lunch or Dinner; price ≥ 0; spice level 0–3 |
| **Reservation** | `name`, `email`, `phone`, `date`, `time`, `people`, `message`, `status` | 1–50 people; status defaults to `Pending` |
| **Contact** | `name`, `email`, `subject`, `message`, `status` | Status defaults to `Unread` |

All models have automatic `createdAt` and `updatedAt` timestamps.

---

## Security

- The admin password is stored only as a **bcrypt hash** (cost factor 12), never in plain text.
- Admin routes are protected by **JWT** middleware; tokens expire after 8 hours.
- **CORS** only allows the configured frontend and localhost during development.
- Secrets live in **`.env`** files that are not committed.
- **Mongoose validation** rejects invalid data, and a global error handler returns clear status codes.
- Foody Bot is **rate-limited** per IP and limits messages to 500 characters. AI output is verified in code before it reaches the customer.
- The admin login page is not linked anywhere on the public site.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `vite: not found` | Run `npm install` in `frontend/` |
| `Failed to fetch` on the website | Make sure the backend is running and printed `MongoDB connected` |
| `Database connection failed` | Add your current IP in MongoDB Atlas → Network Access |
| `Invalid credentials` at login | Check `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env`, then run `npm run seed` |
| Foody Bot shows **Offline** | No `GEMINI_API_KEY` set, or the Gemini call failed (see the backend console) |
| Menu shows old dishes | Run `npm run seed:reset-menu` in `backend/` (this deletes all existing menu items) |

---

## Future improvements

- Online ordering with a cart and delivery tracking
- Payment gateway (bKash / SSLCommerz)
- Email or SMS when a booking is confirmed
- Image upload for dishes from the admin panel
- Customer accounts and order history
- Login rate limiting and httpOnly cookie sessions
- Automated tests for the meal planner and API

---

## Author

**Sakib Hasan Anik**
GitHub: [@SakibHasanAnik](https://github.com/SakibHasanAnik)
