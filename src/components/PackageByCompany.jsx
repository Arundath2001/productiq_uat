import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import SearchableDropdown from "./SearchableDropdown ";
import { useVoyageStore } from "../store/useVoyageStore";
import { useAuthStore } from "../store/useAuthStore";
import { usePackage } from "../store/usePackageStore";
import { Loader, PlaneTakeoff, Trash2, Weight } from "lucide-react";
import { Card } from "./ui/Card";
import { PaginationSection } from "./TwdTable/PaginationSection";
import Tooltip from "./Tooltip";
import ConfirmAlert from "./ConfirmAlert";

const PackageByCompany = () => {
  const navigate = useNavigate();
  const { authUser } = useAuthStore();
  const { getAllVoyagesByBranch, allVoyagesByBranch } = useVoyageStore();
  const {
    packageDetailsByVoyageAndCompany,
    isLoadingPackages,
    packages,
    packagesPagination,
    totalWeight,
    deletePackage,
    isDeleting,
  } = usePackage();

  const [selectedVoyage, setSelectedVoyage] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [showDelete, setShowDelete] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState(null);

  useEffect(() => {
    if (authUser?.branchId) {
      getAllVoyagesByBranch(authUser.branchId);
    }
  }, [authUser?.branchId, getAllVoyagesByBranch]);

  useEffect(() => {
    if (selectedVoyage?.id) {
      packageDetailsByVoyageAndCompany(null, selectedVoyage.id, {
        page,
        limit,
      });
    }
  }, [selectedVoyage, page, limit, packageDetailsByVoyageAndCompany]);

  useEffect(() => {
    if (
      !isLoadingPackages &&
      page > Math.max(1, packagesPagination.totalPages)
    ) {
      setPage(Math.max(1, packagesPagination.totalPages));
    }
  }, [page, isLoadingPackages, packagesPagination.totalPages]);

  const VoyageOptions = allVoyagesByBranch.map((voyage) => ({
    id: voyage.id,
    name: voyage.voyageName,
  }));

  const handleSelectVoyage = (voyage) => {
    setSelectedVoyage(voyage);
    setPage(1);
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

  return (
    <div>
      <Card className="p-3 transition-shadow duration-200 hover:shadow-md">
        <SearchableDropdown
          label="Voyage Number"
          placeholder="Select Voyage"
          options={VoyageOptions}
          onSelect={handleSelectVoyage}
          value={selectedVoyage}
          LabelIcon={PlaneTakeoff}
        />
      </Card>

      {isLoadingPackages && (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-2">
            <Loader className="size-8 animate-spin text-blue-500" />
            <p className="text-gray-600">Loading packages...</p>
          </div>
        </div>
      )}

      {selectedVoyage && packages && packages.length > 0 && !isLoadingPackages && (
        <div className="mt-4">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-semibold">{`Package Details (${packagesPagination.totalItems})`}</h3>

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
                      {pkg.goniId?.goniName}
                    </p>
                    <span className="text-xs text-gray-500">
                      Goni #{pkg.goniNumber}
                    </span>
                  </div>

                  <div className="flex items-center mt-1 space-x-3">
                    <div className="flex items-center">
                      <Weight size={12} color="gray" className="mr-0.5" />
                      <p className="text-xs text-gray-500 mr-1">Weight :</p>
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
              currentPage={page}
              totalPages={Math.max(1, packagesPagination.totalPages)}
              limit={limit}
              visibleCount={packages.length}
              setPage={setPage}
              setLimit={(value) => {
                setLimit(value);
                setPage(1);
              }}
              loading={isLoadingPackages}
            />
          </div>
        </div>
      )}

      {selectedVoyage &&
        packages &&
        packages.length === 0 &&
        !isLoadingPackages && (
          <div className="flex items-center justify-center py-20">
            <p className="text-gray-600 text-lg">
              No packages found for the selected voyage.
            </p>
          </div>
        )}

      {showDelete && selectedPackage && (
        <div className="fixed flex inset-0 items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo={`Do you want to delete ${selectedPackage.goniId?.goniName}?`}
            handleClose={() => setShowDelete(false)}
            handleSubmit={handleConfirmDelete}
            isDeleting={isDeleting}
          />
        </div>
      )}
    </div>
  );
};

export default PackageByCompany;
