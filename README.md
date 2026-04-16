# ANAYA-WAMS

ANAYA-WAMS is a role-based full-stack web application for automobile workflow and inventory operations.
It supports admin, dealer, and supplier roles with modules for products, raw materials, orders, quotations, decision reports, invoices, and supplier procurement.

## Project Structure

This repository is organized as a two-app workspace:

- `Backend/` - Node.js + Express + MongoDB API server
- `Frontend/` - React + Vite web client

High-level layout:

```text
ANAYA-WAMS/
  Backend/
    src/
      app.js
      server.js
      config/
      middlewares/
      models/
      modules/
      events/
      services/
    scripts/
    docs/
  Frontend/
    src/
      auth/
      pages/
      components/
      orders/
      procurement/
```

## Tech Stack

### Backend
- Node.js
- Express
- MongoDB + Mongoose
- JWT auth via HTTP-only cookie
- Security middlewares: `helmet`, `cors`, `express-rate-limit`, `cookie-parser`

### Frontend
- React (Vite)
- Plain fetch clients (`src/auth/apiClient.js`, `src/auth/authClient.js`, etc.)
- Role-aware route handling in `src/App.jsx`

## Core Functional Areas

- Authentication and session management
- Admin management (admin CRUD)
- Dealer and supplier lifecycle management
- Product and raw material inventory management
- Dealer order creation and admin order processing
- Quotation and decision-report generation
- Sale and forecast reporting
- Supplier request and supplier quotation procurement flow
- Invoice listing, lookup by order, and invoice download

## Architecture Notes

### Backend runtime flow
1. `src/server.js` loads environment variables and starts server (default port `8097`).
2. `src/config/db.js` connects to MongoDB using `MONGODB_URI`.
3. `src/app.js` configures security middleware, body parsing, CORS, rate limiting, and routes.
4. API routes are mounted under `/api` via `src/modules/index.js`.
5. `src/events/order.events.js` registers startup event listeners for order/quotation decision support actions.

### Frontend runtime flow
1. `src/main.jsx` mounts the app.
2. `src/App.jsx` resolves the active path and role access rules.
3. Session bootstrap is done through `/api/auth/me`.
4. Role-specific pages are rendered for admin, dealer, and supplier views.

## Prerequisites

- Node.js 18+ (recommended 20+)
- npm 9+
- MongoDB instance (local or cloud)

## Local Setup

### 1) Backend setup

```bash
cd Backend
npm install
```

Create `Backend/.env`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/anaya_wams
PORT=8097
NODE_ENV=development
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d
JWT_COOKIE_EXPIRES_MS=604800000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=300
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Run backend:

```bash
npm run dev
```

Backend health check:

```text
GET http://localhost:8097/health
```

### 2) Frontend setup

```bash
cd ../Frontend
npm install
```

Optional `Frontend/.env`:

```env
VITE_API_BASE_URL=/api
```

Run frontend:

```bash
npm run dev
```

By default, Vite proxies `/api` to `http://localhost:8097` (see `Frontend/vite.config.js`).

## Environment Variables

### Backend (`Backend/.env`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `MONGODB_URI` | Yes | - | MongoDB connection string |
| `PORT` | No | `8097` | API server port |
| `NODE_ENV` | No | `development` behavior | Enables production cookie/CORS behavior |
| `JWT_SECRET` | Yes in real deployments | `change-this-in-production` fallback | JWT signing key |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiry duration |
| `JWT_COOKIE_EXPIRES_MS` | No | `604800000` | Auth cookie max age |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Rate-limit window in ms |
| `RATE_LIMIT_MAX` | No | `300` | Max requests per window |
| `CORS_ORIGINS` | Required for strict production CORS | empty | Comma-separated allowed origins |

### Frontend (`Frontend/.env`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | No | `/api` | Base URL for frontend API clients |

## Available Scripts

### Backend (`Backend/package.json`)

- `npm run dev` - start with nodemon
- `npm start` - start with node

### Frontend (`Frontend/package.json`)

- `npm run dev` - start Vite dev server
- `npm run build` - create production build
- `npm run preview` - preview built app
- `npm run lint` - run ESLint

