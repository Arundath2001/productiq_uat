import { useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import CreateVoyage from "../components/CreateVoyage.jsx";
import { useNavigate } from "react-router-dom";
import ConfirmAlert from "../components/ConfirmAlert.jsx";
import { useAuthStore } from "../store/useAuthStore.js";
import { useVoyagesV2 } from "../store/useVoyagesV2.js";
import VoyageCard from "../components/VoyageCard.jsx";
import TwdTable from "../components/TwdTable";


const Voyages = () => {
  const {
    getVoyageDetailsByBranch,
    pendingVoyages,
    pendingVoyageLoading,
    deleteAirVoyage,
    isDeleting,
    createVoyage,
    isCreateVoyage,
    paginationData,
  } = useVoyagesV2();

  const { authUser } = useAuthStore();

  const [showCreateVoyage, setShowCreateVoyage] = useState(false);

  const [showConfirm, setShowConfirm] = useState(false);

  const [selectedVoyageId, setSelectedVoyageId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [tableQuery, setTableQuery] = useState({ page: 1, limit: 10 });

  const navigate = useNavigate();

  useEffect(() => {
    if (authUser && authUser.branchId) {
      getVoyageDetailsByBranch(
        authUser.branchId,
        "pending",
        tableQuery.page,
        false,
        searchQuery,
        tableQuery.limit
      );
    }
  }, [authUser, searchQuery, tableQuery, getVoyageDetailsByBranch]);

  const handleViewClick = (voyageId) => {
    navigate(`/dashboard/voyage/${voyageId}/companies`);
  };

  const handleCreateVoyage = () => {
    setShowCreateVoyage(true);
  };

  const handleShowConfirm = (voyageId) => {
    setSelectedVoyageId(voyageId);
    setShowConfirm(true);
  };

  const handleDeleteVoyage = async () => {
    console.log(selectedVoyageId);

    if (selectedVoyageId) {
      await deleteAirVoyage(selectedVoyageId);
      setShowConfirm(false);
    }
  };


  return (
    <div>
      <PageHeader
        mainHead="Created air-voyages"
        subText={`${paginationData.totalItems} ${
          paginationData.totalItems > 1 ? "Voyages" : "Voyage"
        }`}
        onCreate={handleCreateVoyage}
        searchQuery={searchQuery}
        setSearchQuery={(value) => {
          setSearchQuery(value);
          setTableQuery((current) => ({ ...current, page: 1 }));
        }}
      />

      <div className="mt-4">
        <TwdTable key={searchQuery} defaultView="grid" showViewSwitcher={false} lineCards unwrappedCards defaultLimit={tableQuery.limit}
          toolbar={false}
          initialRender={false} loading={pendingVoyageLoading} count={paginationData.totalItems}
          data={{ rows: pendingVoyages, columns: [] }}
          handleFilterChange={(_filters, page, limit) => {
            setTableQuery((current) => current.page === page && current.limit === limit ? current : { page, limit });
          }}
        >
          {({doc}) => <VoyageCard voyage={doc} type="air" onViewClick={handleViewClick} onDelete={handleShowConfirm} />}
        </TwdTable>
      </div>

      {showCreateVoyage && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-xl shadow-lg w-96 relative">
            <CreateVoyage
              setShowCreateVoyage={setShowCreateVoyage}
              onCreateVoyage={createVoyage}
              voyageType="air"
              isCreating={isCreateVoyage}
            />
          </div>
        </div>
      )}
      {showConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="You want to delete this voyage ?"
            handleClose={() => setShowConfirm(false)}
            handleSubmit={handleDeleteVoyage}
            isDeleting={isDeleting}
          />
        </div>
      )}
    </div>
  );
};

export default Voyages;
