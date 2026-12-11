import mongoose from "mongoose";
import ContainerCost from "../models/containerCost.model.js";
import SeaVoyage from "../models/seaVoyage.model.js";
import SeaContainer from "../models/seaContainer.model.js";
import SeaBatchAssign from "../models/seaBatchAssign.model.js";

const getBranchId = (req) => req.user?.branchId?._id || req.user?.branchId || null;

export const getVoyageOptionsForCost = async (req, res) => {
  try {
    const branchId = getBranchId(req);
    if (!branchId) {
      return res.status(400).json({ message: "Branch ID is required" });
    }

    const voyages = await SeaVoyage.find({ branchId })
      .select("_id seaVoyageNumber seaVoyageName status createdAt")
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({ voyages });
  } catch (error) {
    console.error("Error fetching sea voyages for container cost:", error.message);
    res.status(500).json({ message: "Failed to load sea voyages" });
  }
};

export const getVoyageContainersForCost = async (req, res) => {
  try {
    const branchId = getBranchId(req);
    const { seaVoyageId } = req.params;
    if (!mongoose.isValidObjectId(seaVoyageId)) {
      return res.status(400).json({ message: "Invalid sea voyage ID" });
    }

    const voyage = await SeaVoyage.findOne({ _id: seaVoyageId, branchId })
      .select("_id seaVoyageNumber seaVoyageName status")
      .lean();

    if (!voyage) {
      return res.status(404).json({ message: "Sea voyage not found" });
    }

    const [containers, assignments] = await Promise.all([
      SeaContainer.find({ seaVoyageId, branchId }).sort({ createdAt: 1 }).lean(),
      SeaBatchAssign.find({ seaVoyageId, branchId, status: { $ne: "cancelled" } })
        .select("seaContainerId companyCode")
        .lean(),
    ]);

    const companyMap = new Map();
    for (const item of assignments) {
      const cid = String(item.seaContainerId);
      if (!companyMap.has(cid)) companyMap.set(cid, new Set());
      if (item.companyCode) companyMap.get(cid).add(item.companyCode.trim());
    }

    const formattedContainers = containers.map((container) => {
      const companies = Array.from(companyMap.get(String(container._id)) || []);
      const customerName =
        companies.length === 0 ? "" : companies.length === 1 ? companies[0] : "MIX";
      return {
        seaContainerId: container._id,
        containerNumber: container.containerNumber || "",
        customerName,
      };
    });

    res.status(200).json({ voyage, containers: formattedContainers });
  } catch (error) {
    console.error("Error fetching voyage containers:", error.message);
    res.status(500).json({ message: "Failed to load voyage containers" });
  }
};

export const createContainerCost = async (req, res) => {
  try {
    const branchId = getBranchId(req);
    if (!branchId) {
      return res.status(400).json({ message: "Branch ID is required" });
    }

    const title = String(req.body.title || "").trim();
    if (!title) {
      return res.status(400).json({ message: "Sheet title is required" });
    }

    const doc = await ContainerCost.create({
      branchId,
      createdBy: req.user._id,
      seaVoyageId: req.body.seaVoyageId || null,
      title,
      voyageName: req.body.voyageName || "",
      portName: req.body.portName || "SOHAR",
      containers: Array.isArray(req.body.containers) ? req.body.containers : [],
      extraCharges: Array.isArray(req.body.extraCharges) ? req.body.extraCharges : [],
    });

    res.status(201).json(doc);
  } catch (error) {
    console.error("Error creating container cost:", error.message);
    res.status(500).json({ message: "Failed to create container cost sheet" });
  }
};

export const getAllContainerCosts = async (req, res) => {
  try {
    const branchId = getBranchId(req);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const search = String(req.query.search || "").trim();

    const filter = { branchId };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [
        { title: regex },
        { voyageName: regex },
        { portName: regex },
        { "containers.customerName": regex },
        { "containers.containerNumber": regex },
      ];
    }

    const totalItems = await ContainerCost.countDocuments(filter);
    const totalPages = Math.max(Math.ceil(totalItems / limit), 1);
    const currentPage = Math.min(page, totalPages);

    const items = await ContainerCost.find(filter)
      .populate("branchId", "branchName")
      .populate("seaVoyageId", "seaVoyageNumber seaVoyageName")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .lean();

    res.status(200).json({
      items,
      pagination: {
        currentPage,
        totalPages,
        totalItems,
        limit,
      },
    });
  } catch (error) {
    console.error("Error fetching container costs:", error.message);
    res.status(500).json({ message: "Failed to fetch container cost sheets" });
  }
};

export const getContainerCostById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid container cost ID" });
    }

    const doc = await ContainerCost.findOne({
      _id: id,
      branchId: getBranchId(req),
    })
      .populate("branchId", "branchName")
      .populate("seaVoyageId", "seaVoyageNumber seaVoyageName")
      .lean();

    if (!doc) {
      return res.status(404).json({ message: "Container cost sheet not found" });
    }

    res.status(200).json(doc);
  } catch (error) {
    console.error("Error fetching container cost:", error.message);
    res.status(500).json({ message: "Failed to fetch container cost sheet" });
  }
};

export const updateContainerCost = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid container cost ID" });
    }

    const updated = await ContainerCost.findOneAndUpdate(
      { _id: id, branchId: getBranchId(req) },
      {
        $set: {
          seaVoyageId: req.body.seaVoyageId || null,
          title: req.body.title,
          voyageName: req.body.voyageName || "",
          portName: req.body.portName || "SOHAR",
          containers: Array.isArray(req.body.containers) ? req.body.containers : [],
          extraCharges: Array.isArray(req.body.extraCharges) ? req.body.extraCharges : [],
        },
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ message: "Container cost sheet not found" });
    }

    res.status(200).json(updated);
  } catch (error) {
    console.error("Error updating container cost:", error.message);
    res.status(500).json({ message: "Failed to update container cost sheet" });
  }
};

export const deleteContainerCost = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid container cost ID" });
    }

    const deleted = await ContainerCost.findOneAndDelete({
      _id: id,
      branchId: getBranchId(req),
    });

    if (!deleted) {
      return res.status(404).json({ message: "Container cost sheet not found" });
    }

    res.status(200).json({ message: "Container cost sheet deleted" });
  } catch (error) {
    console.error("Error deleting container cost:", error.message);
    res.status(500).json({ message: "Failed to delete container cost sheet" });
  }
};
