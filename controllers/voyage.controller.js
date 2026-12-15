import User from "../models/user.model.js";
import Voyage from "../models/voyage.model.js";
import UploadedProduct from "../models/uploadedProduct.model.js";
import PrintBatch from "../models/printBatch.model.js";
import PrintedQr from "../models/printedQr.model.js";
import axios from "axios";
import { Expo } from 'expo-server-sdk';
import { io } from "../lib/socket.js";
import cron from 'node-cron';
import Branch from "../models/branch.model.js";
import mongoose from "mongoose";
import Company from "../models/company.model.js";
import Package from "../models/package.model.js";
import SeaVoyage from "../models/seaVoyage.model.js";
import SeaBatchAssign from "../models/seaBatchAssign.model.js";
import {
    getPushTokensFromUsers,
    storeNotificationsForUsers
} from "../lib/notificationService.js";
import { logUserActivity } from "../utils/activityLogger.js";


export const setupVoyageAutomation = (ioInstance) => {
    console.log('Setting up voyage automation cron job...');

    const task = cron.schedule('0 * * * *', async () => {
        console.log('Running voyage status check every minute...', new Date().toISOString());
        await checkAndUpdateVoyageStatus(ioInstance);
    }, {
        scheduled: true,
        timezone: "UTC"
    });

    console.log('Cron job scheduled successfully');

    task.start();

    return task;
};

const checkAndUpdateVoyageStatus = async (ioInstance) => {
    try {
        const now = new Date();

        const voyagesToUpdate = await Voyage.find({
            status: "completed",
            trackingStatus: { $in: ["dispatched", "delayed"] },
            expectedDate: { $lte: now, $exists: true, $ne: null }
        }).populate('branchId', 'branchName');

        console.log(`Found ${voyagesToUpdate.length} air voyages to update to received status`);

        for (const voyage of voyagesToUpdate) {
            await updateVoyageToReceived(voyage, ioInstance);
        }

        const seaVoyagesToUpdate = await SeaVoyage.find({
            status: "completed",
            trackingStatus: { $in: ["dispatched", "delayed"] },
            expectedDate: { $lte: now, $exists: true, $ne: null }
        }).populate('branchId', 'branchName').populate('lineId', 'lineName');

        console.log(`Found ${seaVoyagesToUpdate.length} sea voyages to update to received status`);

        for (const seaVoyage of seaVoyagesToUpdate) {
            await updateSeaVoyageToReceived(seaVoyage, ioInstance);
        }

    } catch (error) {
        console.error('Error in automated voyage status check:', error);
    }
};

const updateSeaVoyageToReceived = async (voyage, ioInstance) => {
    try {
        const now = new Date();

        voyage.trackingStatus = "received";
        voyage.receivedDate = now;
        await voyage.save();

        await logUserActivity({
            action: "auto_received",
            module: "sea_voyage",
            entityType: "SeaVoyage",
            entityId: voyage._id,
            voyageId: voyage._id,
            voyageNumber: voyage.seaVoyageNumber,
            branchId: voyage.branchId,
            description: `Automatically marked sea voyage ${voyage.seaVoyageNumber} as received`
        });

        const products = await SeaBatchAssign.find({ seaVoyageId: voyage._id });
        const companyCodes = [...new Set(products.map(data => data.companyCode))];
        const clients = await User.find({ role: "client", companyCode: { $in: companyCodes } });
        const allTokens = getPushTokensFromUsers(clients);

        const branchName = voyage.branchId?.branchName || 'Unknown Branch';
        const notificationMessage = `Your items from Voyage ${voyage.seaVoyageNumber} (${branchName}) have been successfully received at Libya`;

        await storeNotificationsForUsers({
            users: clients,
            message: notificationMessage,
            category: "alert",
            type: "received",
            cargoType: "sea",
            branchId: voyage.branchId?._id || voyage.branchId,
            entityType: "SeaVoyage",
            entityId: voyage._id,
            metadata: { seaVoyageNumber: voyage.seaVoyageNumber },
        });

        if (allTokens.length > 0) {
            await sendPushNotificationToMultiple(allTokens, notificationMessage);
        }

        io.emit('voyage-status-updated', {
            voyageId: voyage._id,
            trackingStatus: 'received',
            updateType: 'auto-received'
        });

        console.log(`Voyage ${voyage.seaVoyageNumber} automatically updated to received status`);

    } catch (error) {
        console.error(`Error updating voyage ${voyage.voyageNumber} to received:`, error);
    }
};

const updateVoyageToReceived = async (voyage, ioInstance) => {
    try {
        const now = new Date();

        voyage.trackingStatus = "received";
        voyage.receivedDate = now;
        await voyage.save();

        await logUserActivity({
            action: "auto_received",
            module: "air_voyage",
            entityType: "Voyage",
            entityId: voyage._id,
            voyageId: voyage._id,
            voyageNumber: voyage.voyageNumber,
            branchId: voyage.branchId,
            description: `Automatically marked air voyage ${voyage.voyageNumber} as received`
        });

        const products = await UploadedProduct.find({ voyageId: voyage._id });
        const companyCodes = [...new Set(products.map(data => data.clientCompany))];

        const clients = await User.find({ role: "client", companyCode: { $in: companyCodes } });
        const allTokens = getPushTokensFromUsers(clients);

        const branchName = voyage.branchId?.branchName || 'Unknown Branch';
        const notificationMessage = `Your items from Voyage ${voyage.voyageNumber} (${branchName}) have been successfully received at Libya`;

        await storeNotificationsForUsers({
            users: clients,
            message: notificationMessage,
            category: "alert",
            type: "received",
            cargoType: "air",
            branchId: voyage.branchId?._id || voyage.branchId,
            entityType: "Voyage",
            entityId: voyage._id,
            metadata: { voyageNumber: voyage.voyageNumber },
        });

        if (allTokens.length > 0) {
            await sendPushNotificationToMultiple(allTokens, notificationMessage);
        }

        io.emit('voyage-status-updated', {
            voyageId: voyage._id,
            trackingStatus: 'received',
            updateType: 'auto-received'
        });

        console.log(`Voyage ${voyage.voyageNumber} automatically updated to received status`);

    } catch (error) {
        console.error(`Error updating voyage ${voyage.voyageNumber} to received:`, error);
    }
};



export const createVoyage = async (req, res) => {
    try {
        const {
            voyageName,
            voyageNumber,
            year,
            branchId,
            expectedDispatchDate,
            expectedDate,
            airlineId
        } = req.body;


        if (req.user.role !== 'admin') {
            return res.status(400).json({ success: false, message: "Only admin can create voyages" })
        }

        const exisitingVoyage = await Voyage.findOne({ voyageNumber, branchId });

        if (exisitingVoyage) return res.status(400).json({ success: false, message: "Voyage number already exists in this branch" })

        const expectedDispatch = expectedDispatchDate ? new Date(expectedDispatchDate) : null;
        const expectedDeliveryDate = expectedDate ? new Date(expectedDate) : null;

        if (expectedDispatch && Number.isNaN(expectedDispatch.getTime())) {
            return res.status(400).json({ success: false, message: "Expected dispatch date is invalid" });
        }

        if (expectedDeliveryDate && Number.isNaN(expectedDeliveryDate.getTime())) {
            return res.status(400).json({ success: false, message: "Expected arrival date is invalid" });
        }

        if (expectedDispatch && expectedDeliveryDate && expectedDeliveryDate < expectedDispatch) {
            return res.status(400).json({
                success: false,
                message: "Expected arrival date cannot be before expected dispatch date"
            });
        }

        const newVoyage = new Voyage({
            voyageName,
            voyageNumber,
            year,
            branchId,
            ...(airlineId && { airlineId }),
            createdBy: req.user.id,
            ...(expectedDispatch && { expectedDispatchDate: expectedDispatch }),
            ...(expectedDeliveryDate && {
                expectedDate: expectedDeliveryDate,
                originalExpectedDate: expectedDeliveryDate
            })
        })

        await newVoyage.save();

        if (airlineId) {
            await newVoyage.populate('airlineId', 'airlineName');
        }

        await logUserActivity({
            req,
            action: "create",
            module: "air_voyage",
            entityType: "Voyage",
            entityId: newVoyage._id,
            voyageId: newVoyage._id,
            voyageNumber: newVoyage.voyageNumber,
            branchId: newVoyage.branchId,
            description: `Created air voyage ${newVoyage.voyageNumber}`,
            metadata: {
                voyageName,
                year,
                expectedDispatchDate: expectedDispatch,
                expectedDate: expectedDeliveryDate
            }
        });

        res.status(200).json({ success: true, message: "Air voyage created successfully", newVoyage });

    } catch (error) {
        console.log("Error in create voyage controller", error.message);
        res.status(500).json({ message: "Inernal server error" });
    }
}

