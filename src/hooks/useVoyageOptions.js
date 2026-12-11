import { useEffect, useState } from "react";
import { axiosInstance } from "../lib/axios";

// Scoped option lists include all matching records, independent of the current page.
export function useVoyageOptions(url, status = "pending") {
  const [state, setState] = useState({ options: [], loading: true, error: null });
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    setState({ options: [], loading: true, error: null });
    axiosInstance.get(url, {
      params: { status },
      signal: controller.signal,
    }).then(({ data }) => {
      setState({ options: data.options || [], loading: false, error: null });
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ options: [], loading: false, error: error.message });
    });
    return () => controller.abort();
  }, [url, status]);
  return state;
}
