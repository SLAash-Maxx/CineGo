const router = require("express").Router();
const users = require("../controllers/userController");
const { requireAuth } = require("../middleware/auth");

router.use(requireAuth);

router.get("/me", users.getMe);
router.put("/me", users.updateMe);

module.exports = router;