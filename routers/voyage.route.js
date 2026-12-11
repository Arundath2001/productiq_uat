import express from "express";
import { closeVoyage, createVoyage, deleteVoyage, deleteVoyageData, exportVoyageData, getAllPendingCompaniesSummary, getAllVoyageProducts, getAllVoyagesByBranch, getCompaniesSummaryByVoyage, getCompanyCodeVoyage, getCompanyDetailsByVoyage, getCompanyDetailsByVoyageId, getCompanyDetailsByVoyageV2, getCompletedCompaniesSummaryByVoyage, getCompletedCompaniesSummaryByVoyageV2, getCompletedCompanyDetailsByVoyage, getCompletedVoyages, getCompletedVoyagesByBranch, getCompletedVoyagesByCompany, getCompletedVoyagesByCompanyAndBranch, getPendingVoyageDetails, getPendingVoyages, getPendingVoyagesByBranch, getProductDetails, getUploadedProductDetails, getVoyage, getVoyageByCompany, getVoyageByCompanyAndBranch, getVoyageDetailsByBranch, getVoyageNumber, getVoyages, updateCompletedVoyageStatus, updateProduct, uploadVoyage, uploadVoyageV2 } from "../controllers/voyage.controller.js";
import { getAirDashboard } from "../controllers/airDashboard.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import upload from "../lib/multer.js";
import { uploadAirCargoImages } from "../lib/multerNew.js";

const router = express.Router();

router.get("/dashboard", protectRoute, getAirDashboard);

router.post("/create", protectRoute, createVoyage);

router.post("/:voyageNumber/upload", protectRoute, upload.single('image'), uploadVoyage);

router.get("/voyagenumber/:branchId", protectRoute, getVoyageNumber);

router.get("/voyages/:branchId", protectRoute, getVoyages);

router.get("/pending-voyages", protectRoute, getPendingVoyages);

router.get("/completed-voyages", protectRoute, getCompletedVoyages);

router.get("/completed-voyages/:branchId", protectRoute, getCompletedVoyagesByBranch);

router.get("/getproducts/:productCode", protectRoute, getProductDetails)

router.get("/:voyageId", protectRoute, getVoyage);

router.put("/export/:voyageId", protectRoute, exportVoyageData);

router.put('/close/:voyageId', protectRoute, closeVoyage);

router.delete("/:voyageId", protectRoute, deleteVoyage);

router.delete("/:voyageId/data/:dataId", protectRoute, deleteVoyageData);

router.get("/company/:companyCode", protectRoute, getVoyageByCompany);

router.get("/company/:companyCode/:branchId", protectRoute, getVoyageByCompanyAndBranch);

router.get('/:voyageId/companies', getCompaniesSummaryByVoyage);

router.get('/:voyageId/companies/:companyCode', getCompanyDetailsByVoyage);

router.get("/:voyageId/all-products", protectRoute, getAllVoyageProducts);

router.get("/:voyageId/completed-companies", protectRoute, getCompletedCompaniesSummaryByVoyage);

router.get("/:voyageId/completed-companies/:companyCode", protectRoute, getCompletedCompanyDetailsByVoyage);

router.get('/completed-company/:companyCode', protectRoute, getCompletedVoyagesByCompany);

router.get('/completed-company/:companyCode/branch/:branchId', protectRoute, getCompletedVoyagesByCompanyAndBranch);

router.get('/companies/pending/:branchId', protectRoute, getAllPendingCompaniesSummary);

router.put('/completed-voyage/update/:voyageId', protectRoute, updateCompletedVoyageStatus);

router.post('/get-uploaded-product', protectRoute, getUploadedProductDetails);

router.get("/:branchId/get-all-voyage", protectRoute, getAllVoyagesByBranch);

router.get("/:branchId/pending-voyage-details", protectRoute, getPendingVoyageDetails);

router.put('/update-product/:productId', protectRoute, updateProduct);


// v2 - NEW OPTIMIZED ROUTER - For new app versions

router.get('/v2/companies-details/:voyageId', protectRoute, getCompanyDetailsByVoyageId);

router.get("/v2/voyage-details/:branchId", getVoyageDetailsByBranch);

router.get("/v2/:voyageId/completed-companies", getCompletedCompaniesSummaryByVoyageV2);

router.get('/v2/:voyageId/companies/:companyCode', getCompanyDetailsByVoyageV2);

router.get('/v2/pending-voyages/:branchId', getPendingVoyagesByBranch);

router.get('/v2/company-voyage/:branchId/:companyCode', getCompanyCodeVoyage);

router.post("/:voyageNumber/upload/v2", protectRoute, uploadAirCargoImages, uploadVoyageV2);


export default router;
