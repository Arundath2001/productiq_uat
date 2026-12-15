import React, { useEffect, useState } from "react";
import InputLine from "./InputLine";
import SearchableDropdown from "./SearchableDropdown .jsx";
import SolidButton from "./SolidButton";
import { useAuthStore } from "../store/useAuthStore";
import { useAirportStore } from "../store/useAirportStore";
import { useAirlineStore } from "../store/useAirlineStore";
import toast from "react-hot-toast";

const ExportAirVoyageModal = ({ onClose, onConfirm, currentVoyageInfo, isExporting = false }) => {
  const { authUser } = useAuthStore();
  const { airports, getAirports } = useAirportStore();
  const { airlines, getAirlines } = useAirlineStore();

  const [exportData, setExportData] = useState({
    eta: "",
    landingAirportId: "",
    airlineId: "",
  });

  useEffect(() => {
    if (authUser?.branchId) {
      getAirports(authUser.branchId);
      getAirlines(authUser.branchId);
    }
  }, [authUser?.branchId, getAirports, getAirlines]);

  useEffect(() => {
    if (currentVoyageInfo) {
      const airlineId =
        typeof currentVoyageInfo.airlineId === "object"
          ? currentVoyageInfo.airlineId?._id
          : currentVoyageInfo.airlineId || "";

      const landingAirportId =
        typeof currentVoyageInfo.landingAirportId === "object"
          ? currentVoyageInfo.landingAirportId?._id
          : currentVoyageInfo.landingAirportId || "";

      let etaStr = "";
      if (currentVoyageInfo.eta) {
        const d = new Date(currentVoyageInfo.eta);
        if (!isNaN(d.getTime())) {
          etaStr = d.toISOString().split("T")[0];
        }
      }

      setExportData({
        eta: etaStr,
        landingAirportId,
        airlineId,
      });
    }
  }, [currentVoyageInfo]);

  const airportOptions = airports.map((airport) => ({
    _id: airport._id,
    name: airport.airportName,
  }));

  const airlineOptions = airlines.map((airline) => ({
    _id: airline._id,
    name: airline.airlineName,
  }));

  const selectedAirlineOption =
    airlineOptions.find((opt) => opt._id === exportData.airlineId) || null;
  const selectedAirportOption =
    airportOptions.find((opt) => opt._id === exportData.landingAirportId) || null;

  const handleAirportSelect = (selectedAirport) => {
    setExportData((prev) => ({ ...prev, landingAirportId: selectedAirport?._id || "" }));
  };

  const handleAirlineSelect = (selectedAirline) => {
    setExportData((prev) => ({ ...prev, airlineId: selectedAirline?._id || "" }));
  };

  const handleChange = (e) => {
    setExportData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!exportData.eta) {
      return toast.error("ETA is required");
    }
    if (!exportData.landingAirportId) {
      return toast.error("Landing destination is required");
    }
    onConfirm(exportData.eta, exportData.landingAirportId, exportData.airlineId);
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-lg w-[400px] relative">
      <h1 className="text-center font-medium text-lg mb-2">Export Voyage</h1>
      <p className="text-center text-sm text-gray-500 mb-4">
        Please fill in the landing details before exporting.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <InputLine
          label="ETA (Estimated Time of Arrival)"
          placeholder="Select ETA"
          name="eta"
          type="date"
          value={exportData.eta}
          onChange={handleChange}
        />

        <SearchableDropdown
          label="Airline Name"
          placeholder="Select Airline (Optional)"
          options={airlineOptions}
          onSelect={handleAirlineSelect}
          value={selectedAirlineOption}
        />

        <SearchableDropdown
          label="Landing Destination"
          placeholder="Select Landing Destination"
          options={airportOptions}
          onSelect={handleAirportSelect}
          value={selectedAirportOption}
        />

        <div className="flex justify-end gap-3 mt-4">
          <SolidButton
            buttonName="Cancel"
            variant="outlined"
            onClick={onClose}
            disabled={isExporting}
          />
          <SolidButton
            buttonName="Export"
            type="submit"
            isLoading={isExporting}
            disabled={isExporting}
          />
        </div>
      </form>
    </div>
  );
};

export default ExportAirVoyageModal;
