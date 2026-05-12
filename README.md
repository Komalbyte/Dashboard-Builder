# 📊 Dashboard Builder

A full-stack, real-time dashboard builder that lets you create interactive data visualizations from your own datasets. Upload CSV files, pick from 7 chart types, arrange widgets with drag-and-drop, and collaborate with teammates in real time.

Built as a monorepo with **Next.js** on the frontend and **Express + Prisma** on the backend.

---

## ✨ Features

- **Drag-and-Drop Widgets** — Add bar charts, line charts, pie charts, area charts, scatter plots, KPI cards, and data tables to a responsive grid canvas.
- **CSV Data Sources** — Upload your own `.csv` files and instantly visualize the data. Includes sample datasets (sales revenue, employee performance, product inventory, website analytics) to get started quickly.
- **Real-Time Collaboration** — Multiple users can edit the same dashboard simultaneously via Socket.io. See live cursor positions and presence indicators.
- **Workspaces** — Organize dashboards into workspaces with role-based access (Owner, Admin, Editor, Viewer).
- **Public Sharing** — Generate a shareable link for any dashboard so anyone can view it without logging in.
- **JWT Authentication** — Secure sign-up and login with hashed passwords and token-based auth.
- **Dark-Themed UI** — A clean, modern interface with a dark color palette and smooth animations.

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16, React 19, Recharts, React Grid Layout, Zustand, Tailwind CSS |
| **Backend** | Express 5, Prisma ORM, Socket.io, Zod validation |
| **Database** | PostgreSQL 16 (via Docker) |
| **Cache** | Redis 7 (via Docker) |
| **Language** | TypeScript throughout |
| **Monorepo** | Turborepo with npm workspaces |

---

## 📁 Project Structure

```
dashboard-builder/
├── apps/
│   ├── web/                  # Next.js frontend
│   │   └── src/
│   │       ├── app/          # Pages (login, register, workspaces, dashboard editor, share)
│   │       ├── lib/          # API client
│   │       └── store/        # Zustand auth store
│   └── api/                  # Express backend
│       ├── prisma/           # Database schema & migrations
│       └── src/
│           ├── routes/       # REST endpoints (auth, workspaces, dashboards, widgets, datasources)
│           ├── socket/       # Socket.io real-time events
│           └── middleware/   # Auth & error handling
├── packages/
│   ├── ui/                   # Shared component library
│   ├── eslint-config/        # Shared ESLint config
│   └── typescript-config/    # Shared TS configs
├── demo-data/                # Sample CSV files for testing
├── docker-compose.yml        # PostgreSQL + Redis containers
└── turbo.json                # Turborepo pipeline config
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **Docker** (for PostgreSQL and Redis)
- **npm** ≥ 9

### 1. Clone the repo

```bash
git clone https://github.com/Komalbyte/Dashboard-Builder.git
cd Dashboard-Builder
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the databases

```bash
docker compose up -d
```

This spins up:
- **PostgreSQL** on port `5433`
- **Redis** on port `6379`

### 4. Set up the API environment

Create a `.env` file inside `apps/api/`:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5433/dashboard_dev"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="your-secret-key-here"
FRONTEND_URL="http://localhost:3000"
PORT=4000
```

### 5. Run database migrations

```bash
cd apps/api
npx prisma migrate dev
cd ../..
```

### 6. Start the development servers

```bash
npm run dev
```

This starts both apps in parallel:
- **Frontend** → [http://localhost:3000](http://localhost:3000)
- **API** → [http://localhost:4000](http://localhost:4000)

---

## 📊 Sample Datasets

The `demo-data/` folder includes 4 CSV files you can upload right away:

| File | Description |
|------|------------|
| `sales_revenue.csv` | Monthly sales data across regions |
| `employee_performance.csv` | Employee KPIs and ratings |
| `product_inventory.csv` | Stock levels and pricing |
| `website_analytics.csv` | Page views, sessions, and bounce rates |

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|---------|-------------|
| `POST` | `/api/v1/auth/register` | Create a new account |
| `POST` | `/api/v1/auth/login` | Log in and get a JWT token |
| `GET` | `/api/v1/workspaces` | List user's workspaces |
| `POST` | `/api/v1/workspaces` | Create a workspace |
| `GET` | `/api/v1/dashboards/:id` | Get a dashboard with its widgets |
| `POST` | `/api/v1/dashboards/:id/widgets` | Add a widget to a dashboard |
| `PUT` | `/api/v1/widgets/:id` | Update a widget (position, config) |
| `DELETE` | `/api/v1/widgets/:id` | Remove a widget |
| `POST` | `/api/v1/datasources/upload` | Upload a CSV file |
| `GET` | `/api/v1/datasources/:id/data` | Fetch parsed data from a source |

---

## 🤝 Real-Time Events (Socket.io)

| Event | Direction | Description |
|-------|-----------|-------------|
| `dashboard:join` | Client → Server | Join a dashboard room |
| `dashboard:leave` | Client → Server | Leave a dashboard room |
| `presence:update` | Client → Server | Send cursor position |
| `presence:broadcast` | Server → Client | Broadcast active users |
| `widget:create` | Bidirectional | New widget added |
| `widget:update` | Bidirectional | Widget config/position changed |
| `widget:delete` | Bidirectional | Widget removed |
| `layout:update` | Bidirectional | Grid layout changed |

---

## 📝 License

This project was built for educational purposes.
