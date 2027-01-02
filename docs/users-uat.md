# User module UAT

| # | Task | Expected | Tester | Actual result | Pass/Fail |
|---|---|---|---|---|---|
| 1 | Register an account | Success message | | | |
| 2 | Register the same email again | "Already registered" | | | |
| 3 | Log in with a wrong password | Clear error | | | |
| 4 | Change name and phone | Saved after refresh | | | |
| 5 | Open /admin as a customer | Access denied | | | |
| 6 | As admin, search and edit a user | Change shown in list | | | |
| 7 | As admin, deactivate a user | That user cannot log in | | | |

## Findings and fixes

| Finding | Severity | Fix (commit) | Retested |
|---|---|---|---|