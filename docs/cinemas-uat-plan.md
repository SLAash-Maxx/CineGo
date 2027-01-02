# Member 3: Cinema & Hall Management — Student UAT Protocol & Evidence Log

- **Module:** Cinema & Hall Management (`feature/cinemas`)
- **Owner:** Member 3
- **Reference:** PUSL3120 Assessment Brief (p. 7 — Usability Testing) & Master Playbook (p. 16)

---

## 1. Ethical Compliance & Participant Rules

1. **Participants:** Consenting fellow university students only (no real cinema staff or external end-users).
2. **Target Group Size:** 3–5 student testers (record exact participant count below after running the session).
3. **Data Safety:** Strictly fictional Sri Lankan branch names, addresses, and phone numbers (e.g., `CineGo Colombo Central`, `+94 11 555 0101`). No real personal data is entered or stored.
4. **Voluntary Consent:** Participants are briefed on the purpose of the test, informed that participation is voluntary, and may stop at any time. Responses are recorded anonymously as `P1`, `P2`, `P3`, etc.

---

## 2. Test Protocol

1. **Environment:** Local CineGo stack (`docker compose up -d --build` at `http://localhost:8080`, or hot-reload dev at `http://localhost:5173`) seeded with `node backend/seeds/cinemasSeed.js`.
2. **Think-Aloud Observation:** Each student tester completes the Admin and Customer tasks below without hints while the observer notes completion time, friction points, and error messages.
3. **Post-Test Feedback:** Ask each participant (a) what felt clear, (b) what was confusing, and (c) one UI improvement they would suggest.

---

## 3. UAT Task Scenarios

### 3.1 Admin Tasks (`/admin/cinemas` — logged in as Admin)
| Task ID | Scenario | Expected Outcome |
|---|---|---|
| **UAT-A1** | Search for `"Kandy"` and filter by status `"Active only"`, then clear filters | Table narrows to matching branch and restores all branches on Clear |
| **UAT-A2** | Click **Add Cinema**, submit empty form first, then enter valid fictional branch details and save | Inline validation errors appear on empty submit; valid submit creates branch with success banner |
| **UAT-A3** | Click **Edit** on a cinema branch, update its address, and save | Updated address persists across page refresh |
| **UAT-A4** | Click **Deactivate** on a test branch, review confirmation modal, confirm, then click **Activate** | Branch switches to `Inactive` (preserved in DB, not hard-deleted) and reactivates cleanly |
| **UAT-A5** | Click **Halls** on a cinema row, add a new hall (`IMAX`), try adding a duplicate hall name, then deactivate the test hall | First hall succeeds; duplicate returns `409` conflict banner; deactivation preserves hall as `Inactive` |

### 3.2 Customer Tasks (`/cinemas` — public / customer view)
| Task ID | Scenario | Expected Outcome |
|---|---|---|
| **UAT-C1** | Filter cinema branches by city (`Colombo`) and search by street name | Only matching active branches are displayed |
| **UAT-C2** | Click **View Halls** on a cinema card | Expandable drawer loads active halls, screen type badges, and seat-derived capacities |
| **UAT-C3** | Click **Showtimes** on a hall item and verify keyboard (`Tab` / `Enter`) navigation | Navigates cleanly to `/showtimes?cinemaId=...&hallId=...` with visible keyboard focus rings |

---

## 4. Session Results & Modifications Log

> **Important:** Fill in only after running the live session with consenting student testers. Do not fabricate participant counts or results.

- **Date Conducted:** _TBD (record actual date)_
- **Number of Student Participants:** _TBD (e.g., 4 consenting students)_
- **University Ethical Requirements Met:** Yes (consenting students only, anonymous IDs, fictional data)

| Participant | Tasks Completed | Friction / Issues Observed | Resultant Modification Made |
|---|---|---|---|
| `P1` | _e.g. 8/8_ | _Record actual observation_ | _Record fix or "None needed"_ |
| `P2` | _e.g. 8/8_ | _Record actual observation_ | _Record fix or "None needed"_ |
| `P3` | _e.g. 8/8_ | _Record actual observation_ | _Record fix or "None needed"_ |
