import { useVoyageOptions } from "../hooks/useVoyageOptions";
import { useEffect, useState } from "react";
import { Eye, Search } from "lucide-react";
import { useParams, useNavigate } from "react-router-dom";
import { useVoyageStore } from "../store/useVoyageStore.js";

import PageHeader from "../components/PageHeader";
import { exportVoyageData } from "../lib/excel.js";
import ConfirmAlert from "../components/ConfirmAlert.jsx";
import ExportAirVoyageModal from "../components/ExportAirVoyageModal.jsx";
import { useVoyagesV2 } from "../store/useVoyagesV2.js";
import TwdTable from "../components/TwdTable";


const VoyageByCompany = () => {
  const { voyageId } = useParams();
  const navigate = useNavigate();

  const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showCloseVoyageConfirm, setShowCloseVoyageConfirm] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [tableQuery, setTableQuery] = useState({ page: 1, limit: 25, query: {} });
  const optionState = useVoyageOptions(`/options/company?voyageId=${encodeURIComponent(voyageId)}`);

  const { closeVoyage, exportVoyage, getAllPendingVoyageProducts } = useVoyageStore();

  const {
    getCompanyDetailsByVoyage,
    companyDetails,
    companyLoading,
    paginationData,
    totalCompanies,
    currentVoyageInfo,
    totalVoyageWeight,
  } = useVoyagesV2();

  useEffect(() => {
    if (voyageId) {
      getCompanyDetailsByVoyage(
        voyageId,
        "pending",
        tableQuery.page,
        false,
        searchQuery,
        tableQuery.limit,
        tableQuery.query
      );
    }
  }, [
    voyageId,
    searchQuery,
    tableQuery.page,
    tableQuery.limit,
    tableQuery.query,
    getCompanyDetailsByVoyage,
  ]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return `${String(date.getDate()).padStart(2, "0")}-${String(
      date.getMonth() + 1
    ).padStart(2, "0")}-${date.getFullYear()}`;
  };

  const handleViewClick = (companyCode) => {
    navigate(`/dashboard/voyage/${voyageId}/companies/${companyCode}`);
  };

  const handleExport = () => {
    setShowExportConfirm(true);
  };

  const handleCloseVoyage = () => {
    setShowCloseVoyageConfirm(true);
  };

  const confirmExport = async (eta, landingAirportId, airlineId) => {
    try {
      setIsExporting(true);
      const exportResult = await exportVoyage(voyageId, { eta, landingAirportId, airlineId });
      const productsToExport =
        exportResult?.products?.length
          ? exportResult.products
          : await getAllPendingVoyageProducts(voyageId);

      if (!productsToExport || productsToExport.length === 0) {
        alert("No products found for this voyage. Export cancelled.");
        setShowExportConfirm(false);
        return;
      }

      const voyageDetails = exportResult?.voyageInfo || currentVoyageInfo;
      exportVoyageData(
        productsToExport,
        voyageDetails?.voyageName || currentVoyageInfo?.voyageName,
        voyageId,
        voyageDetails
      );

      setShowExportConfirm(false);
    } catch (error) {
      console.error("Export failed:", error);
      alert(`Export failed: ${error.message}`);
      setShowExportConfirm(false);
    } finally {
      setIsExporting(false);
    }
  };

  const confirmCloseVoyage = async (destinationDate) => {
    try {
      await closeVoyage(voyageId, destinationDate);
      setShowCloseVoyageConfirm(false);
      window.location.href = "/dashboard/completed";
    } catch (error) {
      console.error("Close voyage failed:", error);
      alert(`Close voyage failed: ${error.message}`);
      setShowCloseVoyageConfirm(false);
    }
  };

  return (
    <div>
      <PageHeader
        mainHead={`Voyage: ${currentVoyageInfo?.voyageNumber}`}
        subText={`${totalCompanies} Companies | ${paginationData.totalItems} Items`}
        weight={`${totalVoyageWeight}`}
        onExport={handleExport}
        onCloseVoyage={handleCloseVoyage}
        showSearch={false}
      />

      {optionState.error && <p role="alert" className="mt-2 text-sm text-red-600">Unable to load filter options: {optionState.error}</p>}
      <div className="mt-4">
        <TwdTable
          defaultView="grid"
          lineCards
          defaultLimit={tableQuery.limit}
          initialRender={false}
          loading={companyLoading}
          onSortChange={() => {}}
          facedFilter={[
            { type: "text", name: "search", icon: Search, placeholder: "Search company code..." },
            { type: "select", name: "selected", title: "Company", isMulti: true, options: optionState.options },
            { type: "select", name: "order", title: "Sort", options: [
              { value: "companyCode:asc", label: "Company A–Z" },
              { value: "companyCode:desc", label: "Company Z–A" },
              { value: "latestUpload:desc", label: "Latest upload" },
              { value: "latestUpload:asc", label: "Oldest upload" },
            ] },
          ]}
          count={totalCompanies}
          data={{
            columns: [
              { label: "Company", field: "companyCode", enableSorting: true },
              { label: "Items", field: "itemCount", enableSorting: true },
              { label: "Weight (kg)", field: "totalWeight", enableSorting: true },
              { label: "Latest Upload", field: "latestUpload", enableSorting: true, type: "date" },
              { label: "Actions", field: "actions", actions: [{ icon: <Eye size={16} />, tooltip: true, tooltipContent: "View company", onClick: ({ doc }) => handleViewClick(doc.companyCode) }] },
            ],
            rows: companyDetails.map((company) => ({ ...company, _id: company.companyCode })),
          }}
          handleFilterChange={(filters, page, limit, sort) => {
            setSearchQuery(filters.search || "");
            const [sortBy, sortByIn] = (filters.order || "").split(":");
            setTableQuery({ page, limit, query: {
              selected: (filters.selected || []).join(","),
              sortBy: sort.sortBy || sortBy || "",
              sortByIn: sort.sortByIn || sortByIn || "",
            } });
          }}
        >
          {({ doc }) => (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-sm font-semibold">{doc.companyCode}</p>
                <p className="text-xs text-gray-600">{doc.itemCount} Items | Weight: {doc.totalWeight}kg</p></div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-gray-600">Latest Upload: {formatDate(doc.latestUpload)}</p>
                <button onClick={() => handleViewClick(doc.companyCode)} className="rounded-xl border px-2.5 py-1.5 text-sm cursor-pointer hover:bg-gray-50">View</button>
              </div>
            </div>
          )}
        </TwdTable>
      </div>

      {showExportConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ExportAirVoyageModal
            onClose={() => setShowExportConfirm(false)}
            onConfirm={confirmExport}
            currentVoyageInfo={currentVoyageInfo}
            isExporting={isExporting}
          />
        </div>
      )}

      {showCloseVoyageConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="Closing this voyage will reset all product quantities to zero, send notifications to clients, and move it to Completed Voyages. This action cannot be undone."
            handleClose={() => setShowCloseVoyageConfirm(false)}
            handleSubmit={confirmCloseVoyage}
            showDateInput={true}
            dateLabel="Expected arrival date"
            datePlaceholder="Select arrival date"
          />
        </div>
      )}
    </div>
  );
};

export default VoyageByCompany;
