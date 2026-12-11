/* eslint-disable react/prop-types */
import { useState, useEffect } from "react";
import { X } from "lucide-react";
import Tooltip from "./Tooltip";
import InputLine from "./InputLine";
import CheckDropdown from "./CheckDropdown";
import PasswordField from "./PasswordField";
import SquareButton from "./SquareButton";
import { useBranch } from "../store/useBranchStore";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";

const BranchAdminForm = ({ setShowAdminForm, branchName, branchId, isSuperAdminView, onSuccess, initialData = null }) => {
  const { addBranchAdmin, isLoading: storeLoading, getBranchAdmin, getBranches, branchDetails } = useBranch();
  const [loading, setLoading] = useState(false);
  const [privileges, setPrivileges] = useState([]);
  const isEditing = Boolean(initialData?._id);

  const initialBranchIds = Array.isArray(initialData?.accessibleBranches) && initialData.accessibleBranches.length > 0
    ? initialData.accessibleBranches.map((b) => (typeof b === "object" ? b._id : b)).filter(Boolean)
    : initialData?.branchId
      ? [typeof initialData.branchId === "object" ? initialData.branchId._id : initialData.branchId]
      : [];

  const [formData, setFormData] = useState({
    username: initialData?.username || "",
    password: "",
    privilege: initialData?.privilege?._id || initialData?.privilege || "",
    accessibleBranches: initialBranchIds,
    primaryBranch: (typeof initialData?.branchId === "object" ? initialData?.branchId?._id : initialData?.branchId) || branchId || ""
  });

  useEffect(() => {
    if (isSuperAdminView && (!branchDetails || branchDetails.length === 0)) {
      getBranches();
    }
  }, [isSuperAdminView, branchDetails, getBranches]);

  useEffect(() => {
    axiosInstance.get("/privilege")
      .then((response) => setPrivileges(response.data?.data || []))
      .catch(() => toast.error("Unable to load privileges"));
  }, []);

  const handleCloseAdminForm = () => {
    setShowAdminForm(false);
  };

  const handleInputChange = (field) => (e) => {
    setFormData((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  const handleBranchChange = (selectedBranches) => {
    setFormData((prev) => ({
      ...prev,
      accessibleBranches: selectedBranches.map(b => b.value),
      primaryBranch: selectedBranches.length > 0 ? selectedBranches[0].value : ""
    }));
  };

  const handleSubmitForm = async () => {
    try {
      setLoading(true);
      if (isSuperAdminView) {
        if (!formData.privilege) {
          toast.error("Please select a privilege");
          setLoading(false);
          return;
        }
        if (formData.accessibleBranches.length === 0) {
          toast.error("Please select at least one branch");
          setLoading(false);
          return;
        }
        if (isEditing) {
          await axiosInstance.put(`/branch/admin/${initialData._id}`, {
            username: formData.username,
            privilege: formData.privilege,
            accessibleBranches: formData.accessibleBranches,
            branchId: formData.primaryBranch || formData.accessibleBranches[0],
            ...(formData.password?.trim() ? { password: formData.password } : {}),
          });
          toast.success("Administrator updated successfully");
        } else {
          await axiosInstance.post("/auth/create-admin", {
            ...formData,
            branchId: formData.primaryBranch
          });
          toast.success("Administrator created successfully");
        }
        if (onSuccess) onSuccess();
      } else {
        await addBranchAdmin(branchName, formData);
        await getBranchAdmin(branchId);
        handleCloseAdminForm();
      }
    } catch (error) {
      console.error("Failed to add admin:", error);
      if (isSuperAdminView) {
        toast.error(error.response?.data?.message || (isEditing ? "Failed to update administrator" : "Failed to create administrator"));
      }
    } finally {
      setLoading(false);
    }
  };

  const branchOptions = branchDetails?.map(b => ({ label: b.branchName, value: b._id })) || [];

  return (
    <div className="bg-white p-5 rounded max-w-3xl w-full">
      <div className="flex items-center justify-between">
        <h3 className="font-medium text-lg flex-1 text-center">
          {isSuperAdminView
            ? (isEditing ? "Edit System Administrator" : "Add System Administrator")
            : `Add Branch Admin Form - ${branchName}`}
        </h3>
        <Tooltip text="close">
          <button
            onClick={handleCloseAdminForm}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X size={20} />
          </button>
        </Tooltip>
      </div>
      <div className="flex flex-col gap-2.5 mt-4">
        <InputLine
          label="Admin Name"
          placeholder="Enter Admin Name"
          value={formData.username}
          onChange={handleInputChange("username")}
        />
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          Privilege
          <select
            value={formData.privilege}
            onChange={handleInputChange("privilege")}
            required
            className="rounded-lg border border-gray-300 bg-white px-3 py-2.5"
          >
            <option value="">Select privilege</option>
            {privileges.map((privilege) => (
              <option key={privilege._id} value={privilege._id}>{privilege.name}</option>
            ))}
          </select>
        </label>
        
        {isSuperAdminView && (
          <CheckDropdown
            label="Accessible Branches"
            placeholder="Select Branches"
            options={branchOptions}
            value={branchOptions.filter(opt => formData.accessibleBranches.includes(opt.value))}
            onSelectionChange={handleBranchChange}
          />
        )}

        <PasswordField
          placeholder={isEditing ? "Leave blank to keep current password" : "Enter the Password"}
          value={formData.password}
          onChange={handleInputChange("password")}
        />
      </div>
      <div className="flex gap-2.5 justify-end mt-5">
        <SquareButton
          buttonName="Cancel"
          variant="cancel"
          onClick={handleCloseAdminForm}
        />
        <SquareButton
          buttonName={(loading || storeLoading) ? (isEditing ? "Updating..." : "Creating...") : (isEditing ? "Update" : "Submit")}
          onClick={handleSubmitForm}
          disabled={loading || storeLoading}
        />
      </div>
    </div>
  );
};

export default BranchAdminForm;