export const uploadVoyage = async (req, res) => {
    try {
        const { voyageNumber } = req.params;
        const { productCode: fullProductCode, trackingNumber, clientCompany, weight, branchId, amount, currency } = req.body

        console.log("Voyage upload request body:", req.body);
        console.log(req.body, req.file);

        if (!fullProductCode || !trackingNumber || !clientCompany || !req.file || !weight || !branchId) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const productCodeParts = fullProductCode.split('|');
        if (productCodeParts.length !== 3) {
            return res.status(400).json({ message: "Invalid product code format. Expected format: CODE|SEQUENCE|VOYAGE" });
        }

        const productCode = productCodeParts[0].trim();
        const sequenceNumber = parseInt(productCodeParts[1].trim());
        const productVoyageNumber = productCodeParts[2].trim();

        if (isNaN(sequenceNumber)) {
            return res.status(400).json({ message: "Sequence number and voyage number must be valid numbers" });
        }

        const voyage = await Voyage.findOne({
            voyageNumber: { $regex: voyageNumber, $options: "i" }
        });

        if (!voyage) {
            return res.status(400).json({ message: "Voyage not found" });
        }

        if (req.user.role !== 'employee') {
            return res.status(400).json({ message: "Only employee can upload voyage data" });
        }

        const existingProduct = await UploadedProduct.findOne({
            productCode: productCode,
            sequenceNumber: sequenceNumber,
            voyageNumber: productVoyageNumber,
            branchId
        });

        if (existingProduct) {
            return res.status(400).json({ message: "Product code with this sequence and voyage number already exists" });
        }

        const branch = await Branch.findById(branchId);
        if (!branch) {
            return res.status(400).json({ message: "Branch not found" });
        }

        const imageUrl = `${process.env.BASE_URL}/uploads/${req.file.filename}`;

        console.log(process.env.BASE_URL);

        const newProduct = new UploadedProduct({
            productCode,
            sequenceNumber,
            voyageNumber: productVoyageNumber,
            trackingNumber,
            clientCompany,
            voyageId: voyage._id,
            image: imageUrl,
            uploadedBy: req.user._id,
            weight,
            branchId,
            amount,
            currency
        });

        await newProduct.save();

        await logUserActivity({
            req,
            action: "upload",
            module: "air_voyage",
            entityType: "UploadedProduct",
            entityId: newProduct._id,
            voyageId: voyage._id,
            voyageNumber: voyage.voyageNumber,
            branchId,
            description: `Uploaded product ${newProduct.compositeCode || fullProductCode} to air voyage ${voyage.voyageNumber}`,
            metadata: { trackingNumber, clientCompany, weight, amount, currency }
        });

        io.emit("voyage-data-updated", {
            voyageNumber,
            branchId,
            newProduct: {
                productCode,
                sequenceNumber,
                voyageNumber: productVoyageNumber,
                compositeCode: newProduct.compositeCode,
                trackingNumber,
                clientCompany,
                image: imageUrl,
                uploadedBy: req.user._id,
                weight,
                branchId,
                voyageId: voyage._id
            },
            updateType: 'upload'
        });

        const clientUsers = await User.find({ role: 'client', companyCode: clientCompany });
        const allTokens = getPushTokensFromUsers(clientUsers);
        const notificationMessage = `A new item with product code ${productCode} (Qty: ${sequenceNumber}) has been received at ${branch.branchName}`;

        await storeNotificationsForUsers({
            users: clientUsers,
            message: notificationMessage,
            category: "normal",
            type: "upload",
            cargoType: "air",
            branchId,
            entityType: "UploadedProduct",
            entityId: newProduct._id,
            sentBy: req.user._id,
            metadata: {
                voyageId: voyage._id,
                voyageNumber: voyage.voyageNumber,
                productCode,
                sequenceNumber,
                trackingNumber,
            },
        });

        if (allTokens.length > 0) {
            await sendPushNotificationToMultiple(
                allTokens,
                notificationMessage
            );
        }

        res.status(200).json({ product: newProduct });

    } catch (error) {
        console.log("Error in upload voyage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getVoyage = async (req, res) => {
    try {
        const { voyageId } = req.params;

        console.log("voayge id", voyageId);


        const voyage = await Voyage.findById(voyageId)
            .populate("createdBy", "username")
            .populate("uploadedProducts");

        if (!voyage) {
            return res.status(400).json({ message: "Voyage not found" });
        }

        await UploadedProduct.populate(voyage.uploadedProducts, {
            path: 'uploadedBy',
            select: 'username'
        });

        res.status(200).json(voyage);
    } catch (error) {
        console.log("Error in getVoyage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getVoyageNumber = async (req, res) => {
    try {

        const { branchId } = req.params;

        console.log(branchId, "getVoyageNumber");


        const voyages = await Voyage.find({ status: 'pending', branchId: branchId }, "voyageNumber");

        const voyageNumbers = [...new Set(voyages.map(voyage => voyage.voyageNumber))];

        res.status(200).json({ voyageNumbers });

    } catch (error) {
        console.log("Error in voyageNumber controller", error.message);
        res.status(500).json({ message: "Inernal server error" });
    }
}

export const getProductDetails = async (req, res) => {
    try {
        const { productCode } = req.params;

        console.log("Searching for productCode:", productCode);

        let searchCriteria = {};

        if (productCode.includes('|')) {
            const parts = productCode.split('|');
            if (parts.length >= 1) searchCriteria.productCode = { $regex: `^${parts[0]}`, $options: "i" };
            if (parts.length >= 2 && !isNaN(parseInt(parts[1].trim()))) {
                searchCriteria.sequenceNumber = parseInt(parts[1].trim());
            }
            if (parts.length >= 3 && !isNaN(parseInt(parts[2].trim()))) {
                searchCriteria.voyageNumber = parseInt(parts[2].trim());
            }
        } else {
            searchCriteria.productCode = { $regex: `^${productCode}`, $options: "i" };
        }

        const voyages = await Voyage.find({ status: { $ne: "completed" } });
        const voyageIds = voyages.map(v => v._id);

        const products = await UploadedProduct.find({
            voyageId: { $in: voyageIds },
            ...searchCriteria
        })
            .populate("uploadedBy", "username")
            .sort({ createdAt: -1 });

        res.status(200).json(products);

    } catch (error) {
        console.error("Error fetching product details:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getVoyages = async (req, res) => {
    try {

        const { branchId } = req.params;

        console.log(branchId);


        const voyages = await Voyage.find({ status: "pending", branchId: branchId }).sort({ createdAt: -1 });

        res.status(200).json(voyages);

    } catch (error) {
        console.error("Error fetching getVoyages details:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};


export const getCompletedVoyagesByBranch = async (req, res) => {
    try {

        const { branchId } = req.params;

        const voyages = await Voyage.find({ status: "completed", branchId: branchId }).populate('branchId', 'branchName').sort({ createdAt: -1 });

        if (!voyages.length) {
            return res.status(200).json([]);
        }

        // Get voyage IDs for querying products
        const voyageIds = voyages.map(voyage => voyage._id);

        // Find all completed products for these voyages
        const products = await UploadedProduct.find({
            voyageId: { $in: voyageIds },
            status: "completed"
        });

        // Create a map to store statistics for each voyage
        const voyageStatsMap = new Map();

        // Initialize voyage stats
        voyages.forEach(voyage => {
            voyageStatsMap.set(voyage._id.toString(), {
                ...voyage.toObject(),
                totalItems: 0,
                totalWeight: 0,
                totalCompanies: 0,
                companies: new Set(),
                exportedDate: voyage.exportedDate // Initialize with voyage's exportedDate
            });
        });

        // Calculate statistics from products and get exportedDate
        products.forEach(product => {
            const voyageId = product.voyageId.toString();
            const voyageStats = voyageStatsMap.get(voyageId);

            if (voyageStats) {
                voyageStats.totalItems += 1;
                voyageStats.totalWeight += Number(product.weight) || 0;
                voyageStats.companies.add(product.clientCompany);

                // Get exportedDate from product if voyage doesn't have one
                if (product.exportedDate && !voyageStats.exportedDate) {
                    voyageStats.exportedDate = product.exportedDate;
                }
            }
        });

        // Format the response with calculated statistics
        const completedVoyages = Array.from(voyageStatsMap.values()).map(voyage => ({
            _id: voyage._id,
            voyageName: voyage.voyageName,
            voyageNumber: voyage.voyageNumber,
            year: voyage.year,
            status: voyage.status,
            createdBy: voyage.createdBy,
            createdAt: voyage.createdAt,
            updatedAt: voyage.updatedAt,
            exportedDate: voyage.exportedDate, // This now includes exportedDate from products
            totalItems: voyage.totalItems,
            totalWeight: Math.round(voyage.totalWeight * 100) / 100,
            totalCompanies: voyage.companies.size,
            dispatchDate: voyage.dispatchDate,
            transitDate: voyage.transitDate,
            originalExpectedDate: voyage.originalExpectedDate,
            expectedDate: voyage.expectedDate,
            delayDate: voyage.delayDate,
            delayMessage: voyage.delayMessage,
            delayDays: voyage.delayDays,
            isDelayed: voyage.isDelayed,
            location: voyage.location,
            branchName: voyage.branchId?.branchName || "Unknown",
            trackingStatus: voyage.trackingStatus,
        }));

        // Sort by exportedDate (most recent first), fallback to createdAt if no exportedDate
        completedVoyages.sort((a, b) => {
            const dateA = new Date(a.exportedDate || a.createdAt);
            const dateB = new Date(b.exportedDate || b.createdAt);
            return dateB - dateA;
        });

        return res.status(200).json(completedVoyages);

    } catch (error) {
        console.error("Error fetching getCompletedVoyages details:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

const sendPushNotificationToMultiple = async (expoPushTokens, message) => {
    let expo = new Expo();

    // Create messages for all tokens
    const messages = expoPushTokens.map(token => ({
        to: token,
        sound: 'default',
        title: 'Aswaq Forwarder',
        body: message,
        data: { withSome: 'data' },
    }));

    try {
        let chunks = expo.chunkPushNotifications(messages);
        let tickets = [];
        let failedTokens = [];

        for (let chunk of chunks) {
            let ticketChunk = await expo.sendPushNotificationsAsync(chunk);
            tickets.push(...ticketChunk);
        }

        // Check for failed notifications and collect failed tokens
        tickets.forEach((ticket, index) => {
            if (ticket.status === 'error') {
                console.error(`Push notification failed for token ${expoPushTokens[index]}:`, ticket.message);

                // If token is invalid/dead, add to failed tokens list
                if (ticket.details && ticket.details.error === 'DeviceNotRegistered') {
                    failedTokens.push(expoPushTokens[index]);
                }
            }
        });

        // Optionally clean up failed tokens from database
        if (failedTokens.length > 0) {
            console.log(`Found ${failedTokens.length} dead tokens, cleaning up...`);
            await cleanupDeadTokens(failedTokens);
        }

        console.log(`Push notifications sent to ${expoPushTokens.length} devices`);

    } catch (error) {
        console.error('Error sending push notifications:', error);
    }
};

const cleanupDeadTokens = async (deadTokens) => {
    try {
        // Remove dead tokens from all users
        const result = await User.updateMany(
            {},
            {
                $pull: {
                    expoPushTokens: {
                        token: { $in: deadTokens }
                    }
                }
            }
        );

        console.log(`Cleaned up ${deadTokens.length} dead tokens from ${result.modifiedCount} users`);
    } catch (error) {
        console.error('Error cleaning up dead tokens:', error);
    }
};

const sendPushNotification = async (expoPushToken, message) => {
    await sendPushNotificationToMultiple([expoPushToken], message);
};

export const exportVoyageData = async (req, res) => {
    try {
        const { voyageId } = req.params;
        const { eta, landingAirportId, airlineId } = req.body;

        const voyage = await Voyage.findById(voyageId);
        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        if (eta || landingAirportId || airlineId) {
            if (eta) voyage.eta = eta;
            if (landingAirportId) voyage.landingAirportId = landingAirportId;
            if (airlineId) voyage.airlineId = airlineId;
            await voyage.save();
        }

        await voyage.populate([
            { path: 'landingAirportId', select: 'airportName' },
            { path: 'airlineId', select: 'airlineName' }
        ]);

        const products = await UploadedProduct.find({ voyageId: voyageId });

        const packages = await Package.find({ voyageId: voyageId })
            .populate({
                path: "goniId",
                populate: { path: "companyId", select: "companyCode" }
            });

        const productPackageMap = {};
        packages.forEach(pkg => {
            const goniName = pkg.goniId?.goniName || '';
            const goniNumber = pkg.goniNumber || null;
            const companyCode = pkg.goniId?.companyId?.companyCode || '';
            const totalPieces = pkg.products?.length || 0;

            if (Array.isArray(pkg.products)) {
                pkg.products.forEach(prodId => {
                    const idStr = prodId._id ? prodId._id.toString() : prodId.toString();
                    productPackageMap[idStr] = {
                        packageId: pkg._id.toString(),
                        goniName,
                        goniNumber,
                        goniCompanyCode: companyCode,
                        totalPieces,
                        packageWeight: pkg.packageWeight
                    };
                });
            }
        });

        const productData = products.map(product => {
            const pkgInfo = productPackageMap[product._id.toString()] || {};
            const pObj = product.toObject ? product.toObject() : product;
            return {
                ...pObj,
                packageId: pkgInfo.packageId || null,
                goniName: pkgInfo.goniName || "",
                goniNumber: pkgInfo.goniNumber || null,
                goniCompanyCode: pkgInfo.goniCompanyCode || "",
                totalPieces: pkgInfo.totalPieces || null
            };
        });

        await logUserActivity({
            req,
            action: "export",
            module: "air_voyage",
            entityType: "Voyage",
            entityId: voyage._id,
            voyageId: voyage._id,
            voyageNumber: voyage.voyageNumber,
            branchId: voyage.branchId,
            description: `Exported data for air voyage ${voyage.voyageNumber}`,
            metadata: { productCount: products.length }
        });

        res.status(200).json({
            message: "Voyage data exported successfully",
            products: productData,
            voyageInfo: voyage
        });

    } catch (error) {
        console.error("Error in exportVoyageData controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const closeVoyage = async (req, res) => {
    try {
        const { voyageId } = req.params;
        const { destinationDate } = req.body;

        console.log("Destination Date:", destinationDate);
        console.log("Voyage ID:", voyageId);



        const voyage = await Voyage.findById(voyageId).populate('branchId', 'branchName');
        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        if (voyage.status === "completed") {
            return res.status(400).json({ message: "Voyage is already completed" });
        }

        const now = new Date();

        const expectedDate = destinationDate ? new Date(destinationDate) : null;


        voyage.status = "completed";
        voyage.trackingStatus = "dispatched";
        voyage.lastPrintedCounts = new Map();
        voyage.completedDate = now;
        voyage.dispatchDate = now;
        if (expectedDate) {
            voyage.expectedDate = expectedDate;
        }
        await voyage.save();

        const updatedProducts = await UploadedProduct.updateMany(
            { voyageId: voyageId },
            {
                status: "completed",
                exportedDate: now
            }
        );

        const products = await UploadedProduct.find({ voyageId: voyageId });

        await PrintBatch.deleteMany({ voyageNumber: voyage.voyageNumber });
        await PrintedQr.deleteMany({ voyageNumber: voyage.voyageNumber });

        const companyCodes = [...new Set(products.map(data => data.clientCompany))];
        console.log("Company Codes:", companyCodes);

        const clients = await User.find({ role: "client", companyCode: { $in: companyCodes } });
        console.log("Clients to notify:", clients);

        const allTokens = getPushTokensFromUsers(clients);

        const branchName = voyage.branchId?.branchName || 'Unknown Branch';
        let notificationMessage = `Your items from Voyage ${voyage.voyageNumber} (${branchName}) have been dispatched to Libya and are now on their way.`;
        if (expectedDate) {
            const expectedDateStr = expectedDate.toLocaleDateString();
            notificationMessage += ` Expected delivery: ${expectedDateStr}`;
        }

        await storeNotificationsForUsers({
            users: clients,
            message: notificationMessage,
            category: "alert",
            type: "dispatch",
            cargoType: "air",
            branchId: voyage.branchId?._id || voyage.branchId,
            entityType: "Voyage",
            entityId: voyage._id,
            sentBy: req.user._id,
            metadata: {
                voyageNumber: voyage.voyageNumber,
                expectedDate,
                companyCodes,
            },
        });

        if (allTokens.length > 0) {
            await sendPushNotificationToMultiple(
                allTokens,
                notificationMessage
            );
        }

        io.emit('voyage-data-updated', { voyageId, newProduct: products, updateType: 'export', branchId: voyage.branchId._id });

        await logUserActivity({
            req,
            action: "close",
            module: "air_voyage",
            entityType: "Voyage",
            entityId: voyage._id,
            voyageId: voyage._id,
            voyageNumber: voyage.voyageNumber,
            branchId: voyage.branchId,
            description: `Closed and dispatched air voyage ${voyage.voyageNumber}`,
            metadata: {
                destinationDate: expectedDate,
                updatedProductCount: updatedProducts.modifiedCount
            }
        });


        res.status(200).json({
            message: "Voyage closed successfully and notifications sent",
            voyage: voyage,
            expectedDeliveryDate: expectedDate
        });

    } catch (error) {
        console.error("Error in closeVoyage controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};


export const deleteVoyage = async (req, res) => {
    try {
        const { voyageId } = req.params;

        const voyage = await Voyage.findById(voyageId);

        if (!voyage) {
            return res.status(400).json({ success: false, message: "Voyage not found" });
        }

        await UploadedProduct.deleteMany({ voyageId: voyageId });

        await Voyage.findByIdAndDelete(voyageId);

        await PrintBatch.deleteMany({ voyageNumber: voyage.voyageNumber });
        await PrintedQr.deleteMany({ voyageNumber: voyage.voyageNumber });

        await logUserActivity({
            req,
            action: "delete",
            module: "air_voyage",
            entityType: "Voyage",
            entityId: voyage._id,
            voyageId: voyage._id,
            voyageNumber: voyage.voyageNumber,
            branchId: voyage.branchId,
            description: `Deleted air voyage ${voyage.voyageNumber}`
        });

        res.status(200).json({ success: true, message: "Voyage deleted successfully" });

    } catch (error) {
        console.error("Error in deleteVoyage controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const deleteVoyageData = async (req, res) => {
    try {
        const { voyageId } = req.params;
        let { dataId } = req.params;

        dataId = dataId.trim();

        console.log("Deleting Voyage Data - Voyage ID:", voyageId, "Data ID:", dataId);

        const deletedProduct = await UploadedProduct.findOneAndDelete({
            _id: dataId,
            voyageId: voyageId
        });

        if (!deletedProduct) {
            return res.status(404).json({ message: "Product not found or doesn't belong to this voyage" });
        }

        const voyage = await Voyage.findById(voyageId).select("voyageNumber branchId").lean();
        await logUserActivity({
            req,
            action: "delete_product",
            module: "air_voyage",
            entityType: "UploadedProduct",
            entityId: deletedProduct._id,
            voyageId,
            voyageNumber: voyage?.voyageNumber || deletedProduct.voyageNumber,
            branchId: voyage?.branchId || deletedProduct.branchId,
            description: `Deleted product ${deletedProduct.compositeCode || deletedProduct.productCode} from air voyage ${voyage?.voyageNumber || deletedProduct.voyageNumber}`,
            metadata: {
                productCode: deletedProduct.productCode,
                trackingNumber: deletedProduct.trackingNumber
            }
        });

        res.status(200).json({ message: "Voyage data deleted successfully", deletedProduct });
    } catch (error) {
        console.error("Error in deleteVoyageData controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getVoyageByCompany = async (req, res) => {
    try {
        const { companyCode } = req.params;

        const products = await UploadedProduct.find({ clientCompany: companyCode })
            .populate('voyageId', 'voyageName voyageNumber year')
            .sort({ uploadedDate: -1 });

        if (!products.length) {
            return res.status(404).json({ message: `No uploaded data found for company ${companyCode}` });
        }

        res.status(200).json({ companyCode, uploadedData: products });
    } catch (error) {
        console.error("Error in getVoyageByCompany controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getVoyageByCompanyAndBranch = async (req, res) => {
    try {
        const { companyCode, branchId } = req.params;

        const products = await UploadedProduct.find({ clientCompany: companyCode, branchId: branchId })
            .populate('voyageId', 'voyageName voyageNumber year')
            .sort({ productCode: 1 });

        if (!products.length) {
            return res.status(404).json({ message: `No uploaded data found for company ${companyCode}` });
        }

        res.status(200).json({ companyCode, uploadedData: products });
    } catch (error) {
        console.error("Error in getVoyageByCompany controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getPendingVoyages = async (req, res) => {
    try {
        const voyages = await Voyage.find({ status: "pending" })
            .sort({ createdAt: -1 })
            .populate("createdBy", "username")
            .populate("uploadedProducts");

        for (let voyage of voyages) {
            await UploadedProduct.populate(voyage.uploadedProducts, {
                path: 'uploadedBy',
                select: 'username'
            });
        }

        res.status(200).json(voyages);
    } catch (error) {
        console.error("Error fetching pending voyages:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getCompaniesSummaryByVoyage = async (req, res) => {
    try {
        const { voyageId } = req.params;

        const voyage = await Voyage.findById(voyageId)
            .select("voyageName voyageNumber year status");

        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        if (voyage.status !== "pending") {
            return res.status(400).json({ message: "Voyage is not in pending status" });
        }

        const products = await UploadedProduct.find({
            voyageId: voyageId,
            status: "pending"
        });

        const companySummary = {};

        products.forEach(data => {
            const company = data.clientCompany;

            if (!companySummary[company]) {
                companySummary[company] = {
                    companyCode: company,
                    itemCount: 0,
                    totalWeight: 0,
                    latestUpload: data.uploadedDate
                };
            }

            companySummary[company].itemCount += 1;
            companySummary[company].totalWeight += Number(data.weight) || 0;

            if (new Date(data.uploadedDate) > new Date(companySummary[company].latestUpload)) {
                companySummary[company].latestUpload = data.uploadedDate;
            }
        });

        const companiesList = Object.values(companySummary)
            .map(company => ({
                ...company,
                totalWeight: Math.round(company.totalWeight * 100) / 100
            }))
            .sort((a, b) => a.companyCode.localeCompare(b.companyCode));

        const grandTotalWeight = Math.round(companiesList.reduce((total, company) => total + company.totalWeight, 0) * 100) / 100;
        const grandTotalItems = companiesList.reduce((total, company) => total + company.itemCount, 0);

        res.status(200).json({
            voyageInfo: {
                voyageId: voyage._id,
                voyageName: voyage.voyageName,
                voyageNumber: voyage.voyageNumber,
                year: voyage.year,
                status: voyage.status
            },
            companies: companiesList,
            summary: {
                totalCompanies: companiesList.length,
                grandTotalItems: grandTotalItems,
                grandTotalWeight: grandTotalWeight
            }
        });

    } catch (error) {
        console.error("Error in getCompaniesSummaryByVoyage controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getAllVoyageProducts = async (req, res) => {
    try {
        const { voyageId } = req.params;
        const { status } = req.query;

        const voyage = await Voyage.findById(voyageId);
        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        // Build query based on status parameter
        let productQuery = { voyageId: voyageId };

        if (status) {
            productQuery.status = status;
        }

        const products = await UploadedProduct.find(productQuery)
            .populate("uploadedBy", "username")
            .sort({
                productCode: 1,
                sequenceNumber: 1,
                voyageNumber: 1
            });

        const productData = products.map(product => ({
            _id: product._id,
            productCode: product.productCode,
            sequenceNumber: product.sequenceNumber,
            voyageNumber: product.voyageNumber,
            trackingNumber: product.trackingNumber,
            clientCompany: product.clientCompany,
            weight: product.weight,
            uploadedDate: product.uploadedDate,
            uploadedBy: product.uploadedBy,
            compositeCode: product.compositeCode,
            image: product.image,
            status: product.status
        }));

        const totalWeight = Math.round(productData.reduce((total, item) => total + (item.weight || 0), 0) * 100) / 100;

        res.status(200).json({
            voyageInfo: {
                voyageId: voyage._id,
                voyageName: voyage.voyageName,
                voyageNumber: voyage.voyageNumber,
                year: voyage.year,
                status: voyage.status
            },
            products: productData,
            totalItems: productData.length,
            totalWeight: totalWeight
        });

    } catch (error) {
        console.error("Error in getAllVoyageProducts controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};


export const getCompletedCompanyDetailsByVoyage = async (req, res) => {
    try {
        const { voyageId, companyCode } = req.params;

        const voyage = await Voyage.findById(voyageId)
            .select("voyageName voyageNumber year status");

        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        if (voyage.status !== "completed") {
            return res.status(400).json({ message: "Voyage is not completed yet" });
        }

        const companyProducts = await UploadedProduct.find({
            voyageId: voyageId,
            clientCompany: companyCode,
            status: "completed"
        })
            .populate("uploadedBy", "username");

        const companyData = companyProducts.map(product => ({
            ...product.toObject(),
            voyageName: voyage.voyageName,
            voyageNumber: voyage.voyageNumber,
            voyageYear: voyage.year,
            voyageId: voyage._id,
            compositeCode: product.compositeCode
        }));

        const totalWeight = Math.round(companyData.reduce((total, item) => total + (item.weight || 0), 0) * 100) / 100;

        companyData.sort((a, b) => {
            const productCodeCompare = a.productCode.localeCompare(b.productCode);
            if (productCodeCompare !== 0) return productCodeCompare;

            const sequenceCompare = a.sequenceNumber - b.sequenceNumber;
            if (sequenceCompare !== 0) return sequenceCompare;

            return a.voyageNumber - b.voyageNumber;
        });

        res.status(200).json({
            voyageInfo: {
                voyageId: voyage._id,
                voyageName: voyage.voyageName,
                voyageNumber: voyage.voyageNumber,
                year: voyage.year,
                status: voyage.status
            },
            companyCode,
            items: companyData,
            totalItems: companyData.length,
            totalWeight: totalWeight
        });

    } catch (error) {
        console.error("Error in getCompletedCompanyDetailsByVoyage controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};


export const getCompletedVoyagesByCompany = async (req, res) => {
    try {
        const { companyCode } = req.params;

        const completedProducts = await UploadedProduct.find({
            clientCompany: companyCode,
            status: "completed"
        })
            .populate('voyageId', 'voyageName voyageNumber year exportedDate createdAt')
            .sort({ exportedDate: -1 });

        if (!completedProducts.length) {
            return res.status(200).json({
                message: `No completed voyages found for company ${companyCode}`,
                companyCode,
                completedVoyages: [],
                totalVoyages: 0,
                grandTotalItems: 0,
                grandTotalWeight: 0
            });
        }

        const voyageMap = new Map();

        completedProducts.forEach(product => {
            const voyageId = product.voyageId._id.toString();

            if (!voyageMap.has(voyageId)) {
                voyageMap.set(voyageId, {
                    voyageId: product.voyageId._id,
                    voyageName: product.voyageId.voyageName,
                    voyageNumber: product.voyageId.voyageNumber,
                    year: product.voyageId.year,
                    exportedDate: product.exportedDate || product.voyageId.exportedDate,
                    createdDate: product.voyageId.createdAt,
                    totalItems: 0,
                    totalWeight: 0,
                    products: []
                });
            }

            const voyageData = voyageMap.get(voyageId);
            voyageData.totalItems += 1;
            voyageData.totalWeight += Number(product.weight) || 0;
            voyageData.products.push(product);
        });

        const completedVoyages = Array.from(voyageMap.values()).map(voyage => ({
            voyageId: voyage.voyageId,
            voyageName: voyage.voyageName,
            voyageNumber: voyage.voyageNumber,
            year: voyage.year,
            exportedDate: voyage.exportedDate,
            createdDate: voyage.createdDate,
            totalItems: voyage.totalItems,
            totalWeight: Math.round(voyage.totalWeight * 100) / 100
        }));

        completedVoyages.sort((a, b) => new Date(b.exportedDate) - new Date(a.exportedDate));

        res.status(200).json({
            companyCode,
            completedVoyages,
            totalVoyages: completedVoyages.length,
            grandTotalItems: completedVoyages.reduce((sum, v) => sum + v.totalItems, 0),
            grandTotalWeight: Math.round(completedVoyages.reduce((sum, v) => sum + v.totalWeight, 0) * 100) / 100
        });

        console.log(completedVoyages, "playstore data completed");

    } catch (error) {
        console.error("Error in getCompletedVoyagesByCompany controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getCompletedVoyagesByCompanyAndBranch = async (req, res) => {
    try {
        const { companyCode, branchId } = req.params;

        console.log('Controller hit with params:', req.params);
        console.log('Request URL:', req.originalUrl);

        if (!companyCode || !branchId) {
            return res.status(400).json({
                message: "Missing required parameters: companyCode and branchId are required"
            });
        }

        if (typeof companyCode !== 'string' || companyCode.trim() === '') {
            return res.status(400).json({
                message: "Invalid companyCode parameter"
            });
        }

        const totalVoyagesForBranch = await Voyage.countDocuments({ branchId: branchId });
        const completedVoyagesCount = await Voyage.countDocuments({
            branchId: branchId,
            status: "completed"
        });
        const allStatusesForBranch = await Voyage.distinct("status", { branchId: branchId });

        console.log(`Debug info for branch ${branchId}:`);
        console.log(`- Total voyages: ${totalVoyagesForBranch}`);
        console.log(`- Completed voyages: ${completedVoyagesCount}`);
        console.log(`- All statuses found: ${JSON.stringify(allStatusesForBranch)}`);

        const completedVoyages = await Voyage.find({
            branchId: branchId,
            status: "completed"
        }).populate('branchId', 'branchName').sort({ createdAt: -1 });

        console.log(`Found ${completedVoyages.length} completed voyages for branch ${branchId}`);

        if (!completedVoyages.length) {
            return res.status(200).json({
                companyCode,
                completedVoyages: [],
                totalVoyages: 0,
                delayedVoyages: 0,
                grandTotalItems: 0,
                grandTotalWeight: 0
            });
        }


        const voyageIds = completedVoyages.map(voyage => voyage._id);

        const completedProducts = await UploadedProduct.find({
            voyageId: { $in: voyageIds },
            clientCompany: companyCode,
            status: "completed"
        });

        console.log(`Found ${completedProducts.length} completed products for company ${companyCode}`);

        const voyageMap = new Map();

        completedVoyages.forEach(voyage => {
            voyageMap.set(voyage._id.toString(), {
                voyageId: voyage._id,
                voyageName: voyage.voyageName,
                voyageNumber: voyage.voyageNumber,
                year: voyage.year,
                exportedDate: voyage.exportedDate,
                createdDate: voyage.createdAt,
                dispatchDate: voyage.dispatchDate,
                transitDate: voyage.transitDate,
                originalExpectedDate: voyage.originalExpectedDate,
                expectedDate: voyage.expectedDate,
                delayDate: voyage.delayDate,
                delayMessage: voyage.delayMessage,
                delayDays: voyage.delayDays,
                isDelayed: voyage.isDelayed,
                location: voyage.location,
                branchName: voyage.branchId?.branchName || "Unknown",
                trackingStatus: voyage.trackingStatus,
                totalItems: 0,
                totalWeight: 0
            });
        });

        completedProducts.forEach(product => {
            const voyageId = product.voyageId.toString();
            if (voyageMap.has(voyageId)) {
                const voyageData = voyageMap.get(voyageId);
                voyageData.totalItems += 1;
                voyageData.totalWeight += Number(product.weight) || 0;

                if (product.exportedDate && !voyageData.exportedDate) {
                    voyageData.exportedDate = product.exportedDate;
                }
            }
        });

        const responseVoyages = Array.from(voyageMap.values())
            .filter(voyage => voyage.totalItems > 0)
            .map(voyage => ({
                voyageId: voyage.voyageId,
                voyageName: voyage.voyageName,
                voyageNumber: voyage.voyageNumber,
                year: voyage.year,
                exportedDate: voyage.exportedDate,
                createdDate: voyage.createdDate,
                dispatchDate: voyage.dispatchDate,
                transitDate: voyage.transitDate,
                originalExpectedDate: voyage.originalExpectedDate,
                expectedDate: voyage.expectedDate,
                delayDate: voyage.delayDate,
                delayMessage: voyage.delayMessage,
                delayDays: voyage.delayDays,
                isDelayed: voyage.isDelayed,
                location: voyage.location,
                branchName: voyage.branchName,
                trackingStatus: voyage.trackingStatus,
                totalItems: voyage.totalItems,
                totalWeight: Math.round(voyage.totalWeight * 100) / 100
            }));

        responseVoyages.sort((a, b) => new Date(b.exportedDate) - new Date(a.exportedDate));

        console.log(`Returning ${responseVoyages.length} voyages with products`);

        res.status(200).json({
            companyCode,
            completedVoyages: responseVoyages,
            totalVoyages: responseVoyages.length,
            delayedVoyages: responseVoyages.filter(v => v.isDelayed).length,
            grandTotalItems: responseVoyages.reduce((sum, v) => sum + v.totalItems, 0),
            grandTotalWeight: Math.round(responseVoyages.reduce((sum, v) => sum + v.totalWeight, 0) * 100) / 100
        });

    } catch (error) {
        console.error("Error in getCompletedVoyagesByCompanyAndBranch controller:", error.message);
        console.error("Full error:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// export const getAllPendingCompaniesSummary = async (req, res) => {
//     try {

//         const { branchId } = req.params;

//         console.log(branchId);


//         const pendingVoyages = await Voyage.find({ status: "pending", branchId: branchId })
//             .select("_id voyageName voyageNumber year createdAt")
//             .sort({ createdAt: -1 });

//         if (!pendingVoyages.length) {
//             return res.status(200).json({
//                 voyages: [],
//                 summary: {
//                     totalVoyages: 0,
//                     grandTotalItems: 0,
//                     grandTotalWeight: 0
//                 }
//             });
//         }

//         const voyageIds = pendingVoyages.map(voyage => voyage._id);

//         // Find all products from pending voyages
//         const products = await UploadedProduct.find({
//             voyageId: { $in: voyageIds },
//             status: "pending"
//         });

//         // Group products by voyage and calculate company summaries
//         const voyageSummaries = await Promise.all(
//             pendingVoyages.map(async (voyage) => {
//                 const voyageProducts = products.filter(p => p.voyageId.toString() === voyage._id.toString());

//                 const companySummary = {};

//                 voyageProducts.forEach(product => {
//                     const company = product.clientCompany;

//                     if (!companySummary[company]) {
//                         companySummary[company] = {
//                             companyCode: company,
//                             itemCount: 0,
//                             totalWeight: 0,
//                             latestUpload: product.uploadedDate
//                         };
//                     }

//                     companySummary[company].itemCount += 1;
//                     companySummary[company].totalWeight += Number(product.weight) || 0;

//                     if (new Date(product.uploadedDate) > new Date(companySummary[company].latestUpload)) {
//                         companySummary[company].latestUpload = product.uploadedDate;
//                     }
//                 });

//                 const companiesList = Object.values(companySummary)
//                     .map(company => ({
//                         ...company,
//                         totalWeight: Math.round(company.totalWeight * 100) / 100
//                     }))
//                     .sort((a, b) => a.companyCode.localeCompare(b.companyCode));

//                 const grandTotalWeight = Math.round(companiesList.reduce((total, company) => total + company.totalWeight, 0) * 100) / 100;
//                 const grandTotalItems = companiesList.reduce((total, company) => total + company.itemCount, 0);

//                 return {
//                     voyageInfo: {
//                         voyageId: voyage._id,
//                         voyageName: voyage.voyageName,
//                         voyageNumber: voyage.voyageNumber,
//                         year: voyage.year,
//                         status: "pending"
//                     },
//                     companies: companiesList,
//                     summary: {
//                         totalCompanies: companiesList.length,
//                         grandTotalItems: grandTotalItems,
//                         grandTotalWeight: grandTotalWeight
//                     }
//                 };
//             })
//         );

//         // Calculate overall totals
//         const overallTotalItems = voyageSummaries.reduce((sum, v) => sum + v.summary.grandTotalItems, 0);
//         const overallTotalWeight = Math.round(voyageSummaries.reduce((sum, v) => sum + v.summary.grandTotalWeight, 0) * 100) / 100;

//         res.status(200).json({
//             voyages: voyageSummaries,
//             summary: {
//                 totalVoyages: pendingVoyages.length,
//                 grandTotalItems: overallTotalItems,
//                 grandTotalWeight: overallTotalWeight
//             }
//         });

//     } catch (error) {
//         console.error("Error in getAllPendingCompaniesSummary controller:", error.message);
//         res.status(500).json({ message: "Internal server error" });
//     }
// };

export const updateCompletedVoyageStatus = async (req, res) => {
    try {
        const { updatedData } = req.body;
        const { voyageId } = req.params;

        console.log(updatedData, voyageId);


        if (!voyageId) {
            return res.status(400).json({ message: "Voyage ID is required!" });
        }

        if (!updatedData || Object.keys(updatedData).length === 0) {
            return res.status(400).json({
                message: "Updated data is required"
            });
        }

        const voyage = await Voyage.findById(voyageId);
        if (!voyage) {
            return res.status(404).json({
                message: "Voyage not found"
            });
        }

        const allowedUpdates = {};

        if (updatedData.expectedDate) {
            allowedUpdates.expectedDate = new Date(updatedData.expectedDate);
        }

        if (updatedData.delayMessage !== undefined) {
            allowedUpdates.delayMessage = updatedData.delayMessage || null;
            allowedUpdates.trackingStatus = "delayed";
        }

        console.log("Allowed Updates:", allowedUpdates);

        if (Object.keys(allowedUpdates).length === 0) {
            return res.status(400).json({
                message: "No valid fields to update"
            });
        }

        const updatedVoyageStatus = await Voyage.findByIdAndUpdate(voyageId, { $set: allowedUpdates },
            {
                new: true,
                runValidators: true
            },
        ).populate('branchId', 'branchName')
            .populate('createdBy', 'username');

        if (!updatedVoyageStatus) {
            return res.status(404).json({
                message: "Failed to update voyage"
            });
        }

        await logUserActivity({
            req,
            action: "update_status",
            module: "air_voyage",
            entityType: "Voyage",
            entityId: updatedVoyageStatus._id,
            voyageId: updatedVoyageStatus._id,
            voyageNumber: updatedVoyageStatus.voyageNumber,
            branchId: updatedVoyageStatus.branchId,
            description: `Updated status details for air voyage ${updatedVoyageStatus.voyageNumber}`,
            metadata: allowedUpdates
        });

        if (updatedData.delayMessage !== undefined) {
            const products = await UploadedProduct.find({ voyageId });
            const companyCodes = [...new Set(products.map(data => data.clientCompany))];
            const clients = await User.find({ role: "client", companyCode: { $in: companyCodes } });
            const branchName = updatedVoyageStatus.branchId?.branchName || "Unknown Branch";
            let notificationMessage = `Your items from Voyage ${updatedVoyageStatus.voyageNumber} (${branchName}) are delayed.`;

            if (updatedData.delayMessage) {
                notificationMessage += ` ${updatedData.delayMessage}`;
            }

            if (updatedData.expectedDate) {
                notificationMessage += ` New expected delivery: ${new Date(updatedData.expectedDate).toLocaleDateString()}`;
            }

            await storeNotificationsForUsers({
                users: clients,
                message: notificationMessage,
                category: "alert",
                type: "delay",
                cargoType: "air",
                branchId: updatedVoyageStatus.branchId?._id || updatedVoyageStatus.branchId,
                entityType: "Voyage",
                entityId: updatedVoyageStatus._id,
                sentBy: req.user._id,
                metadata: {
                    voyageNumber: updatedVoyageStatus.voyageNumber,
                    expectedDate: updatedVoyageStatus.expectedDate,
                    delayMessage: updatedVoyageStatus.delayMessage,
                    companyCodes,
                },
            });

            const allTokens = getPushTokensFromUsers(clients);
            if (allTokens.length > 0) {
                await sendPushNotificationToMultiple(allTokens, notificationMessage);
            }
        }

        res.status(200).json({
            message: "Voyage updated successfully",
            voyage: updatedVoyageStatus
        });


    } catch (error) {
        console.error("Error in updateCompletedVoyageStatus controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getUploadedProductDetails = async (req, res) => {
    try {
        const { fullProductCode } = req.body;

        if (!fullProductCode) {
            return res.status(400).json({ message: "Product Code is required!" });
        }

        const productCodeParts = fullProductCode.split('|');

        const productCode = productCodeParts[0].trim();
        const sequenceNumber = parseInt(productCodeParts[1].trim());
        const voyageNumber = productCodeParts[2].trim();

        console.log(
            "productCode:", typeof productCode, productCode,
            "| sequenceNumber:", typeof sequenceNumber, sequenceNumber,
            "| voyageNumber:", typeof voyageNumber, voyageNumber
        );


        if (isNaN(sequenceNumber)) {
            return res.status(400).json({ message: "Invalid sequence number" });
        }

        const existingProduct = await UploadedProduct.findOne({ productCode, sequenceNumber, voyageNumber }, { productCode: 1, sequenceNumber: 1, _id: 1 });

        if (!existingProduct) {
            return res.status(400).json({ message: "Product does not exisit on database!" });
        }

        res.status(200).json({ message: "Product fetched successfully", product: existingProduct });

    } catch (error) {
        console.log('Error in getUploadedProductDetails controller:', error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getAllVoyagesByBranch = async (req, res) => {
    try {

        const { branchId } = req.params;


        const voyages = await Voyage.find({ branchId: branchId }).sort({ createdAt: -1 });

        res.status(200).json(voyages);


    } catch (error) {
        console.error("Error fetching getVoyages details:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getPendingVoyageDetails = async (req, res) => {
    try {
        const { branchId } = req.params;

        const pendingVoyageDetails = await Voyage.find({ status: 'pending', branchId: branchId }, { _id: 1, voyageNumber: 1 });

        if (!pendingVoyageDetails) {
            return res.status(400).json({ message: 'There is no pending voyages in this branch' });
        }

        res.status(200).json({ message: 'Pending voyages fetched successfully for this branch', pendingVoyageDetails });

    } catch (error) {

        console.log("Error in getPendingVoyageDetails controller", error.message);

        res.status(500).json({ message: "Inernal server error" });

    }
}

export const getAllPendingCompaniesSummary = async (req, res) => {
    try {

        const { branchId } = req.params;

        const pendingVoyages = await Voyage.find({ status: "pending", branchId: branchId })
            .select("_id voyageName voyageNumber year createdAt")
            .sort({ createdAt: -1 });

        if (!pendingVoyages.length) {
            return res.status(200).json({
                voyages: [],
                summary: {
                    totalVoyages: 0,
                    grandTotalItems: 0,
                    grandTotalWeight: 0
                }
            });
        }

        const voyageIds = pendingVoyages.map(voyage => voyage._id);

        // Find all products from pending voyages
        const products = await UploadedProduct.find({
            voyageId: { $in: voyageIds },
            status: "pending"
        });

        // Group products by voyage and calculate company summaries
        const voyageSummaries = await Promise.all(
            pendingVoyages.map(async (voyage) => {
                const voyageProducts = products.filter(p => p.voyageId.toString() === voyage._id.toString());

                const companySummary = {};

                voyageProducts.forEach(product => {
                    const company = product.clientCompany;

                    if (!companySummary[company]) {
                        companySummary[company] = {
                            companyCode: company,
                            itemCount: 0,
                            totalWeight: 0,
                            latestUpload: product.uploadedDate
                        };
                    }

                    companySummary[company].itemCount += 1;
                    companySummary[company].totalWeight += Number(product.weight) || 0;

                    if (new Date(product.uploadedDate) > new Date(companySummary[company].latestUpload)) {
                        companySummary[company].latestUpload = product.uploadedDate;
                    }
                });

                const companiesList = Object.values(companySummary)
                    .map(company => ({
                        ...company,
                        totalWeight: Math.round(company.totalWeight * 100) / 100
                    }))
                    .sort((a, b) => a.companyCode.localeCompare(b.companyCode));

                const grandTotalWeight = Math.round(companiesList.reduce((total, company) => total + company.totalWeight, 0) * 100) / 100;
                const grandTotalItems = companiesList.reduce((total, company) => total + company.itemCount, 0);

                return {
                    voyageInfo: {
                        voyageId: voyage._id,
                        voyageName: voyage.voyageName,
                        voyageNumber: voyage.voyageNumber,
                        year: voyage.year,
                        status: "pending"
                    },
                    companies: companiesList,
                    summary: {
                        totalCompanies: companiesList.length,
                        grandTotalItems: grandTotalItems,
                        grandTotalWeight: grandTotalWeight
                    }
                };
            })
        );

        // Calculate overall totals
        const overallTotalItems = voyageSummaries.reduce((sum, v) => sum + v.summary.grandTotalItems, 0);
        const overallTotalWeight = Math.round(voyageSummaries.reduce((sum, v) => sum + v.summary.grandTotalWeight, 0) * 100) / 100;

        res.status(200).json({
            voyages: voyageSummaries,
            summary: {
                totalVoyages: pendingVoyages.length,
                grandTotalItems: overallTotalItems,
                grandTotalWeight: overallTotalWeight
            }
        });

    } catch (error) {
        console.error("Error in getAllPendingCompaniesSummary controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getCompletedVoyages = async (req, res) => {
    try {

        const voyages = await Voyage.find({ status: "completed" }).populate('branchId', 'branchName').sort({ createdAt: -1 });

        if (!voyages.length) {
            return res.status(200).json([]);
        }

        // Get voyage IDs for querying products
        const voyageIds = voyages.map(voyage => voyage._id);

        // Find all completed products for these voyages
        const products = await UploadedProduct.find({
            voyageId: { $in: voyageIds },
            status: "completed"
        });

        // Create a map to store statistics for each voyage
        const voyageStatsMap = new Map();

        // Initialize voyage stats
        voyages.forEach(voyage => {
            voyageStatsMap.set(voyage._id.toString(), {
                ...voyage.toObject(),
                totalItems: 0,
                totalWeight: 0,
                totalCompanies: 0,
                companies: new Set(),
                exportedDate: voyage.exportedDate // Initialize with voyage's exportedDate
            });
        });

        // Calculate statistics from products and get exportedDate
        products.forEach(product => {
            const voyageId = product.voyageId.toString();
            const voyageStats = voyageStatsMap.get(voyageId);

            if (voyageStats) {
                voyageStats.totalItems += 1;
                voyageStats.totalWeight += Number(product.weight) || 0;
                voyageStats.companies.add(product.clientCompany);

                // Get exportedDate from product if voyage doesn't have one
                if (product.exportedDate && !voyageStats.exportedDate) {
                    voyageStats.exportedDate = product.exportedDate;
                }
            }
        });

        // Format the response with calculated statistics
        const completedVoyages = Array.from(voyageStatsMap.values()).map(voyage => ({
            _id: voyage._id,
            voyageName: voyage.voyageName,
            voyageNumber: voyage.voyageNumber,
            year: voyage.year,
            status: voyage.status,
            createdBy: voyage.createdBy,
            createdAt: voyage.createdAt,
            updatedAt: voyage.updatedAt,
            exportedDate: voyage.exportedDate, // This now includes exportedDate from products
            totalItems: voyage.totalItems,
            totalWeight: Math.round(voyage.totalWeight * 100) / 100,
            totalCompanies: voyage.companies.size,
            dispatchDate: voyage.dispatchDate,
            transitDate: voyage.transitDate,
            originalExpectedDate: voyage.originalExpectedDate,
            expectedDate: voyage.expectedDate,
            delayDate: voyage.delayDate,
            delayMessage: voyage.delayMessage,
            delayDays: voyage.delayDays,
            isDelayed: voyage.isDelayed,
            location: voyage.location,
            branchName: voyage.branchId?.branchName || "Unknown",
            trackingStatus: voyage.trackingStatus,
        }));

        // Sort by exportedDate (most recent first), fallback to createdAt if no exportedDate
        completedVoyages.sort((a, b) => {
            const dateA = new Date(a.exportedDate || a.createdAt);
            const dateB = new Date(b.exportedDate || b.createdAt);
            return dateB - dateA;
        });

        return res.status(200).json(completedVoyages);

    } catch (error) {
        console.error("Error fetching getCompletedVoyages details:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getCompletedCompaniesSummaryByVoyage = async (req, res) => {
    try {
        const { voyageId } = req.params;

        const voyage = await Voyage.findById(voyageId)
            .select("voyageName voyageNumber year status");

        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        if (voyage.status !== "completed") {
            return res.status(400).json({ message: "Voyage is not completed yet" });
        }

        const products = await UploadedProduct.find({
            voyageId: voyageId,
            status: "completed"
        });

        const companySummary = {};

        products.forEach(data => {
            const company = data.clientCompany;

            if (!companySummary[company]) {
                companySummary[company] = {
                    companyCode: company,
                    itemCount: 0,
                    totalWeight: 0,
                    latestUpload: data.uploadedDate
                };
            }

            companySummary[company].itemCount += 1;
            companySummary[company].totalWeight += Number(data.weight) || 0;

            if (new Date(data.uploadedDate) > new Date(companySummary[company].latestUpload)) {
                companySummary[company].latestUpload = data.uploadedDate;
            }
        });

        const companiesList = Object.values(companySummary)
            .map(company => ({
                ...company,
                totalWeight: Math.round(company.totalWeight * 100) / 100
            }))
            .sort((a, b) => a.companyCode.localeCompare(b.companyCode));

        const grandTotalWeight = Math.round(companiesList.reduce((total, company) => total + company.totalWeight, 0) * 100) / 100;
        const grandTotalItems = companiesList.reduce((total, company) => total + company.itemCount, 0);

        res.status(200).json({
            voyageInfo: {
                voyageId: voyage._id,
                voyageName: voyage.voyageName,
                voyageNumber: voyage.voyageNumber,
                year: voyage.year,
                status: voyage.status
            },
            companies: companiesList,
            summary: {
                totalCompanies: companiesList.length,
                grandTotalItems: grandTotalItems,
                grandTotalWeight: grandTotalWeight
            }
        });

    } catch (error) {
        console.error("Error in getCompletedCompaniesSummaryByVoyage controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getCompanyDetailsByVoyage = async (req, res) => {
    try {
        const { voyageId, companyCode } = req.params;
        const { status } = req.query;

        if (status !== "pending" && status !== "completed") {
            return res.status(400).json({
                message: "Invalid status. Use 'pending' or 'completed'"
            });
        }

        const voyage = await Voyage.findById(voyageId)
            .select("voyageName voyageNumber year status");

        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        const query = {
            voyageId: voyageId,
            clientCompany: companyCode,
            status: status
        };

        const companyProducts = await UploadedProduct.find(query)
            .populate("uploadedBy", "username");

        const companyData = companyProducts.map(product => ({
            ...product.toObject(),
            voyageName: voyage.voyageName,
            voyageNumber: voyage.voyageNumber,
            voyageYear: voyage.year,
            voyageId: voyage._id,
            compositeCode: product.compositeCode
        }));

        const totalWeight = Math.round(companyData.reduce((total, item) => total + (item.weight || 0), 0) * 100) / 100;

        companyData.sort((a, b) => {
            const productCodeCompare = a.productCode.localeCompare(b.productCode);
            if (productCodeCompare !== 0) return productCodeCompare;

            const sequenceCompare = a.sequenceNumber - b.sequenceNumber;
            if (sequenceCompare !== 0) return sequenceCompare;

            return a.voyageNumber - b.voyageNumber;
        });

        res.status(200).json({
            voyageInfo: {
                voyageId: voyage._id,
                voyageName: voyage.voyageName,
                voyageNumber: voyage.voyageNumber,
                year: voyage.year,
                status: voyage.status
            },
            companyCode,
            status: status, // Include the status filter in response
            items: companyData,
            totalItems: companyData.length,
            totalWeight: totalWeight
        });

    } catch (error) {
        console.error("Error in getCompanyDetailsByVoyage controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

// v2 - NEW OPTIMIZED CONTROLLER - For new app versions


export const getCompanyDetailsByVoyageId = async (req, res) => {
    try {
        const { voyageId } = req.params;

        const status = req.query.status || 'pending';
        const requestedPage = Number.parseInt(req.query.page, 10);
        const requestedLimit = Number.parseInt(req.query.limit, 10);
        const page = Number.isInteger(requestedPage) && requestedPage > 0
            ? requestedPage
            : 1;
        const limit = Number.isInteger(requestedLimit) && requestedLimit > 0
            ? Math.min(requestedLimit, 500)
            : 10;
        const skip = (page - 1) * limit;
        const allowedSorts = ["companyCode","itemCount","totalWeight","latestUpload"];
        const sortKey = allowedSorts.includes(req.query.sortBy) ? req.query.sortBy : "companyCode";
        const sortField = sortKey === "companyCode" ? "_id" : sortKey;
        const sort = { [sortField]: req.query.sortByIn === "desc" ? -1 : 1 };
        if (sortField !== "_id") sort._id = 1;
        const searchQuery = req.query.search || '';


        const voyage = await Voyage.findById(voyageId)
            .select("voyageName voyageNumber year status")
            .lean();

        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        const filter = { voyageId: new mongoose.Types.ObjectId(voyageId), status };
        if (req.query.selected) filter.clientCompany = { $in: String(req.query.selected).split(",") };



        if (searchQuery) {
            filter.clientCompany = { ...filter.clientCompany, $regex: searchQuery, $options: 'i' };
        }

        const totalCount = await UploadedProduct.countDocuments(filter);

        const overallStats = await UploadedProduct.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: null,
                    totalWeight: { $sum: "$weight" }
                }
            }
        ]);

        const totalWeight = overallStats[0]?.totalWeight || 0;

        // if (totalCount === 0) {
        //     return res.status(404).json({
        //         voyageId,
        //         message: "No uploaded data in this voyage",
        //         companies: [],
        //         pagination: {
        //             currentPage: page,
        //             totalPages: 0,
        //             totalItems: 0,
        //             itemsPerPage: limit,
        //             hasNextPage: false,
        //             hasPrevPage: false
        //         },
        //     });
        // }

        const result = await UploadedProduct.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: "$clientCompany",
                    itemCount: { $sum: 1 },
                    totalWeight: { $sum: "$weight" },
                    latestUpload: { $max: "$uploadedDate" }
                }
            },
            { $sort: sort },
            {
                $facet: {
                    paginatedData: [
                        { $skip: skip },
                        { $limit: limit },
                        {
                            $project: {
                                companyCode: "$_id",
                                itemCount: 1,
                                totalWeight: { $round: ["$totalWeight", 2] },
                                latestUpload: 1,
                                _id: 0,
                            }
                        }
                    ],
                    totalCount: [{ $count: "count" }],
                }
            }
        ]);

        const companies = result[0]?.paginatedData || [];
        const totalCompanies = result[0]?.totalCount[0]?.count || 0;
        const totalPages = Math.ceil(totalCompanies / limit);

        res.status(200).json({
            voyage,
            totalCompanies,
            companies,
            totalWeight,
            pagination: {
                currentPage: page,
                totalPages: totalPages,
                totalItems: totalCount,
                itemsPerPage: limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1,
            },
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error", error: err.message });
    }
}

export const getVoyageDetailsByBranch = async (req, res) => {
    try {
        const { branchId } = req.params;

        console.log("DEBUG → branchId received:", branchId, "| type:", typeof branchId);

        const status = req.query.status || "pending";
        const limit = Math.min(500, Math.max(1, parseInt(req.query.limit) || 10));
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const skip = (page - 1) * limit;
        const allowedSorts = ["voyageNumber","createdAt"];
        const sortKey = allowedSorts.includes(req.query.sortBy) ? req.query.sortBy : "voyageNumber";
        const sortField = sortKey === "companyCode" ? "_id" : sortKey;
        const sort = { [sortField]: req.query.sortByIn === "desc" ? -1 : 1 };
        if (sortField !== "_id") sort._id = 1;
        const searchQuery = req.query.search || "";

        const filter = { branchId: new mongoose.Types.ObjectId(branchId), status }
        if (req.query.fromDate || req.query.toDate) {
            const range = {};
            if (req.query.fromDate) {
                const start = new Date(`${req.query.fromDate}T00:00:00.000`);
                if (!Number.isNaN(start.getTime())) range.$gte = start;
            }
            if (req.query.toDate) {
                const end = new Date(`${req.query.toDate}T23:59:59.999`);
                if (!Number.isNaN(end.getTime())) range.$lte = end;
            }
            if (Object.keys(range).length) filter.createdAt = range;
        }
        if (req.query.selected) {
            const ids = String(req.query.selected).split(",").filter(id => mongoose.Types.ObjectId.isValid(id));
            filter._id = { $in: ids.map(id => new mongoose.Types.ObjectId(id)) };
        }



        if (searchQuery) {
            filter.$or = [
                { voyageNumber: { $regex: searchQuery, $options: 'i' } },
                { voyageName: { $regex: searchQuery, $options: 'i' } }
            ];
        }

        const totalCount = await Voyage.countDocuments(filter);


        const voyages = await Voyage.aggregate([
            { $match: filter },
            { $sort: sort },
            {
                $lookup: {
                    from: 'uploadedproducts',
                    let: { voyageId: '$_id', voyageStatus: "$status" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$voyageId", "$$voyageId"] },
                                        { $eq: ["$status", "$$voyageStatus"] },
                                    ]
                                }
                            }
                        },
                        {
                            $group: {
                                _id: null,
                                totalItems: { $sum: 1 },
                                companies: { $addToSet: "$clientCompany" }
                            }
                        }
                    ],
                    as: "productStats"
                }
            }, {
                $addFields: {
                    totalItems: { $ifNull: [{ $arrayElemAt: ["$productStats.totalItems", 0] }, 0] },
                    totalCompanies: { $size: { $ifNull: [{ $arrayElemAt: ["$productStats.companies", 0] }, []] } }
                }
            },
            {
                $lookup: {
                    from: "branches",
                    localField: "branchId",
                    foreignField: "_id",
                    as: "branchInfo"
                }
            },
            {
                $addFields: {
                    branchName: { $ifNull: [{ $arrayElemAt: ["$branchInfo.branchName", 0] }, "Unknown"] }
                }
            },
            { $project: { productStats: 0, branchInfo: 0 } },
            { $skip: skip },
            { $limit: limit }
        ]);

        const totalPages = Math.ceil(totalCount / limit);

        res.status(200).json({
            voyages,
            pagination: {
                currentPage: page,
                totalPages,
                totalItems: totalCount,
                itemsPerPage: limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            }
        });

    } catch (error) {
        console.error("Error fetching air voyages by branch:", error.message);
        res.status(500).json({ message: "Internal server error", error: error.message });
    }
}

export const getCompletedCompaniesSummaryByVoyageV2 = async (req, res) => {
    try {
        const { voyageId } = req.params;
        const limit = parseInt(req.query.limit) || 10;
        const page = parseInt(req.query.page) || 1;
        const skip = (page - 1) * limit;
        const searchQuery = req.query.search || "";

        const voyage = await Voyage.findById(voyageId)
            .select("voyageName voyageNumber year status")
            .lean();

        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        if (voyage.status !== 'completed') {
            return res.status(400).json({ message: "Voyage not completed yet" })
        }

        const filter = { voyageId: voyage._id, status: 'completed' }

        if (searchQuery) {
            filter.clientCompany = { $regex: searchQuery, $options: 'i' }
        }

        const totalItems = await UploadedProduct.countDocuments(filter);

        if (totalItems === 0) {
            return res.status(404).json({
                message: "Companies does not exisit on this voyage",
                voyageInfo: voyage,
                companies: [],
                pagination: {
                    currentPage: page,
                    totalItems: 0,
                    totalPages: 0,
                    itemsPerPage: limit
                }
            });
        }

        const result = await UploadedProduct.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: "$clientCompany",
                    itemCount: { $sum: 1 },
                    totalWeight: { $sum: { $toDouble: "$weight" } },
                    latestUpload: { $max: "$uploadedDate" }
                },
            },
            {
                $sort: { _id: 1 },
            },
            {
                $facet: {
                    paginatedData: [
                        { $skip: skip },
                        { $limit: limit },
                        {
                            $project: {
                                company: '$_id',
                                itemCount: 1,
                                totalWeight: { $round: ['$totalWeight', 2] },
                                latestupload: 1,
                                _id: 0,
                            },
                        },
                    ],
                    totalCount: [{ $count: "count" }],
                }
            },
        ]);

        const companies = result[0]?.paginatedData || [];
        const totalCompanies = result[0]?.totalCount?.[0]?.count || 0;
        const totalPages = Math.ceil(totalItems / limit);

        res.status(200).json({
            voyageInfo: voyage,
            totalCompanies,
            companies,
            pagination: {
                currentPage: page,
                totalItems: totalCompanies,
                totalPages,
                itemsPerPage: limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            }
        });

    } catch (error) {
        console.error("Error in getCompletedCompaniesSummaryByVoyageV2 controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getCompanyDetailsByVoyageV2 = async (req, res) => {
    try {
        const { voyageId, companyCode } = req.params;

        const { status } = req.query;
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(500, Math.max(1, parseInt(req.query.limit) || 10));
        const skip = (page - 1) * limit;
        const allowedSorts = ["productCode","sequenceNumber","trackingNumber","weight","amount","uploadedDate"];
        const sortKey = allowedSorts.includes(req.query.sortBy) ? req.query.sortBy : "productCode";
        const sortField = sortKey === "companyCode" ? "_id" : sortKey;
        const sort = { [sortField]: req.query.sortByIn === "desc" ? -1 : 1 };
        if (sortField !== "_id") sort._id = 1;
        const searchQuery = req.query.search || "";

        if (status !== "pending" && status !== "completed") {
            return res.status(400).json({
                message: "Invalid status. Use 'pending' or 'completed'"
            });
        }

        const voyage = await Voyage.findById(voyageId)
            .select("voyageName voyageNumber year status").lean();

        if (!voyage) {
            return res.status(404).json({ message: "Voyage not found" });
        }

        const company = await Company.findOne({ companyCode: companyCode }).lean();

        if (!company) {
            return res.status(404).json({
                success: false,
                message: "Company does not exist"
            });
        }

        const filter = { voyageId: voyage._id, status, clientCompany: companyCode };
        if (req.query.selected) filter.productCode = { $in: String(req.query.selected).split(",") };



        if (searchQuery) {
            filter.$or = [
                { trackingNumber: { $regex: searchQuery, $options: 'i' } },
                { productCode: { $regex: searchQuery, $options: 'i' } }
            ]
        }

        const totalItems = await UploadedProduct.countDocuments(filter);

        const overallStats = await UploadedProduct.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: null,
                    totalWeight: { $sum: "$weight" }
                }
            }
        ]);

        const totalWeight = overallStats[0]?.totalWeight || 0;

        const products = await UploadedProduct.aggregate([
            { $match: filter },
            { $sort: sort },
            {
                $lookup: {
                    from: "users",
                    localField: "uploadedBy",
                    foreignField: "_id",
                    as: "uploadedBy"
                }
            },
            {
                $unwind: {
                    path: "$uploadedBy",
                    preserveNullAndEmptyArrays: true
                }
            },
            { $skip: skip },
            { $limit: limit },
            {
                $project: {
                    _id: 1,
                    productCode: 1,
                    weight: 1,
                    trackingNumber: 1,
                    exportedDate: 1,
                    uploadedDate: 1,
                    sequenceNumber: 1,
                    status: 1,
                    image: 1,
                    uploadedBy: "$uploadedBy.username",
                    clientCompany: 1,
                    amount: 1,
                    currency: 1,
                    images: 1
                }
            }
        ]);

        const totalPages = Math.ceil(totalItems / limit);


        return res.json({
            message: "Uploaded products fetched successfully",
            voyage,
            products,
            company,
            totalWeight,
            pagination: {
                currentPage: page,
                totalItems,
                itemsPerPage: limit,
                totalPages: totalPages,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            }
        });

    } catch (error) {
        console.error("Error in getCompanyDetailsByVoyageV2 controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getPendingVoyagesByBranch = async (req, res) => {
    try {
        const { branchId } = req.params;
        const searchQuery = req.query.search || "";

        if (!branchId) {
            return res.status(404).json({
                message: "You have no branch assigned!",
            });
        }

        const filter = { branchId: branchId, status: "pending" };

        if (searchQuery) {
            filter.voyageNumber = { $regex: searchQuery, $options: 'i' }
        }

        const pendingVoyages = await Voyage.find(filter).select("voyageName voyageNumber year status").lean();

        if (!pendingVoyages) {
            return res.status(404).json({
                message: "Pending voyage does not exisit",
                pendingVoyages: [],
            });
        }

        res.status(200).json({
            message: "Pending voyages fetched successfully",
            pendingVoyages,
        })

    } catch (error) {
        console.error("Error in getPendingVoyagesByBranch controller:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const getCompanyCodeVoyage = async (req, res) => {
    try {
        const { branchId, companyCode } = req.params;
        const { status } = req.query;

        console.log(branchId, companyCode, status);


        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const searchQuery = req.query.search || "";

        if (!companyCode || typeof companyCode !== 'string' || companyCode.trim() === '') {
            return res.status(400).json({
                message: "Invalid companyCode parameter"
            });
        }

        if (!branchId) {
            return res.status(400).json({
                message: "Missing required parameter: branchId"
            });
        }

        const voyageIds = await UploadedProduct.distinct("voyageId", {
            branchId: new mongoose.Types.ObjectId(branchId),
            clientCompany: companyCode,
            status
        });

        if (voyageIds.length === 0) {
            return res.status(404).json({
                message: `No ${status} voyages found for company ${companyCode} in this branch`,
                voyages: [],
                pagination: {
                    currentPage: page,
                    totalPages: 0,
                    totalItems: 0,
                    itemsPerPage: limit,
                    hasNextPage: false,
                    hasPrevPage: false
                }
            });
        }

        const filter = {
            _id: { $in: voyageIds },
            branchId: new mongoose.Types.ObjectId(branchId),
            status: status
        }

        if (searchQuery) {
            filter.$or = [
                { voyageNumber: { $regex: searchQuery, $options: 'i' } },
                { voyageName: { $regex: searchQuery, $options: 'i' } },
            ]
        }

        const voyages = await Voyage.aggregate([
            { $match: filter },
            { $sort: { createdAt: -1 } },

            {
                $facet: {
                    metadata: [{ $count: 'totalCount' }],
                    data: [
                        { $skip: skip },
                        { $limit: limit },
                        {
                            $lookup: {
                                from: 'uploadedproducts',
                                let: { voyageId: '$_id' },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $and: [
                                                    { $eq: ["$voyageId", "$$voyageId"] },
                                                    { $eq: ["$branchId", new mongoose.Types.ObjectId(branchId)] },
                                                    { $eq: ["$status", status] },
                                                    { $eq: ["$clientCompany", companyCode] }
                                                ]

                                            }
                                        }
                                    }, {
                                        $group: {
                                            _id: null,
                                            totalItems: { $sum: 1 },
                                            totalWeight: { $sum: { $toDouble: { $ifNull: ["$weight", 0] } } }
                                        }
                                    }
                                ],
                                as: "productStats"
                            }
                        }, {
                            $addFields: {
                                totalItems: { $ifNull: [{ $arrayElemAt: ["$productStats.totalItems", 0] }, 0] },
                                totalWeight: {
                                    $round: [
                                        { $ifNull: [{ $arrayElemAt: ["$productStats.totalWeight", 0] }, 0] },
                                        2
                                    ]
                                }
                            }
                        }, {
                            $lookup: {
                                from: "branches",
                                localField: "branchId",
                                foreignField: "_id",
                                as: "branchInfo"
                            }
                        },
                        {
                            $addFields: {
                                branchName: { $ifNull: [{ $arrayElemAt: ["$branchInfo.branchName", 0] }, "Unknown"] }
                            }
                        },
                        {
                            $project: { productStats: 0, branchInfo: 0 }
                        }
                    ]
                }
            }

        ]);

        const voyageData = voyages[0]?.data || [];
        const totalCount = voyages[0]?.metadata[0]?.totalCount || 0;

        if (totalCount === 0) {
            return res.status(404).json({
                message: `No ${status} voyages found matching search criteria`,
                voyages: [],
                pagination: {
                    currentPage: page,
                    totalPages: 0,
                    totalItems: 0,
                    itemsPerPage: limit,
                    hasNextPage: false,
                    hasPrevPage: false
                }
            });
        }

        const totalPages = Math.ceil(totalCount / limit);

        res.status(200).json({
            companyCode,
            branchId,
            voyages: voyageData,
            pagination: {
                currentPage: page,
                totalPages,
                totalItems: totalCount,
                itemsPerPage: limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            }
        });


    } catch (error) {
        console.error("Error fetching voyages by company and branch:", error.message);
        res.status(500).json({ message: "Internal server error", error: error.message });
    }
}


export const uploadVoyageV2 = async (req, res) => {
    try {
        const { voyageNumber } = req.params;
        const { productCode: fullProductCode, trackingNumber, clientCompany, weight, branchId, amount, currency } = req.body

        if (!fullProductCode || !trackingNumber || !clientCompany || !req.files || !weight || !branchId) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const productCodeParts = fullProductCode.split('|');
        if (productCodeParts.length !== 3) {
            return res.status(400).json({ message: "Invalid product code format. Expected format: CODE|SEQUENCE|VOYAGE" });
        }

        const productCode = productCodeParts[0].trim();
        const sequenceNumber = parseInt(productCodeParts[1].trim());
        const productVoyageNumber = productCodeParts[2].trim();

        if (isNaN(sequenceNumber)) {
            return res.status(400).json({ message: "Sequence number and voyage number must be valid numbers" });
        }

        const voyage = await Voyage.findOne({
            voyageNumber: String(voyageNumber),
            branchId,
        });
        if (!voyage) {
            return res.status(400).json({ message: "Voyage not found" })
        }

        if (voyage.status === "completed") {
            return res.status(409).json({
                message: "Voyage is already completed and no longer accepts uploads."
            });
        }

        if (req.user.role !== 'employee') {
            return res.status(400).json({ message: "Only employee can upload voyage data" });
        }

        const existingProduct = await UploadedProduct.findOne({
            productCode: productCode,
            sequenceNumber: sequenceNumber,
            voyageNumber: productVoyageNumber,
            branchId
        });

        if (existingProduct) {
            return res.status(400).json({ message: "Product code with this sequence and voyage number already exists" });
        }

        const branch = await Branch.findById(branchId);
        if (!branch) {
            return res.status(400).json({ message: "Branch not found" });
        }

        console.log(branchId.toString(), voyage.branchId.toString());


        if (branchId.toString() !== voyage.branchId.toString()) {
            return res.status(403).json({ message: "Oops! This voyage belongs to a different branch." })
        }

        // const images = `${process.env.BASE_URL}/uploads/${req.file.filename}`;

        const images = req.files?.map(file => `${process.env.BASE_URL}/${file.path.replace(/\\/g, '/')}`) || [];

        const newProduct = new UploadedProduct({
            productCode,
            sequenceNumber,
            voyageNumber: productVoyageNumber,
            trackingNumber,
            clientCompany,
            voyageId: voyage._id,
            images: images,
            uploadedBy: req.user._id,
            weight,
            branchId,
            amount,
            currency
        });

        await newProduct.save();

        await logUserActivity({
            req,
            action: "upload",
            module: "air_voyage",
            entityType: "UploadedProduct",
            entityId: newProduct._id,
            voyageId: voyage._id,
            voyageNumber: voyage.voyageNumber,
            branchId,
            description: `Uploaded product ${newProduct.compositeCode || fullProductCode} to air voyage ${voyage.voyageNumber}`,
            metadata: {
                trackingNumber,
                clientCompany,
                weight,
                amount,
                currency,
                imageCount: images.length
            }
        });

        io.emit("voyage-data-updated", {
            voyageNumber,
            branchId,
            newProduct: {
                productCode,
                sequenceNumber,
                voyageNumber: productVoyageNumber,
                compositeCode: newProduct.compositeCode,
                trackingNumber,
                clientCompany,
                images: images,
                uploadedBy: req.user._id,
                weight,
                branchId,
                voyageId: voyage._id
            },
            updateType: 'upload'
        });

        const clientUsers = await User.find({ role: 'client', companyCode: clientCompany });
        const allTokens = getPushTokensFromUsers(clientUsers);
        const notificationMessage = `A new item with product code ${productCode} (Qty: ${sequenceNumber}) has been received at ${branch.branchName}`;

        await storeNotificationsForUsers({
            users: clientUsers,
            message: notificationMessage,
            category: "normal",
            type: "upload",
            cargoType: "air",
            branchId,
            entityType: "UploadedProduct",
            entityId: newProduct._id,
            sentBy: req.user._id,
            metadata: {
                voyageId: voyage._id,
                voyageNumber: voyage.voyageNumber,
                productCode,
                sequenceNumber,
                trackingNumber,
            },
        });

        if (allTokens.length > 0) {
            await sendPushNotificationToMultiple(
                allTokens,
                notificationMessage
            );
        }

        res.status(200).json({ product: newProduct });

    } catch (error) {
        console.log("Error in upload voyage controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}

export const updateProduct = async (req, res) => {
    try {
        const { productId } = req.params;
        const { trackingNumber, weight, amount, currency } = req.body;

        if (!productId) {
            return res.status(404).json({ success: false, message: "Product ID is required" });
        }

        const product = await UploadedProduct.findById(productId);

        if (!product) {
            return res.status(404).json({ success: false, message: "Product does not exist" });
        }

        const updateData = {};
        if (trackingNumber !== undefined) updateData.trackingNumber = trackingNumber;
        if (weight !== undefined) updateData.weight = weight;
        if (amount !== undefined) updateData.amount = amount;
        if (currency !== undefined) updateData.currency = currency;

        console.log(updateData, "test");


        const updatedProduct = await UploadedProduct.findByIdAndUpdate(productId,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        const voyage = await Voyage.findById(product.voyageId).select("voyageNumber branchId").lean();
        await logUserActivity({
            req,
            action: "update_product",
            module: "air_voyage",
            entityType: "UploadedProduct",
            entityId: updatedProduct._id,
            voyageId: product.voyageId,
            voyageNumber: voyage?.voyageNumber || product.voyageNumber,
            branchId: voyage?.branchId || product.branchId,
            description: `Updated product ${product.compositeCode || product.productCode} in air voyage ${voyage?.voyageNumber || product.voyageNumber}`,
            metadata: updateData
        });

        res.status(200).json({
            success: true,
            message: "Product updated successfully",
            data: updatedProduct
        });

    } catch (error) {
        console.log("Error in upload updateProduct controller", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
}
