import { useState } from 'react';
import Select from 'react-select';

const defaultOptions = ['air_cargo_admin', 'ship_cargo_admin'];

export default function CheckDropdown({
  label,
  placeholder,
  onSelectionChange,
  options = defaultOptions,
  value,
  disabled,
}) {
  const [selected, setSelected] = useState([]);
  const current = value === undefined ? selected : value;
  const key = (item) => (typeof item === 'object' ? item.value : item);

  const formattedOptions = options.map((item) =>
    typeof item === 'object' ? item : { label: item, value: item }
  );

  const currentKeys = new Set((current || []).map(key));
  const selectedOptions = formattedOptions.filter((opt) => currentKeys.has(opt.value));

  return (
    <div className="w-full flex flex-col">
      {label && <label className="text-sm font-medium text-gray-700 mb-1.5">{label}</label>}
      <Select
        isMulti
        closeMenuOnSelect={false}
        isDisabled={disabled}
        placeholder={placeholder}
        options={formattedOptions}
        value={selectedOptions}
        onChange={(next) => {
          const nextIds = (next || []).map((opt) => opt.value);
          const items = nextIds
            .map((id) => options.find((item) => key(item) === id))
            .filter((item) => item !== undefined);
          setSelected(items);
          onSelectionChange?.(items);
        }}
        classNamePrefix="react-select"
      />
    </div>
  );
}
