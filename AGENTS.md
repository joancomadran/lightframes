# Agent instructions

## Vercel builds

From 15 January 2027, Vercel bills every build minute. A push to a branch with an open pull request starts a paid preview build.

- Batch related changes into a single pull request.
- Run typecheck, lint, tests, and the production build locally before pushing: `npm run check`, `npm run lint`, `npm test`, and `npm run build`.
- Push as few times as possible per branch. One push is the goal.

`vercel.json` skips a build only when every changed file is outside the site. Blog posts, `src/`, `public/`, and the other deployed files always build. The rule is in `docs/DEPLOY.md`.
