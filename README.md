# FitTrack

FitTrack is a Next.js-based fitness management platform.

## Technology Stack

- **Next.js 16** - Framework
- **Supabase** - Auth & Database
- **Drizzle ORM** - Database ORM
- **Tailwind CSS** - Styling
- **TanStack React Query** - Data fetching

## Getting Started

1. Install dependencies:
   ```bash
   yarn install
   ```

2. Set up your environment variables (see [Environments](#environments)).

3. Run migrations:
   ```bash
   yarn db:push
   ```

4. Start the development server:
   ```bash
   yarn dev
   ```

## Environments

| Env   | Config                                   | Database          |
| ----- | ---------------------------------------- | ----------------- |
| Local | `.env.local` (gitignored)                | Same as prod      |
| Prod  | Vercel project `samuelfgs-projects/fitness` | Supabase (prod)   |

This is a personal app, so local uses the same Supabase project as prod. Be careful with `yarn db:push` and with destructive operations.

Setup:

```bash
npm i -g vercel yarn
vercel login
vercel link --yes --project fitness --scope samuelfgs-projects
vercel env pull .env.local
yarn install
yarn dev
```

Variables are listed in `.env.example`. To change them, use `vercel env add` / `vercel env rm`, then `vercel env pull` again.
