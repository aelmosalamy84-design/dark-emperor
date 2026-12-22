# DARK REPORTS PRO — Backend foundation

Arabic-first API foundation for Cloudflare Workers + D1 + Workers AI.

## Files
- `src/index.js`: Worker API (register/login/JWT, report analysis, reports, account registry).
- `schema.sql`: D1 schema.
- `wrangler.toml`: Cloudflare bindings template.

## Cloudflare setup
1. Create a D1 database named `dark-reports-pro` and replace `database_id` in wrangler.toml.
2. Run `npx wrangler d1 execute dark-reports-pro --remote --file=./schema.sql`.
3. Set a strong secret: `npx wrangler secret put JWT_SECRET` (minimum 32 random bytes).
4. Enable Workers AI for the account; the Worker uses the `AI` binding.
5. Deploy with `npx wrangler deploy`.

## API
- POST /api/register {email,password} (password minimum 12 characters)
- POST /api/login {email,password}
- GET /api/me (Bearer token)
- POST /api/analyze {url,evidence} (Bearer token; AI-generated draft requires human review)
- GET/POST /api/reports (Bearer token)
- GET/POST /api/accounts (Bearer token)

## Important
This is backend source committed to GitHub; it is **not deployed** until the Cloudflare D1 database, secret, AI binding, and Worker deployment are configured. The existing static HTML prototype still needs its UI wired to these API endpoints and customer/admin authorization policies hardened before production. Never put JWT_SECRET or provider secrets in frontend code. The AI output is a draft, not proof of a policy violation or submission.
