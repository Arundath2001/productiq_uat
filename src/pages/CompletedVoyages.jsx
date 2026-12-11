import { PaginationSection } from "../components/TwdTable/PaginationSection";
import { Card } from "../components/ui/Card";
import { useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import { useVoyageStore } from "../store/useVoyageStore.js";
import CreateVoyage from "../components/CreateVoyage.jsx";
import { useNavigate } from "react-router-dom";
import { FaCalendarCheck, FaTrash } from "react-icons/fa";
import ConfirmAlert from "../components/ConfirmAlert.jsx";
import images from "../lib/images.js";
import VoyageStatusForm from "../components/VoyageStatusForm.jsx";
import { useAuthStore } from "../store/useAuthStore.js";
import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  Loader,
  TruckIcon,
} from "lucide-react";

const CompletedVoyages = () => {
  const {
    completedVoyages,
    completedPagination,
    getCompletedVoyages,
    deleteVoyage,
    updateCompletedVyageStatus,
    isVoyagesLoading,
  } = useVoyageStore();

  const { authUser } = useAuthStore();

  const [showCreateVoyage, setShowCreateVoyage] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showVoyageForm, setShowVoyageForm] = useState(false);
  const [selectedVoyageData, setSelectedVoyageData] = useState(null);
  const [selectedVoyageId, setSelectedVoyageId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const query = { page, limit, search: searchQuery, fromDate: startDate, toDate: endDate };

  useEffect(() => {
    if (authUser?.branchId) getCompletedVoyages(authUser.branchId, {
      page, limit, search: searchQuery, fromDate: startDate, toDate: endDate,
    });
  }, [authUser?.branchId, page, limit, searchQuery, startDate, endDate, getCompletedVoyages]);

  useEffect(() => {
    if (!isVoyagesLoading && page > Math.max(1, completedPagination.totalPages)) {
      setPage(Math.max(1, completedPagination.totalPages));
    }
  }, [page, isVoyagesLoading, completedPagination.totalPages]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const handleViewClick = (voyageId) => {
    navigate(`/dashboard/completed/${voyageId}/companies`);
  };

  const handleShowConfirm = (voyageId) => {
    setSelectedVoyageId(voyageId);
    setShowConfirm(true);
  };

  const handleShowForm = (voyageId) => {
    const voyage = completedVoyages.find((v) => v._id === voyageId);

    if (voyage) {
      setSelectedVoyageData(voyage);
    }
    setShowVoyageForm(true);
  };

  const handleVoyageUpdate = async (updateData) => {
    try {
      await updateCompletedVyageStatus({
        updatedData: updateData,
        voyageId: selectedVoyageData._id,
      });

      setShowVoyageForm(false);

      await getCompletedVoyages(authUser.branchId, query);

      setSelectedVoyageData(null);
    } catch (error) {
      console.error("Failed to update voyage:", error);
    }
  };

  const handleDeleteVoyage = async () => {
    if (selectedVoyageId) {
      await deleteVoyage(selectedVoyageId);

      useVoyageStore.setState((state) => ({
        completedVoyages: state.completedVoyages.filter(
          (voyage) => voyage._id !== selectedVoyageId
        ),
      }));

      setShowConfirm(false);
      await getCompletedVoyages(authUser.branchId, query);
    }
  };


  if (isVoyagesLoading && completedVoyages.length === 0) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader className="animate-spin size-10" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        mainHead="Completed Voyages"
        subText={`${completedPagination.totalItems} voyages`}
        searchQuery={searchQuery}
        setSearchQuery={(value) => { setSearchQuery(value); setPage(1); }}
        showDateFilter={true}
        startDate={startDate}
        setStartDate={(value) => { setStartDate(value); setPage(1); }}
        endDate={endDate}
        setEndDate={(value) => { setEndDate(value); setPage(1); }}
        placeholder="Search by voyage name..."
      />

      {isVoyagesLoading && <p role="status" className="mt-3 text-sm text-gray-500">Updating voyages...</p>}
      <div className="mt-4">
        {completedVoyages.length > 0 ? (
          <div>
            {completedVoyages.map((voyage) => (
              <Card
                key={voyage._id}
                className="flex items-center justify-between px-4 py-2.5 mb-2.5 transition-shadow duration-200 hover:shadow-md"
              >
                <div className="flex-col">
                  <div className="flex items-center flex-wrap gap-2">
                    <p className="text-black text-sm font-semibold">
                      {voyage.voyageName}
                    </p>
                    <span className="text-xs text-gray-500">
                      VNo {voyage.voyageNumber}/{voyage.year}
                    </span>
                    {voyage.trackingStatus && (
                      <div
                        className={`flex gap-0.5 px-2 py-0.5 rounded-full 
      ${voyage.trackingStatus === "delayed"
                            ? "bg-yellow-100 text-yellow-600"
                            : ""
                          }
      ${voyage.trackingStatus === "dispatched"
                            ? "bg-blue-100 text-blue-600"
                            : ""
                          }
      ${voyage.trackingStatus === "received"
                            ? "bg-green-100 text-green-600"
                            : ""
                          }`}
                      >
                        {voyage.trackingStatus === "delayed" && (
                          <AlertTriangle size={15} strokeWidth={3} />
                        )}
                        {voyage.trackingStatus === "dispatched" && (
                          <TruckIcon size={15} strokeWidth={3} />
                        )}
                        {voyage.trackingStatus === "received" && (
                          <CheckCircle size={15} strokeWidth={3} />
                        )}

                        <span className="text-xs font-semibold">
                          {voyage.trackingStatus}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center mt-1 space-x-3">
                    <div className="flex items-center">
                      <Calendar size={12} color="gray" className="mr-0.5" />
                      <p className="text-xs text-gray-500 mr-1">
                        Expected Date :
                      </p>
                      <p className="text-xs text-black bg-gray-100 px-2 py-0.5 rounded-md">
                        {formatDate(voyage.expectedDate)}
                      </p>
                    </div>

                    {voyage.delayMessage && (
                      <div className="border-r-2 border-gray-400 h-4" />
                    )}

                    {voyage.delayMessage && (
                      <div className="flex items-center bg-red-100 px-2 py-0.5 rounded-md">
                        <p className="text-xs text-red-400 mr-1 font-semibold">
                          Delay Message :
                        </p>
                        <p className="text-xs text-red-400 ">
                          {voyage.delayMessage}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 items-center">
                  <p className="text-xs text-gray-600">
                    Created Date: {formatDate(voyage.createdAt)}
                  </p>

                  <div
                    onClick={() => handleViewClick(voyage._id)}
                    className="rounded-xl border px-2.5 py-1.5 cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    View
                  </div>

                  <div
                    className="cursor-pointer"
                    onClick={() => handleShowForm(voyage._id)}
                  >
                    <FaCalendarCheck color="gray" />
                  </div>

                  <div
                    className="cursor-pointer"
                    onClick={() => handleShowConfirm(voyage._id)}
                  >
                    <FaTrash color="gray" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center mt-10">
            <img
              src={images.file}
              alt="No Voyages"
              className="w-32 h-32 mb-4 opacity-75"
            />
            <p className="text-lg font-semibold text-gray-700">
              No completed voyages found!
            </p>
            <p className="text-sm text-gray-500">Try to export a new voyage.</p>
          </div>
        )}
      </div>

      <div className="mt-4">
        <PaginationSection count={completedPagination.totalItems}
          currentPage={page} totalPages={completedPagination.totalPages}
          limit={limit} visibleCount={completedVoyages.length}
          setPage={setPage} setLimit={(value) => { setLimit(value); setPage(1); }}
          loading={isVoyagesLoading}
        />
      </div>

      {showVoyageForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <VoyageStatusForm
            voyageName={selectedVoyageData.voyageName}
            expectedDate={selectedVoyageData.expectedDate}
            delayMessage={selectedVoyageData.delayMessage}
            onClose={() => setShowVoyageForm(false)}
            onUpdate={handleVoyageUpdate}
          />
        </div>
      )}

      {showCreateVoyage && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-xl shadow-lg w-96 relative">
            <CreateVoyage setShowCreateVoyage={setShowCreateVoyage} />
          </div>
        </div>
      )}

      {showConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="You want to delete this voyage?"
            handleClose={() => setShowConfirm(false)}
            handleSubmit={handleDeleteVoyage}
          />
        </div>
      )}
    </div>
  );
};

export default CompletedVoyages;
