import { PaginationSection } from "../components/TwdTable/PaginationSection";
import { useEffect, useState } from "react";
import PageHead from "../components/PageHeader";
import { useProductCodeStore } from "../store/useProductCodeStore.js";
import ConfirmAlert from "../components/ConfirmAlert.jsx";
import { Trash2 } from "lucide-react";

const AllProductQr = () => {
  const {
    savedProductCodes,
    productCodesPagination,
    issavedProduct,
    getProductCodes,
    deleteProductCode,
  } = useProductCodeStore();


  const [showConfirm, setShowConfirm] = useState(false);
  const [productCodeId, setProductCodeId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);


  useEffect(() => {
    getProductCodes({ page, limit, search: searchQuery });
  }, [page, limit, searchQuery, getProductCodes]);

  useEffect(() => {
    if (!issavedProduct && page > Math.max(1, productCodesPagination.totalPages)) {
      setPage(Math.max(1, productCodesPagination.totalPages));
    }
  }, [page, issavedProduct, productCodesPagination.totalPages]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };


  const handleShowConfirm = (codeId) => {
    setProductCodeId(codeId);
    setShowConfirm(true);
  };

  const handleDeleteProduct = async () => {
    console.log(productCodeId);

    if (productCodeId) {
      await deleteProductCode(productCodeId);
      setShowConfirm(false);
    }
  };

  return (
    <div>
      <PageHead
        mainHead="All Product QR"
        subText={`${productCodesPagination.totalItems} Saved Codes`}
        placeholder="Search by product code"
        searchQuery={searchQuery}
        setSearchQuery={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
        showDateFilter={false}
      />

      <div className="mt-5">
        {issavedProduct ? (
          <p role="status" className="py-10 text-center text-gray-500">Loading saved codes...</p>
        ) : savedProductCodes.length > 0 ? (
          savedProductCodes.map((savedCode) => (
            <div
              key={savedCode._id}
              className="flex rounded-xl items-center shadow-sm justify-between bg-white px-4 py-2.5 mb-2.5"
            >
              <div className="flex flex-col">
                <p className="text-sm font-medium">{savedCode.productCode}</p>
                <div className="flex items-center mt-1">
                  <span className="text-xs text-gray-500 mr-1">Company : </span>
                  <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                    {savedCode.companyCode}
                  </span>
                </div>
              </div>

              <div className="flex gap-2.5 items-center">
                <p className="text-xs text-gray-600 leading-none">
                  Created: {formatDate(savedCode.createdAt)}
                </p>

                <div
                  onClick={() => handleShowConfirm(savedCode._id)}
                  className="group flex items-center"
                >
                  <Trash2
                    className="cursor-pointer text-gray-500 group-hover:text-red-500 transition-colors duration-200"
                    size={20}
                  />
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col h-screen justify-center items-center text-gray-600">
            <p className="text-xl font-semibold opacity-80">
              No saved codes available
            </p>
          </div>
        )}
      </div>

      <div className="mt-4">
        <PaginationSection
          count={productCodesPagination.totalItems}
          currentPage={page}
          totalPages={Math.max(1, productCodesPagination.totalPages)}
          limit={limit}
          visibleCount={savedProductCodes.length}
          setPage={setPage}
          setLimit={(value) => {
            setLimit(value);
            setPage(1);
          }}
          loading={issavedProduct}
        />
      </div>

      {showConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="You want to delete this code ?"
            handleClose={() => setShowConfirm(false)}
            handleSubmit={handleDeleteProduct}
          />
        </div>
      )}
    </div>
  );
};

export default AllProductQr;
