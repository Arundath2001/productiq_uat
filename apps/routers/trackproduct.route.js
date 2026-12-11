import express from "express";
import { trackProduct, trackProductsBulk } from "../controllers/trackproduct.controller.js";

const router = express.Router();

router.post("/bulk", trackProductsBulk);
router.get("/:trackingNumber", trackProduct);

export default router