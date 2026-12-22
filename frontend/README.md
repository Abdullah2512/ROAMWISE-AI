# RoamWise AI — web app

The Next.js frontend for RoamWise AI. To run the whole project (database, API
and this app) and to see the environment variables, read the
[root README](../README.md).

```bash
pnpm install
cp .env.example .env.local
pnpm dev     # http://localhost:3000
pnpm lint && pnpm exec tsc --noEmit && pnpm build
```
