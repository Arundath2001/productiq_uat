import { Router } from "express";
import * as controller from "../controllers/options.controller.js";
import { protectRoute } from "../../middleware/auth.middleware.js";

const router = Router();
router.use(protectRoute);
router
    .get("/voyage", controller.voyage)
    .get("/company", controller.company)
    .get("/product-code", controller.productCode);

export default router;
