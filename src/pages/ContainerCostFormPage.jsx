import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { axiosInstance } from "../lib/axios";
import { Skeleton } from "../components/TwdTable/ui";
import ContainerCostForm from "./ContainerCostForm";

export default function ContainerCostFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setSheet(null);
    setError("");
    setLoading(Boolean(id));
    if (id) {
      axiosInstance
        .get(`/container-cost/${id}`, { signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) setSheet(data);
        })
        .catch((failure) => {
          if (!controller.signal.aborted) {
            setError(failure.response?.data?.message || "Unable to load container cost sheet");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }
    return () => controller.abort();
  }, [id, retry]);

  return (
    <div className="w-full pb-4">
      <Link
        to="/dashboard/container-cost"
        className="mb-2 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
      >
        <ArrowLeft size={16} />
        Back to Container Costs
      </Link>
      <h1 className="text-xl font-semibold text-slate-800">
        {id ? "Edit" : "Create"} Container Cost Sheet
      </h1>
      <p className="mb-3 mt-0.5 text-sm text-slate-500">
        Enter container details, USD expenses, and port charges to generate PDF and Excel reports.
      </p>
      {loading ? (
        <div className="grid gap-4 rounded-xl bg-white p-6 sm:grid-cols-2">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-14 rounded-lg" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-xl bg-red-50 p-5 text-red-700">
          {error}{" "}
          <button className="underline" onClick={() => setRetry((value) => value + 1)}>
            Retry
          </button>
        </div>
      ) : (
        (!id || sheet?._id === id) && (
          <ContainerCostForm
            key={id || "new"}
            initialData={id ? sheet : null}
            onClose={() => navigate("/dashboard/container-cost")}
          />
        )
      )}
    </div>
  );
}
