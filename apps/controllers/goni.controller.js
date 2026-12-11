import Goni from "../../models/Goni.model.js";
import Company from "../../models/company.model.js";

export const createGoni = async (req, res) => {
    try {
        const { goniName, companyId, branchId } = req.body;

        console.log(req.user.branchId, "goni branch test");


        if (!goniName || !companyId || !branchId) {
            return res.status(400).json({ message: "Goni Name and Company Code are required field!" });
        }

        // const existingGoni = await Goni.findOne({ goniName, branchId });

        // if (existingGoni) {
        //     return res.status(400).json({ message: "Goni already exists in this branch!" })
        // }

        const newGoni = new Goni({
            goniName,
            companyId,
            createdBy: req.user._id,
            branchId: branchId
        });

        await newGoni.save();

        res.status(201).json({ message: "Goni created successfully", newGoni });

    } catch (error) {
        console.log("Error in createGoni controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getGoniDetails = async (req, res) => {
    try {
        const { branchId } = req.params;
        const search = String(req.query.search || "").trim();
        const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.max(1, parseInt(req.query.limit, 10) || 25);

        const filter = { branchId };
        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");
            const matchingCompanyIds = await Company.find({ companyCode: regex }).distinct("_id");
            filter.$or = [
                { goniName: regex },
                { companyId: { $in: matchingCompanyIds } },
            ];
        }

        const totalItems = await Goni.countDocuments(filter);
        const totalPages = Math.max(1, Math.ceil(totalItems / limit));
        const safePage = Math.min(page, totalPages);

        let query = Goni.find(filter)
            .populate('createdBy', 'username')
            .populate('companyId', 'companyCode');

        if (hasPagination) {
            query = query.skip((safePage - 1) * limit).limit(limit);
        }

        const gonies = await query;

        res.status(200).json({
            message: "Goni fetched successfully",
            gonies,
            pagination: {
                currentPage: hasPagination ? safePage : 1,
                totalPages: hasPagination ? totalPages : 1,
                totalItems,
                itemsPerPage: hasPagination ? limit : totalItems,
                hasNextPage: hasPagination ? safePage < totalPages : false,
                hasPrevPage: hasPagination ? safePage > 1 : false,
            }
        });
    } catch (error) {
        console.log("Error in getGoniDetails controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const deleteGoni = async (req, res) => {
    try {
        const { goniId } = req.params;

        if (!goniId) {
            return res.status(400).json({ message: "Goni ID is required!" });
        }

        const goniDetails = await Goni.findById(goniId);

        if (!goniDetails) {
            return res.status(400).json({ message: "Goni does not exist!" })
        }

        await Goni.findByIdAndDelete(goniId);

        res.status(200).json({ message: "Goni deleted successfully" });


    } catch (error) {
        console.log("Error in deleteGoni controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}