## API Overview

All routes below are mounted under `/api`.

### Auth (`/auth`)
- `POST /signup`
- `POST /login`
- `POST /logout`
- `GET /me` (authenticated)

### Admins (`/admins`) - admin only
- `POST /`
- `GET /`
- `GET /:id`
- `PATCH /:id`
- `DELETE /:id`

### Dealers (`/dealers`)
- `POST /` (admin)
- `GET /` (admin)
- `GET /:id` (self or admin)
- `PATCH /:id` (admin)
- `DELETE /:id` (admin)

### Suppliers (`/suppliers`)
- `POST /` (admin)
- `GET /` (admin)
- `GET /:id` (self or admin)
- `PATCH /:id` (self or admin)
- `DELETE /:id` (admin)

### Products (`/products`)
- `GET /` (admin, dealer)
- `GET /:id` (admin, dealer)
- `POST /` (admin)
- `PATCH /:id` (admin)
- `DELETE /:id` (admin)

### Raw Materials (`/raw-materials`)
- `GET /` (admin, dealer)
- `GET /:id` (admin, dealer)
- `POST /` (admin)
- `PATCH /:id` (admin)
- `DELETE /:id` (admin)

### Orders (`/orders`)
- `POST /` (dealer)
- `GET /my` (dealer)
- `GET /pending` (admin)
- `PATCH /:id/status` (admin)
- `GET /` (admin)
- `GET /:id` (admin, dealer)

### Invoices (`/invoices`)
- `GET /my` (dealer)
- `GET /order/:orderId` (admin, dealer)
- `GET /:id/download` (admin, dealer)
- `GET /:id` (admin, dealer)
- `GET /` (admin)

### Supplier Procurement (`/supplier-procurement`)
- `POST /requests` (admin)
- `GET /requests` (admin)
- `GET /requests/my` (supplier)
- `POST /quotations` (supplier)
- `GET /quotations` (admin)
- `GET /quotations/my` (supplier)
- `PATCH /quotations/:id/decision` (admin)

### Quotations (`/quotations`)
- `POST /`
- `GET /`
- `GET /:id`
- `PATCH /:id`
- `POST /:id/analyze`
- `DELETE /:id`

### Decision Reports (`/decision-reports`)
- `GET /feasibility`
- `GET /`
- `GET /:id`

### Forecast Reports (`/forecast-reports`)
- `POST /`
- `GET /`
- `GET /:id`
- `PATCH /:id`
- `DELETE /:id`

### Sales (`/sales`)
- `GET /`
- `GET /:id`

## Authentication and Authorization

- JWT is issued during login/signup and stored in HTTP-only cookie named `token`.
- `authenticate` middleware validates token and sets `req.auth`.
- `authorize(...roles)` enforces role access.
- `authorizeSelfOrAdmin()` allows self-resource access for dealer/supplier plus admin override.

## Seed Data

A seed script is available to upsert products and raw materials (and ensure suppliers used by raw materials):

```bash
cd Backend
node scripts/seedInventoryData.js
```

This script requires `MONGODB_URI` in environment variables.

## Development Notes

- Backend CORS behavior is permissive in non-production, stricter in production.
- Frontend route handling is custom (not React Router); path access is role-validated in app logic.
- API calls default to sending credentials (`credentials: include`) for cookie-based auth.

## Deployment Guidance

- Use strong production values for `JWT_SECRET`.
- Set `NODE_ENV=production` in backend deployment.
- Set explicit `CORS_ORIGINS` values in production.
- Ensure frontend uses the correct API base (`VITE_API_BASE_URL`) for deployed backend URL.

## Troubleshooting

- If frontend cannot reach backend, verify backend is running on port `8097` or update proxy/base URL.
- If auth appears broken, check cookie handling and CORS origin settings.
- If Mongo connection fails, validate `MONGODB_URI` and network accessibility.

## Additional Documentation

System flow and design docs are available under:

- `Backend/docs/COMPLETE_SYSTEM_FLOW_SRL_UML_DFD.md`
- `Backend/docs/ANAYA_STITCH_PROMPTS/`

## License

No license file is currently defined in this repository.
