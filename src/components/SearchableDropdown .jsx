import { useState } from 'react';
import Select from 'react-select';

export default function SearchableDropdown({
  label,
  placeholder,
  options = [],
  onSelect,
  LabelIcon,
  value,
  disabled,
}) {
  const [selected, setSelected] = useState(null);
  const current = value === undefined ? selected : value;
  const key = (item) => item?._id ?? item?.id ?? item?.value ?? item?.name;

  const formattedOptions = options.map((item) => ({
    label: item.name,
    value: key(item),
  }));

  const currentKey = key(current);
  const selectedOption =
    formattedOptions.find((opt) => opt.value === currentKey) || null;

  return (
    <div className="w-full flex flex-col">
      {label && (
        <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
          {LabelIcon && <LabelIcon className="size-4 text-blue-500" />}
          <span>{label}</span>
        </label>
      )}
      <Select
        isClearable
        isDisabled={disabled}
        placeholder={placeholder}
        options={formattedOptions}
        value={selectedOption}
        onChange={(option) => {
          const id = option?.value;
          const item = options.find((opt) => key(opt) === id) || null;
          setSelected(item);
          onSelect?.(item);
        }}
        classNamePrefix="react-select"
        styles={{
          control: (base) => ({
            ...base,
            borderRadius: '8px',
          }),
          menu: (base) => ({
            ...base,
            borderRadius: '8px',
          }),
        }}
      />
    </div>
  );
}
