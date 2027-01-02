# User Management (Member 1)

## Endpoints
| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | public |
| GET, PUT | /api/users/me | logged in |
| GET, POST | /api/users | admin |
| GET, PUT, DELETE | /api/users/:id | admin (DELETE deactivates) |

## Security decisions
- Passwords are hashed with bcrypt and never returned.
- JWT expires in 1 day. The account is re-read on each request.
- Public registration always creates a customer.
- Admins cannot demote or deactivate themselves.
- Login is rate limited.

## Known limitations
- The token is in localStorage, so a cross-site scripting flaw could expose it.
- Logout removes the token in the browser; it is not revoked on the server.
- The rate limit is held in memory and resets on restart.

## Test evidence
(paste your real test output and screenshots here, with the date and commit hash)