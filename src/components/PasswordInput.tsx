import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  className?: string;
  defaultVisible?: boolean;
}

export function PasswordInput({
  value,
  onChange,
  placeholder = 'كلمة المرور',
  required = false,
  autoComplete,
  className = '',
  defaultVisible = true,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(defaultVisible);

  return (
    <div className="relative flex items-center">
      <input
        type={visible ? 'text' : 'password'}
        required={required}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        dir="ltr"
        className={`w-full pl-10 pr-3 py-2 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg text-sm text-left focus:outline-none focus:border-[#960112] ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
        title={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
        className="absolute left-2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C3A3E] hover:text-[#960112] hover:bg-[#FDF5E6] cursor-pointer transition-colors"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
