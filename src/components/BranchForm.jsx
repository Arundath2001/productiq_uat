import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import InputLine from "./InputLine";
import SearchableDropdown from "./SearchableDropdown ";
import { countries } from "../lib/countries.js";
import PasswordField from "./PasswordField.jsx";
import Tooltip from "./Tooltip.jsx";
import SquareButton from "./SquareButton.jsx";
import { useBranch } from "../store/useBranchStore.js";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";

const BranchForm = ({ setShowCreateBranch, branchToEdit = null }) => {
  const { createBranchWithAdmins, updateBranch } = useBranch();
  const isEditMode = Boolean(branchToEdit);
  const initialCountry =
    countries.find((country) => country.code === branchToEdit?.countryCode) ||
    null;

  const [branchName, setBranchName] = useState(branchToEdit?.branchName || "");
  const [address, setAddress] = useState(branchToEdit?.address || "");
  const [selectedCountry, setSelectedCountry] = useState(
    branchToEdit?.countryCode || null
  );

  const [showAdministrators, setShowAdministrators] = useState(false);
  const [administrators, setAdministrators] = useState([]);
  const [privileges, setPrivileges] = useState([]);

  useEffect(() => {
    axiosInstance
      .get("/privilege")
      .then((res) => setPrivileges(res.data?.data || []))
      .catch(() => toast.error("Unable to load privileges"));
  }, []);

  const handleShowAdministrators = () => {
    setShowAdministrators(true);

    setAdministrators([
      { id: Date.now(), username: "", password: "", privilege: "" },
    ]);
  };

  const handleRemoveAdministrator = (id) => {
    setAdministrators(administrators.filter((admin) => admin.id !== id));

    if (administrators.length === 1) {
      setShowAdministrators(false);
    }
  };

  const handleAddAdministrator = () => {
    setAdministrators([
      ...administrators,
      { id: Date.now(), username: "", password: "", privilege: "" },
    ]);
  };

  const handleCloseForm = () => {
    setShowCreateBranch(false);
  };

  const updateAdministratorField = (id, field, value) => {
    setAdministrators(
      administrators.map((admin) =>
        admin.id === id ? { ...admin, [field]: value } : admin
      )
    );
  };

  const handleSaveData = async () => {
    const branchData = { branchName, countryCode: selectedCountry, address };

    if (isEditMode) {
      await updateBranch(branchToEdit._id, branchData);
      setShowCreateBranch(false);
      return;
    }

    const adminsData = administrators;

    await createBranchWithAdmins(branchData, adminsData);
    setShowCreateBranch(false);
  };

  return (
    <div className="flex flex-col p-6 bg-white rounded-lg shadow-lg max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-center flex-1">
          {isEditMode ? "Edit Branch" : "Create New Branch"}
        </h3>
        <Tooltip text="close">
          <button
            onClick={() => handleCloseForm()}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X size={20} />
          </button>
        </Tooltip>
      </div>

      <div className="border-b mb-4" />

      <div className="flex gap-3.5 items-center">
        <InputLine
          label="Branch Name"
          placeholder="Branch Name"
          value={branchName}
          onChange={(e) => {
            setBranchName(e.target.value);
          }}
        />
        <SearchableDropdown
          label="Country"
          placeholder="Select a country"
          options={countries}
          value={initialCountry}
          onSelect={(value) => setSelectedCountry(value.code)}
        />
      </div>
      <div className="mt-3.5">
        <label className="text-gray-400 text-[12px]">Address</label>
        <textarea
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="Enter Branch Address"
          rows={3}
          className="w-full focus:outline-none px-4 py-2 border border-gray-300 rounded-md focus:border-black resize-none"
        />
      </div>

      {!isEditMode && !showAdministrators && (
        <div className="mt-3.5">
          <div
            className="border flex p-2.5 gap-2.5 cursor-pointer w-fit"
            onClick={handleShowAdministrators}
          >
            <Plus />
            <p>Branch Administrators</p>
          </div>
        </div>
      )}

      {!isEditMode && showAdministrators && (
        <div className="mt-2.5">
          <h3>Branch Administrators</h3>

          <div className="">
            {administrators.map((admin) => (
              <div key={admin.id} className="bg-gray-100 rounded-lg p-2.5 mt-2">
                <div className="flex justify-end">
                  <button
                    onClick={() => handleRemoveAdministrator(admin.id)}
                    className="text-gray-500 hover:text-gray-700 cursor-pointer p-1"
                    title="close"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="flex gap-2.5 mb-1.5">
                  <div className="w-full flex flex-col">
                    <label className="text-sm font-medium text-gray-700 mb-1.5">
                      Privilege
                    </label>
                    <select
                      value={admin.privilege || ""}
                      onChange={(e) =>
                        updateAdministratorField(admin.id, "privilege", e.target.value)
                      }
                      className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="">Select privilege</option>
                      {privileges.map((privilege) => (
                        <option key={privilege._id} value={privilege._id}>
                          {privilege.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <InputLine
                    label="Admin Name"
                    placeholder="Enter Admin Name"
                    value={admin.username}
                    onChange={(e) =>
                      updateAdministratorField(
                        admin.id,
                        "username",
                        e.target.value
                      )
                    }
                  />
                  <PasswordField
                    placeholder="Enter the Password"
                    value={admin.password}
                    onChange={(e) =>
                      updateAdministratorField(
                        admin.id,
                        "password",
                        e.target.value
                      )
                    }
                  />
                </div>
              </div>
            ))}
            <div className="flex justify-center mt-3">
              <button
                className="text-blue-400 flex items-center gap-2.5 cursor-pointer"
                type="button"
                onClick={handleAddAdministrator}
              >
                <Plus size={20} />
                <span className="text-sm">Add New Administartor</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="flex mt-10 gap-2.5 justify-end">
        <SquareButton
          onClick={() => setShowCreateBranch(false)}
          buttonName="Cancel"
          variant="cancel"
        />
        <SquareButton buttonName="Save" onClick={handleSaveData} />
      </div>
    </div>
  );
};

export default BranchForm;
