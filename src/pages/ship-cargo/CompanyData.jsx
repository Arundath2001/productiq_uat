import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import { useParams } from "react-router-dom";
import { useSeaBatchAssign } from "../../store/useSeaBatchAssign";
import TwdTable from "../../components/TwdTable";
import ImagePreview from "../../components/ImagePreview";
import { Image, Search } from "lucide-react";

const CompanyData = () => {
  const { companyCode, seaContainerId, status = "active" } = useParams();
  const assignmentStatus = status === "pending" ? "active" : status;
  const [query, setQuery] = useState({ page: 1, limit: 10, search: "" });
  const [preview, setPreview] = useState(null);
  const [retry, setRetry] = useState(0);
  const {
    seaBatchAssignCompanyData, seaBatchAssignCompanyLoading,
    seaBatchAssignCompanyError, getSeaBatchAssignCompanyData, companyProductsPagination: paginationData,
  } = useSeaBatchAssign();
  const scope = `${companyCode}/${seaContainerId}/${assignmentStatus}`;

  useEffect(() => {
    setQuery({ page: 1, limit: 10, search: "" });
    setPreview(null);
  }, [scope]);

  useEffect(() => {
    const controller = new AbortController();
    getSeaBatchAssignCompanyData(companyCode, seaContainerId, assignmentStatus,
      query.page, false, query.search, query.limit, controller.signal);
    return () => controller.abort();
  }, [companyCode, seaContainerId, assignmentStatus, query, retry, getSeaBatchAssignCompanyData]);

  const handleFilterChange = useCallback((filters, page, limit) => {
    const search = filters.search || "";
    setQuery((current) => current.page === page && current.limit === limit && current.search === search
      ? current : { page, limit, search });
  }, []);

  const columns = useMemo(() => [
    { field: "productCode", label: "Product Code" },
    { field: "deliveryPaperNumber", label: "D.No" },
    { field: "supplierName", label: "Supplier" },
    { field: "containerNumber", label: "Container Number" },
    { field: "quantityLoaded", label: "Total Qty" },
    { field: "cbmCaluculationType", label: "CBM Type" },
    { field: "totalCBM", label: "Total CBM" },
    { field: "username", label: "Updated By" },
    { field: "images", label: "Images", render: ({ row }) => {
      const product = row.original;
      return <button type="button" aria-label={`View images for ${product.productCode}`}
        disabled={!product.images.length} title={product.images.length ? "View images" : "No images available"}
        onClick={() => setPreview({ images: product.images, productCode: product.productCode })}
        className="rounded-lg p-2 text-blue-600 hover:bg-blue-50 disabled:cursor-not-allowed disabled:text-gray-300">
        <Image size={18} />
      </button>;
    } },
  ], []);

  const rows = useMemo(() => seaBatchAssignCompanyData.map((item) => ({
    ...item,
    deliveryPaperNumber: item.seaBatchId?.deliveryPaperNumber || "-",
    supplierName: item.seaBatchId?.supplierName || "-",
    containerNumber: item.seaContainerId?.containerNumber || "-",
    username: item.createdBy?.username || "-",
    images: [...(item.seaBatchId?.deliveryPaperImages || []), ...(item.seaBatchId?.productImages || [])],
  })), [seaBatchAssignCompanyData]);

  return <div>
    <PageHeader mainHead={`${companyCode} - Product details`} subText={`${paginationData.totalItems} Products`} showSearch={false} />
    {seaBatchAssignCompanyError && <p role="alert" className="mt-4 text-sm text-red-600">{seaBatchAssignCompanyError} <button type="button" className="underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}
    <div className="mt-4">
      <TwdTable key={scope} data={{ columns, rows: seaBatchAssignCompanyLoading || seaBatchAssignCompanyError ? [] : rows }}
        count={paginationData.totalItems} defaultLimit={10} initialRender={false}
        loading={seaBatchAssignCompanyLoading} handleFilterChange={handleFilterChange}
        showViewSwitcher={false} settings={false}
        facedFilter={[{ type: "text", name: "search", icon: Search, placeholder: "Search by product code..." }]} />
    </div>
    {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75">
      <ImagePreview selectedImage={preview.images} productCode={preview.productCode} onClose={() => setPreview(null)} />
    </div>}
  </div>;
};

export default CompanyData;
