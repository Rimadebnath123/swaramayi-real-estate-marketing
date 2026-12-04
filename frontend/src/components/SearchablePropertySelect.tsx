import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';

interface SearchablePropertySelectProps {
  properties: any[];
  value: string;
  onSelectProperty: (prop: any | null) => void;
  isLight?: boolean;
  placeholder?: string;
}

/**
 * Searchable property selector dropdown for Billing Management invoice modals.
 * Lets users filter stock inventory properties by code, title, locality, developer,
 * configuration, floor/tower/unit, or price without scrolling a long native <select>.
 */
export const SearchablePropertySelect: React.FC<SearchablePropertySelectProps> = ({
  properties,
  value,
  onSelectProperty,
  isLight = false,
  placeholder = '-- Choose Stock Inventory Tracking Code --'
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

  const selectedProp = useMemo(() => {
    if (!value) return null;
    const target = value.trim().toLowerCase();
    return (properties || []).find(
      (p: any) =>
        p &&
        (String(p.property_code || '').trim().toLowerCase() === target ||
          String(p.id || '').trim().toLowerCase() === target)
    ) || null;
  }, [properties, value]);

  const filteredProperties = useMemo(() => {
    const list = Array.isArray(properties) ? properties : [];
    const tokens = searchTerm
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) return list;

    return list.filter((p: any) => {
      if (!p) return false;
      const haystack = [
        p.property_code,
        p.id,
        p.title,
        p.property_title,
        p.project_name,
        p.locality,
        p.location,
        p.developer,
        p.developer_name,
        p.builder,
        p.configuration,
        p.bhk,
        p.tower_block,
        p.tower,
        p.floor_number,
        p.floor,
        p.unit_number,
        p.unit,
        p.final_price
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every(tok => haystack.includes(tok));
    });
  }, [properties, searchTerm]);

  const displayedProperties = useMemo(() => {
    return searchTerm.trim() ? filteredProperties : filteredProperties.slice(0, 150);
  }, [filteredProperties, searchTerm]);

  const formatLabel = (p: any) => {
    const code = p.property_code || p.id || 'N/A';
    const title = p.title || p.property_title || 'Property';
    const loc = p.locality || p.location || '';
    const price = p.final_price ?? '';
    return `🏢 ${code} — ${title}${loc ? ` (${loc})` : ''}${price ? ` | Price: ${price}` : ''}`;
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        style={{
          width: '100%',
          background: isLight ? '#ffffff' : '#1e293b',
          border: '1px solid #22c55e',
          color: selectedProp ? (isLight ? '#15803d' : '#4ade80') : (isLight ? '#166534' : '#4ade80'),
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
          {selectedProp ? formatLabel(selectedProp) : placeholder}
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
            border: '1.5px solid #22c55e',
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
            <Search size={15} color="#22c55e" style={{ flexShrink: 0 }} />
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsOpen(false);
                } else if (e.key === 'Enter' && displayedProperties.length > 0) {
                  e.preventDefault();
                  onSelectProperty(displayedProperties[0]);
                  setIsOpen(false);
                  setSearchTerm('');
                }
              }}
              placeholder="Search Property Code, Title, Locality, Developer, BHK, Price..."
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
                ? `${filteredProperties.length} matching propert${filteredProperties.length === 1 ? 'y' : 'ies'}`
                : `Showing ${displayedProperties.length} of ${(properties || []).length} properties — type above to search`}
            </span>
            {selectedProp && (
              <button
                type="button"
                onClick={() => {
                  onSelectProperty(null);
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
            {displayedProperties.length === 0 ? (
              <div
                style={{
                  padding: '16px 12px',
                  textAlign: 'center',
                  fontSize: '0.8rem',
                  color: isLight ? '#64748b' : '#94a3b8'
                }}
              >
                No properties found matching "{searchTerm}".
              </div>
            ) : (
              displayedProperties.map((p: any, idx: number) => {
                const isSelected = Boolean(
                  selectedProp &&
                    (selectedProp.property_code === p.property_code ||
                      (selectedProp.id && selectedProp.id === p.id))
                );
                const subMeta = [
                  p.developer || p.developer_name || p.builder,
                  p.configuration || p.bhk,
                  [p.tower_block || p.tower, p.floor_number || p.floor, p.unit_number || p.unit ? `Unit ${p.unit_number || p.unit}` : '']
                    .filter(Boolean)
                    .join(' • ')
                ]
                  .filter(Boolean)
                  .join(' | ');

                return (
                  <button
                    key={p.property_code || p.id || idx}
                    type="button"
                    onClick={() => {
                      onSelectProperty(p);
                      setIsOpen(false);
                      setSearchTerm('');
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: isSelected
                        ? isLight
                          ? 'rgba(34, 197, 94, 0.14)'
                          : 'rgba(34, 197, 94, 0.18)'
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
                        color: isLight ? '#15803d' : '#4ade80',
                        fontSize: '0.8rem',
                        fontWeight: '800'
                      }}
                    >
                      {formatLabel(p)}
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
