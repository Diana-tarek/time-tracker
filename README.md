# Time Tracker

Mobile time clock, REST API and admin dashboard, all in TypeScript.

| Folder | Stack |
|---|---|
| `backend/` | Node.js, Fastify, Zod, Supabase (Postgres, Auth, Storage) |
| `dashboard/` | React, Vite, Tailwind CSS |
| `mobile/` | Expo SDK 58, React Native, Expo Router |

## Videos
- [Walkthrough (4-5 min)](https://drive.google.com/file/d/1pObp2ybRfDI_nb1GbBRTxCkwCxla7M6h/view?usp=sharing)
- [Strength Showcase (2-3 min)](https://drive.google.com/file/d/1Zm51Uh7rabkSsIQOCW7j2svKVjiB6HZE/view?usp=sharing)

## Test accounts (created by `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.orderking.test | Demo!12345 |
| Employee | employee@demo.orderking.test | Demo!12345 |

## Quick start
1. `backend/README.md` (database, API, seed data)
2. `dashboard/README.md`
3. `mobile/README.md`

## Business rules
- Worked time = clock-out minus clock-in minus breaks.
- Break rules live in `break_rules` (30 min after 6 h, 45 min after 9 h). A missing break triggers a warning and is deducted when the entry is closed.
- Overtime = worked time above 8 h per employee per day.
- Late = first clock-in of the day more than 5 minutes after the planned start.
- Days are calculated in `Africa/Cairo`; weeks start on Monday.

## Security decisions
- Row Level Security lets signed-in users **read** only their own rows (admins and managers read all). There are no write policies, so every write goes through the API, which uses server timestamps.
- The role claim comes from `app_metadata`, which users cannot edit.
- Unique partial indexes allow only one open entry and one open break, even on double taps.
- Zod validates every input; CSV cells are protected against formula injection.

## Known limitations
- Push reminders (bonus) are not implemented.
- In paginated or filtered lists, per-row overtime and late flags consider only the rows returned. Reports use the full date range.
- Mobile sessions end when the access token expires (no refresh token), as the brief asks for auto-logout.
