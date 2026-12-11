import Package from "../../models/package.model.js";
import UploadedProduct from "../../models/uploadedProduct.model.js";
import Goni from "../../models/Goni.model.js";

export const getPackagesByGoniAndVoyage = async (req, res) => {
    try {

        const { voyageId, goniId } = req.body;

        const packages = await Package.find({ voyageId, goniId }).populate('goniId', 'goniName');
        
        const totalWeight = packages.reduce((sum, pkg) => sum + (Number(pkg.packageWeight) || 0), 0);

        res.status(201).json({ message: "Packages fetched successfully", packages, totalWeight });

    } catch (error) {

        console.log('Error in getPackes controller', error.message);
        res.status(500).json({ message: "Internal server error" });

    }
}


export const createPackage = async (req, res) => {
    try {
        const { voyageId, goniId, goniNumber, branchId } = req.body;

        if (!voyageId || !goniId || !goniNumber || !branchId) {
            return res.status(400).json({ message: "All are required fields!" });
        }

        const exisitngPackage = await Package.findOne({ voyageId, goniId, goniNumber, branchId }).populate('goniId', 'goniName');

        if (exisitngPackage) {
            return res.status(400).json({ message: `${exisitngPackage.goniId.goniName} with Goni ${goniNumber} already exists for this voyage` });
        }

        const newPackage = new Package({
            voyageId,
            goniId,
            goniNumber: parseInt(goniNumber),
            packagedBy: req.user.id,
            products: [],
            branchId
        });

        await newPackage.save();

        res.status(201).json({ message: "Package created successfully!", data: newPackage });

    } catch (error) {
        console.log("Error in createPackage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const uploadToPackage = async (req, res) => {
    try {
        const { packageId } = req.params;
        const { productId } = req.body;

        if (!productId) {
            return res.status(400).json({ message: "ProductId is requird!" });
        }

        const packageData = await Package.findById(packageId);

        if (!packageData) {
            return res.status(400).json({ message: "Package not found!" });
        }

        if (packageData.status === "shipped") {
            return res.status(400).json({ message: "Cannot add products to shipped packages!" });
        }

        const product = await UploadedProduct.findById(productId);

        if (!product) {
            return res.status(400).json({ message: "Product not found!" });
        }


        if (packageData.products.includes(productId)) {
            return res.status(400).json({ message: "Product already added to this package!" });
        }

        const existingPackage = await Package.findOne({ products: productId, _id: { $ne: packageId } });

        if (existingPackage) {
            return res.status(400).json({
                message: "Product is already assigned to another package"
            });
        }

        const packageWithCompany = await Package.findById(packageId).populate({
            path: 'goniId',
            populate: {
                path: 'companyId',
                model: 'Company'
            }
        });

        const packageClientCompany = packageWithCompany.goniId.companyId.companyCode;

        if (packageClientCompany !== "ALL COMPANY") {
            if (packageClientCompany !== product.clientCompany) {
                return res.status(400).json({
                    message: `Cannot add product. Client company mismatch. Package belongs to "${packageClientCompany}" but product belongs to "${product.clientCompany}"`
                });
            }
        }

        packageData.products.push(productId);
        await packageData.save();

        const updatedPackage = await Package.findById(packageId).populate('products').populate('goniId').populate('voyageId');

        res.status(200).json({
            message: "Product added to package successfully",
            package: updatedPackage
        });

    } catch (error) {
        console.log("Error in uploadToPackage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getPackageDetails = async (req, res) => {
    try {
        const { packageId } = req.params;

        if (!packageId) {
            return res.status(400).json({ message: "PackageId is required field!" });
        }

        const packageMeta = await Package.findById(packageId).select("products").lean();

        if (!packageMeta) {
            return res.status(400).json({ message: "Package does not exist!" });
        }

        const search = String(req.query.search || "").trim();
        let productFilter = null;
        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");
            const numericSearch = Number(search);
            const searchQuery = !Number.isNaN(numericSearch)
                ? { $or: [{ productCode: regex }, { sequenceNumber: numericSearch }] }
                : { productCode: regex };

            const matchingIds = await UploadedProduct.find({
                _id: { $in: packageMeta.products || [] },
                ...searchQuery,
            }).distinct("_id");
            productFilter = { _id: { $in: matchingIds } };
        }

        const totalItems = productFilter
            ? productFilter._id.$in.length
            : (packageMeta.products?.length || 0);
        const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.max(1, parseInt(req.query.limit, 10) || 25);
        const totalPages = Math.max(1, Math.ceil(totalItems / limit));
        const safePage = Math.min(page, totalPages);

        const packages = await Package.findById(packageId)
            .populate({
                path: 'products',
                select: 'productCode sequenceNumber weight',
                ...(productFilter ? { match: productFilter } : {}),
                ...(hasPagination ? { options: { skip: (safePage - 1) * limit, limit } } : {})
            })
            .populate('goniId', 'goniName');

        res.status(200).json({
            message: "Package fetched successfully",
            package: packages,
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
        console.log("Error in getPackages controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

const fetchPaginatedPackages = async ({ voyageId, companyId, query }) => {
    const goniFilter = companyId ? { companyId } : {};
    const matchingGoniIds = await Goni.find(goniFilter).distinct("_id");
    const filter = { voyageId, goniId: { $in: matchingGoniIds } };

    const search = String(query.search || "").trim();
    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");
        const goniIdsByName = await Goni.find({ ...goniFilter, goniName: regex }).distinct("_id");
        const numericSearch = Number(search);
        if (!Number.isNaN(numericSearch)) {
            filter.$or = [
                { goniId: { $in: goniIdsByName } },
                { goniNumber: numericSearch },
            ];
        } else {
            filter.goniId = { $in: goniIdsByName };
        }
    }

    const allWeights = await Package.find(filter).select("packageWeight").lean();
    const totalItems = allWeights.length;
    const totalWeight = allWeights.reduce((sum, pkg) => sum + (Number(pkg.packageWeight) || 0), 0);

    const hasPagination =
        query.all !== "true" && (query.page !== undefined || query.limit !== undefined);
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.max(1, parseInt(query.limit, 10) || 25);
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    const safePage = Math.min(page, totalPages);

    let dbQuery = Package.find(filter)
        .populate({
            path: "goniId",
            select: "goniName"
        })
        .select("goniNumber packageWeight")
        .populate('products', 'productCode sequenceNumber trackingNumber');

    if (hasPagination) {
        dbQuery = dbQuery.skip((safePage - 1) * limit).limit(limit);
    }

    const packages = await dbQuery;

    return {
        packages,
        totalWeight,
        pagination: {
            currentPage: hasPagination ? safePage : 1,
            totalPages: hasPagination ? totalPages : 1,
            totalItems,
            itemsPerPage: hasPagination ? limit : totalItems,
            hasNextPage: hasPagination ? safePage < totalPages : false,
            hasPrevPage: hasPagination ? safePage > 1 : false,
        }
    };
};

export const packageDetailsByVoyageAndCompany = async (req, res) => {
    try {
        const { voyageId, companyId } = req.params;

        if (!voyageId || !companyId) {
            return res.status(400).json({ message: "voyageId and companyId are required!" });
        }

        const result = await fetchPaginatedPackages({ voyageId, companyId, query: req.query });

        res.status(200).json({
            message: "Packages fetched successfully",
            ...result
        });
    } catch (error) {
        console.log("Error in packageDetailsByVoyageAndCompany controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const removeProductFromPackage = async (req, res) => {
    try {
        const { packageId } = req.params;
        const { productId } = req.body;

        console.log(packageId, "packageidddddddddddd", productId, "productiddddddddddddd");


        if (!productId) {
            return res.status(400).json({ message: "ProductId is required!" });
        }

        const product = await UploadedProduct.findById(productId);

        if (!product) {
            return res.status(400).json({ message: "Product not found!" });
        }

        const updatedPackage = await Package.findOneAndUpdate(
            { _id: packageId, products: productId },
            { $pull: { products: productId } },
            { new: true }
        ).populate('products', 'productCode sequenceNumber trackingNumber')
            .populate('goniId', 'goniName')
            .populate('voyageId');

        res.status(200).json({
            message: "Product removed from package successfully",
            package: updatedPackage
        });

    } catch (error) {
        console.log("Error in removeProductFromPackage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const updatePackageWeight = async (req, res) => {
    try {
        const { packageId } = req.params;
        const { packageWeight } = req.body;

        console.log(packageId, packageWeight, "logggggggggggggggggggg");


        if (!packageId) {
            return res.status(400).json({ message: "PackageId is required to perform this action!" });
        }

        if (!packageWeight) {
            return res.status(400).json({ message: "Package Weight is required!" });

        }

        const exisitngPackage = await Package.findById(packageId);

        if (!exisitngPackage) {
            return res.status(400).json({ message: "Package does not exist!" });
        }

        const weightUpdatedPackage = await Package.findByIdAndUpdate(packageId, { packageWeight: packageWeight }, { new: true, runValidator: true });

        return res.status(200).json({
            message: "Package weight updated successfully!",
            package: weightUpdatedPackage
        });

    } catch (error) {
        console.log("Error in updatePackageWeight controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const packageDetailsByVoyage = async (req, res) => {
    try {
        const { voyageId } = req.params;

        if (!voyageId) {
            return res.status(400).json({ message: "voyageId are required!" });
        }

        const result = await fetchPaginatedPackages({ voyageId, query: req.query });

        res.status(200).json({
            message: "Packages fetched successfully",
            ...result
        });
    } catch (error) {
        console.log("Error in packageDetailsByVoyage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const deletePackage = async (req, res) => {
    try {
        const { packageId } = req.query;

        console.log(packageId, "test");

        if (!packageId) {
            return res.status(404).json({
                success: false,
                message: "Package ID is required!"
            })
        }

        const packageData = await Package.findById(packageId);

        if (!packageData) {
            return res.status(404).json({
                success: false,
                message: "Package not found!"
            });
        }

        if (packageData.status === "shipped") {
            return res.status(400).json({
                success: false,
                message: "Cannot delete shipped packages!"
            });
        }

        await Package.findByIdAndDelete(packageId);


        res.status(200).json({
            success: true,
            message: "Package deleted successfully"
        });

    } catch (error) {
        console.log("Error in deletePackage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}