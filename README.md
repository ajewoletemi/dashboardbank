# Dashboard Bank — Development Stage 2

This release adds a server-backed demo customer portal and admin foundation.

## Features
- Customer registration and login
- Password hashing with bcrypt
- PostgreSQL user records
- Server-side sessions stored in PostgreSQL
- Secure, HttpOnly, SameSite session cookie
- Rate limits on authentication and API routes
- Admin-only customer list and audit event view
- Admin ability to suspend demo customer profiles
- Demo customer summary endpoint
- Treasury Prime integration gate remains locked

## Run locally
1. Install Node.js 20+.
2. Create a PostgreSQL database.
3. Copy `.env.example` to `.env`.
4. Set `DATABASE_URL` to your PostgreSQL connection string.
5. Set `SESSION_SECRET` to a random value of at least 32 characters.
6. Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 16 characters.
7. Run `npm install` and `npm start`.
8. Open `http://localhost:3000`.

## Deploy to Render
Create a PostgreSQL database in Render, then create a Web Service from this repository.
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`

Add environment variables in the Render service settings:
- `NODE_ENV=production`
- `DATABASE_URL` = the Render PostgreSQL **internal** connection string when service and database are in the same Render region
- `SESSION_SECRET` = a long random secret (32+ characters)
- `ADMIN_EMAIL` = an admin email you control
- `ADMIN_PASSWORD` = a strong unique password (16+ characters)
- `TREASURY_PRIME_PROGRAM_APPROVED=false`

Do not commit `.env`, passwords, session secrets, or provider credentials to GitHub. Keep database backups enabled. For production, configure a custom domain and review logs, monitoring, backups, security and privacy requirements.

## Treasury Prime
No Treasury Prime API calls are active in this release. Production banking remains disabled pending the appropriate written approvals, sponsor-bank arrangements, compliance reviews and production credentials. Do not collect KYC documents or financial account details through this demo.

Official provider documentation:
- https://docs.treasuryprime.com/docs/getting-started
- https://docs.treasuryprime.com/docs/pre-launch-checklist

## Important
This is a software prototype, not a bank, deposit account, payment card, or money transmitter. All money movement and real account creation are intentionally unavailable. Do not claim FDIC insurance or imply that balances are real.
