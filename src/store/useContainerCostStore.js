import { create } from "zustand";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";

export const useContainerCostStore = create((set) => ({
  containerCosts: [],
  loading: false,
  error: null,
  pagination: { currentPage: 1, totalPages: 1, totalItems: 0, limit: 25 },
  saving: false,

  getAllContainerCosts: async ({ page = 1, limit = 25, search = "" } = {}, signal) => {
    set({ loading: true, error: null });
    try {
      const { data } = await axiosInstance.get("/container-cost", {
        params: { page, limit, search },
        signal,
      });
      set({
        containerCosts: data.items || [],
        pagination: data.pagination || { currentPage: 1, totalPages: 1, totalItems: 0, limit },
        loading: false,
      });
      return data;
    } catch (error) {
      if (error.code === "ERR_CANCELED") return null;
      const message = error.response?.data?.message || "Failed to fetch container cost sheets";
      set({ loading: false, error: message });
      toast.error(message);
      return null;
    }
  },

  createContainerCost: async (payload) => {
    set({ saving: true });
    try {
      const { data } = await axiosInstance.post("/container-cost", payload);
      set({ saving: false });
      toast.success("Container cost sheet saved!");
      return data;
    } catch (error) {
      set({ saving: false });
      toast.error(error.response?.data?.message || "Failed to save container cost sheet");
      throw error;
    }
  },

  updateContainerCost: async (id, payload) => {
    set({ saving: true });
    try {
      const { data } = await axiosInstance.put(`/container-cost/${id}`, payload);
      set({ saving: false });
      toast.success("Container cost sheet updated!");
      return data;
    } catch (error) {
      set({ saving: false });
      toast.error(error.response?.data?.message || "Failed to update container cost sheet");
      throw error;
    }
  },

  deleteContainerCost: async (id) => {
    try {
      await axiosInstance.delete(`/container-cost/${id}`);
      set((state) => ({
        containerCosts: state.containerCosts.filter((item) => item._id !== id),
      }));
      toast.success("Container cost sheet deleted!");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete container cost sheet");
      return false;
    }
  },
}));
