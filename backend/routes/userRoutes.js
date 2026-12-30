const router = require("express").Router();
const users = require("../controllers/userController");
const { requireAuth, requireRole } = require("../middleware/auth");

router.use(requireAuth);

router.get("/me", users.getMe);
router.put("/me", users.updateMe);

router.get("/", requireRole("admin"), users.listUsers);

module.exports = router;