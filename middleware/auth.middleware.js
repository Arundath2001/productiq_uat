import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import {
  canPerformRequest,
  isMasterUser,
  resolveRequestMenuPath,
} from "../services/privilege.service.js";

export const protectRoute = async (req, res, next) => {
  try {
    const token = req.cookies.jwt;

    if (!token) {
      return res.status(401).json({ message: "Unauthorized - No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded) {
      return res.status(401).json({ message: "Unauthorized - Invalid token" });
    }

    const user = await User.findById(decoded.userId)
      .select("-password")
      .populate("branchId", "branchName")
      .populate("accessibleBranches", "branchName countryCode address")
      .populate("privilege", "name code status superAdmin");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    req.user = user;
    req.privilege = user.privilege?._id || user.privilege || null;

    const menuPath = resolveRequestMenuPath(req);
    if (menuPath && !(await canPerformRequest(user, menuPath, req.method))) {
      return res.status(403).json({
        message: "You do not have permission to perform this action.",
      });
    }

    // console.log("User authenticated: ", user);

    next();
  } catch (error) {
    console.log("Error in protectRoute middleware: ", error.message);
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Unauthorized - Invalid or expired token" });
    }
    res.status(500).json({ message: "Internal server error" });
  }
};

export const requireMasterPrivilege = async (req, res, next) => {
  try {
    if (!(await isMasterUser(req.user))) {
      return res.status(403).json({ message: "Master privilege is required." });
    }
    next();
  } catch (error) {
    res.status(500).json({ message: "Unable to validate master privilege" });
  }
};
