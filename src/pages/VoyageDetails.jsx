import { useVoyageOptions } from "../hooks/useVoyageOptions";
import { useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import { useParams } from "react-router-dom";
import { useVoyageStore } from "../store/useVoyageStore.js";
import { Image, Pencil, Trash2, Search } from "lucide-react";
import ConfirmAlert from "../components/ConfirmAlert.jsx";
import ImagePreview from "../components/ImagePreview.jsx";
import { useVoyagesV2 } from "../store/useVoyagesV2.js";
import TwdTable from "../components/TwdTable";

import AirEditForm from "../components/AirEditForm.jsx";

const VoyageDetails = () => {
  const { voyageId, companyCode } = useParams();

  const {
    deleteVoyageData,
  } = useVoyageStore();

  const {
    getProductDetails,
    products,
    productLoading,
    paginationData,
    currentVoyageInfo,
    companyInfo,
    totalCompanyWeight,
    resetProducts,
    updateProduct,
  } = useVoyagesV2();

  const [showConfirm, setShowConfirm] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedProductCode, setSelectedProductCode] = useState(null);
  const [selectedQuantityNumber, setSelectedQuantityNumber] = useState(null);
  const [selectedDataId, setSelectedDataId] = useState(null);

  const [showEdit, setShowEdit] = useState(false);
  const [product, setProduct] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");


  const [tableQuery, setTableQuery] = useState({ page: 1, limit: 25, query: {} });
  const optionState = useVoyageOptions(`/options/product-code?voyageId=${encodeURIComponent(voyageId)}&companyCode=${encodeURIComponent(companyCode)}`);

  useEffect(() => {
    if (voyageId && companyCode) {


      getProductDetails(
        voyageId,
        companyCode,
        "pending",
        tableQuery.page,
        false,
        searchQuery,
        tableQuery.limit,
        tableQuery.query
      );
    }
  }, [voyageId, companyCode, searchQuery, tableQuery, getProductDetails]);

  useEffect(() => { resetProducts(); }, [voyageId, companyCode, resetProducts]);

  const handleShowConfirm = (dataId) => {
    setSelectedDataId(dataId);
    setShowConfirm(true);
  };

  const handleShowImagePreview = (product) => {
    const imageData = product.image || product.images;

    setSelectedImage(imageData);
    setSelectedProductCode(product.productCode);
    setSelectedQuantityNumber(product.quantityNumber);
    setShowImagePreview(true);
  };

  const handleDeleteVoyageData = async () => {
    if (selectedDataId) {
      await deleteVoyageData(voyageId, selectedDataId);
      setShowConfirm(false);
    }
  };

  const handleShowEdit = (product) => {
    setShowEdit(true);
    setProduct(product);
  };

  const handleUpdateProduct = async (productId, updatedData) => {
    await updateProduct(productId, updatedData);

    await getProductDetails(
      voyageId,
      companyCode,
      "pending",
      paginationData.currentPage,
      false,
      searchQuery,
      tableQuery.limit,
        tableQuery.query
    );

    setShowEdit(false);
  };

  return (
    <div>
      <PageHeader
        mainHead={`Voyage: ${currentVoyageInfo?.voyageNumber || ""} - ${companyInfo?.companyCode || "Company"
          }`}
        subText={`${paginationData.totalItems} Products`}
        weight={totalCompanyWeight}
        showSearch={false}
      />

      {optionState.error && <p role="alert" className="mt-2 text-sm text-red-600">Unable to load filter options: {optionState.error}</p>}
      <div className="mt-4">
        <TwdTable defaultLimit={tableQuery.limit} initialRender={false}
          loading={productLoading} count={paginationData.totalItems} onSortChange={() => {}}
          facedFilter={[
            { type: "text", name: "search", icon: Search, placeholder: "Search product or tracking number..." },
            { type: "select", name: "selected", title: "Product Code", isMulti: true, options: optionState.options },
            
          ]}
          handleFilterChange={(filters, page, limit, sort) => {
            setSearchQuery(filters.search || "");
            const [sortBy, sortByIn] = (filters.order || "").split(":");
            setTableQuery({ page, limit, query: {
              selected: (filters.selected || []).join(","),
              sortBy: sort.sortBy || sortBy || "",
              sortByIn: sort.sortByIn || sortByIn || "",
            } });
          }}
          data={{
            rows: products, columns: [
              { label: "Product Code", field: "productCode", enableSorting: true },
              { label: "QTY No", field: "sequenceNumber", enableSorting: true },
              { label: "Tracking Number", field: "trackingNumber", enableSorting: true },
              { label: "Company", field: "clientCompany" },
              { label: "Weight", field: "weight", enableSorting: true },
              { label: "Amount", field: "amount", enableSorting: true, render: ({ row }) => `${row.original.amount ?? "-"} ${row.original.currency || ""}` },
              { label: "Sent Date", field: "uploadedDate", enableSorting: true, type: "date" },
              { label: "Created By", field: "uploadedBy" },
              {
                label: "Actions", field: "actions", actions: [
                  { icon: <Image size={16} />, tooltip: true, tooltipContent: "Images", onClick: ({ doc }) => handleShowImagePreview(doc) },
                  { icon: <Pencil size={16} />, tooltip: true, tooltipContent: "Edit", onClick: ({ doc }) => handleShowEdit(doc) },
                  { icon: <Trash2 size={16} />, tooltip: true, tooltipContent: "Delete", onClick: ({ doc }) => handleShowConfirm(doc._id) },
                ]
              },
            ]
          }}
        />
      </div>

      {showConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="You want to delete this voyage data?"
            handleClose={() => setShowConfirm(false)}
            handleSubmit={handleDeleteVoyageData}
          />
        </div>
      )}

      {showEdit && (
        <AirEditForm
          data={product}
          close={() => setShowEdit(false)}
          onSubmit={handleUpdateProduct}
        />
      )}

      {showImagePreview && (
        <div
          className="fixed inset-0 flex items-center justify-center  bg-opacity-50 z-50"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.75)" }}
        >
          <ImagePreview
            selectedImage={selectedImage}
            productCode={selectedProductCode}
            quantityNumber={selectedQuantityNumber}
            onClose={() => setShowImagePreview(false)}
          />
        </div>
      )}
    </div>
  );
};

export default VoyageDetails;
