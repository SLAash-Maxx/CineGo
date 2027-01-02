# Member 2: Movie Management — Quality, Static Analysis & Test Evidence

- **Module:** Movie Management (Member 2)
- **Branch:** `feature/movies`
- **Verification Date:** 2 January 2027
- **Purpose:** Verified static code analysis metrics, automated test counts, and applied design practices for PUSL3120 Group Report (D1).

---

## 1. Static Code Analysis Metrics

### 1.1 Backend — ESLint
Command executed against all 5 Member 2 backend JavaScript source files (`models/Movie.js`, `controllers/movieController.js`, `routes/movieRoutes.js`, `middleware/movieAuthMiddleware.js`, `seeds/moviesSeed.js`):

```powershell
.\node_modules\.bin\eslint.cmd --no-config-lookup --rule "no-unused-vars: warn" --rule "eqeqeq: warn" --rule "no-var: error" --rule "prefer-const: warn" models/Movie.js controllers/movieController.js routes/movieRoutes.js middleware/movieAuthMiddleware.js seeds/moviesSeed.js