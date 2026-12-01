import { useId } from 'react';
import type { SelectOption } from '../types/ui';
import { toUpperSpanish } from '../utils/text';

const LABEL_CLASS = 'mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200';
const CONTROL_CLASS =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 transition placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-400 dark:focus:ring-emerald-400/20';
const HINT_CLASS = 'mt-1.5 text-xs text-slate-500 dark:text-slate-400';

interface BaseFieldProps {
  label: string;
  hint?: string;
  className?: string;
}

interface TextFieldProps extends BaseFieldProps {
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'date' | 'tel';
  placeholder?: string;
  uppercase?: boolean;
}

export function TextField({
  label,
  hint,
  className,
  value,
  onChange,
  type = 'text',
  placeholder,
  uppercase = false,
}: TextFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) =>
          onChange(uppercase ? toUpperSpanish(event.target.value) : event.target.value)
        }
        className={CONTROL_CLASS}
      />
      {hint && <p className={HINT_CLASS}>{hint}</p>}
    </div>
  );
}

interface SelectFieldProps extends BaseFieldProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}

export function SelectField({ label, hint, className, value, options, onChange }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={CONTROL_CLASS}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className={HINT_CLASS}>{hint}</p>}
    </div>
  );
}

interface TextAreaFieldProps extends BaseFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}

export function TextAreaField({
  label,
  hint,
  className,
  value,
  onChange,
  placeholder,
  rows = 3,
}: TextAreaFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={`${CONTROL_CLASS} resize-y`}
      />
      {hint && <p className={HINT_CLASS}>{hint}</p>}
    </div>
  );
}
