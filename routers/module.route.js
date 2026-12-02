import express from "express";
import { rulesList, updateRules } from "../controllers/privilege.controller.js";
import { protectRoute, requireMasterPrivilege } from "../middleware/auth.middleware.js";

const router = express.Router();
router.use(protectRoute, requireMasterPrivilege);
router.get("/rules", rulesList);
router.post("/rules", updateRules);

export default router;
