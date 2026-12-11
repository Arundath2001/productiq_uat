import { useVoyageOptions } from "../hooks/useVoyageOptions";
import { useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import { useParams } from "react-router-dom";
import { Image, Search } from "lucide-react";
import ImagePreview from "../components/ImagePreview.jsx";
import { useVoyagesV2 } from "../store/useVoyagesV2.js";
import TwdTable from "../components/TwdTable";

const CompletedVoyageDetails = () => {
  const { voyageId, companyCode } = useParams();

  const {
    getProductDetails,
    products,
    productLoading,
    productError,
    paginationData,
    currentVoyageInfo,
    companyInfo,
    totalCompanyWeight,
    resetProducts,
  } = useVoyagesV2();

  const [showImagePreview, setShowImagePreview] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedProductCode, setSelectedProductCode] = useState(null);
  const [selectedQuantityNumber, setSelectedQuantityNumber] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");

  const [tableQuery, setTableQuery] = useState({ page: 1, limit: 25, query: {} });
  const optionState = useVoyageOptions(`/options/product-code?voyageId=${encodeURIComponent(voyageId)}&companyCode=${encodeURIComponent(companyCode)}`, "completed");

  useEffect(() => { resetProducts(); }, [voyageId, companyCode, resetProducts]);

  useEffect(() => {
    if (voyageId && companyCode) {

      getProductDetails(
        voyageId,
        companyCode,
        "completed",
        tableQuery.page,
        false,
        searchQuery,
        tableQuery.limit,
        tableQuery.query
      );
    }
  }, [voyageId, companyCode, searchQuery, tableQuery, getProductDetails]);

  const handleShowImagePreview = (product) => {
    const imageData = product.image || product.images;

    setSelectedImage(imageData);
    setSelectedProductCode(product.productCode);
    setSelectedQuantityNumber(product.quantityNumber);
    setShowImagePreview(true);
  };

  return (
    <div>
      <PageHeader
        mainHead={`Voyage: ${currentVoyageInfo?.voyageNumber || ""} - ${companyInfo?.companyCode || "Company"
          } (Completed)`}
        subText={`${paginationData.totalItems} Products`}
        weight={totalCompanyWeight}
        showSearch={false}
      />

      {productError && <p role="alert" className="mt-2 text-sm text-red-600">{productError}</p>}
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
                ]
              },
            ]
          }}
        />
      </div>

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

export default CompletedVoyageDetails;
