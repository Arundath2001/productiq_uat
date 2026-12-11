import express from "express";
import {
  createContainerCost,
  deleteContainerCost,
  getAllContainerCosts,
  getContainerCostById,
  getVoyageContainersForCost,
  getVoyageOptionsForCost,
  updateContainerCost,
} from "../controllers/containerCost.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/voyages", protectRoute, getVoyageOptionsForCost);
router.get("/voyage/:seaVoyageId", protectRoute, getVoyageContainersForCost);
router.post("/", protectRoute, createContainerCost);
router.get("/", protectRoute, getAllContainerCosts);
router.get("/:id", protectRoute, getContainerCostById);
router.put("/:id", protectRoute, updateContainerCost);
router.delete("/:id", protectRoute, deleteContainerCost);

export default router;
