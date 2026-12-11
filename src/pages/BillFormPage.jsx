import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { axiosInstance } from "../lib/axios";
import { Skeleton } from "../components/TwdTable/ui";
import BillofLading from "./BillofLading";

export default function BillFormPage() {
  const { billId } = useParams();
  const navigate = useNavigate();
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(Boolean(billId));
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setBill(null);
    setError("");
    setLoading(Boolean(billId));
    if (billId) {
      axiosInstance.get(`/billoflading/${billId}`, { signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setBill(data); })
        .catch((failure) => { if (!controller.signal.aborted) setError(failure.response?.data?.message || "Unable to load bill"); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }
    return () => controller.abort();
  }, [billId, retry]);

  return <div className="mx-auto w-full max-w-6xl pb-6">
    <Link to="/dashboard/allbill" className="mb-5 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"><ArrowLeft size={16} />Back to Bills</Link>
    <h1 className="text-2xl font-semibold text-slate-800">{billId ? "Edit" : "Create"} Bill of Lading</h1>
    <p className="mb-6 mt-1 text-sm text-slate-500">Enter shipping, cargo and issue details below.</p>
    {loading ? <div role="status" aria-label="Loading bill" className="grid gap-5 rounded-xl bg-white p-6 sm:grid-cols-2">{Array.from({ length: 10 }, (_, index) => <Skeleton key={index} className="h-16 rounded-lg" />)}</div>
      : error ? <div role="alert" className="rounded-xl bg-red-50 p-5 text-red-700">{error} <button className="underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>
        : (!billId || bill?._id === billId) && <BillofLading key={billId || "new"} bill={billId ? bill : null} onClose={() => navigate("/dashboard/allbill")} />}
  </div>;
}
