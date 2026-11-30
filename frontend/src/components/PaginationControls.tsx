import React from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Check } from 'lucide-react';

export const getPaginationSlice = (totalItems: number, pageSize: number, currentPage: number) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  return { totalPages, safeCurrentPage, startIndex, endIndex };
};

interface PaginationControlsProps {
  totalItems: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  currentPage: number;
  onPageChange: React.Dispatch<React.SetStateAction<number>>;
  isLight: boolean;
  pageSizeOptions?: number[];
}

export const PaginationControls: React.FC<PaginationControlsProps> = ({
  totalItems,
  pageSize,
  onPageSizeChange,
  currentPage,
  onPageChange,
  isLight,
  pageSizeOptions = [25, 50, 75, 100]
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  const { totalPages, safeCurrentPage, startIndex, endIndex } = getPaginationSlice(totalItems, pageSize, currentPage);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        background: isLight ? '#f8fafc' : '#0f172a',
        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
        borderRadius: '8px',
        padding: '4px 8px',
        userSelect: 'none',
        position: 'relative'
      }}
    >
      {/* DROPDOWN SELECTOR: 25, 50, 75, 100 */}
      <div ref={dropdownRef} style={{ position: 'relative' }}>
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          style={{
            background: isLight ? '#ffffff' : '#1e293b',
            color: isLight ? '#0f172a' : '#ffffff',
            border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
            borderRadius: '6px',
            padding: '4px 8px',
            fontSize: '0.78rem',
            fontWeight: '800',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}
          title="Select rows per page"
        >
          <span>{pageSize}</span>
          <ChevronDown size={13} color="#38bdf8" />
        </button>

        {isOpen && (
          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              marginTop: '4px',
              background: isLight ? '#ffffff' : '#1e293b',
              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
              borderRadius: '8px',
              boxShadow: '0 12px 28px rgba(0,0,0,0.45)',
              zIndex: 1000,
              minWidth: '85px',
              padding: '4px 0',
              overflow: 'hidden'
            }}
          >
            {pageSizeOptions.map(size => {
              const isSelected = pageSize === size;
              return (
                <div
                  key={size}
                  onClick={() => {
                    onPageSizeChange(size);
                    onPageChange(1);
                    setIsOpen(false);
                  }}
                  style={{
                    padding: '6px 12px',
                    fontSize: '0.78rem',
                    fontWeight: isSelected ? '900' : '700',
                    color: isSelected ? '#0284c7' : (isLight ? '#0f172a' : '#f8fafc'),
                    background: isSelected ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.2)') : 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    transition: 'background 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = isLight ? '#f1f5f9' : '#0f172a';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <span>{size}</span>
                  {isSelected && <Check size={13} color="#0284c7" />}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RANGE TEXT */}
      <span
        style={{
          fontSize: '0.78rem',
          fontWeight: '700',
          color: isLight ? '#475569' : '#cbd5e1',
          whiteSpace: 'nowrap',
          padding: '0 2px'
        }}
      >
        {totalItems === 0 ? '0 – 0 of 0' : `${startIndex + 1} – ${endIndex} of ${totalItems}`}
      </span>

      {/* PREVIOUS BUTTON (<) */}
      <button
        type="button"
        onClick={() => onPageChange(prev => Math.max(1, prev - 1))}
        disabled={safeCurrentPage <= 1}
        style={{
          background: 'transparent',
          border: 'none',
          borderRadius: '4px',
          padding: '3px 4px',
          color: safeCurrentPage <= 1 ? '#64748b' : (isLight ? '#0f172a' : '#ffffff'),
          cursor: safeCurrentPage <= 1 ? 'not-allowed' : 'pointer',
          opacity: safeCurrentPage <= 1 ? 0.3 : 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
        title="Previous Page"
      >
        <ChevronLeft size={16} />
      </button>

      {/* NEXT BUTTON (>) */}
      <button
        type="button"
        onClick={() => onPageChange(prev => Math.min(totalPages, prev + 1))}
        disabled={safeCurrentPage >= totalPages || totalItems === 0}
        style={{
          background: 'transparent',
          border: 'none',
          borderRadius: '4px',
          padding: '3px 4px',
          color: (safeCurrentPage >= totalPages || totalItems === 0) ? '#64748b' : (isLight ? '#0f172a' : '#ffffff'),
          cursor: (safeCurrentPage >= totalPages || totalItems === 0) ? 'not-allowed' : 'pointer',
          opacity: (safeCurrentPage >= totalPages || totalItems === 0) ? 0.3 : 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
        title="Next Page"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
};
