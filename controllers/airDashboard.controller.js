import mongoose from "mongoose";
import Voyage from "../models/voyage.model.js";
import UploadedProduct from "../models/uploadedProduct.model.js";
import Package from "../models/package.model.js";
import { reportingPeriod } from "./seaDashboard.controller.js";

export function summarizeAirVoyages(voyages) {
  const companyCodes = new Set();
  const summary = {
    voyages: voyages.length,
    active: 0,
    completed: 0,
    companies: 0,
    products: 0,
    added: 0,
    pending: null,
    packages: 0,
    weight: 0,
  };

  for (const voyage of voyages) {
    summary[voyage.status === "Completed" ? "completed" : "active"]++;
    for (const code of voyage.companyCodes) if (code) companyCodes.add(code);
    summary.products += voyage.products;
    summary.added += voyage.added;
    summary.packages += voyage.packages;
    summary.weight += voyage.weight;
  }

  summary.companies = companyCodes.size;
  summary.weight = Math.round(summary.weight * 100) / 100;
  return summary;
}

export const getAirDashboard = async (req, res) => {
  if (req.user?.privilege?.code !== "air_cargo_admin" && !req.user?.privilege?.superAdmin) {
    return res.status(403).json({ message: "Air cargo admin access is required" });
  }

  const userBranch = req.user.branchId?._id || req.user.branchId;
  if (!mongoose.isValidObjectId(userBranch)) {
    return res.status(400).json({ message: "A branch is required for the dashboard" });
  }

  let period;
  try {
    period = reportingPeriod(req.query);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  try {
    const branchId = new mongoose.Types.ObjectId(String(userBranch));

    const [voyages, pendingProductsCount, packedPackages] = await Promise.all([
      Voyage.aggregate([
        { $match: { branchId, createdAt: { $gte: period.start, $lt: period.end } } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $lookup: { from: "airlines", localField: "airlineId", foreignField: "_id", as: "airline" } },
        {
          $lookup: {
            from: UploadedProduct.collection.name,
            let: { voyageId: "$_id" },
            pipeline: [
              { $match: { branchId, $expr: { $eq: ["$voyageId", "$$voyageId"] } } },
              {
                $group: {
                  _id: null,
                  products: { $sum: 1 },
                  weight: { $sum: { $ifNull: ["$weight", 0] } },
                  companies: { $addToSet: "$clientCompany" },
                },
              },
            ],
            as: "cargo",
          },
        },
        {
          $lookup: {
            from: Package.collection.name,
            let: { voyageId: "$_id" },
            pipeline: [
              { $match: { branchId, $expr: { $eq: ["$voyageId", "$$voyageId"] } } },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  packedProducts: { $sum: { $size: { $ifNull: ["$products", []] } } },
                },
              },
            ],
            as: "packages",
          },
        },
        {
          $project: {
            _id: 1,
            voyageNumber: 1,
            voyageName: 1,
            airlineId: 1,
            status: 1,
            createdAt: 1,
            airline: { $ifNull: [{ $arrayElemAt: ["$airline.airlineName", 0] }, ""] },
            products: { $ifNull: [{ $arrayElemAt: ["$cargo.products", 0] }, 0] },
            weight: { $ifNull: [{ $arrayElemAt: ["$cargo.weight", 0] }, 0] },
            companyCodes: { $ifNull: [{ $arrayElemAt: ["$cargo.companies", 0] }, []] },
            packages: { $ifNull: [{ $arrayElemAt: ["$packages.count", 0] }, 0] },
            added: { $ifNull: [{ $arrayElemAt: ["$packages.packedProducts", 0] }, 0] },
          },
        },
      ]),
      UploadedProduct.countDocuments({ branchId, status: "pending" }),
      Package.aggregate([
        { $match: { branchId, status: "packed" } },
        { $project: { count: { $size: { $ifNull: ["$products", []] } } } },
        { $group: { _id: null, added: { $sum: "$count" } } },
      ]),
    ]);

    const rows = voyages.map((voyage) => ({
      id: String(voyage._id),
      number: voyage.voyageNumber,
      route: voyage.voyageName,
      airline: voyage.airline,
      airlineId: voyage.airlineId,
      createdAt: voyage.createdAt,
      status: voyage.status === "completed" ? "Completed" : "Active",
      companyCodes: voyage.companyCodes.filter(Boolean),
      companies: voyage.companyCodes.filter(Boolean).length,
      products: voyage.products,
      added: voyage.added,
      pending: null,
      packages: voyage.packages,
      weight: Math.round((voyage.weight || 0) * 100) / 100,
    }));

    const packedCount = Math.min(packedPackages[0]?.added || 0, pendingProductsCount);
    const inventory = {
      products: pendingProductsCount,
      added: packedCount,
      pending: Math.max(0, pendingProductsCount - packedCount),
    };

    return res.json({
      success: true,
      period: { month: period.month, year: period.year, timezone: "UTC" },
      summary: summarizeAirVoyages(rows),
      inventory,
      voyages: rows.map(({ companyCodes, ...voyage }) => voyage),
    });
  } catch (error) {
    console.error("Error loading air dashboard:", error.message);
    return res.status(500).json({ message: "Unable to load the air dashboard" });
  }
};
