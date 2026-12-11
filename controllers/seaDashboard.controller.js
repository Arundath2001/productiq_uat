import mongoose from "mongoose";
import SeaVoyage from "../models/seaVoyage.model.js";
import SeaBatchAssign from "../models/seaBatchAssign.model.js";
import SeaContainer from "../models/seaContainer.model.js";
import SeaBatch from "../models/seaBatch.model.js";

// Reporting months are UTC calendar months, based on voyage creation time.
export function reportingPeriod(query, now = new Date()) {
    const month = query.month === undefined ? now.getUTCMonth() + 1 : Number(query.month);
    const year = query.year === undefined ? now.getUTCFullYear() : Number(query.year);
    if (!Number.isInteger(month) || month < 1 || month > 12 ||
        !Number.isInteger(year) || year < 2000 || year > 2100 ||
        (query.month !== undefined && !/^\d{1,2}$/.test(query.month)) ||
        (query.year !== undefined && !/^\d{4}$/.test(query.year))) {
        throw new Error("month must be 1–12 and year must be 2000–2100");
    }
    return { month, year, start: new Date(Date.UTC(year, month - 1, 1)), end: new Date(Date.UTC(year, month, 1)) };
}

export function summarizeVoyages(voyages) {
    const companyCodes = new Set();
    const summary = { voyages: voyages.length, active: 0, completed: 0, companies: 0, products: 0, added: 0, pending: null, containers: 0, cbm: 0 };
    for (const voyage of voyages) {
        summary[voyage.status === "Completed" ? "completed" : "active"]++;
        for (const code of voyage.companyCodes) if (code) companyCodes.add(code);
        summary.products += voyage.products;
        summary.added += voyage.added;
        summary.containers += voyage.containers;
        summary.cbm += voyage.cbm;
    }
    summary.companies = companyCodes.size;
    summary.cbm = Math.round(summary.cbm * 1000) / 1000;
    return summary;
}

export const getSeaDashboard = async (req, res) => {
    if (req.user?.privilege?.code !== "ship_cargo_admin" && !req.user?.privilege?.superAdmin) {
        return res.status(403).json({ message: "Sea cargo admin access is required" });
    }
    const userBranch = req.user.branchId?._id || req.user.branchId;
    if (!mongoose.isValidObjectId(userBranch)) {
        return res.status(400).json({ message: "A branch is required for the dashboard" });
    }
    let period;
    try { period = reportingPeriod(req.query); }
    catch (error) { return res.status(400).json({ message: error.message }); }

    try {
        const branchId = new mongoose.Types.ObjectId(String(userBranch));
        const [voyages, inventory] = await Promise.all([
            SeaVoyage.aggregate([
                { $match: { branchId, createdAt: { $gte: period.start, $lt: period.end } } },
                { $sort: { createdAt: -1, _id: -1 } },
                { $lookup: { from: "lines", localField: "lineId", foreignField: "_id", as: "line" } },
                { $lookup: {
                    from: SeaBatchAssign.collection.name,
                    let: { voyageId: "$_id" },
                    pipeline: [
                        { $match: { branchId, status: { $ne: "cancelled" }, $expr: { $eq: ["$seaVoyageId", "$$voyageId"] } } },
                        { $group: { _id: null, products: { $sum: "$quantityLoaded" }, cbm: { $sum: "$totalCBM" }, companies: { $addToSet: "$companyCode" } } },
                    ], as: "cargo",
                } },
                { $lookup: {
                    from: SeaContainer.collection.name,
                    let: { voyageId: "$_id" },
                    pipeline: [{ $match: { branchId, $expr: { $eq: ["$seaVoyageId", "$$voyageId"] } } }, { $count: "count" }],
                    as: "containers",
                } },
                { $project: {
                    _id: 1, seaVoyageNumber: 1, seaVoyageName: 1, lineId: 1, status: 1, createdAt: 1,
                    line: { $ifNull: [{ $arrayElemAt: ["$line.lineName", 0] }, "Unknown shipping line"] },
                    products: { $ifNull: [{ $arrayElemAt: ["$cargo.products", 0] }, 0] },
                    cbm: { $ifNull: [{ $arrayElemAt: ["$cargo.cbm", 0] }, 0] },
                    companyCodes: { $ifNull: [{ $arrayElemAt: ["$cargo.companies", 0] }, []] },
                    containers: { $ifNull: [{ $arrayElemAt: ["$containers.count", 0] }, 0] },
                } },
            ]),
            // Current inventory is separate from the selected voyage month.
            SeaBatch.aggregate([
                { $match: { branchId, status: { $ne: "cancelled" } } },
                { $group: { _id: null, added: { $sum: "$loadedQuantity" }, pending: { $sum: "$availableQuantity" } } },
                { $project: { _id: 0, added: 1, pending: 1, products: { $add: ["$added", "$pending"] } } },
            ]),
        ]);
        const rows = voyages.map((voyage) => ({
            id: String(voyage._id), number: voyage.seaVoyageNumber, route: voyage.seaVoyageName,
            line: voyage.line, lineId: voyage.lineId, createdAt: voyage.createdAt,
            status: voyage.status === "completed" ? "Completed" : "Active",
            companyCodes: voyage.companyCodes.filter(Boolean), companies: voyage.companyCodes.filter(Boolean).length,
            products: voyage.products, added: voyage.products, pending: null,
            containers: voyage.containers, cbm: voyage.cbm,
        }));
        return res.json({
            success: true,
            period: { month: period.month, year: period.year, timezone: "UTC" },
            summary: summarizeVoyages(rows),
            inventory: inventory[0] || { products: 0, added: 0, pending: 0 },
            voyages: rows.map(({ companyCodes, ...voyage }) => voyage),
        });
    } catch (error) {
        console.error("Error loading sea dashboard:", error.message);
        return res.status(500).json({ message: "Unable to load the sea dashboard" });
    }
};
