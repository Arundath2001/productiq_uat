import Package from "../../models/package.model.js";
import UploadedProduct from "../../models/uploadedProduct.model.js";

export const trackProduct = async (req, res) => {
    try {
        const { trackingNumber } = req.params;

        if (!trackingNumber) {
            return res.status(400).json({ message: "Tracking Number is required!" });
        }

        const productDetails = await UploadedProduct.find({ trackingNumber }).populate("uploadedBy", "username");

        if (productDetails.length === 0) {
            return res.status(404).json({ success: false, message: "Product does not exist!" });
        }

        const productIds = productDetails.map((p) => p._id);

        const packages = await Package.find({ products: { $in: productIds } }).populate("packagedBy", "username").populate("goniId", "goniName");

        const result = productDetails.map((product) => {
            const pkg = packages.find((p) =>
                p.products.some((pid) => pid.toString() === product._id.toString())
            );

            return {
                ...product.toObject(),
                packageDetails: pkg || null
            }
        })

        return res.status(200).json({
            success: true,
            message: "Product retrieved successfully!",
            result
        });
    } catch (error) {
        console.log("Error in trackProduct controller", error.message);
        return res.status(500).json({ message: "Internal server error" });
    }
}

export const trackProductsBulk = async (req, res) => {
    try {
        const rawInput = req.body?.trackingNumbers;
        const parsedList = Array.isArray(rawInput)
            ? rawInput
            : typeof rawInput === "string"
                ? rawInput.split(/[\s,]+/)
                : [];

        const uniqueTrackingNumbers = [
            ...new Set(
                parsedList
                    .map((item) => String(item ?? "").trim())
                    .filter(Boolean)
            )
        ];

        if (uniqueTrackingNumbers.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one tracking number is required!"
            });
        }

        const productDetails = await UploadedProduct.find({
            trackingNumber: { $in: uniqueTrackingNumbers }
        }).populate("uploadedBy", "username");

        const productIds = productDetails.map((p) => p._id);

        const packages = productIds.length > 0
            ? await Package.find({ products: { $in: productIds } })
                .populate("packagedBy", "username")
                .populate("goniId", "goniName")
            : [];

        const result = productDetails.map((product) => {
            const pkg = packages.find((p) =>
                p.products.some((pid) => pid.toString() === product._id.toString())
            );

            return {
                ...product.toObject(),
                packageDetails: pkg || null
            };
        });

        const foundSet = new Set(result.map((p) => p.trackingNumber));
        const foundTrackingNumbers = uniqueTrackingNumbers.filter((tn) => foundSet.has(tn));
        const notFoundTrackingNumbers = uniqueTrackingNumbers.filter((tn) => !foundSet.has(tn));

        return res.status(200).json({
            success: true,
            message: result.length > 0
                ? `Found ${foundTrackingNumbers.length} of ${uniqueTrackingNumbers.length} tracking number(s)`
                : "No matching products found",
            result,
            foundTrackingNumbers,
            notFoundTrackingNumbers
        });
    } catch (error) {
        console.log("Error in trackProductsBulk controller", error.message);
        return res.status(500).json({ message: "Internal server error" });
    }
}