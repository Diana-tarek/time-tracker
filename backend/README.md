# Backend API

Requires Node 22.13+ and a Supabase project.

1. Supabase > SQL Editor: paste all of `sql/schema.sql` and press **Run** (once, on an empty project).
2. Supabase > Authentication > URL Configuration: set Site URL to `http://localhost:5173` and add redirect URL `http://localhost:5173/reset-password`.
3. Copy `.env.example` to `.env` and fill in the Project URL, publishable key and secret key.
4. Run:

```bash
npm install
npm run seed   # 1 admin, 5 employees, 2 weeks of history (safe to re-run)
npm run dev    # http://localhost:3000
npm test       # business-rule unit tests
```

## Routes
All routes in the brief, plus `GET /employees`, `GET /break-rules` and `POST /auth/me/avatar`.
Errors are always `{ statusCode, error, message }`.
