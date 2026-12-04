import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';

interface SearchableCustomerSelectProps {
  customers: any[];
  value: string;
  onSelectCustomer: (customer: any | null) => void;
  isLight?: boolean;
  placeholder?: string;
}

/**
 * Searchable customer selector dropdown for Billing Management invoice modals.
 * Lets users filter Customer Master Vault records by Customer ID, name, mobile,
 * email, or location without scrolling a long native <select>.
 */
export const SearchableCustomerSelect: React.FC<SearchableCustomerSelectProps> = ({
  customers,
  value,
  onSelectCustomer,
  isLight = false,
  placeholder = '-- Choose Customer to Auto-Populate Details --'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [isOpen]);

  const selectedCustomer = useMemo(() => {
    if (!value) return null;
    const target = value.trim().toLowerCase();
    return (
      (customers || []).find(
        (c: any) =>
          c &&
          (String(c.customer_number || '').trim().toLowerCase() === target ||
            String(c.customerNumber || '').trim().toLowerCase() === target ||
            String(c.id || '').trim().toLowerCase() === target ||
            String(c.name || c.customer_name || c.customerName || '').trim().toLowerCase() === target)
      ) || null
    );
  }, [customers, value]);

  const filteredCustomers = useMemo(() => {
    const list = Array.isArray(customers) ? customers : [];
    const tokens = searchTerm
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) return list;

    return list.filter((c: any) => {
      if (!c) return false;
      const haystack = [
        c.customer_number,
        c.customerNumber,
        c.id,
        c.name,
        c.customer_name,
        c.customerName,
        c.full_name,
        c.mobile,
        c.phone,
        c.customer_mobile,
        c.email,
        c.preferred_location,
        c.preferredArea,
        c.locality
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every(tok => haystack.includes(tok));
    });
  }, [customers, searchTerm]);

  const displayedCustomers = useMemo(() => {
    return searchTerm.trim() ? filteredCustomers : filteredCustomers.slice(0, 150);
  }, [filteredCustomers, searchTerm]);

  const formatLabel = (c: any) => {
    const code = c.customer_number || c.customerNumber || c.id || '';
    const name = c.name || c.customer_name || c.customerName || c.full_name || 'Customer';
    const mobile = c.mobile || c.phone || c.customer_mobile || '';
    return `🆔 ${code ? `${code} — ` : ''}${name}${mobile ? ` (${mobile})` : ''}`;
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        style={{
          width: '100%',
          background: isLight ? '#ffffff' : '#1e293b',
          border: '1px solid #0284c7',
          color: '#38bdf8',
          padding: '8px 10px',
          borderRadius: '6px',
          fontSize: '0.82rem',
          fontWeight: '800',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          cursor: 'pointer',
          textAlign: 'left'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selectedCustomer ? formatLabel(selectedCustomer) : placeholder}
        </span>
        <ChevronDown
          size={16}
          style={{
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s ease'
          }}
        />
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 10050,
            background: isLight ? '#ffffff' : '#0f172a',
            border: '1.5px solid #0284c7',
            borderRadius: '8px',
            boxShadow: '0 18px 40px rgba(0, 0, 0, 0.55)',
            overflow: 'hidden'
          }}
        >
          {/* SEARCH INPUT BAR */}
          <div
            style={{
              padding: '8px',
              borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b',
              background: isLight ? '#f8fafc' : '#1e293b',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Search size={15} color="#38bdf8" style={{ flexShrink: 0 }} />
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsOpen(false);
                } else if (e.key === 'Enter' && displayedCustomers.length > 0) {
                  e.preventDefault();
                  onSelectCustomer(displayedCustomers[0]);
                  setIsOpen(false);
                  setSearchTerm('');
                }
              }}
              placeholder="Search Customer ID, Name, Mobile, Email, or Area..."
              style={{
                flex: 1,
                background: isLight ? '#ffffff' : '#0f172a',
                border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                color: isLight ? '#0f172a' : '#f8fafc',
                padding: '6px 9px',
                borderRadius: '5px',
                fontSize: '0.8rem',
                outline: 'none'
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  inputRef.current?.focus();
                }}
                title="Clear search"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: isLight ? '#64748b' : '#94a3b8',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* RESULT SUMMARY */}
          <div
            style={{
              padding: '4px 10px',
              fontSize: '0.7rem',
              fontWeight: '700',
              color: isLight ? '#64748b' : '#94a3b8',
              borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span>
              {searchTerm.trim()
                ? `${filteredCustomers.length} matching customer${filteredCustomers.length === 1 ? '' : 's'}`
                : `Showing ${displayedCustomers.length} of ${(customers || []).length} customers — type above to search`}
            </span>
            {selectedCustomer && (
              <button
                type="button"
                onClick={() => {
                  onSelectCustomer(null);
                  setIsOpen(false);
                  setSearchTerm('');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ef4444',
                  fontSize: '0.68rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                Clear Selection
              </button>
            )}
          </div>

          {/* OPTIONS LIST */}
          <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
            {displayedCustomers.length === 0 ? (
              <div
                style={{
                  padding: '16px 12px',
                  textAlign: 'center',
                  fontSize: '0.8rem',
                  color: isLight ? '#64748b' : '#94a3b8'
                }}
              >
                No customers found matching "{searchTerm}".
              </div>
            ) : (
              displayedCustomers.map((c: any, idx: number) => {
                const isSelected = Boolean(
                  selectedCustomer &&
                    ((selectedCustomer.customer_number && selectedCustomer.customer_number === c.customer_number) ||
                      (selectedCustomer.id && selectedCustomer.id === c.id))
                );
                const subMeta = [
                  c.email,
                  c.preferred_location || c.preferredArea || c.locality,
                  c.state
                ]
                  .filter(Boolean)
                  .join(' | ');

                return (
                  <button
                    key={c.customer_number || c.customerNumber || c.id || idx}
                    type="button"
                    onClick={() => {
                      onSelectCustomer(c);
                      setIsOpen(false);
                      setSearchTerm('');
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: isSelected
                        ? isLight
                          ? 'rgba(2, 132, 199, 0.14)'
                          : 'rgba(56, 189, 248, 0.16)'
                        : 'transparent',
                      border: 'none',
                      borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid rgba(51, 65, 85, 0.5)',
                      padding: '7px 10px',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px'
                    }}
                  >
                    <span
                      style={{
                        color: isLight ? '#0369a1' : '#38bdf8',
                        fontSize: '0.8rem',
                        fontWeight: '800'
                      }}
                    >
                      {formatLabel(c)}
                    </span>
                    {subMeta && (
                      <span
                        style={{
                          fontSize: '0.69rem',
                          color: isLight ? '#64748b' : '#94a3b8',
                          paddingLeft: '20px'
                        }}
                      >
                        {subMeta}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
