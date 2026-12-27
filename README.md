# lanx-web

The web app for [Lanx](https://github.com/brahimxdev/lanx-server), a business operating system for freelancers. Freelancers run proposals, contracts and projects here; their clients accept and sign through public links.

```bash
npm install
cp .env.example .env
npm run dev     # http://localhost:5173
```

The port is fixed: it is the API's `FRONTEND_DOMAIN` in development.

| Command | Does |
|---|---|
| `npm run build` | Type-check and build to `dist/` |
| `npm run lint` | Lint, including the import boundaries |
| `npm run typecheck` | Type-check |
| `npm test` | Unit and component tests |
| `npm run test:e2e` | Browser tests. Needs `lanx-server` running, and `npx playwright install chromium` once |
| `npm run deploy` | Build for production and deploy to Cloudflare |
| `npm run api:types` | Regenerate the API types from the published OpenAPI document |
| `npm run format` | Format with Prettier |

## Structure

```
src/routes  →  src/features  →  src/shared
```

Imports go one way, and a feature is used only through its `index.ts`. Lint enforces it. The design rules are in [design-system/lanx/MASTER.md](design-system/lanx/MASTER.md).
