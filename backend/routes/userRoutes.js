const router = require("express").Router();
const users = require("../controllers/userController");
const { requireAuth, requireRole } = require("../middleware/auth");

router.use(requireAuth);

router.get("/me", users.getMe);
router.put("/me", users.updateMe);

router.get("/", requireRole("admin"), users.listUsers);
router.post("/", requireRole("admin"), users.createUser);
router.get("/:id", requireRole("admin"), users.getUser);
router.put("/:id", requireRole("admin"), users.updateUser);
router.delete("/:id", requireRole("admin"), users.deactivateUser);

module.exports = router;