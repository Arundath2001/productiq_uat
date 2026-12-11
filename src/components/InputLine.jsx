export default function InputLine({
  label,
  name,
  type = 'text',
  error = null,
  disabled = false,
  required = false,
  className = '',
  ...props
}) {
  return (
    <div className="w-full flex flex-col">
      {label && (
        <label className="text-gray-500 text-xs mb-1">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
      )}
      <input
        type={type}
        name={name}
        disabled={disabled}
        required={required}
        className={`w-full rounded-lg border px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none transition-colors ${
          error
            ? 'border-red-500'
            : 'border-gray-300 hover:border-gray-400 focus:border-blue-600'
        } ${
          disabled ? 'bg-gray-100 cursor-not-allowed text-gray-500 opacity-60' : 'bg-white'
        } ${className}`}
        {...props}
      />
      {error && typeof error !== 'boolean' && (
        <span className="text-red-500 text-xs mt-1">{error}</span>
      )}
    </div>
  );
}
