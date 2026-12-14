# Moodboard

Collaborative mood board studio (Pinterest + Canva) built with React 18, Vite, Bootstrap 5, react-konva, Express, MongoDB, and Socket.IO. Needs Node 20+.

## Setup

### 1. Install dependencies
```bash
npm install
npm --prefix server install
```

### 2. Configure server environment
Copy `server/.env.example` to `server/.env` and fill in your values:
```bash
cp server/.env.example server/.env
```
Required variables in `server/.env`:
- `PORT` (default `5000`)
- `NODE_ENV` (`development`, `test`, or `production`)
- `MONGODB_URI` (MongoDB Atlas or local MongoDB connection string)
- `CLIENT_ORIGIN` (default `http://localhost:5173`)
- `JWT_SECRET` (random string, at least 16 characters; 32+ recommended)
- `SEED_USER_PASSWORD` (optional password used by `seed.js`)
- `GEMINI_API_KEY` (optional, enables AI board generation with Google Gemini)
- `GEMINI_MODEL` (optional override; defaults to `gemini-3.5-flash-lite`)
- `OPENAI_API_KEY` (optional fallback AI provider)

### 3. Seed sample data (optional)
```bash
npm --prefix server run seed
```

### 4. Start development servers
Run the backend and frontend in separate terminals:
```bash
npm --prefix server run dev
npm run dev
```
Frontend runs on `http://localhost:5173` and proxies `/api`, `/uploads`, and `/socket.io` to `http://localhost:5000` (configurable via `VITE_API_TARGET`).

## Scripts
- `npm run format` — format frontend files with Prettier
- `npm run check` — verify Prettier formatting and run `vite build`
- `npm --prefix server test` — run backend auth and permissions unit tests
- `npm --prefix server run start` — run backend in production mode

## Modules (one owner each)
- `auth`: login, signup, profile
- `editor`: board list, Konva canvas, uploads, link previews, layers, PNG export
- `collab`: email invites, roles (`owner`/`editor`/`viewer`), comments, share links, live cursors & sync
- `explore`: public community wall, masonry layout, search/tags/categories, like, save, follow, remix
- `smart`: board-to-theme CSS variable extraction and AI board generator

## Team rules
1. Work only inside your `src/modules/<name>` folder.
2. Changes to `src/shared`, `main.jsx` or `package.json` need a separate pull request and a team review.
3. Use theme variables and shared components. No new colours or fonts in modules.
4. Never import from another module. Move common code to `shared`.
5. Branch as `module/feature`, run `npm run format` and `npm run check`, then open a pull request.
6. One teammate approves before merging to `main`.

## Board data
`{ id, title, ownerId, items: [{ id, type, src, text, x, y, width, height, rotation, z }] }`
