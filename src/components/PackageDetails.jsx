import React, { useEffect, useState } from "react";
import SearchableDropdown from "./SearchableDropdown ";
import { useCompanyStore } from "../store/useCompanyStore";
import { useVoyageStore } from "../store/useVoyageStore";
import { useAuthStore } from "../store/useAuthStore";
import { usePackage } from "../store/usePackageStore";
import {
  Building,
  Building2,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Loader,
  PlaneTakeoff,
  RotateCcw,
  Trash2,
  Weight,
} from "lucide-react";
import Tooltip from "./Tooltip";
import { useNavigate } from "react-router-dom";
import {
  exportPackagesToExcel,
  exportPackagesToSingleSheet,
} from "../lib/excelPackage";
import ConfirmAlert from "./ConfirmAlert";
import { PaginationSection } from "./TwdTable/PaginationSection";
import { Card } from "./ui/Card";

const PackageDetails = () => {
  const navigate = useNavigate();

  const { companies, getAllCompanies } = useCompanyStore();
  const { getAllVoyagesByBranch, allVoyagesByBranch, isVoyagesLoading } =
    useVoyageStore();
  const { authUser } = useAuthStore();
  const {
    packageDetailsByVoyageAndCompany,
    fetchAllPackagesForExport,
    isLoadingPackages,
    packages,
    packagesPagination,
    totalWeight,
    deletePackage,
    isDeleting,
    selectedCompany,
    selectedVoyage,
    setSelectedCompany,
    setSelectedVoyage,
    resetSelections,
    detailsPagination,
    setDetailsPage,
    setDetailsLimit,
    detailsSearch,
  } = usePackage();

  const [showDelete, setShowDelete] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState(null);

  useEffect(() => {
    getAllCompanies();
    getAllVoyagesByBranch(authUser.branchId);
  }, []);

  useEffect(() => {
    if (selectedVoyage) {
      const companyId = selectedCompany?.id || null;
      packageDetailsByVoyageAndCompany(companyId, selectedVoyage.id, {
        page: detailsPagination.page,
        limit: detailsPagination.limit,
        search: detailsSearch,
      });
    }
  }, [
    selectedCompany,
    selectedVoyage,
    detailsPagination.page,
    detailsPagination.limit,
    detailsSearch,
    packageDetailsByVoyageAndCompany,
  ]);

  useEffect(() => {
    if (
      !isLoadingPackages &&
      detailsPagination.page > Math.max(1, packagesPagination.totalPages)
    ) {
      setDetailsPage(Math.max(1, packagesPagination.totalPages));
    }
  }, [
    detailsPagination.page,
    isLoadingPackages,
    packagesPagination.totalPages,
    setDetailsPage,
  ]);

  const companyOptions = companies.map((company) => ({
    id: company.id,
    name: company.companyCode,
  }));

  const VoyageOptions = allVoyagesByBranch.map((voyage) => ({
    id: voyage.id,
    name: voyage.voyageName,
  }));

  const handleSelectCompany = (company) => {
    setSelectedCompany(company);
  };

  const handleSelectVoyage = (voyage) => {
    setSelectedVoyage(voyage);
  };

  const handleNavigate = (packageId) => {
    navigate(`/dashboard/packages/${packageId}/package-details`);
  };

  const handleDelete = (pkg) => {
    setSelectedPackage(pkg);
    setShowDelete(true);
  };

  const handleConfirmDelete = async () => {
    if (selectedPackage) {
      try {
        await deletePackage(selectedPackage._id);

        setShowDelete(false);
        setSelectedPackage(null);
      } catch (error) {
        console.error("Delete failed:", error);
      }
    }
  };

  const handleExportToExcel = async () => {
    if (!packages || packages.length === 0) {
      alert(
        "No packages data to export. Please select company and voyage first.",
      );
      return;
    }

    try {
      const companyName = selectedCompany?.name || "";
      const voyageName = selectedVoyage?.name || "";
      const packagesToExport =
        packagesPagination.totalItems > packages.length && selectedVoyage
          ? await fetchAllPackagesForExport(
              selectedCompany?.id || null,
              selectedVoyage.id,
              detailsSearch,
            )
          : packages;

      await exportPackagesToExcel(packagesToExport, companyName, voyageName);
    } catch (error) {
      console.error("Error exporting to Excel:", error);
      alert("Error occurred while exporting to Excel. Please try again.");
    }
  };

  const handleResetFields = () => {
    resetSelections();
  };

  return (
    <div>
      <Card skin="shadow-sm" className="flex gap-2.5 p-5 items-center">
        <div className="flex-1">
          <SearchableDropdown
            label="Client Company"
            placeholder="Select client"
            options={companyOptions}
            onSelect={handleSelectCompany}
            value={selectedCompany}
            LabelIcon={Building2}
          />
        </div>

        <div className="flex-1">
          <SearchableDropdown
            label="Voyage Number"
            placeholder="Select Voyage"
            options={VoyageOptions}
            onSelect={handleSelectVoyage}
            value={selectedVoyage}
            LabelIcon={PlaneTakeoff}
          />
        </div>

        <div>
          <button
            className="flex items-center gap-2 bg-gradient-to-r from-red-500 to-red-500 text-white rounded-lg px-2 py-4 font-medium shadow-lg hover:shadow-xl transition-all duration-300 hover:from-red-600 hover:to-red-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleResetFields}
          >
            <RotateCcw size={20} />
            Reset
          </button>
        </div>

        <Tooltip text="Export packages to Excel">
          <button
            onClick={handleExportToExcel}
            disabled={!packages || packages.length === 0}
            className="flex items-center gap-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg px-2 py-4 font-medium shadow-lg hover:shadow-xl transition-all duration-300 hover:from-green-600 hover:to-emerald-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileSpreadsheet size={20} />
            <span>Export Excel</span>
            <Download size={20} />
          </button>
        </Tooltip>
      </Card>

      {isLoadingPackages && (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-2">
            <Loader className="size-8 animate-spin text-blue-500" />
            <p className="text-gray-600">Loading packages...</p>
          </div>
        </div>
      )}

      {packages && packages.length > 0 && !isLoadingPackages && (
        <div className="mt-2.5">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-semibold mb-3">{`Package Details(${packagesPagination.totalItems}) `}</h3>

            <div className="flex items-center gap-2 bg-blue-50 px-4 py-2 rounded-lg border border-blue-100">
              <Weight size={20} className="text-blue-700" />

              <span className="text-lg font-semibold text-blue-900">
                Total Weight: {totalWeight.toLocaleString()} Kg
              </span>
            </div>
          </div>

          <div>
            {packages.map((pkg) => (
              <Card
                key={pkg._id}
                className="flex items-center justify-between px-4 py-2.5 mb-2.5 transition-shadow duration-200 hover:shadow-md"
              >
                <div className="flex-col">
                  <div className="flex items-center flex-wrap gap-2">
                    <p className="text-black text-sm font-semibold">
                      {pkg.goniId.goniName}
                    </p>
                    <span className="text-xs text-gray-500">
                      Goni #{pkg.goniNumber}
                    </span>
                  </div>

                  <div className="flex items-center mt-1 space-x-3">
                    <div className="flex items-center">
                      <Weight size={12} color="gray" className="mr-0.5" />
                      <p className="text-xs text-gray-500 mr-1">
                        Weight :
                      </p>
                      <p className="text-xs text-black bg-gray-100 px-2 py-0.5 rounded-md">
                        {pkg.packageWeight} kg
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 items-center">
                  <div
                    onClick={() => handleNavigate(pkg._id)}
                    className="rounded-xl border px-2.5 py-1.5 cursor-pointer hover:bg-gray-50 transition-colors text-sm"
                  >
                    View
                  </div>

                  <Tooltip text="Delete Package" position="left">
                    <Trash2
                      size={18}
                      className="cursor-pointer text-gray-500 hover:text-red-600 transition-colors"
                      onClick={() => !isDeleting && handleDelete(pkg)}
                    />
                  </Tooltip>
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-4">
            <PaginationSection
              count={packagesPagination.totalItems}
              currentPage={detailsPagination.page}
              totalPages={Math.max(1, packagesPagination.totalPages)}
              limit={detailsPagination.limit}
              visibleCount={packages.length}
              setPage={setDetailsPage}
              setLimit={setDetailsLimit}
              loading={isLoadingPackages}
            />
          </div>
        </div>
      )}

      {packages &&
        packages.length === 0 &&
        selectedCompany &&
        selectedVoyage &&
        !isLoadingPackages && (
          <div className="flex items-center justify-center py-20">
            <p className="text-gray-600 text-lg">
              No packages found for the selected company and voyage.
            </p>
          </div>
        )}

      {showDelete && (
        <div className="fixed flex inset-0 items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo={`Do you want to delete ${selectedPackage.goniId.goniName}?`}
            handleClose={() => setShowDelete(false)}
            handleSubmit={handleConfirmDelete}
            isDeleting={isDeleting}
          />
        </div>
      )}
    </div>
  );
};

export default PackageDetails;
