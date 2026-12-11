# Moodboard

Run: `npm install`, then `npm run dev`. Needs Node 20.

## Modules (one owner each)
- auth: login, signup, profile
- editor: canvas, uploads, layers, export
- collab: invites, roles, comments, live cursors
- explore: community wall, search, remix
- smart: AI generator, board to theme

## Team rules
1. Work only inside your `src/modules/<name>` folder.
2. Changes to `src/shared`, `main.jsx` or `package.json` need a separate pull request and a team review.
3. Use theme variables and shared components. No new colours or fonts in modules.
4. Never import from another module. Move common code to `shared`.
5. Branch as `module/feature`, run `npm run format` and `npm run check`, then open a pull request.
6. One teammate approves before merging to `main`.

## Board data (agree before coding)
`{ id, title, ownerId, items: [{ id, type, src, x, y, width, height, rotation, z }] }`
