import express from "express";
import { assignUserPrivilege, create, list, remove, update } from "../controllers/privilege.controller.js";
import { protectRoute, requireMasterPrivilege } from "../middleware/auth.middleware.js";

const router = express.Router();
router.use(protectRoute, requireMasterPrivilege);
router.get("/", list);
router.post("/", create);
router.put("/assign/:userId", assignUserPrivilege);
router.put("/:privilegeId", update);
router.delete("/:privilegeId", remove);

export default router;
