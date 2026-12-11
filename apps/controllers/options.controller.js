import mongoose from "mongoose";
import Voyage from "../../models/voyage.model.js";
import UploadedProduct from "../../models/uploadedProduct.model.js";

function scope(req, res, idKey) {
    const id = req.query[idKey];
    const status = req.query.status || "pending";
    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
        res.status(400).json({ message: `A valid ${idKey} is required` });
        return null;
    }
    if (!["pending", "completed"].includes(status)) {
        res.status(400).json({ message: "Invalid voyage status" });
        return null;
    }
    return { [idKey]: new mongoose.Types.ObjectId(id), status };
}

const toOptions = (values) => values
    .filter(value => typeof value === "string" && value.length > 0)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map(value => ({ value, label: value }));

export const voyage = async (req, res) => {
    const filter = scope(req, res, "branchId");
    if (!filter) return;
    try {
        const rows = await Voyage.find(filter)
            .select("_id voyageNumber voyageName").sort({ voyageNumber: 1, _id: 1 }).lean();
        return res.json({ options: rows.map(row => ({
            value: String(row._id),
            label: [row.voyageNumber, row.voyageName].filter(Boolean).join(" - "),
        })) });
    } catch (error) {
        console.error("Voyage options failed:", error);
        return res.status(500).json({ message: "Unable to load voyage options" });
    }
};

export const company = async (req, res) => {
    const filter = scope(req, res, "voyageId");
    if (!filter) return;
    try {
        const values = await UploadedProduct.distinct("clientCompany", filter);
        return res.json({ options: toOptions(values) });
    } catch (error) {
        console.error("Company options failed:", error);
        return res.status(500).json({ message: "Unable to load company options" });
    }
};

export const productCode = async (req, res) => {
    const filter = scope(req, res, "voyageId");
    if (!filter) return;
    if (typeof req.query.companyCode !== "string" || !req.query.companyCode.trim()) {
        return res.status(400).json({ message: "companyCode is required" });
    }
    filter.clientCompany = req.query.companyCode;
    try {
        const values = await UploadedProduct.distinct("productCode", filter);
        return res.json({ options: toOptions(values) });
    } catch (error) {
        console.error("Product code options failed:", error);
        return res.status(500).json({ message: "Unable to load product code options" });
    }
};
