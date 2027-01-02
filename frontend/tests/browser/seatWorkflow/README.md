# Seat workflow browser checks

Run from the repository root with Docker Desktop, Node 24 and port 18080 free.
Use a separate Playwright installation so the frontend lockfile stays unchanged.
For a fresh setup in PowerShell run the following commands.

```powershell
$tools = Join-Path $env:LOCALAPPDATA "CineGoBrowser"
npm install --prefix $tools playwright@1.66.1
node "$tools\node_modules\playwright\cli.js" install chromium
$env:NODE_PATH = "$tools\node_modules"
docker pull mongo:8.0
docker build -t cinego-d20-api:test ./backend
docker build --build-arg VITE_SEAT_CHECKOUT_ENABLED=true --build-arg VITE_BOOKING_MOCK=false -t cinego-d20-web:test ./frontend
node frontend/tests/browser/seatWorkflow/run.cjs all
```

Rebuild both local test images after application changes. The runner uses existing
images and fails if they are missing. It does not start the normal Compose stack.
It creates a Docker network and temporary MongoDB replica set, API and frontend.
Only the temporary API receives ENABLE_SIMULATED_PAYMENTS=true. No real payments
are made. The frontend is bound to 127.0.0.1:18080. Avoid concurrent runs.

- `expiry` moves the test hold expiry into the past in MongoDB. It checks the
  stale checkout response, visible error and replacement ownership. It does
  not measure the scheduler interval or the five-minute countdown.
- `payment` checks the pending booking, simulated payment, ticket and live
  availability in another browser context.
- `cancellation` runs payment first, then checks cancellation by API, refund
  state, release, reclaim and repeat cancellation. It does not test cancellation UI.
- `responsive` checks customer and admin document widths at 390 and 1366 px,
  unique customer seat labels, Space/Enter activation after programmatic focus,
  and admin hall loading. The fixture promotes a temporary user before login.
  Review screenshots for clipping inside panels. Run this check alone with
  `node frontend/tests/browser/seatWorkflow/run.cjs responsive`.
- `hold-refresh` checks the private active-hold endpoint, the original countdown
  and reservation after reload, owner-only controls, natural five-minute expiry,
  and another customer reclaiming and releasing that seat. Allow 5-7 minutes.
  It does not alter reservation timestamps.
- `all` runs expiry, cancellation, responsive and hold-refresh in separate stacks,
  including payment once.

Registration and login use the API. Seat selection and checkout use Chromium.
Set SEAT_HEADED=1 to display the browser. SEAT_EVIDENCE_DIR defaults to the OS
temporary directory. Each run prints its log and screenshot folder. Keep these
artifacts outside Git. Cleanup removes the run's containers and anonymous
volumes and network on normal exit or test failure. After forced interruption,
check Docker for resources matching the exact seat-e2e run identifier.
