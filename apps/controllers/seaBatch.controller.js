import mongoose from "mongoose";
import SavedCode from "../../models/savedCode.model.js";
import SeaBatch from "../../models/seaBatch.model.js";
import SeaBatchAssign from "../../models/seaBatchAssign.model.js";
import User from "../../models/user.model.js";
import { storeNotificationsForUsers } from "../../lib/notificationService.js";

export const createSeaBatch = async (req, res) => {
    try {
        const {
            productId,
            deliveryPaperNumber,
            supplierName,
            totalQuantity,
            quantityTypes,
            itemName,
            cbmCaluculationType,
            length,
            width,
            height,
            totalCBM,
            weight
        } = req.body;

        console.log(quantityTypes);

        let formatedQuantityTypes = quantityTypes;
        if (typeof formatedQuantityTypes === 'string') {
            try {
                formatedQuantityTypes = JSON.parse(quantityTypes)
            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Quantity Type"
                });
            }
        }

        if (!productId || !deliveryPaperNumber || !supplierName || !totalQuantity) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        let calculatedCBM = 0;

        if (cbmCaluculationType) {
            if (cbmCaluculationType === 'manual') {
                if (totalCBM != null && totalCBM !== "") {
                    if (Number(totalCBM) < 0) {
                        return res.status(400).json({
                            success: false,
                            message: "Valid total CBM is required for manual entry"
                        });
                    }
                    calculatedCBM = Number(totalCBM);
                }
            } else if (cbmCaluculationType === 'identical' || cbmCaluculationType === 'non-identical') {
                if (!length || !width || !height) {
                    return res.status(400).json({
                        success: false,
                        message: "Length, width, and height are required to calculate CBM"
                    });
                }
                calculatedCBM = SeaBatch.calculateCBM(
                    Number(length),
                    Number(width),
                    Number(height),
                    Number(totalQuantity),
                    cbmCaluculationType
                );
            } else {
                return res.status(400).json({
                    success: false,
                    message: "Invalid CBM calculation type"
                });
            }
        } else if (totalCBM != null && totalCBM !== "") {
            calculatedCBM = Math.max(0, Number(totalCBM));
        }

        const productDetails = await SavedCode.findById(productId).lean();

        if (!productDetails) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        const generateRandomBatchNumber = () => {
            const now = new Date();

            return now.getFullYear().toString().slice(-2) +
                (now.getMonth() + 1).toString().padStart(2, '0') +
                now.getDate().toString().padStart(2, '0') +
                now.getHours().toString().padStart(2, '0') +
                now.getMinutes().toString().padStart(2, '0') +
                now.getSeconds().toString().padStart(2, '0');
        }

        const isValidDeliveryPaper = deliveryPaperNumber && deliveryPaperNumber.trim() !== '' && deliveryPaperNumber.trim().toLowerCase() !== 'nil';

        const batchSuffix = isValidDeliveryPaper ? deliveryPaperNumber.trim() : generateRandomBatchNumber();

        const seaBatchNumber = productDetails.productCode + '-' + batchSuffix;

        console.log(seaBatchNumber);


        const existingSeaBatch = await SeaBatch.findOne({ seaBatchNumber }).lean();

        if (existingSeaBatch) {
            return res.status(400).json({
                success: false,
                message: `Sea batch with ${seaBatchNumber} already exists`
            });
        }

        // const deliveryPaperImage = req.files?.["deliveryPaperImage"]?.[0]?.path || null;
        // const productImages = req.files?.["productImages"]?.map(file => file.path) || [];

        const deliveryPaperImage = req.files?.["deliveryPaperImage"]?.[0]
            ? `${process.env.BASE_URL}/${req.files["deliveryPaperImage"][0].path.replace(/\\/g, '/')}`
            : null;

        const productImages = req.files?.["productImages"]?.map(file =>
            `${process.env.BASE_URL}/${file.path.replace(/\\/g, '/')}`
        ) || [];

        const newSeaBatch = new SeaBatch({
            seaBatchNumber,
            productId,
            deliveryPaperNumber,
            supplierName,
            itemName,
            totalQuantity: Number(totalQuantity),
            createdBy: req.user._id,
            branchId: req.user.branchId,
            availableQuantity: Number(totalQuantity),
            companyCode: productDetails.companyCode,
            productCode: productDetails.productCode,
            deliveryPaperImages: deliveryPaperImage,
            productImages,
            quantityTypes: formatedQuantityTypes,
            cbmCaluculationType: cbmCaluculationType || null,
            length: length ? Number(length) : null,
            width: width ? Number(width) : null,
            height: height ? Number(height) : null,
            weight: weight ? Number(weight) : 0,
            totalCBM: calculatedCBM
        });

        await newSeaBatch.save();

        const clients = await User.find({ role: "client", companyCode: productDetails.companyCode });
        const branchName = req.user.branchId?.branchName || "your branch";
        const notificationMessage = `A new sea cargo batch ${seaBatchNumber} for product code ${productDetails.productCode} has been received at ${branchName}`;

        await storeNotificationsForUsers({
            users: clients,
            message: notificationMessage,
            category: "normal",
            type: "upload",
            cargoType: "sea",
            branchId: req.user.branchId?._id || req.user.branchId,
            entityType: "SeaBatch",
            entityId: newSeaBatch._id,
            sentBy: req.user._id,
            metadata: {
                seaBatchNumber,
                productCode: productDetails.productCode,
                quantity: totalQuantity,
                quantityTypes: formatedQuantityTypes,
                totalCBM: calculatedCBM,
                weight: weight ? Number(weight) : 0
            },
        });

        res.status(201).json({
            success: true,
            message: "Sea batch created successfully",
            data: newSeaBatch
        });

    } catch (error) {
        console.log('Error in createSeaBatch controller', error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const deleteSeaBatch = async (req, res) => {
    try {
        const { seaBatchId } = req.params;

        console.log(typeof (seaBatchId), seaBatchId, req.params);


        const existingSeaBatch = await SeaBatch.findById(seaBatchId).lean();

        if (!existingSeaBatch) {
            return res.status(400).json({
                success: false,
                message: "Sea batch does not exist"
            });
        }

        await SeaBatchAssign.deleteMany({ seaBatchId: seaBatchId });

        await SeaBatch.findByIdAndDelete(seaBatchId);

        res.status(200).json({
            success: true,
            message: `${existingSeaBatch.seaBatchNumber} sea batch deleted successfully`
        });

    } catch (error) {
        console.log("Error in deleteSeaBatch controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}


export const getBatchesByBranch = async (req, res) => {
    try {

        const branchId = req.user.branchId;

        const status = req.query.status || 'active';
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const searchQuery = req.query.search || "";

        if (!branchId) {
            return res.status(404).json({
                success: false,
                message: "The user does not have a branch"
            });
        }

        const filter = { branchId, status }

        if (searchQuery) {
            filter.productCode = { $regex: searchQuery, $options: 'i' }
        }

        const totalCount = await SeaBatch.countDocuments(filter);

        const seaBatches = await SeaBatch.find(filter).limit(limit).skip(skip).lean();

        const totalPages = Math.ceil(totalCount / limit);

        res.status(200).json({
            success: true,
            message: `Batch details fetched successfully`,
            seaBatches,
            pagination: {
                currentPage: page,
                totalPages: totalPages,
                totalItems: totalCount,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            }
        })

    } catch (error) {
        console.log("Error in getBatchesByBranch controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getBatchDetails = async (req, res) => {
    try {
        const { seaBatchNumber } = req.params;
        const branchId = req.user.branchId;

        if (!branchId) {
            return res.status(404).json({
                success: false,
                message: "The user does not have a branch"
            });
        }

        const seaBatchDetails = await SeaBatch.findOne({ seaBatchNumber, branchId })
            .select('availableQuantity totalQuantity seaBatchNumber cbmCaluculationType length width height weight totalCBM itemName deliveryPaperNumber supplierName')
            .lean();

        if (!seaBatchDetails) {
            return res.status(404).json({
                success: false,
                message: "Sea batch not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Batch details fetched successfully",
            seaBatchDetails
        });

        console.log(seaBatchDetails);


    } catch (error) {
        console.log("Error in getSeaBatchDetails controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getSeaBatchByCompany = async (req, res) => {
    try {
        const companyCode = req.user.companyCode;
        const { branchId } = req.params;

        const status = req.query.status || 'active';
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const searchQuery = req.query.search || "";

        console.log(status);


        if (!companyCode) {
            return res.status(400).json({
                success: false,
                message: "The user does not have company code"
            });
        }

        const filter = { companyCode, branchId: new mongoose.Types.ObjectId(branchId), status }

        if (searchQuery) {
            filter.seaBatchNumber = { $regex: searchQuery, $options: 'i' }
        }

        const totalBatchCount = await SeaBatch.countDocuments(filter);
        const totalBatchPages = Math.ceil(totalBatchCount / limit);


        const seaBatches = await SeaBatch.aggregate([
            { $match: filter },
            {
                $lookup: {
                    from: "seabatchassigns",
                    localField: "_id",
                    foreignField: "seaBatchId",
                    as: "assignments"
                }
            },
            {
                $lookup: {
                    from: "seavoyages",
                    localField: "assignments.seaVoyageId",
                    foreignField: "_id",
                    as: "voyages"
                }
            },
            {
                $addFields: {
                    voyageNumbers: {
                        $map: {
                            input: "$voyages",
                            as: "voyage",
                            in: {
                                _id: "$$voyage._id",
                                seaVoyageNumber: "$$voyage.seaVoyageNumber"
                            }
                        }
                    }
                }
            },
            {
                $project: {
                    assignments: 0,
                    voyages: 0
                }
            },
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit }
        ]);


        res.status(200).json({
            success: true,
            message: "Batch and assignment details fetched successfully",
            seaBatches,
            pagination: {
                currentPage: page,
                totalPages: totalBatchPages,
                totalItems: totalBatchCount,
                hasNextPage: page < totalBatchPages,
                hasPrevPage: page > 1
            }
        });

    } catch (error) {
        console.log("Error in getSeaBatchByCompany controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getSeaBatchesByBranch = async (req, res) => {
    try {
        const { branchId } = req.params;

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.max(1, parseInt(req.query.limit) || 50);
        const skip = (page - 1) * limit;
        const searchQuery = String(req.query.search || "").trim();
        const containerStateParam = String(req.query.containerState || "").trim();
        const sortByParam = String(req.query.sortBy || "").trim();
        const sortDir = String(req.query.sortByIn || "desc").toLowerCase() === "asc" ? 1 : -1;
        const exportAll = req.query.exportAll === "true";
        const fromDate = String(req.query.fromDate || "").trim();
        const toDate = String(req.query.toDate || "").trim();

        const baseMatch = { branchId: new mongoose.Types.ObjectId(branchId) };

        if (fromDate || toDate) {
            const range = {};
            if (fromDate) {
                const start = new Date(`${fromDate}T00:00:00.000`);
                if (!Number.isNaN(start.getTime())) range.$gte = start;
            }
            const endTarget = toDate || fromDate;
            if (endTarget) {
                const end = new Date(`${endTarget}T23:59:59.999`);
                if (!Number.isNaN(end.getTime())) range.$lte = end;
            }
            if (Object.keys(range).length > 0) {
                baseMatch.createdAt = range;
            }
        }

        const postMatch = {};

        if (searchQuery) {
            postMatch.$or = [
                { seaBatchNumber: { $regex: searchQuery, $options: "i" } },
                { productCode: { $regex: searchQuery, $options: "i" } },
                { deliveryPaperNumber: { $regex: searchQuery, $options: "i" } },
                { companyCode: { $regex: searchQuery, $options: "i" } },
                { supplierName: { $regex: searchQuery, $options: "i" } },
                { itemName: { $regex: searchQuery, $options: "i" } },
                { "voyageNumbers.seaVoyageNumber": { $regex: searchQuery, $options: "i" } },
                { "seaContainers.seaContainerNumber": { $regex: searchQuery, $options: "i" } },
            ];
        }

        if (containerStateParam) {
            const requestedStates = containerStateParam
                .split(",")
                .map((s) => Number(s.trim()))
                .filter((n) => [1, 2, 3].includes(n));

            const allowedStates = new Set();
            for (const state of requestedStates) {
                if (state === 1) {
                    // 1 (Not Added): include unassigned (1) and partially assigned with remaining qty (2)
                    allowedStates.add(1);
                    allowedStates.add(2);
                } else if (state === 2) {
                    // 2 (Partially Added)
                    allowedStates.add(2);
                } else if (state === 3) {
                    // 3 (Added / Fully Loaded)
                    allowedStates.add(3);
                }
            }

            if (allowedStates.size > 0) {
                postMatch.containerState = { $in: Array.from(allowedStates) };
            }
        }

        const sortFieldMap = {
            createdAt: "createdAt",
            productCode: "productCode",
            deliveryPaperNumber: "deliveryPaperNumber",
            supplierName: "supplierName",
            assignmentStatusBadge: "remainingQty",
            containerNumbersText: "seaContainers.0.seaContainerNumber",
            voyageNumbersText: "voyageNumbers.0.seaVoyageNumber",
            totalQuantity: "totalQuantity",
            totalCBM: "totalCBM",
            itemName: "itemName",
        };
        const mappedSortField = sortFieldMap[sortByParam];
        const sortStage = mappedSortField
            ? { [mappedSortField]: sortDir, createdAt: -1 }
            : { createdAt: -1 };

        const pipeline = [
            { $match: baseMatch },
            {
                $lookup: {
                    from: "seabatchassigns",
                    localField: "_id",
                    foreignField: "seaBatchId",
                    as: "assignments"
                }
            },
            {
                $lookup: {
                    from: "seavoyages",
                    localField: "assignments.seaVoyageId",
                    foreignField: "_id",
                    as: "voyages"
                }
            },
            {
                $lookup: {
                    from: "seacontainers",
                    localField: "assignments.seaContainerId",
                    foreignField: "_id",
                    as: "seacontainers"
                }
            },
            {
                $addFields: {
                    voyageNumbers: {
                        $map: {
                            input: "$voyages",
                            as: "voyage",
                            in: {
                                _id: "$$voyage._id",
                                seaVoyageNumber: "$$voyage.seaVoyageNumber"
                            }
                        }
                    },
                    seaContainers: {
                        $map: {
                            input: "$seacontainers",
                            as: "seacontainer",
                            in: {
                                id: "$$seacontainer._id",
                                seaContainerNumber: "$$seacontainer.containerNumber"
                            }
                        }
                    },
                    containerAssignments: {
                        $map: {
                            input: "$assignments",
                            as: "assign",
                            in: {
                                containerId: "$$assign.seaContainerId",
                                quantityLoaded: "$$assign.quantityLoaded",
                                containerNumber: {
                                    $let: {
                                        vars: {
                                            matched: {
                                                $arrayElemAt: [
                                                    {
                                                        $filter: {
                                                            input: "$seacontainers",
                                                            as: "c",
                                                            cond: { $eq: ["$$c._id", "$$assign.seaContainerId"] }
                                                        }
                                                    },
                                                    0
                                                ]
                                            }
                                        },
                                        in: "$$matched.containerNumber"
                                    }
                                }
                            }
                        }
                    },
                    assignedQuantity: {
                        $sum: "$assignments.quantityLoaded"
                    },
                    loadedQty: {
                        $cond: [
                            { $gt: [{ $size: "$assignments" }, 0] },
                            { $sum: "$assignments.quantityLoaded" },
                            { $ifNull: ["$loadedQuantity", 0] }
                        ]
                    },
                    hasContainer: {
                        $or: [
                            { $gt: [{ $size: "$seacontainers" }, 0] },
                            { $gt: [{ $ifNull: ["$loadedQuantity", 0] }, 0] }
                        ]
                    },
                    totalCBM: {
                        $ifNull: [
                            "$totalCBM",
                            { $sum: "$assignments.totalCBM" }
                        ]
                    }
                }
            },
            {
                $addFields: {
                    remainingQty: {
                        $max: [
                            0,
                            { $subtract: [{ $ifNull: ["$totalQuantity", 0] }, "$loadedQty"] }
                        ]
                    }
                }
            },
            {
                $addFields: {
                    containerState: {
                        $switch: {
                            branches: [
                                {
                                    case: {
                                        $and: [
                                            "$hasContainer",
                                            { $gt: ["$remainingQty", 0] }
                                        ]
                                    },
                                    then: 2
                                },
                                {
                                    case: {
                                        $eq: ["$loadingStatus", "partially-loaded"]
                                    },
                                    then: 2
                                },
                                {
                                    case: {
                                        $or: [
                                            "$hasContainer",
                                            { $eq: ["$loadingStatus", "fully-loaded"] }
                                        ]
                                    },
                                    then: 3
                                }
                            ],
                            default: 1
                        }
                    }
                }
            },
            ...(Object.keys(postMatch).length > 0 ? [{ $match: postMatch }] : []),
            {
                $project: {
                    assignments: 0,
                    voyages: 0,
                    seacontainers: 0
                }
            },
            { $sort: sortStage },
        ];

        if (exportAll) {
            const seaBatches = await SeaBatch.aggregate(pipeline);
            return res.status(200).json({
                success: true,
                message: "Batch and assignment details fetched successfully",
                seaBatches,
                pagination: {
                    currentPage: 1,
                    totalPages: 1,
                    totalItems: seaBatches.length,
                    hasNextPage: false,
                    hasPrevPage: false
                }
            });
        }

        const aggregated = await SeaBatch.aggregate([
            ...pipeline,
            {
                $facet: {
                    metadata: [{ $count: "total" }],
                    data: [{ $skip: skip }, { $limit: limit }]
                }
            }
        ]);

        const totalBatchCount = aggregated[0]?.metadata?.[0]?.total || 0;
        const seaBatches = aggregated[0]?.data || [];
        const totalBatchPages = Math.max(1, Math.ceil(totalBatchCount / limit));

        res.status(200).json({
            success: true,
            message: "Batch and assignment details fetched successfully",
            seaBatches,
            pagination: {
                currentPage: page,
                totalPages: totalBatchPages,
                totalItems: totalBatchCount,
                hasNextPage: page < totalBatchPages,
                hasPrevPage: page > 1
            }
        });

    } catch (error) {
        console.log("Error in getSeaBatchesByBranch controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

// Simplified version - focused on the fields being edited from your frontend
export const updateSeaBatch = async (req, res) => {
    try {
        const { seaBatchId } = req.params;
        const {
            deliveryPaperNumber,
            supplierName,
            totalCBM,
            itemName,
            seaContainers,
            voyageNumbers,
            cbmCaluculationType,
            length,
            width,
            height,
            weight
        } = req.body;

        console.log(deliveryPaperNumber, supplierName, totalCBM, itemName, seaContainers, voyageNumbers);


        // Validate seaBatchId
        if (!seaBatchId) {
            return res.status(400).json({
                success: false,
                message: "Sea batch ID is required"
            });
        }

        // Find the existing sea batch
        const existingSeaBatch = await SeaBatch.findById(seaBatchId);

        if (!existingSeaBatch) {
            return res.status(404).json({
                success: false,
                message: "Sea batch not found"
            });
        }

        // Prepare update object
        const updateData = {};

        if (deliveryPaperNumber !== undefined) {
            updateData.deliveryPaperNumber = deliveryPaperNumber;
        }

        if (supplierName !== undefined) {
            updateData.supplierName = supplierName;
        }

        if (itemName !== undefined) {
            updateData.itemName = itemName;
        }

        if (seaContainers !== undefined) {
            updateData.seaContainers = seaContainers;
        }

        if (voyageNumbers !== undefined) {
            updateData.voyageNumbers = voyageNumbers;
        }

        if (cbmCaluculationType !== undefined) {
            updateData.cbmCaluculationType = cbmCaluculationType;
        }

        if (length !== undefined) {
            updateData.length = length !== null && length !== '' ? parseFloat(length) : null;
        }

        if (width !== undefined) {
            updateData.width = width !== null && width !== '' ? parseFloat(width) : null;
        }

        if (height !== undefined) {
            updateData.height = height !== null && height !== '' ? parseFloat(height) : null;
        }

        if (weight !== undefined) {
            updateData.weight = weight !== null && weight !== '' ? parseFloat(weight) : 0;
        }

        const calcType = cbmCaluculationType !== undefined ? cbmCaluculationType : existingSeaBatch.cbmCaluculationType;

        if (calcType === 'manual') {
            if (totalCBM !== undefined && totalCBM !== null && totalCBM !== '') {
                updateData.totalCBM = parseFloat(totalCBM);
            }
        } else if (calcType === 'identical' || calcType === 'non-identical') {
            const l = length !== undefined ? parseFloat(length) : existingSeaBatch.length;
            const w = width !== undefined ? parseFloat(width) : existingSeaBatch.width;
            const h = height !== undefined ? parseFloat(height) : existingSeaBatch.height;
            const qty = existingSeaBatch.totalQuantity;

            if (totalCBM !== undefined && totalCBM !== null && totalCBM !== '') {
                updateData.totalCBM = parseFloat(totalCBM);
            } else if (l && w && h) {
                updateData.totalCBM = SeaBatch.calculateCBM(l, w, h, qty, calcType);
            }
        } else if (totalCBM !== undefined && totalCBM !== null && totalCBM !== '') {
            updateData.totalCBM = parseFloat(totalCBM);
        }

        // Update the sea batch
        const updatedSeaBatch = await SeaBatch.findByIdAndUpdate(
            seaBatchId,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        res.status(200).json({
            success: true,
            message: "Sea batch updated successfully",
            seaBatch: updatedSeaBatch
        });

    } catch (error) {
        console.log('Error in updateSeaBatch controller', error.message);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message
        });
    }
};
