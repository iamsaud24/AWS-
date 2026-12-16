# Alloy Wheel Works — 3D Automotive Restoration Studio

Full-stack web application for **Alloy Wheel Works** featuring an interactive Three.js 3D wheel showcase, **OUR WORK** Before & After restoration gallery, customer reviews with owner verification, WhatsApp estimate requests, and a PIN/password-protected **Owner Mode** management console backed by a persistent database.

## Database Support

The backend automatically chooses the database based on environment variables:

1. **SQLite (zero-config default)**: When `DATABASE_URL` is not set, data is stored in `./data/alloy-wheel-works.db` (configurable via `SQLITE_PATH`) using Node's built-in `node:sqlite`.
2. **PostgreSQL (production cloud)**: Set `DATABASE_URL` (e.g. Neon, Supabase, Render, Railway) and the server automatically initializes tables and runs against PostgreSQL.

## Local Development

**Prerequisites:** Node.js `>= 22.5.0`

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env` and customize `OWNER_INITIAL_PIN` / `SESSION_SECRET` / `DATABASE_URL`.
3. Start both the API server and Vite dev server:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3000`
   - API proxy: `/api/*` -> `http://127.0.0.1:3001`

## Production Build & Deployment

1. Build the frontend (`dist/`) and server bundle (`server.js`):
   ```bash
   npm run build
   ```
2. Start the production server (serves both `/api/*` and `dist/`):
   ```bash
   npm start
   ```

### Recommended Deployment Setup (Render / Railway / Cloud Run / VPS)

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Environment variables:**
  - `DATABASE_URL` (managed PostgreSQL connection string — recommended for stateless cloud hosts; or attach a persistent disk for `SQLITE_PATH`)
  - `SESSION_SECRET` (random 32+ char secret)
  - `OWNER_INITIAL_PIN` (initial workshop Owner PIN/password seeded on first boot; can be changed any time from **Owner Mode -> Reset Owner Password / PIN** by verifying the previous password)

## Verification

```bash
npm run lint
npm test
npm run build
```
