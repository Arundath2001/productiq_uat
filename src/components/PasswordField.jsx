import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

export default function PasswordField({
  label = 'Password',
  disabled,
  error,
  required,
  className = '',
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="w-full flex flex-col">
      {label && (
        <label className="text-sm font-medium text-gray-700 mb-1.5">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          {...props}
          disabled={disabled}
          required={required}
          type={visible ? 'text' : 'password'}
          className={`w-full rounded-lg border px-3 py-2 pr-10 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none transition-colors ${
            error ? 'border-red-500' : 'border-gray-300 focus:border-blue-600'
          } ${disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : 'bg-white'} ${className}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex items-center cursor-pointer p-2 text-gray-400 hover:text-gray-600 disabled:cursor-not-allowed"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && typeof error !== 'boolean' && (
        <span className="text-red-500 text-xs mt-1">{error}</span>
      )}
    </div>
  );
}
