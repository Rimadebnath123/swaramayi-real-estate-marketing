import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import { formatDateDDMMYYYY, parseToISODate } from '../utils/dateFormat';

export interface DateInputDDMMYYYYProps {
  value?: string;
  onChange: (isoDate: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Reusable date input that displays and accepts `dd-mm-yyyy` text
 * while syncing with a native calendar picker and emitting `yyyy-mm-dd`
 * to parent state so existing filters/DB storage stay unchanged.
 */
export const DateInputDDMMYYYY: React.FC<DateInputDDMMYYYYProps> = ({
  value = '',
  onChange,
  min,
  max,
  required,
  disabled,
  placeholder = 'dd-mm-yyyy',
  title,
  className,
  style,
}) => {
  const [displayText, setDisplayText] = useState<string>(() => formatDateDDMMYYYY(value, ''));
  const nativePickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayText(formatDateDDMMYYYY(value, ''));
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Auto-insert hyphens for smooth dd-mm-yyyy typing
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 8);
    let formatted = raw;
    if (/^[\d-]*$/.test(raw)) {
      if (digitsOnly.length <= 2) {
        formatted = digitsOnly;
      } else if (digitsOnly.length <= 4) {
        formatted = `${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2)}`;
      } else {
        formatted = `${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2, 4)}-${digitsOnly.slice(4)}`;
      }
    }
    setDisplayText(formatted);

    if (!formatted.trim()) {
      onChange('');
      return;
    }

    const match = formatted.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (match) {
      const dd = Number(match[1]);
      const mm = Number(match[2]);
      const yyyy = Number(match[3]);
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        const dt = new Date(yyyy, mm - 1, dd);
        if (dt.getFullYear() === yyyy && dt.getMonth() === mm - 1 && dt.getDate() === dd) {
          const iso = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
          if ((!min || iso >= min) && (!max || iso <= max)) {
            onChange(iso);
          }
        }
      }
    }
  };

  const handleBlur = () => {
    if (!displayText.trim()) {
      if (value) onChange('');
      return;
    }
    const iso = parseToISODate(displayText);
    if (iso) {
      if ((!min || iso >= min) && (!max || iso <= max)) {
        onChange(iso);
        setDisplayText(formatDateDDMMYYYY(iso));
        return;
      }
    }
    // Revert invalid/out-of-range text to current valid value
    setDisplayText(formatDateDDMMYYYY(value, ''));
  };

  const openPicker = () => {
    if (disabled || !nativePickerRef.current) return;
    const el = nativePickerRef.current as HTMLInputElement & { showPicker?: () => void };
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback below
      }
    }
    el.focus();
    el.click();
  };

  const isoValue = parseToISODate(value);

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        width: style?.width || '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        ...style,
        padding: 0,
        overflow: 'hidden',
      }}
      title={title}
    >
      <input
        type="text"
        inputMode="numeric"
        value={displayText}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        maxLength={10}
        style={{
          flex: 1,
          minWidth: 0,
          width: '100%',
          background: 'transparent',
          color: style?.color || 'inherit',
          border: 'none',
          outline: 'none',
          fontSize: style?.fontSize || 'inherit',
          fontWeight: style?.fontWeight || 'inherit',
          padding: style?.padding || '6px 28px 6px 8px',
          boxSizing: 'border-box',
        }}
      />
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        tabIndex={-1}
        aria-label="Open calendar"
        style={{
          position: 'absolute',
          right: '6px',
          top: '50%',
          transform: 'translateY(-50%)',
          background: 'transparent',
          border: 'none',
          padding: '2px',
          margin: 0,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: 'currentColor',
          opacity: 0.75,
        }}
      >
        <Calendar size={14} />
      </button>
      <input
        ref={nativePickerRef}
        type="date"
        value={isoValue}
        min={min}
        max={max}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const nextIso = e.target.value;
          onChange(nextIso);
          setDisplayText(formatDateDDMMYYYY(nextIso, ''));
        }}
        style={{
          position: 'absolute',
          opacity: 0,
          pointerEvents: 'none',
          width: '1px',
          height: '1px',
          right: 0,
          bottom: 0,
        }}
      />
    </div>
  );
};
