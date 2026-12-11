import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/PageHeader";
import { useSeaContainerStore } from "../../store/useSeaContainerStore";
import { useAuthStore } from "../../store/useAuthStore";
import {
  ArrowRightLeft,
  Container,
  Eye,
  FileSpreadsheet,
  PlusCircle,
  Trash2,
} from "lucide-react";
import ConfirmAlert from "../../components/ConfirmAlert";
import CreateContainer from "../../components/CreateContainer";
import { useSeaVoyageStore } from "../../store/useSeaVoyageStore";
import { PaginationSection } from "../../components/TwdTable/PaginationSection";
import SeaListSkeleton from "../../components/SeaListSkeleton";
import { useSeaBatchAssign } from "../../store/useSeaBatchAssign";
import { generateSeaContainerExcel } from "../../lib/seaContainerExcel";
import ChangeSeaVoyageModal from "../../components/ChangeSeaVoyageModal";

const Containers = () => {
  const { seaVoyageId, lineId, status = "pending" } = useParams();

  const { closeSeaVoyage } = useSeaVoyageStore();

  const {
    getSeaContainers,
    seaContainers,
    seaContainerLoading,
    seaContainerError,
    deleteSeaContainer,
    isDeleting,
    createSeaContainer,
    isCreating,
    seaVoyage,
    paginationData,
    changeSeaContainerVoyage,
    isChangingVoyage,
  } = useSeaContainerStore();

  const {
    getContainerExportData,
    exportLoading,
  } = useSeaBatchAssign();

  const { authUser } = useAuthStore();

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedContainerId, setSelectedContainerId] = useState(null);
  const [selectedContainerNum, setSelectedContainerNum] = useState(null);
  const [showCreateContainer, setShowCreateContainer] = useState(false);
  const [showSeaVoyageCloseForm, setShowSeaVoyageCloseForm] = useState(false);
  const [containerToMove, setContainerToMove] = useState(null);

  useEffect(() => { setPage(1); }, [seaVoyageId, status, authUser?.branchId]);
  useEffect(() => {
    const controller = new AbortController();
    if (seaVoyageId && authUser?.branchId) getSeaContainers(seaVoyageId, status, page, false, searchQuery, limit, controller.signal);
    return () => controller.abort();
  }, [seaVoyageId, authUser?.branchId, searchQuery, getSeaContainers, status, page, limit]);

  const refreshAfterRemoval = async () => {
    const nextPage = Math.min(page, Math.max(1, Math.ceil((paginationData.totalItems - 1) / limit)));
    if (nextPage !== page) setPage(nextPage);
    else await getSeaContainers(seaVoyageId, status, page, false, searchQuery, limit);
  };

  const handleViewClick = (seaContainerId) => {
    navigate(
      `/dashboard/sea-voyage/${seaContainerId}/company-details/${status}`
    );
  };

  const handleCreateContainer = () => {
    setShowCreateContainer(true);
  };

  const handleCloseSeaVoyage = () => {
    setShowSeaVoyageCloseForm(true);
  };

  const handleConfirmCloseSeaVoyage = async (destinationDate) => {
    console.log(seaVoyageId, destinationDate);

    try {
      await closeSeaVoyage(seaVoyageId, destinationDate);
      setShowSeaVoyageCloseForm(false);
      window.location.href = "/dashboard/completed-sea-voyage";
    } catch (error) {
      console.error("Close sea voyage failed:", error);
    }
  };

  const handleExportSeaVoyage = () => {};

  const handleShowDeleteConfirm = (containerId, containerNumber) => {
    console.log(containerNumber);

    setShowDeleteConfirm(true);
    setSelectedContainerId(containerId);
    setSelectedContainerNum(containerNumber);
  };

  const handleDeleteContainer = async () => {
    try {
      if (selectedContainerId) {
        const result = await deleteSeaContainer(selectedContainerId);

        if (result.success) {
          setShowDeleteConfirm(false);
          await refreshAfterRemoval();
        }
      }
    } catch (error) {
      console.error("Delete container failed:", error);
    }
  };

  const handleChangeVoyage = async (newSeaVoyageId) => {
    const result = await changeSeaContainerVoyage(
      containerToMove._id,
      newSeaVoyageId
    );

    if (result.success) {
      setContainerToMove(null);
      await refreshAfterRemoval();
    }
  };


  const handleExportContainer = async (containerId) => {
    console.log("Fetching export data for container:", containerId);

    try {
      const exportResponse = await getContainerExportData(
        seaVoyageId,
        containerId,
        status
      );

      if (!exportResponse?.batchAssignments?.length) {
        alert("No batch data found for this container.");
        return;
      }

      await generateSeaContainerExcel(exportResponse);
    } catch (error) {
      console.error("Error fetching export data:", error);
    }
  };

  const renderContent = () => {
    if (seaContainerLoading) return <SeaListSkeleton limit={limit} label="Loading containers" />;
    if (seaContainerError) return <p role="alert" className="mt-4 text-sm text-red-600">{seaContainerError}</p>;
    if (!seaContainers.length) return <p className="py-12 text-center text-sm text-gray-500">No containers match this voyage or search.</p>;

    return (
      <div className="mt-4">
        {seaContainers.map((container) => (
          <div
            key={container._id}
            className="bg-white rounded-xl px-4 py-2.5 mb-2.5 shadow-sm hover:shadow-gray-400 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-50 p-2 rounded-lg">
                <Container className="size-5 text-blue-500" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  Container No : {container.containerNumber}
                </p>
                <p className="text-xs text-gray-500">
                  Company : {container.containerCompanyId.containerCompanyName}
                </p>
              </div>
            </div>

            <div className="flex gap-3 items-center">
              <p className="text-[12px] text-gray-500">
                Created Date : {formatDate(container.createdAt)}
              </p>

              <div
                onClick={() => handleViewClick(container._id)}
                className="flex text-sm items-center gap-1.5 rounded-xl border px-2 py-1.5 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-600 transition-all duration-200 cursor-pointer"
              >
                <Eye size={16} />
                <span>View</span>
              </div>

              <div onClick={() => handleExportContainer(container._id)}>
                <FileSpreadsheet
                  size={16}
                  className={`cursor-pointer ${
                    exportLoading
                      ? "text-gray-400"
                      : "text-green-600 hover:text-green-800"
                  }`}
                />
              </div>

              <div
                onClick={() =>
                  handleShowDeleteConfirm(
                    container._id,
                    container.containerNumber
                  )
                }
              >
                <Trash2
                  size={16}
                  className="text-gray-500 hover:text-red-500 cursor-pointer"
                />
              </div>

              {status === "pending" && (
                <button
                  type="button"
                  onClick={() => setContainerToMove(container)}
                  className="rounded-lg p-1 text-gray-500 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  title="Move container to another voyage"
                  aria-label={`Change voyage for container ${container.containerNumber}`}
                >
                  <ArrowRightLeft size={18} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      <div>
        <PageHeader
          mainHead={`Sea Voyage ${seaVoyage.seaVoyageName}-${seaVoyage.seaVoyageNumber} Containers`}
          subText={`${paginationData.totalItems} ${
            paginationData.totalItems > 1 ? "Containers" : "Container"
          }`}
          // onCreate={handleCreateContainer}
          onCloseVoyage={handleCloseSeaVoyage}
          onExport={handleExportSeaVoyage}
          searchQuery={searchQuery}
          setSearchQuery={(value) => { setSearchQuery(value); setPage(1); }}
        />
      </div>

      {renderContent()}

      <div className="mt-4">
        <PaginationSection count={paginationData.totalItems} currentPage={page} totalPages={paginationData.totalPages}
          limit={limit} visibleCount={seaContainers.length} setPage={setPage}
          setLimit={(value) => { setLimit(value); setPage(1); }} loading={seaContainerLoading} />
      </div>

      <div
        onClick={handleCreateContainer}
        className="fixed bottom-10 right-10 cursor-pointer p-3 bg-black rounded-full text-white"
      >
        <PlusCircle />
      </div>

      {showCreateContainer && (
        <CreateContainer
          setShowCreateContainer={setShowCreateContainer}
          onCreateContainer={(containerData) => createSeaContainer(containerData, { page, limit, search: searchQuery, status })}
          isCreating={isCreating}
          seaVoyageId={seaVoyageId}
          lineId={lineId}
        />
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo={`Do you want to delete sea container ${selectedContainerNum} ?`}
            handleClose={() => setShowDeleteConfirm(false)}
            handleSubmit={handleDeleteContainer}
            isDeleting={isDeleting}
          />
        </div>
      )}

      {showSeaVoyageCloseForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="Closing this voyage will reset all product quantities to zero, send notifications to clients, and move it to Completed Voyages. This action cannot be undone."
            showDateInput={true}
            handleClose={() => setShowSeaVoyageCloseForm(false)}
            dateLabel="Expected arrival date"
            datePlaceholder="Select arrival date"
            handleSubmit={handleConfirmCloseSeaVoyage}
          />
        </div>
      )}

      {containerToMove && (
        <ChangeSeaVoyageModal
          container={containerToMove}
          currentVoyageId={seaVoyageId}
          isSubmitting={isChangingVoyage}
          onClose={() => setContainerToMove(null)}
          onSubmit={handleChangeVoyage}
        />
      )}
    </div>
  );
};

export default Containers;
