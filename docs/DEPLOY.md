# Deploys

Vercel bills build minutes. `ignoreCommand` in `vercel.json` is `bash scripts/vercel-ignore-build.sh`.

Exit 0 skips the build. Exit 1 runs it. The script exits only with 0 or 1, and it builds when git cannot prove the change is safe to skip.

It compares `HEAD` with `VERCEL_GIT_PREVIOUS_SHA` when that value is a commit in this clone. When the variable is unset, it compares `HEAD` with `HEAD^`. A previous SHA that is set but missing (a shallow clone, for example), a repo with no parent commit, or any git error builds.

The build is skipped only when every changed path is outside the site:

- Markdown at the repo root, including `README.md` and `AGENTS.md`
- `docs/`, `.github/`, `.cursor/`, and editor config (`.vscode/`, `.idea/`, `.zed/`, `.editorconfig`)
- `LICENSE`
- Tooling that is not deployed: `e2e/`, `promo/`, `scripts/`, `packages/`, `playwright.config.ts`, `.oxlintrc.json`, `.env.example`, `.gitignore`

Any other path builds. These always build, even inside a directory listed above:

- `src/`, including `.md` and `.mdx` in `src/content` (blog posts and the rest of the content)
- `public/`, `api/`, `integrations/`
- `astro.config.*`, `package.json`, lockfiles, and `vercel.json`

Every push to a branch with an open pull request starts a preview build. Batch the work into one pull request, run `npm run check`, `npm run lint`, `npm test`, and `npm run build` locally, and push once when you can. See `AGENTS.md`.
