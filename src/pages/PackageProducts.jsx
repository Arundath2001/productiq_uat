import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { usePackage } from "../store/usePackageStore";
import PageHeader from "../components/PageHeader";
import { Loader, Package, Weight } from "lucide-react";
import { Card } from "../components/ui/Card";
import { PaginationSection } from "../components/TwdTable/PaginationSection";

const PackageProducts = () => {
  const { packageId } = useParams();

  const {
    getPackageDetails,
    isLoadingPackages,
    packageDetails,
    packageDetailsPagination,
  } = usePackage();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (packageId) {
      getPackageDetails(packageId, { page, limit, search: searchQuery });
    }
  }, [packageId, page, limit, searchQuery, getPackageDetails]);

  useEffect(() => {
    if (
      !isLoadingPackages &&
      page > Math.max(1, packageDetailsPagination.totalPages)
    ) {
      setPage(Math.max(1, packageDetailsPagination.totalPages));
    }
  }, [page, isLoadingPackages, packageDetailsPagination.totalPages]);

  const products = packageDetails?.products || [];
  const totalProducts = packageDetailsPagination?.totalItems ?? products.length;

  return (
    <div>
      <PageHeader
        mainHead={`${packageDetails?.goniId?.goniName || "Unknown Package"
          } - Products`}
        subText={`${totalProducts} Products`}
        weight={
          packageDetails?.packageWeight !== undefined
            ? String(packageDetails.packageWeight)
            : false
        }
        searchQuery={searchQuery}
        setSearchQuery={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
      />
      <div className="mt-6">
        {isLoadingPackages ? (
          <div className="flex items-center justify-center py-20">
            <Loader className="size-8 animate-spin text-blue-500" />
          </div>
        ) : products.length > 0 ? (
          <div>
            {products.map((product) => (
              <Card
                key={product._id}
                className="flex items-center justify-between px-4 py-2.5 mb-2.5 transition-shadow duration-200 hover:shadow-md"
              >
                <div className="flex-col">
                  <div className="flex items-center flex-wrap gap-2">
                    <p className="text-black text-sm font-semibold">
                      {product.productCode}
                    </p>
                  </div>
                  <div className="flex items-center mt-1 space-x-3">
                    <div className="flex items-center">
                      <Package size={12} color="gray" className="mr-0.5" />
                      <p className="text-xs text-gray-500 mr-1">Qty No :</p>
                      <p className="text-xs text-black bg-gray-100 px-2 py-0.5 rounded-md">
                        {product.sequenceNumber}
                      </p>
                    </div>
                    <div className="flex items-center">
                      <Weight size={12} color="gray" className="mr-0.5" />
                      <p className="text-xs text-gray-500 mr-1">Weight :</p>
                      <p className="text-xs text-black bg-gray-100 px-2 py-0.5 rounded-md">
                        {product.weight ?? packageDetails?.packageWeight ?? 0} kg
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}

            <div className="mt-4">
              <PaginationSection
                count={totalProducts}
                currentPage={page}
                totalPages={Math.max(1, packageDetailsPagination.totalPages)}
                limit={limit}
                visibleCount={products.length}
                setPage={setPage}
                setLimit={(value) => {
                  setLimit(value);
                  setPage(1);
                }}
                loading={isLoadingPackages}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center py-20">
            <p className="text-gray-600 text-lg">No products found in this package.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PackageProducts;
