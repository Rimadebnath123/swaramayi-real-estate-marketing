import React, { useState, useEffect, useRef } from 'react';
import { Zap, Search, X, SearchCode, Eye, FileText, Trash2, ChevronDown } from 'lucide-react';
import { computeTotalBaseWithOtherCharges } from './ProjectManagementView';
import { reverseGeocodeCoords } from '../utils/googleMapsLoader';
import { previewNextCode } from '../utils/sequenceService';
import { PaginationControls, getPaginationSlice } from './PaginationControls';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

// Module-level caches so switching tabs (unmount/remount) preserves computed match scores
const globalMatchEvalCache: {
  sig: string;
  map: Map<string, { isMatched: boolean; matchCount: number; topScore: number }>;
} = { sig: '', map: new Map() };

const propertyPriceLakhsCache = new WeakMap<object, number>();

interface MatchingManagementViewProps {
  isLight: boolean;
  windowWidth: number;
  currentRole?: string;
  selectedCust: any;
  activeMatchingSubTab: string;
  setActiveMatchingSubTab: (tab: any) => void;
  matchingRequestsQueue: any[];
  setMatchingRequestsQueue?: React.Dispatch<React.SetStateAction<any[]>>;
  selectedMatchingId: string;
  setSelectedMatchingId: (id: string) => void;
  costSheetShares: any[];
  scheduledVisits: any[];
  matchingVaultFilter: string;
  setMatchingVaultFilter: (filter: string) => void;
  matchesSearchQuery: (item: any, query: string) => boolean;
  searchQuery: string;
  matchingSearchQuery: string;
  setMatchingSearchQuery: (query: string) => void;
  openIdDetailsModal: (id: string, type: string) => void;
  setActiveTab: (tab: string) => void;
  setActiveCostSheetShareSubTab: (tab: string) => void;
  setSearchQuery: (query: string) => void;
  setIndividualCostSheetsSearch?: (val: string) => void;
  setIndividualCostSheetsStatusFilter?: (val: string) => void;
  customers: any[];
  setCustomers?: React.Dispatch<React.SetStateAction<any[]>>;
  setSelectedCust: (cust: any) => void;
  properties: any[];
  selectedPropertyIds: string[];
  setSelectedPropertyIds: React.Dispatch<React.SetStateAction<string[]>>;
  propertySearchQuery: string;
  setPropertySearchQuery: (query: string) => void;
  calculatePropertyMatchScore: (cust: any, prop: any) => any;
  handleRowLevelCreateCostSheet: (prop: any) => void;
  handleBulkCreateCostSheets: () => void;
  individualCostSheets?: any[];
  setIndividualCostSheets?: React.Dispatch<React.SetStateAction<any[]>>;
  sourcingRequests?: any[];
  setSourcingRequests?: React.Dispatch<React.SetStateAction<any[]>>;
  bookings?: any[];
  invoices?: any[];
  agreements?: any[];
  onRecycleItem?: (itemData: any) => void;
  recycledItems?: any[];
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  leadsList?: any[];
  setLeadsList?: React.Dispatch<React.SetStateAction<any[]>>;
}

export interface CustomerUsedPropertyCodeInfo {
  propertyCode: string;
  propertyTitle: string;
  costSheetId?: string;
  source: string;
  date?: string;
}

export const getCustomerUsedPropertyCodes = (
  custNumOrId: string = '',
  custName: string = '',
  custMobile: string = '',
  individualCostSheets: any[] = [],
  costSheetShares: any[] = [],
  scheduledVisits: any[] = []
): CustomerUsedPropertyCodeInfo[] => {
  const cleanId = (custNumOrId || '').toString().toLowerCase().trim();
  const cleanName = (custName || '').toString().toLowerCase().trim();
  const cleanMob = (custMobile || '').toString().replace(/\D/g, '');

  const usedMap = new Map<string, CustomerUsedPropertyCodeInfo>();

  (individualCostSheets || []).forEach((cs: any) => {
    const csCustId = (cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerId || cs.customerSnapshot?.customerNumber || '').toString().toLowerCase().trim();
    const csName = (cs.customerName || cs.name || cs.customerSnapshot?.customerName || '').toString().toLowerCase().trim();
    const csMob = (cs.mobile || cs.customerMobile || cs.customerSnapshot?.mobile || cs.customerSnapshot?.alternateMobile || '').toString().replace(/\D/g, '');

    let matches = false;
    if (cleanId && csCustId && cleanId === csCustId) matches = true;
    if (cleanMob && csMob && cleanMob.length >= 10 && cleanMob === csMob) matches = true;
    if (cleanName && csName && cleanName.length > 2 && cleanName === csName) matches = true;

    if (matches) {
      const pCode = cs.propertyCode || cs.propertyId || cs.propertySnapshot?.propertyCode || cs.propertySnapshot?.propertyId;
      const pTitle = cs.propertyTitle || cs.propertySnapshot?.propertyTitle || pCode || 'Property';
      if (pCode) {
        const uppercaseCode = pCode.toString().trim().toUpperCase();
        usedMap.set(uppercaseCode, {
          propertyCode: uppercaseCode,
          propertyTitle: pTitle,
          costSheetId: cs.costSheetId || cs.id,
          source: 'Cost Sheet',
          date: cs.createdAt || cs.date
        });
      }
    }
  });

  (costSheetShares || []).forEach((css: any) => {
    const cssCustId = (css.customerId || css.customerNumber || css.customerSnapshot?.customerId || css.customerSnapshot?.customerNumber || '').toString().toLowerCase().trim();
    const cssName = (css.customerName || css.name || css.customerSnapshot?.customerName || '').toString().toLowerCase().trim();
    const cssMob = (css.mobile || css.customerMobile || css.customerSnapshot?.mobile || '').toString().replace(/\D/g, '');

    let matches = false;
    if (cleanId && cssCustId && cleanId === cssCustId) matches = true;
    if (cleanMob && cssMob && cleanMob.length >= 10 && cleanMob === cssMob) matches = true;
    if (cleanName && cssName && cleanName.length > 2 && cleanName === cssName) matches = true;

    if (matches) {
      const pCode = css.propertyCode || css.propertyId || css.propertySnapshot?.propertyCode;
      const pTitle = css.propertyTitle || css.propertySnapshot?.propertyTitle || pCode || 'Property';
      if (pCode) {
        const uppercaseCode = pCode.toString().trim().toUpperCase();
        if (!usedMap.has(uppercaseCode)) {
          usedMap.set(uppercaseCode, {
            propertyCode: uppercaseCode,
            propertyTitle: pTitle,
            costSheetId: css.costSheetId || css.id,
            source: 'Cost Sheet Share',
            date: css.createdAt || css.date
          });
        }
      }
    }
  });

  (scheduledVisits || []).forEach((v: any) => {
    const vCustId = (v.customerId || v.customerNumber || v.customerSnapshot?.customerId || v.customerSnapshot?.customerNumber || '').toString().toLowerCase().trim();
    const vName = (v.customerName || v.name || v.customerSnapshot?.customerName || '').toString().toLowerCase().trim();
    const vMob = (v.mobile || v.phone || v.customerSnapshot?.mobile || '').toString().replace(/\D/g, '');

    let matches = false;
    if (cleanId && vCustId && cleanId === vCustId) matches = true;
    if (cleanMob && vMob && cleanMob.length >= 10 && cleanMob === vMob) matches = true;
    if (cleanName && vName && cleanName.length > 2 && cleanName === vName) matches = true;

    if (matches) {
      const pCode = v.propertyCode || v.propCode || v.propertyId;
      const pTitle = v.propertyTitle || v.propTitle || pCode || 'Property';
      if (pCode) {
        const uppercaseCode = pCode.toString().trim().toUpperCase();
        if (!usedMap.has(uppercaseCode)) {
          usedMap.set(uppercaseCode, {
            propertyCode: uppercaseCode,
            propertyTitle: pTitle,
            costSheetId: v.costSheetId,
            source: 'Site Visit Schedule',
            date: v.scheduledDate || v.date
          });
        }
      }
    }
  });

  return Array.from(usedMap.values());
};

export const MatchingManagementView: React.FC<MatchingManagementViewProps> = ({
  isLight,
  windowWidth,
  currentRole,
  selectedCust = {},
  activeMatchingSubTab,
  setActiveMatchingSubTab,
  matchingRequestsQueue = [],
  setMatchingRequestsQueue,
  selectedMatchingId,
  setSelectedMatchingId,
  costSheetShares = [],
  scheduledVisits = [],
  matchingVaultFilter,
  setMatchingVaultFilter,
  matchesSearchQuery,
  searchQuery,
  matchingSearchQuery,
  setMatchingSearchQuery,
  openIdDetailsModal,
  setActiveTab,
  setActiveCostSheetShareSubTab,
  setSearchQuery,
  setIndividualCostSheetsSearch,
  setIndividualCostSheetsStatusFilter,
  customers = [],
  setCustomers,
  setSelectedCust,
  properties = [],
  selectedPropertyIds = [],
  setSelectedPropertyIds,
  propertySearchQuery,
  setPropertySearchQuery,
  calculatePropertyMatchScore,
  handleRowLevelCreateCostSheet,
  handleBulkCreateCostSheets,
  individualCostSheets = [],
  setIndividualCostSheets,
  sourcingRequests = [],
  setSourcingRequests,
  bookings = [],
  invoices = [],
  agreements = [],
  onRecycleItem,
  recycledItems = [],
  syncAllToMongoDB,
  leadsList = [],
  setLeadsList,
}) => {
  const roleUpper = (currentRole || '').toUpperCase().replace(/_/g, ' ');
  const isStrictSuperAdmin = !currentRole || roleUpper.includes('SUPER') || roleUpper.includes('OWNER');
  const isSuperAdmin = isStrictSuperAdmin;

  const activeIndividualCostSheets = React.useMemo(
    () => (individualCostSheets || []).filter((cs: any) => cs && cs.status !== 'CANCELLED'),
    [individualCostSheets]
  );

  const navigateToCostSheetSharing = () => {
    setSearchQuery('');
    if (setIndividualCostSheetsSearch) setIndividualCostSheetsSearch('');
    if (setIndividualCostSheetsStatusFilter) setIndividualCostSheetsStatusFilter('ALL');
    setActiveTab('cost_sheet_share');
    setActiveCostSheetShareSubTab('individual_cost_sheets');
  };

  // Auto-clear lingering external search query (e.g. COST-SHEET-..., SRM-INV-...) when viewing Matching Management
  useEffect(() => {
    if (searchQuery) {
      const s = searchQuery.trim().toUpperCase();
      if (
        s.startsWith('COST-SHEET-') || 
        s.startsWith('SRM-CS-') || 
        s.startsWith('SRM-CSS-') || 
        s.startsWith('CS-') || 
        s.startsWith('SRM-INV-') || 
        s.startsWith('INV-') || 
        s.startsWith('SRM-AGR-') || 
        s.startsWith('AGR-') || 
        s.startsWith('SRM-PROP-') || 
        s.startsWith('PROP-') || 
        s.startsWith('SRM-VS-') || 
        s.startsWith('VIS-')
      ) {
        setSearchQuery('');
      }
    }
  }, []);

  const getSuperBuiltupAreaDisplay = (p: any): string => {
    const rawSuper = p?.super_builtup_area ?? p?.superBuiltupArea ?? p?.built_up_area ?? p?.builtup_area;
    if (rawSuper !== undefined && rawSuper !== null && String(rawSuper).trim() !== '') {
      const str = String(rawSuper).trim();
      return str.toLowerCase().includes('sq') ? str : `${str} Sq.Ft.`;
    }
    const carpetNum = parseFloat(String(p?.carpet_area || '').replace(/[^0-9.]/g, ''));
    if (!isNaN(carpetNum) && carpetNum > 0) {
      return `${Math.round(carpetNum / 0.7)} Sq.Ft.`;
    }
    if (p?.area_sqft) {
      const str = String(p.area_sqft).trim();
      return str.toLowerCase().includes('sq') ? str : `${str} Sq.Ft.`;
    }
    return 'N/A';
  };

  const getFloorDisplay = (p: any): string => {
    const raw = p?.floor_num ?? p?.floor_number ?? p?.unit_floor ?? p?.floor_no ?? p?.floor;
    if (raw === undefined || raw === null) return '';
    const str = String(raw).trim();
    if (!str || /^n\/?a$/i.test(str)) return '';
    if (/^\d+$/.test(str)) return `Floor ${str}`;
    return str;
  };

  // Dynamic property status helper
  const getDynamicPropertyStatus = (p: any) => {
    const isSoldOutByBilling = (invoices || []).some((inv: any) => {
      if (!inv || inv.status === 'CANCELLED' || inv.payment_status === 'CANCELLED') return false;
      const isCustInvoice = inv.invoice_category === 'CUSTOMER' || (inv.customer_name && (inv.total_invoice_amount > 0 || inv.taxable_value > 0));
      if (!isCustInvoice) return false;

      const pCode = (p.property_code || p.id || '').toString().toLowerCase().trim();
      const invCode = (inv.property_code || inv.property_id || '').toString().toLowerCase().trim();
      return pCode && invCode && pCode === invCode;
    }) || (agreements || []).some((agr: any) => {
      if (!agr || agr.status === 'CANCELLED' || agr.agreement_status === 'CANCELLED') return false;
      const isCustAgr = agr.agreement_category === 'CUSTOMER' || (agr.customer_name && agr.agreement_type !== 'DEVELOPER');
      if (!isCustAgr) return false;

      const pCode = (p.property_code || p.id || '').toString().toLowerCase().trim();
      const agrCode = (agr.property_code || agr.property_id || '').toString().toLowerCase().trim();
      return pCode && agrCode && pCode === agrCode;
    });

    const isBookedByWorkflow = (bookings || []).some((b: any) => {
      if (!b || b.status === 'CANCELLED' || b.approval_status === 'REJECTED') return false;
      const pCode = (p.property_code || p.id || '').toString().toLowerCase().trim();
      const pTitle = (p.title || '').toString().toLowerCase().trim();
      const bCode = (b.property_code || b.property_id || '').toString().toLowerCase().trim();
      const bTitle = (b.project_name || b.property_title || b.propertyTitle || '').toString().toLowerCase().trim();
      return (pCode && bCode && pCode === bCode) || (pTitle && bTitle && (pTitle === bTitle || pTitle.includes(bTitle) || bTitle.includes(pTitle)));
    });

    const isUnderConstructionByPossession = (p.possession_status || p.possession || '').toLowerCase().includes('construction');

    let effectiveStatus = p.status || (isUnderConstructionByPossession ? 'UNDER_CONSTRUCTION' : 'LIVE');
    if (p.status && p.status !== 'AUTO') {
      effectiveStatus = p.status;
    } else if (isSoldOutByBilling) {
      effectiveStatus = 'SOLD_OUT';
    } else if (isBookedByWorkflow) {
      effectiveStatus = 'BOOKED';
    } else if (isUnderConstructionByPossession) {
      effectiveStatus = 'UNDER_CONSTRUCTION';
    }

    const rawStatus = (effectiveStatus || 'LIVE').toUpperCase().replace(/\s+/g, '_');
    const normalizedStatus = rawStatus === 'AVAILABLE' ? 'LIVE' : rawStatus;

    switch (normalizedStatus) {
      case 'SOLD_OUT':
        return { label: '🔴 SOLD OUT', border: '#ef4444', bg: 'rgba(239, 68, 68, 0.18)', color: '#f87171' };
      case 'BOOKED':
        return { label: '🟡 BOOKED', border: '#fbbf24', bg: 'rgba(234, 179, 8, 0.18)', color: '#fbbf24' };
      case 'HOLD':
      case 'RESERVED':
        return { label: '⚡ HOLD / RESERVED', border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24' };
      case 'UNDER_CONSTRUCTION':
        return { label: '🏗️ UNDER CONSTRUCTION', border: '#a855f7', bg: 'rgba(168, 85, 247, 0.18)', color: '#c084fc' };
      default:
        return { label: '🟢 LIVE / AVAILABLE', border: '#22c55e', bg: 'rgba(34, 197, 94, 0.18)', color: '#4ade80' };
    }
  };

  // Only allow LIVE / AVAILABLE properties in matching (exclude BOOKED, SOLD, HOLD, RESERVED, ARCHIVED, DELETED)
  const isLiveAvailableProperty = (p: any) => {
    if (!p) return false;
    const raw = String(p.status || p.availability_status || p.property_status || '').toUpperCase().replace(/\s+/g, '_');
    if (['BOOKED', 'SOLD', 'SOLD_OUT', 'HOLD', 'RESERVED', 'ARCHIVED', 'DELETED'].includes(raw)) {
      return false;
    }
    const dyn = getDynamicPropertyStatus(p);
    if (dyn.label.includes('BOOKED') || dyn.label.includes('SOLD') || dyn.label.includes('HOLD')) {
      return false;
    }
    return true;
  };

  const GEO_CACHE_STORAGE_KEY = 'swaramayi_google_geo_cache_v2';
  const [resolvedGeoMap, setResolvedGeoMap] = useState<Record<string, { locality: string; fullAddress: string }>>(() => {
    try {
      const cleaned: Record<string, { locality: string; fullAddress: string }> = {};
      const mergeFromKey = (storageKey: string) => {
        const raw = typeof window !== 'undefined' ? window.localStorage.getItem(storageKey) : null;
        if (!raw) return;
        const parsed = JSON.parse(raw);
        Object.entries(parsed || {}).forEach(([k, val]: [string, any]) => {
          const full = String(val?.fullAddress || '');
          if (full && !/\b(barrackpur|barasat)\s*-\s*[ivx0-9]+\b/i.test(full)) {
            cleaned[k] = val;
          }
        });
      };
      mergeFromKey('swaramayi_google_geo_cache_v1');
      mergeFromKey(GEO_CACHE_STORAGE_KEY);
      return cleaned;
    } catch {
      return {};
    }
  });
  const pendingGeoKeysRef = useRef<Set<string>>(new Set());

  const getPropCoordInfo = (p: any): { lat: number; lng: number; key: string } | null => {
    const parseCoord = (raw: any) => {
      const cleaned = String(raw || '').trim();
      if (!cleaned) return NaN;
      const num = parseFloat(cleaned.replace(/[^\d.\-+]/g, ''));
      if (isNaN(num)) return NaN;
      return /[SW]/i.test(cleaned) ? -Math.abs(num) : num;
    };
    const lat = parseCoord(p?.latitude ?? p?.lat ?? p?.gps_lat);
    const lng = parseCoord(p?.longitude ?? p?.lng ?? p?.lon ?? p?.gps_lng);
    if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return null;
    }
    return { lat, lng, key: `${lat.toFixed(6)},${lng.toFixed(6)}` };
  };

  const cleanGenericAddressText = (val: any) =>
    String(val || '')
      .replace(/,\s*Greater Kolkata\b/gi, '')
      .replace(/^Greater Kolkata,\s*/gi, '')
      .replace(/^Greater Kolkata$/gi, '')
      .trim();

  const needsGoogleGeoRefresh = (p: any, coordKey: string): boolean => {
    if (resolvedGeoMap[coordKey]) return false;
    const full = cleanGenericAddressText(p?.full_address || p?.address || p?.location_address);
    const low = full.toLowerCase();
    if (!full || ['n/a', 'na', 'kolkata', 'locality hub'].includes(low)) return true;
    // Refresh legacy Nominatim C.D. block strings (e.g., "Barrackpur - II", "Barasat - I") to Google street addresses
    if (/\b(barrackpur|barasat)\s*-\s*[ivx0-9]+\b/i.test(full)) return true;
    return false;
  };

  useEffect(() => {
    if (activeMatchingSubTab !== 'ai_matching_engine' || !Array.isArray(properties) || properties.length === 0) return;

    const activeReq = (matchingRequestsQueue || []).find(
      (r: any) => r && (r.requestId === selectedMatchingId || r.matchingId === selectedMatchingId || r.id === selectedMatchingId)
    );

    let targetProps: any[] = properties;
    if (activeReq && typeof calculatePropertyMatchScore === 'function') {
      const scored = properties
        .map((p: any) => ({ p, score: calculatePropertyMatchScore(p, activeReq)?.total ?? 0 }))
        .filter((x: any) => x.score >= 80)
        .sort((a: any, b: any) => b.score - a.score)
        .map((x: any) => x.p);
      if (scored.length > 0) {
        targetProps = scored;
      }
    } else {
      const prefAreaLow = String(activeReq?.preferredArea || activeReq?.locality || '').toLowerCase().trim();
      const prefTokens = prefAreaLow.split(/[\s,]+/).filter((t: string) => t.length >= 3);
      if (prefTokens.length > 0) {
        targetProps = [...properties].sort((a: any, b: any) => {
          const aText = `${a?.locality || ''} ${a?.full_address || ''} ${a?.address || ''}`.toLowerCase();
          const bText = `${b?.locality || ''} ${b?.full_address || ''} ${b?.address || ''}`.toLowerCase();
          const aHit = prefTokens.some((t: string) => aText.includes(t)) ? 1 : 0;
          const bHit = prefTokens.some((t: string) => bText.includes(t)) ? 1 : 0;
          return bHit - aHit;
        });
      }
    }

    const toResolve: Array<{ key: string; lat: number; lng: number }> = [];
    const seen = new Set<string>();

    for (const p of targetProps) {
      if (!p) continue;
      const info = getPropCoordInfo(p);
      if (!info || seen.has(info.key) || pendingGeoKeysRef.current.has(info.key)) continue;
      if (!needsGoogleGeoRefresh(p, info.key)) continue;
      seen.add(info.key);
      toResolve.push(info);
    }

    if (toResolve.length === 0) return;

    let cancelled = false;
    toResolve.forEach(item => pendingGeoKeysRef.current.add(item.key));

    (async () => {
      let pendingUpdates: Record<string, { locality: string; fullAddress: string }> = {};
      const flushUpdates = () => {
        if (cancelled || Object.keys(pendingUpdates).length === 0) return;
        const batchToApply = pendingUpdates;
        pendingUpdates = {};
        setResolvedGeoMap(prev => {
          const next = { ...prev, ...batchToApply };
          try {
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(GEO_CACHE_STORAGE_KEY, JSON.stringify(next));
            }
          } catch {}
          return next;
        });
        try {
          const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
          const apiBase = isLocal ? `http://${window.location.hostname}:5000` : '';
          const entries = Object.entries(batchToApply).map(([key, v]) => ({
            key,
            locality: v.locality,
            full_address: v.fullAddress
          }));
          if (entries.length > 0) {
            fetch(`${apiBase}/api/v1/crm/cache-locations`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ entries })
            }).catch(() => {});
          }
        } catch {}
      };

      for (let i = 0; i < toResolve.length; i += 1) {
        if (cancelled) break;
        const item = toResolve[i];
        try {
          const rev = await reverseGeocodeCoords(item.lat, item.lng);
          if (rev.fullAddress && !/\b(barrackpur|barasat)\s*-\s*[ivx0-9]+\b/i.test(rev.fullAddress)) {
            pendingUpdates[item.key] = {
              locality: cleanGenericAddressText(rev.locality || rev.fullAddress),
              fullAddress: cleanGenericAddressText(rev.fullAddress)
            };
          }
        } catch {}
        if (Object.keys(pendingUpdates).length >= 3) {
          flushUpdates();
        }
        if (i + 1 < toResolve.length && !cancelled) {
          await new Promise(r => setTimeout(r, 250));
        }
      }

      flushUpdates();
      toResolve.forEach(item => pendingGeoKeysRef.current.delete(item.key));
    })();

    return () => { cancelled = true; };
  }, [activeMatchingSubTab, properties, selectedMatchingId]);

  const getProperPropertyLocality = (p: any) => {
    const info = getPropCoordInfo(p);
    if (info && resolvedGeoMap[info.key]?.locality) {
      return resolvedGeoMap[info.key].locality;
    }
    const loc = cleanGenericAddressText(p?.locality || p?.location);
    if (loc && !['n/a', 'na', 'kolkata', 'locality hub'].includes(loc.toLowerCase())) return loc;
    const full = cleanGenericAddressText(p?.full_address || p?.address || p?.location_address);
    if (full) return full.split(',')[0]?.trim() || full;
    return 'Address Unavailable';
  };

  const getProperPropertyFullAddress = (p: any) => {
    const info = getPropCoordInfo(p);
    if (info && resolvedGeoMap[info.key]?.fullAddress) {
      return resolvedGeoMap[info.key].fullAddress;
    }
    const full = cleanGenericAddressText(p?.full_address || p?.address || p?.location_address);
    if (full && !['n/a', 'na', 'kolkata', 'locality hub'].includes(full.toLowerCase())) return full;
    return getProperPropertyLocality(p);
  };

  // PROPERTY SOURCING REQUEST MODAL STATES & MULTI-SELECT OPTIONS
  const [sourcingModalRequest, setSourcingModalRequest] = useState<any | null>(null);
  const [selectedSourcingReasons, setSelectedSourcingReasons] = useState<string[]>([]);
  const [sourcingReasonInput, setSourcingReasonInput] = useState<string>('');
  const [sourcingError, setSourcingError] = useState<string>('');
  const sourcingTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (sourcingTextareaRef.current && sourcingTextareaRef.current.value !== sourcingReasonInput) {
      sourcingTextareaRef.current.value = sourcingReasonInput;
    }
  }, [sourcingReasonInput, sourcingModalRequest]);

  const SOURCING_REASON_OPTIONS = [
    '🚫 No properties matching requirement in current inventory',
    '❌ Current matched properties not suitable for customer',
    '📍 Specific off-market location or project requested',
    '💰 Budget or BHK criteria mismatch in available stock',
    '📐 Super Built-up Area or Floor preference unavailable in inventory',
    '🚗 Parking or specific amenity requirements unavailable in stock'
  ];

  const toggleSourcingReason = (chip: string) => {
    let nextSelected: string[];
    if (selectedSourcingReasons.includes(chip)) {
      nextSelected = selectedSourcingReasons.filter(r => r !== chip);
    } else {
      nextSelected = [...selectedSourcingReasons, chip];
    }
    setSelectedSourcingReasons(nextSelected);

    // Synchronize to textarea
    const combined = nextSelected.join('\n');
    setSourcingReasonInput(combined);
    if (nextSelected.length > 0 || combined.trim()) {
      setSourcingError('');
    }
  };

  const selectAllSourcingReasons = () => {
    setSelectedSourcingReasons(SOURCING_REASON_OPTIONS);
    setSourcingReasonInput(SOURCING_REASON_OPTIONS.join('\n'));
    setSourcingError('');
  };

  const clearAllSourcingReasons = () => {
    setSelectedSourcingReasons([]);
    setSourcingReasonInput('');
  };

  // RESPONSIVE VIEW MODE TOGGLES (DEFAULT TO CARDS ON MOBILE & TABLET FOR 100% VISIBILITY)
  const [vaultViewMode, setVaultViewMode] = useState<'cards' | 'table'>(windowWidth <= 1024 ? 'cards' : 'table');
  const [matchedPropViewMode, setMatchedPropViewMode] = useState<'cards' | 'table'>(windowWidth <= 1024 ? 'cards' : 'table');
  const [matchedPropPageSize, setMatchedPropPageSize] = useState<number>(20);
  const [matchedPropCurrentPage, setMatchedPropCurrentPage] = useState<number>(1);
  const [isMismatchPanelClosed, setIsMismatchPanelClosed] = useState<boolean>(true);
  const [lastQuickSelectedCode, setLastQuickSelectedCode] = useState<string>('');
  const [isQuickDropdownOpen, setIsQuickDropdownOpen] = useState<boolean>(false);
  const [quickDropdownSearch, setQuickDropdownSearch] = useState<string>('');
  const quickDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsMismatchPanelClosed(true);
    setLastQuickSelectedCode('');
    setIsQuickDropdownOpen(false);
    setQuickDropdownSearch('');
    setMatchedPropCurrentPage(1);
  }, [selectedMatchingId]);

  useEffect(() => {
    if (!isQuickDropdownOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (quickDropdownRef.current && !quickDropdownRef.current.contains(e.target as Node)) {
        setIsQuickDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsQuickDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isQuickDropdownOpen]);

  useEffect(() => {
    setIsMismatchPanelClosed(propertySearchQuery.trim().length === 0);
    setMatchedPropCurrentPage(1);
  }, [propertySearchQuery]);

  // HANDLE CONFIRM MOVE TO PROPERTY SOURCING REQUEST DESK
  const handleConfirmMoveToSourcing = () => {
    if (!sourcingModalRequest) return;

    const currentText = sourcingTextareaRef.current ? sourcingTextareaRef.current.value : sourcingReasonInput;
    const finalReason = currentText.trim() || selectedSourcingReasons.join('\n');
    if (!finalReason) {
      setSourcingError('⚠️ Reason Required! Please select at least one option or enter why you are sending this customer into Property Sourcing Request.');
      return;
    }

    const existingSrcNums = (sourcingRequests || [])
      .map((r: any) => {
        const m = String(r?.id || r?.sourcing_id || '').match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n: number) => !isNaN(n) && n > 0);
    const nextCount = Math.max(105, (existingSrcNums.length > 0 ? Math.max(...existingSrcNums) : 105) + 1);
    const newSourcingId = `SRM-SRC-2026-${String(nextCount).padStart(6, '0')}`;
    const cust = customers.find(c => c.customer_number === sourcingModalRequest.customerNumber || c.name === sourcingModalRequest.customerName) || {};

    const newSourcingObj = {
      id: newSourcingId,
      sourcing_id: newSourcingId,
      created_at: new Date().toISOString(),
      customer_name: sourcingModalRequest.customerName || cust.name || 'Customer',
      customer_number: sourcingModalRequest.customerNumber || cust.customer_number || cust.id || '',
      mobile: sourcingModalRequest.mobile || cust.mobile || '',
      email: cust.email || sourcingModalRequest.email || '',
      customer_id: sourcingModalRequest.customerNumber || cust.customer_number || cust.id || '',
      lead_id: sourcingModalRequest.leadId || cust.lead_number || cust.id || '',
      matching_id: sourcingModalRequest.requestId,
      preferred_locality: sourcingModalRequest.preferredArea || cust.preferredArea || cust.preferred_locality || 'Madhamgram',
      secondary_areas: sourcingModalRequest.secondary_areas || cust.secondary_areas || cust.secondary_locality || 'Barasat, New Town, Hitec City',
      property_type: sourcingModalRequest.propertyCategory || cust.property_type || 'Flat / Apartment',
      configuration: sourcingModalRequest.configuration || cust.configuration || '2BHK',
      budget_min: sourcingModalRequest.budget_min || cust.budget_min || '₹50 Lakhs',
      budget_max: sourcingModalRequest.budget_max || cust.budget_max || '₹1.00 Crore',
      possession_status: sourcingModalRequest.possessionCondition || cust.possession_status || 'Ready to Move',
      facing: sourcingModalRequest.facing || cust.facing || 'East Facing',
      priority: cust.priority || 'HOT',
      assigned_executive: sourcingModalRequest.assignedExecutive || cust.assigned_employee_name || 'Punita Roy (Sales Exec)',
      status: 'PENDING_SOURCING',
      notes: finalReason,
      sourcing_reason: finalReason,
      lead_details: {
        customer_name: sourcingModalRequest.customerName || cust.name || 'Customer',
        mobile: sourcingModalRequest.mobile || cust.mobile || '',
        alternate_mobile: cust.alternate_mobile || '',
        email: cust.email || '',
        customer_number: sourcingModalRequest.customerNumber || cust.customer_number || cust.id || '',
        lead_number: sourcingModalRequest.leadId || cust.lead_number || cust.id || '',
        sourcing_id: newSourcingId,
        matching_id: sourcingModalRequest.requestId,
        lead_source: cust.lead_source || 'Meta Ads / Direct Intake',
        investment_purpose: cust.investment_purpose || 'Self Use / End User',
        property_type: sourcingModalRequest.propertyCategory || cust.property_type || 'Flat / Apartment',
        configuration: sourcingModalRequest.configuration || cust.configuration || '2BHK',
        preferred_locality: sourcingModalRequest.preferredArea || cust.preferredArea || cust.preferred_locality || 'Madhamgram',
        secondary_areas: sourcingModalRequest.secondary_areas || cust.secondary_areas || cust.secondary_locality || 'Barasat, New Town, Hitec City',
        budget_min: sourcingModalRequest.budget_min || cust.budget_min || '₹50 Lakhs',
        budget_max: sourcingModalRequest.budget_max || cust.budget_max || '₹1.00 Crore',
        budget_range: `${sourcingModalRequest.budget_min || '₹50 Lakhs'} - ${sourcingModalRequest.budget_max || '₹1.00 Crore'}`,
        possession_status: sourcingModalRequest.possessionCondition || cust.possession_status || 'Ready to Move',
        facing: sourcingModalRequest.facing || cust.facing || 'North Facing',
        floor_pref: cust.floor_pref || '',
        carpet_area_min: cust.carpet_area_min || '800 Sq.Ft.',
        carpet_area_max: cust.carpet_area_max || '1400 Sq.Ft.',
        parking: cust.parking || 'Covered Slot + EV Charger',
        amenities: cust.amenities || 'Gym, Swimming Pool, Clubhouse, Power Backup, Security',
        loan_required: cust.loan_required || 'Yes',
        loan_amount: cust.loan_amount || '₹40 Lakhs',
        loan_status: cust.loan_status || 'Pre-Approved',
        sourcing_reason: finalReason,
        created_at: new Date().toISOString()
      }
    };

    let nextSourcingList: any[] = [newSourcingObj, ...(sourcingRequests || [])];
    if (setSourcingRequests) {
      const existingList = sourcingRequests || [];
      const targetCustNo = (newSourcingObj.customer_number || newSourcingObj.customer_id || '').toString().trim().toLowerCase();
      const targetMob = (newSourcingObj.mobile || '').toString().replace(/\D/g, '').slice(-10);
      const targetName = (newSourcingObj.customer_name || '').toString().trim().toLowerCase();

      const existingIdx = existingList.findIndex((r: any) => {
        const rCustNo = (r.customer_number || r.customer_id || r.customerNumber || '').toString().trim().toLowerCase();
        const rMob = (r.mobile || '').toString().replace(/\D/g, '').slice(-10);
        const rName = (r.customer_name || r.customerName || '').toString().trim().toLowerCase();

        if (targetCustNo && rCustNo && targetCustNo === rCustNo) return true;
        if (targetMob && rMob && targetMob.length >= 7 && targetMob === rMob) return true;
        if (targetName && rName && targetName.length > 2 && targetName === rName) return true;
        return false;
      });

      if (existingIdx !== -1) {
        const existingItem = existingList[existingIdx];
        const updatedItem = {
          ...existingItem,
          matching_id: sourcingModalRequest.requestId || existingItem.matching_id,
          notes: finalReason,
          sourcing_reason: finalReason,
          status: 'PENDING_SOURCING',
          updated_at: new Date().toISOString(),
          lead_details: {
            ...existingItem.lead_details,
            ...newSourcingObj.lead_details,
            sourcing_id: existingItem.id || existingItem.sourcing_id
          }
        };

        const remaining = existingList.filter((_, idx) => idx !== existingIdx).filter((r: any) => {
          const rCustNo = (r.customer_number || r.customer_id || r.customerNumber || '').toString().trim().toLowerCase();
          const rMob = (r.mobile || '').toString().replace(/\D/g, '').slice(-10);
          if (targetCustNo && rCustNo && targetCustNo === rCustNo) return false;
          if (targetMob && rMob && targetMob.length >= 7 && targetMob === rMob) return false;
          return true;
        });

        nextSourcingList = [updatedItem, ...remaining];
      } else {
        nextSourcingList = [newSourcingObj, ...existingList];
      }
      setSourcingRequests(nextSourcingList);
    }

    // AUTOMATICALLY REMOVE FROM MATCHING MANAGEMENT QUEUE UPON TRANSFER
    const targetReqId = (sourcingModalRequest.requestId || sourcingModalRequest.id || '').toString().trim();
    const targetCustNum = (sourcingModalRequest.customerNumber || sourcingModalRequest.customerId || '').toString().trim();
    const targetCustName = (sourcingModalRequest.customerName || sourcingModalRequest.name || '').toString().trim();
    const targetMobile = (sourcingModalRequest.mobile || '').toString().replace(/\D/g, '').slice(-10);

    let nextMatchingList: any[] = matchingRequestsQueue || [];
    if (setMatchingRequestsQueue) {
      nextMatchingList = (matchingRequestsQueue || []).filter(r => {
        const rId = (r.requestId || r.id || '').toString().trim();
        const rCustNum = (r.customerNumber || r.customerId || '').toString().trim();
        const rName = (r.customerName || r.name || '').toString().trim();
        const rMob = (r.mobile || '').toString().replace(/\D/g, '').slice(-10);

        if (targetReqId && rId && rId.toLowerCase() === targetReqId.toLowerCase()) return false;
        if (targetCustNum && rCustNum && rCustNum.toLowerCase() === targetCustNum.toLowerCase()) return false;
        if (targetMobile && rMob && targetMobile.length >= 7 && rMob === targetMobile) return false;
        if (targetCustName && rName && rName.toLowerCase() === targetCustName.toLowerCase()) return false;
        return true;
      });
      setMatchingRequestsQueue(nextMatchingList);
    }

    const savedSourcingObj = nextSourcingList[0] || newSourcingObj;
    const handoffUrl = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? `http://${window.location.hostname}:5000/api/v1/crm/sourcing-handoff`
      : '/api/v1/crm/sourcing-handoff';
    fetch(handoffUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourcingRequest: savedSourcingObj,
        removeMatching: {
          requestId: targetReqId,
          customerNumber: targetCustNum,
          mobile: targetMobile
        }
      })
    }).then(r => {
      if (!r.ok && syncAllToMongoDB) {
        syncAllToMongoDB({
          sourcing_requests: nextSourcingList,
          ...(setMatchingRequestsQueue ? { matching_requests: nextMatchingList } : {})
        });
      }
    }).catch(() => {
      if (syncAllToMongoDB) {
        syncAllToMongoDB({
          sourcing_requests: nextSourcingList,
          ...(setMatchingRequestsQueue ? { matching_requests: nextMatchingList } : {})
        });
      }
    });

    if (selectedMatchingId === targetReqId && setSelectedMatchingId) {
      setSelectedMatchingId('');
    }

    setSourcingModalRequest(null);
    setSelectedSourcingReasons([]);
    setSourcingReasonInput('');
    setSourcingError('');
    alert(`🎉 SUCCESS! Customer ${newSourcingObj.customer_name} transferred to Property Sourcing Requests Desk.\n\n• Sourcing ID: ${newSourcingId}\n• Reason: "${finalReason}"\n\n(Customer request removed from Matching Management Vault)`);
    setActiveTab('property_sourcing_requests');
  };

  const handleDeleteMatchingRequest = (req: any) => {
    if (!req) return;
    const reqId = (req.requestId || req.id || '').toString().trim();
    const custNum = (req.customerNumber || req.customerId || '').toString().trim();
    const custName = (req.customerName || req.name || '').toString().trim();
    const mobile = (req.mobile || '').toString().replace(/\D/g, '');

    if (window.confirm(`Are you sure you want to remove matching request & customer "${custName || reqId}" from Matching Management? It will be moved to Recycle Bin.`)) {
      if (onRecycleItem) {
        onRecycleItem({
          id: reqId || `MAT-${Date.now()}`,
          title: `Matching Request - ${custName || 'Client'} (${reqId})`,
          category: 'Matching',
          originalLocation: 'Matching Management Vault',
          details: `Customer ID: ${custNum || 'N/A'}, Mobile: ${mobile || 'N/A'}`,
          originalData: req
        });
      }

      const nextMatches = (matchingRequestsQueue || []).filter(r => {
        const rId = (r.requestId || r.id || '').toString().trim();
        const rCustNum = (r.customerNumber || r.customerId || '').toString().trim();
        const rName = (r.customerName || r.name || '').toString().trim();
        const rMob = (r.mobile || '').toString().replace(/\D/g, '');

        if (reqId && rId && rId.toLowerCase() === reqId.toLowerCase()) return false;
        if (custNum && rCustNum && rCustNum.toLowerCase() === custNum.toLowerCase()) return false;
        if (mobile && rMob && mobile.length >= 7 && rMob === mobile) return false;
        if (custName && custName.toLowerCase() !== 'customer' && rName && rName.toLowerCase() === custName.toLowerCase()) return false;
        return true;
      });
      if (setMatchingRequestsQueue) {
        setMatchingRequestsQueue(nextMatches);
      }

      const nextCusts = (customers || []).filter(c => {
        const cNum = (c.customer_number || c.customerNumber || c.customerId || c.id || '').toString().trim();
        const cName = (c.name || c.full_name || '').toString().trim();
        const cMob = (c.mobile || c.phone || '').toString().replace(/\D/g, '');

        if (custNum && cNum && cNum.toLowerCase() === custNum.toLowerCase()) return false;
        if (mobile && cMob && mobile.length >= 7 && cMob === mobile) return false;
        if (custName && custName.toLowerCase() !== 'customer' && cName && cName.toLowerCase() === custName.toLowerCase()) return false;
        return true;
      });
      if (setCustomers) {
        setCustomers(nextCusts);
      }

      const nextLeads = (leadsList || []).filter(l => {
        const lNum = (l.customer_number || l.lead_number || l.id || '').toString().trim();
        const lName = (l.customer_name || l.name || '').toString().trim();
        const lMob = (l.mobile || '').toString().replace(/\D/g, '');

        if (custNum && lNum && lNum.toLowerCase() === custNum.toLowerCase()) return false;
        if (mobile && lMob && mobile.length >= 7 && lMob === mobile) return false;
        if (custName && custName.toLowerCase() !== 'customer' && lName && lName.toLowerCase() === custName.toLowerCase()) return false;
        return true;
      });
      if (setLeadsList) {
        setLeadsList(nextLeads);
      }

      if (syncAllToMongoDB) {
        syncAllToMongoDB({
          matching_requests: nextMatches,
          customers: nextCusts,
          leads: nextLeads
        });
      }

      if (selectedMatchingId === reqId || (custNum && selectedMatchingId === custNum)) {
        setSelectedMatchingId('');
      }

      alert(`🗑️ Matching Request & Customer ${custName || reqId} moved to Recycle Bin!`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: windowWidth <= 640 ? '16px' : '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: windowWidth <= 640 ? '12px' : '16px', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '20px' }}>
        <div style={{ flex: 1, minWidth: windowWidth <= 480 ? '100%' : '260px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h2 style={{ fontSize: windowWidth <= 480 ? '1.05rem' : windowWidth <= 768 ? '1.25rem' : '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>SMART AI PROPERTY MATCHING & INVENTORY ENGINE</h2>
          </div>
          <p style={{ fontSize: windowWidth <= 640 ? '0.74rem' : '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px', marginBottom: 0 }}>
            9-Factor Multivariate Matching (Budget 20%, Location 20%, BHK 15%, Sq.Ft 10%, Possession & Facing 10%, Parking 10%, Floor 5%, Category 5%, Condition 5%) • Inventory Matrix • Portfolio Dispatcher
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto' }}>
          <button 
            onClick={() => {
              const confirmed = window.confirm(`⚡ Run live AI property match ranker for ${selectedCust.name}?\n\nClick OK to confirm, or Cancel / ESC to abort.`);
              if (!confirmed) return;
              alert(`⚡ Recalculated live AI property match ranker for ${selectedCust.name}!`);
            }} 
            style={{ width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: 'center', background: '#22c55e', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Zap size={15} /> ⚡ Run Real-Time AI Matcher
          </button>
        </div>
      </div>

      {/* 3 SUB-TABS NAVIGATION FOR MATCHING MANAGEMENT (HORIZONTALLY SCROLLABLE ON MOBILE & TABLET) */}
      <div style={{ 
        display: 'flex', 
        gap: '8px', 
        borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', 
        paddingBottom: '12px', 
        overflowX: 'auto', 
        flexWrap: 'nowrap', 
        WebkitOverflowScrolling: 'touch', 
        scrollbarWidth: 'thin',
        msOverflowStyle: 'none'
      }}>
        <button onClick={() => setActiveMatchingSubTab('ai_matching_engine')} style={{ flexShrink: 0, whiteSpace: 'nowrap', padding: windowWidth <= 640 ? '8px 12px' : '8px 16px', borderRadius: '8px', fontSize: windowWidth <= 640 ? '0.78rem' : '0.85rem', fontWeight: '800', cursor: 'pointer', background: activeMatchingSubTab === 'ai_matching_engine' ? '#0284c7' : '#1e293b', color: activeMatchingSubTab === 'ai_matching_engine' ? '#ffffff' : '#94a3b8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
          🤖 Smart AI Property Matcher
        </button>
        <button onClick={() => setActiveMatchingSubTab('req_inventory_matrix')} style={{ flexShrink: 0, whiteSpace: 'nowrap', padding: windowWidth <= 640 ? '8px 12px' : '8px 16px', borderRadius: '8px', fontSize: windowWidth <= 640 ? '0.78rem' : '0.85rem', fontWeight: '800', cursor: 'pointer', background: activeMatchingSubTab === 'req_inventory_matrix' ? '#0284c7' : '#1e293b', color: activeMatchingSubTab === 'req_inventory_matrix' ? '#ffffff' : '#94a3b8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
          📋 Requirement vs Inventory Matrix
        </button>
        <button onClick={() => setActiveMatchingSubTab('portfolio_dispatcher')} style={{ flexShrink: 0, whiteSpace: 'nowrap', padding: windowWidth <= 640 ? '8px 12px' : '8px 16px', borderRadius: '8px', fontSize: windowWidth <= 640 ? '0.78rem' : '0.85rem', fontWeight: '800', cursor: 'pointer', background: activeMatchingSubTab === 'portfolio_dispatcher' ? '#0284c7' : '#1e293b', color: activeMatchingSubTab === 'portfolio_dispatcher' ? '#ffffff' : '#94a3b8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
          📤 Match Portfolio Dispatcher
        </button>
      </div>

      {/* SUB-TAB 1: AI MATCHING ENGINE (MATCHING ID CENTERED WORKSPACE) */}
      {activeMatchingSubTab === 'ai_matching_engine' && (() => {
        const allMatchingRequests = (() => {
          const list: any[] = [];
          const seenCustNums = new Set<string>();
          const seenMobiles = new Set<string>();

          // RECYCLE EXCLUSION SETS (Remove any matching request, customer, or lead currently in the Recycle Bin)
          const recycledReqIds = new Set<string>();
          const recycledCustNums = new Set<string>();
          const recycledMobiles = new Set<string>();
          const recycledNames = new Set<string>();

          (recycledItems || []).forEach((r: any) => {
            if (!r) return;
            const rId = (r.id || '').toString().trim().toLowerCase();
            if (rId) recycledReqIds.add(rId);

            const orig = r.originalData || {};
            const origReqId = (orig.requestId || orig.matchingId || orig.id || '').toString().trim().toLowerCase();
            if (origReqId) recycledReqIds.add(origReqId);

            const cNum = (orig.customerNumber || orig.customer_number || orig.customerId || orig.customer_id || '').toString().trim().toLowerCase();
            if (cNum) recycledCustNums.add(cNum);

            const cMob = (orig.mobile || orig.phone || '').toString().replace(/\D/g, '');
            if (cMob && cMob.length >= 7) recycledMobiles.add(cMob);

            const cName = (orig.customerName || orig.customer_name || orig.name || orig.full_name || '').toString().trim().toLowerCase();
            if (cName && cName.length > 2) recycledNames.add(cName);
          });

          const activeCustNums = new Set<string>();
          (customers || []).forEach((c: any) => {
            if (!c) return;
            const cn = (c.customer_number || c.customerNumber || c.customerId || c.id || '').toString().trim().toLowerCase();
            if (cn) activeCustNums.add(cn);
          });

          const isRecycled = (reqId?: string, custNum?: string, custName?: string, mob?: string) => {
            const rId = (reqId || '').toString().trim().toLowerCase();
            const cNum = (custNum || '').toString().trim().toLowerCase();
            const cName = (custName || '').toString().trim().toLowerCase();
            const cMob = (mob || '').toString().replace(/\D/g, '');

            if (rId && recycledReqIds.has(rId)) return true;

            const isCurrentlyActive = cNum && activeCustNums.has(cNum);
            if (cNum && recycledCustNums.has(cNum) && !isCurrentlyActive) return true;

            if (!isCurrentlyActive) {
              if (cMob && cMob.length >= 7 && recycledMobiles.has(cMob)) return true;
              if (cName && cName.length > 2 && recycledNames.has(cName)) return true;
            }
            return false;
          };

          // SOURCING EXCLUSION SETS (Remove any customer/request shifted to Property Sourcing Requests)
          const sourcedMatchingIds = new Set<string>();
          const sourcedCustNums = new Set<string>();
          const sourcedMobiles = new Set<string>();
          const sourcedNames = new Set<string>();

          const activeSourcingQueue = sourcingRequests || [];

          activeSourcingQueue.forEach((s: any) => {
            if (s.matching_id) sourcedMatchingIds.add(s.matching_id.toString().trim().toLowerCase());
            if (s.matchingId) sourcedMatchingIds.add(s.matchingId.toString().trim().toLowerCase());
            if (s.lead_details?.matching_id) sourcedMatchingIds.add(s.lead_details.matching_id.toString().trim().toLowerCase());
            if (s.id) sourcedMatchingIds.add(s.id.toString().trim().toLowerCase());
            if (s.sourcing_id) sourcedMatchingIds.add(s.sourcing_id.toString().trim().toLowerCase());
            
            if (s.customer_number) sourcedCustNums.add(s.customer_number.toString().trim().toLowerCase());
            if (s.customer_id) sourcedCustNums.add(s.customer_id.toString().trim().toLowerCase());
            if (s.customerNumber) sourcedCustNums.add(s.customerNumber.toString().trim().toLowerCase());

            if (s.mobile) {
              const cleanM = s.mobile.toString().replace(/\D/g, '').slice(-10);
              if (cleanM && cleanM.length >= 7) sourcedMobiles.add(cleanM);
            }
            if (s.customer_name) sourcedNames.add(s.customer_name.toString().trim().toLowerCase());
            if (s.customerName) sourcedNames.add(s.customerName.toString().trim().toLowerCase());
          });

          const isShiftedToSourcing = (reqId?: string, custNum?: string, custName?: string, mob?: string) => {
            const rId = (reqId || '').toString().trim().toLowerCase();
            const cNum = (custNum || '').toString().trim().toLowerCase();
            const cName = (custName || '').toString().trim().toLowerCase();
            const cMob = (mob || '').toString().replace(/\D/g, '').slice(-10);

            if (rId && sourcedMatchingIds.has(rId)) return true;
            if (cNum && sourcedCustNums.has(cNum)) return true;
            if (cMob && cMob.length >= 7 && sourcedMobiles.has(cMob)) return true;
            if (cName && cName.length > 2 && sourcedNames.has(cName)) return true;
            return false;
          };

          const findActiveVisitForCust = (custNum?: string, custName?: string, mob?: string) => {
            const cNum = (custNum || '').toString().trim().toLowerCase();
            const cName = (custName || '').toString().trim().toLowerCase();
            const cMob = (mob || '').toString().replace(/\D/g, '');

            const v = (scheduledVisits || []).find((sv: any) => {
              if (sv.status === 'CANCELLED' || sv.status === 'DELETED') return false;
              const svNum = (sv.customerNumber || sv.customerId || '').toString().trim().toLowerCase();
              const svName = (sv.customerName || sv.name || '').toString().trim().toLowerCase();
              const svMob = (sv.mobile || '').toString().replace(/\D/g, '');
              if (cNum && svNum && cNum === svNum) return true;
              if (cMob && svMob && cMob.length >= 7 && cMob === svMob) return true;
              if (cName && svName && cName.length > 2 && cName === svName) return true;
              return false;
            });
            return v || null;
          };

          const findActualCostSheet = (reqId?: string, custNum?: string, custName?: string, mob?: string) => {
            return (individualCostSheets || []).find((cs: any) => {
              if (cs.status === 'SHIFTED_TO_MATCHING' || cs.status === 'CANCELLED') return false;

              const csCustId = (cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerId || cs.customerSnapshot?.customerNumber || '').toString().trim().toLowerCase();
              const csMatchId = (cs.matchingRequestId || cs.matchId || cs.requestId || cs.parentMatchingId || cs.matchSnapshot?.matchId || '').toString().trim().toLowerCase();
              const csName = (cs.customerName || cs.name || cs.customerSnapshot?.customerName || '').toString().toLowerCase().trim();
              const csMob = (cs.mobile || cs.customerMobile || cs.customerSnapshot?.mobile || cs.customerSnapshot?.alternateMobile || '').toString().replace(/\D/g, '');

              const targetReqId = (reqId || '').toString().trim().toLowerCase();
              const targetCustNum = (custNum || '').toString().trim().toLowerCase();
              const targetName = (custName || '').toString().toLowerCase().trim();
              const targetMob = (mob || '').toString().replace(/\D/g, '');

              if (targetReqId && csMatchId && targetReqId === csMatchId) return true;
              if (targetCustNum && csCustId && targetCustNum === csCustId) return true;
              if (targetMob && csMob && targetMob.length >= 10 && targetMob === csMob) return true;
              if (targetName && csName && targetName.length > 2 && targetName === csName) return true;
              return false;
            });
          };

          matchingRequestsQueue.forEach(r => {
            if (isShiftedToSourcing(r.requestId || r.id, r.customerNumber || r.customerId, r.customerName || r.name, r.mobile)) return;
            if (isRecycled(r.requestId || r.id, r.customerNumber || r.customerId, r.customerName || r.name, r.mobile)) return;

            const custNum = (r.customerNumber || '').toLowerCase().trim();
            const mob = (r.mobile || '').replace(/\D/g, '');
            if (custNum) seenCustNums.add(custNum);
            if (mob) seenMobiles.add(mob);

            const isShiftedToMatch = r.status === 'PENDING' && (r.handoffNote || (r.notes && r.notes.includes('Shifted')));
            const activeVisit = isShiftedToMatch ? null : findActiveVisitForCust(r.customerNumber || r.customerId, r.customerName || r.name, r.mobile);
            const actualCostSheet = isShiftedToMatch ? null : (findActualCostSheet(r.requestId || r.id, r.customerNumber || r.customerId, r.customerName || r.name, r.mobile) || (r.costSheetId ? { costSheetId: r.costSheetId } : null));
            const isCreated = !!actualCostSheet || !!activeVisit;
            const effectiveCsId = isShiftedToMatch ? undefined : (actualCostSheet?.costSheetId || actualCostSheet?.id || activeVisit?.costSheetId || r.costSheetId || undefined);

            const cleanReqId = (r.requirementId && r.requirementId !== 'SRM-REQ-2026-000094' && !r.requirementId.endsWith('000094'))
              ? r.requirementId
              : (r.requestId ? r.requestId.replace('SRM-MAT-', 'SRM-REQ-') : 'SRM-REQ-2026-000001');

            const cleanLeadId = (r.leadId && !r.leadId.includes('000184'))
              ? r.leadId
              : (r.requestId ? r.requestId.replace('SRM-MAT-', 'SRM-LEAD-') : 'SRM-LEAD-2026-000001');

            list.push({
              ...r,
              requirementId: cleanReqId,
              leadId: cleanLeadId,
              status: isShiftedToMatch ? 'PENDING' : (activeVisit ? 'CONVERTED_TO_VISIT' : (isCreated ? 'COST_SHEET_CREATED' : (r.status || 'PENDING'))),
              costSheetId: effectiveCsId
            });
          });

          (customers || []).forEach((c, idx) => {
            if (c.source && (c.source.includes('Website') || c.source.includes('Web'))) return;
            const custNum = (c.customer_number || c.customer_id || c.id || '').toString().trim();
            const custMob = (c.mobile || c.phone || '').toString().trim();
            const cleanMob = custMob.replace(/\D/g, '');
            const numKey = custNum.toLowerCase().trim();
            const custName = c.name || c.full_name || '';

            const matchCus = (custNum || '').match(/SRM-CUS-(?:20\d{2}-)?(\d+)/i) || (custNum || '').match(/\d+$/);
            const numDigits = matchCus ? String(matchCus[1] || matchCus[0]).padStart(6, '0') : String(idx + 1).padStart(6, '0');
            const reqId = c.matchingId || c.matchId || c.requestId || `SRM-MAT-2026-${numDigits}`;

            if (isShiftedToSourcing(reqId, custNum, custName, custMob)) return;
            if (isRecycled(reqId, custNum, custName, custMob)) return;

            if (!seenCustNums.has(numKey) && (!cleanMob || !seenMobiles.has(cleanMob))) {
              seenCustNums.add(numKey);
              if (cleanMob) seenMobiles.add(cleanMob);

              const activeVisit = findActiveVisitForCust(custNum, custName, custMob);
              const actualCostSheet = findActualCostSheet(reqId, custNum, custName, custMob);
              const isCreated = !!actualCostSheet || !!activeVisit;
              const effectiveCostSheetId = actualCostSheet?.costSheetId || activeVisit?.costSheetId || (activeVisit?.stops && activeVisit.stops[0]?.costSheetId);

              list.push({
                id: reqId,
                requestId: reqId,
                date: c.created_at ? formatDateDDMMYYYY(c.created_at, '04-09-2026') : '04-09-2026',
                customerName: c.name || c.full_name || 'Customer',
                customerNumber: custNum,
                leadId: c.lead_number || (c.leadId && !c.leadId.includes('000184') ? c.leadId : `SRM-LEAD-2026-${numDigits || '000001'}`),
                requirementId: c.requirement_id || c.requirementId || `SRM-REQ-2026-${numDigits || '000001'}`,
                mobile: custMob,
                email: c.email || `${(c.name || 'customer').toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
                purpose: c.investment_purpose || 'Self / End Use',
                propertyType: c.property_type || 'Flat / Apartment',
                configuration: c.configuration || '2BHK',
                budget: c.budget || '₹25,00,000 - ₹50,00,000',
                budget_min: c.budget_min || 2500000,
                budget_max: c.budget_max || 5000000,
                preferredArea: c.preferredArea || c.preferred_location || c.locality || 'Madhyamgram, Kolkata',
                secondaryAreas: c.secondary_areas || '',
                radiusKm: (c.radius_km !== undefined && c.radius_km !== null) ? c.radius_km : ((c.radiusKm !== undefined && c.radiusKm !== null) ? c.radiusKm : 2),
                possessionStatus: c.possession_status || 'Ready to Move',
                carpetArea: c.carpet_area_min && c.carpet_area_max ? `${c.carpet_area_min} – ${c.carpet_area_max} Sq.Ft.` : '650 – 1000 Sq.Ft.',
                facing: c.facing || 'East Facing',
                parking: c.parking || 'Covered Slot',
                amenities: c.amenities || '24/7 Power Backup, Security',
                completenessScore: c.score || c.quality_score || 90,
                priority: c.priority || 'HOT',
                leadScore: c.score || c.quality_score || 90,
                assignedExecutive: c.assigned_salesperson || 'Avishek Das (Super Admin)',
                status: activeVisit ? 'CONVERTED_TO_VISIT' : (isCreated ? 'COST_SHEET_CREATED' : 'PENDING'),
                costSheetId: effectiveCostSheetId || undefined,
                created_at: c.created_at || new Date().toISOString()
              });
            }
          });

          (individualCostSheets || []).forEach((cs, idx) => {
            if (!cs) return;
            if (cs.status === 'SHIFTED_TO_MATCHING') return;
            const snap = cs.customerSnapshot || {};
            const custName = cs.customerName || snap.customerName || cs.name || 'Customer';
            const custMob = cs.mobile || cs.customerMobile || snap.mobile || '';
            const cleanMob = custMob.replace(/\D/g, '');
            const custNum = cs.customerNumber || cs.customerId || snap.customerNumber || snap.customerId || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : `SRM-CUS-2026-000${180 + idx}`);
            const numKey = custNum.toLowerCase().trim();

            const matchCs = (custNum || '').match(/SRM-CUS-(?:20\d{2}-)?(\d+)/i) || (custNum || '').match(/\d+$/);
            const numDigits = matchCs ? String(matchCs[1] || matchCs[0]).padStart(6, '0') : String(500 + idx).padStart(6, '0');
            const reqId = cs.matchId || cs.matchingRequestId || cs.requestId || `SRM-MAT-2026-${numDigits}`;

            if (isShiftedToSourcing(reqId, custNum, custName, custMob)) return;
            if (isRecycled(reqId, custNum, custName, custMob)) return;

            if ((numKey && !seenCustNums.has(numKey)) || (cleanMob && !seenMobiles.has(cleanMob))) {
              if (numKey) seenCustNums.add(numKey);
              if (cleanMob) seenMobiles.add(cleanMob);

              const activeVisit = findActiveVisitForCust(custNum, custName, custMob);

              list.push({
                id: reqId,
                requestId: reqId,
                date: cs.createdAt || cs.created_at ? formatDateDDMMYYYY(cs.createdAt || cs.created_at, '29-09-2026') : '29-09-2026',
                customerName: custName,
                customerNumber: custNum,
                leadId: cs.leadId || `SRM-LEAD-2026-${numDigits || '000001'}`,
                requirementId: cs.requirementId || `SRM-REQ-2026-${numDigits || '000001'}`,
                mobile: custMob,
                email: cs.email || snap.email || `${custName.toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
                purpose: cs.investment_purpose || 'Self / End Use',
                propertyType: cs.propertyType || cs.propertySnapshot?.property_type || 'Flat / Apartment',
                configuration: cs.configuration || cs.propertySnapshot?.configuration || '2BHK',
                budget: cs.budget || (cs.propertySnapshot?.basePrice ? `₹${Number(cs.propertySnapshot.basePrice).toLocaleString('en-IN')}` : '₹35L - ₹50L'),
                budget_min: cs.budget_min || 3500000,
                budget_max: cs.budget_max || 5000000,
                preferredArea: cs.preferredArea || cs.propertySnapshot?.locality || 'Madhyamgram, Kolkata',
                secondaryAreas: cs.secondary_areas || '',
                radiusKm: 2,
                possessionStatus: 'Ready to Move',
                carpetArea: '650 – 1000 Sq.Ft.',
                facing: 'East Facing',
                parking: 'Covered Slot',
                amenities: '24/7 Power Backup, Security',
                completenessScore: 95,
                priority: cs.priority || 'HOT',
                leadScore: 95,
                assignedExecutive: cs.assignedExecutive || 'Subhankar Mandal',
                status: activeVisit || cs.status === 'CONVERTED_TO_VISIT' ? 'CONVERTED_TO_VISIT' : 'COST_SHEET_CREATED',
                costSheetId: cs.costSheetId || cs.id,
                created_at: cs.createdAt || cs.created_at || new Date().toISOString()
              });
            }
          });

          (scheduledVisits || []).forEach((v, idx) => {
            if (!v) return;
            const custName = v.customerName || v.customer_name || v.name || 'Customer';
            const custMob = v.mobile || v.phone || v.customerMobile || '';
            const cleanMob = custMob.replace(/\D/g, '');
            const custNum = v.customerNumber || v.customer_number || v.customerId || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : `SRM-CUS-2026-000${200 + idx}`);
            const numKey = custNum.toLowerCase().trim();

            const matchV = (custNum || '').match(/SRM-CUS-(?:20\d{2}-)?(\d+)/i) || (custNum || '').match(/\d+$/);
            const numDigits = matchV ? String(matchV[1] || matchV[0]).padStart(6, '0') : String(600 + idx).padStart(6, '0');
            const reqId = v.matchId || v.matchingId || `SRM-MAT-2026-${numDigits}`;

            if (isShiftedToSourcing(reqId, custNum, custName, custMob)) return;
            if (isRecycled(reqId, custNum, custName, custMob)) return;

            if ((numKey && !seenCustNums.has(numKey)) || (cleanMob && !seenMobiles.has(cleanMob))) {
              if (numKey) seenCustNums.add(numKey);
              if (cleanMob) seenMobiles.add(cleanMob);

              const actualCostSheet = findActualCostSheet(reqId, custNum, custName, custMob);

              list.push({
                id: reqId,
                requestId: reqId,
                date: v.visitDate || v.date ? formatDateDDMMYYYY(v.visitDate || v.date, '29-09-2026') : '29-09-2026',
                customerName: custName,
                customerNumber: custNum,
                leadId: v.leadId || `SRM-LEAD-2026-${numDigits || '000001'}`,
                requirementId: v.requirementId || `SRM-REQ-2026-${numDigits || '000001'}`,
                mobile: custMob,
                email: v.email || `${custName.toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
                purpose: 'Self / End Use',
                propertyType: 'Flat / Apartment',
                configuration: '2BHK',
                budget: v.budget || '₹35,00,000 - ₹50,00,000',
                budget_min: 3500000,
                budget_max: 5000000,
                preferredArea: v.locality || v.preferredArea || 'Madhyamgram, Kolkata',
                secondaryAreas: '',
                radiusKm: 2,
                possessionStatus: 'Ready to Move',
                carpetArea: '650 – 1000 Sq.Ft.',
                facing: 'East Facing',
                parking: 'Covered Slot',
                amenities: '24/7 Power Backup, Security',
                completenessScore: 90,
                priority: 'HOT',
                leadScore: 90,
                assignedExecutive: v.assignedExecutive || 'Subhankar Mandal',
                status: 'CONVERTED_TO_VISIT',
                costSheetId: v.costSheetId || actualCostSheet?.costSheetId || 'VISIT-ACTIVE',
                created_at: v.visitDate || v.date || new Date().toISOString()
              });
            }
          });

          return list;
        })();

        // Available live inventory for property matching (excludes BOOKED & SOLD)
        const availableInventory = (properties || []).filter(isLiveAvailableProperty);

        const buildCustomerMatchContext = (req: any, includeSelectedCust: boolean = false) => {
          const reqCleanMob = String(req?.mobile || '').replace(/\D/g, '');
          const linkedCust = (customers || []).find((c: any) =>
            (c.customer_number && (c.customer_number === req?.customerNumber || c.customer_number === req?.customerId)) ||
            (reqCleanMob && reqCleanMob.length >= 7 && c.mobile && String(c.mobile).replace(/\D/g, '') === reqCleanMob) ||
            (c.name && req?.customerName && c.name.toLowerCase() === String(req.customerName).toLowerCase())
          );
          const selCust = includeSelectedCust ? (selectedCust || {}) : {};
          return {
            ...(linkedCust || {}),
            ...selCust,
            ...(req || {}),
            id: req?.customerId || req?.customerNumber || linkedCust?.id,
            customer_number: req?.customerNumber || req?.customerId || selCust?.customer_number || linkedCust?.customer_number,
            name: req?.customerName || req?.name || selCust?.name || linkedCust?.name,
            budget: req?.budget || selCust?.budget || linkedCust?.budget,
            budget_min: req?.budget_min !== undefined && req?.budget_min !== '' ? req.budget_min : (selCust?.budget_min !== undefined ? selCust?.budget_min : linkedCust?.budget_min),
            budget_max: req?.budget_max !== undefined && req?.budget_max !== '' ? req.budget_max : (selCust?.budget_max !== undefined ? selCust?.budget_max : linkedCust?.budget_max),
            budget_unit: req?.budget_unit || selCust?.budget_unit || linkedCust?.budget_unit,
            budget_min_unit: req?.budget_min_unit || selCust?.budget_min_unit || linkedCust?.budget_min_unit,
            budget_max_unit: req?.budget_max_unit || selCust?.budget_max_unit || linkedCust?.budget_max_unit,
            budget_flexibility: req?.budget_flexibility || selCust?.budget_flexibility || linkedCust?.budget_flexibility,
            preferredArea: req?.preferredArea || selCust?.preferredArea || linkedCust?.preferredArea,
            secondary_areas: req?.secondary_areas || req?.secondaryAreas || selCust?.secondary_areas || linkedCust?.secondary_areas,
            secondaryAreas: req?.secondary_areas || req?.secondaryAreas || selCust?.secondary_areas || linkedCust?.secondary_areas,
            configuration: req?.configuration || selCust?.configuration || linkedCust?.configuration,
            bhk: req?.configuration || selCust?.configuration || linkedCust?.configuration,
            selected_property_types: req?.selected_property_types || selCust?.selected_property_types || linkedCust?.selected_property_types,
            property_type: req?.property_type || req?.propertyType || req?.propertyCategory || selCust?.property_type || linkedCust?.property_type,
            propertyType: req?.property_type || req?.propertyType || req?.propertyCategory || selCust?.property_type || linkedCust?.property_type,
            carpet_area_min: req?.carpet_area_min || req?.super_builtup_area_min || selCust?.carpet_area_min || linkedCust?.carpet_area_min,
            carpet_area_max: req?.carpet_area_max || req?.super_builtup_area_max || selCust?.carpet_area_max || linkedCust?.carpet_area_max,
            super_builtup_area_min: req?.super_builtup_area_min || req?.carpet_area_min || selCust?.super_builtup_area_min || linkedCust?.super_builtup_area_min,
            super_builtup_area_max: req?.super_builtup_area_max || req?.carpet_area_max || selCust?.super_builtup_area_max || linkedCust?.super_builtup_area_max,
            carpetArea: req?.carpetArea || selCust?.carpetArea || linkedCust?.carpetArea,
            parking: req?.parking || req?.parkingRequired || selCust?.parking || linkedCust?.parking,
            parking_type: req?.parking_type || req?.parking || selCust?.parking_type || linkedCust?.parking_type,
            avoided_floors: req?.avoided_floors || req?.non_preferred_floor || selCust?.avoided_floors || linkedCust?.avoided_floors,
            non_preferred_floor: req?.avoided_floors || req?.non_preferred_floor || selCust?.avoided_floors || linkedCust?.avoided_floors,
            preferred_floors: req?.preferred_floors || req?.floor_pref || selCust?.preferred_floors || linkedCust?.preferred_floors,
            floor_pref: req?.preferred_floors || req?.floor_pref || selCust?.preferred_floors || linkedCust?.preferred_floors,
            possessionStatus: req?.possessionStatus || req?.possession_status || selCust?.possession_status || linkedCust?.possession_status,
            possession_status: req?.possessionStatus || req?.possession_status || selCust?.possession_status || linkedCust?.possession_status,
            facing: req?.facing || selCust?.facing || linkedCust?.facing,
            property_condition: req?.property_condition || req?.condition || req?.furnishing || selCust?.property_condition || linkedCust?.property_condition,
            condition: req?.condition || req?.property_condition || selCust?.condition || linkedCust?.condition,
            furnishing: req?.furnishing || selCust?.furnishing || linkedCust?.furnishing,
            radiusKm: (req?.radiusKm !== undefined && req?.radiusKm !== null) ? req.radiusKm : ((req?.radius_km !== undefined && req?.radius_km !== null) ? req.radius_km : (linkedCust?.radius_km ?? 2))
          };
        };

        // Evaluate Dynamic Property Matching for Each Inbound Request against Inventory (module-level cache survives tab switches)
        const evalDataSig = `${availableInventory.length}|${(customers || []).length}|${activeIndividualCostSheets.length}|${(costSheetShares || []).length}|${(scheduledVisits || []).length}|${(leadsList || []).length}|${(matchingRequestsQueue || []).length}`;
        if (globalMatchEvalCache.sig !== evalDataSig) {
          globalMatchEvalCache.sig = evalDataSig;
          globalMatchEvalCache.map.clear();
        }
        const evaluateRequestMatches = (req: any) => {
          if (!availableInventory.length || typeof calculatePropertyMatchScore !== 'function') {
            return { isMatched: false, matchCount: 0, topScore: 0 };
          }
          // Skip heavy scoring for already-converted requests unless viewing ALL in vault
          const isConverted = Boolean(req?.costSheetId || req?.status === 'COST_SHEET_CREATED' || req?.status === 'CONVERTED_TO_VISIT');
          if (isConverted && matchingVaultFilter !== 'ALL') {
            return { isMatched: false, matchCount: 0, topScore: 0 };
          }
          const reqCacheKey = `${req?.requestId || req?.id || ''}|${req?.updatedAt || ''}|${req?.status || ''}|${req?.budget || ''}|${req?.budget_min || ''}|${req?.budget_max || ''}|${req?.preferredArea || ''}|${req?.configuration || ''}|${req?.radiusKm ?? req?.radius_km ?? ''}`;
          const cached = globalMatchEvalCache.map.get(reqCacheKey);
          if (cached) return cached;

          const custContext = buildCustomerMatchContext(req, false);
          const usedProps = getCustomerUsedPropertyCodes(
            req.customerNumber || req.customerId,
            req.customerName || req.name,
            req.mobile,
            activeIndividualCostSheets,
            costSheetShares,
            scheduledVisits
          );
          const usedCodesSet = new Set(usedProps.map(u => String(u.propertyCode || '').trim().toUpperCase()));

          let count = 0;
          let topScore = 0;
          for (const p of availableInventory) {
            try {
              const pCodeUpper = String(p.property_code || '').trim().toUpperCase();
              if (pCodeUpper && usedCodesSet.has(pCodeUpper)) continue;
              const res = calculatePropertyMatchScore(custContext, p);
              const isBhkOk = res && res.isBhkMatch !== false && (res.breakdown?.bhk ?? 15) > 0;
              const isBudOk = res && (res.breakdown?.bud ?? 0) > 0;
              const isLocRadiusOk = res && (res.breakdown?.loc ?? 0) > 0;
              if (res && typeof res.total === 'number' && res.total >= 80 && isBhkOk && isBudOk && isLocRadiusOk) {
                count++;
                if (res.total > topScore) topScore = res.total;
              }
            } catch (e) {}
          }
          const result = { isMatched: count > 0, matchCount: count, topScore };
          globalMatchEvalCache.map.set(reqCacheKey, result);
          return result;
        };

        const allMatchingRequestsEnriched = allMatchingRequests.map(req => {
          const matchInfo = evaluateRequestMatches(req);
          return {
            ...req,
            isMatched: matchInfo.isMatched,
            matchCount: matchInfo.matchCount,
            topScore: matchInfo.topScore
          };
        });

        // Active inbound requests in the vault awaiting conversion (no cost sheet, no visit)
        const activeInboundRequests = allMatchingRequestsEnriched.filter(r => 
          !r.costSheetId && r.status !== 'COST_SHEET_CREATED' && r.status !== 'CONVERTED_TO_VISIT'
        );

        // MATCHED: Requests that have qualifying property matches available in inventory
        const matchedRequests = activeInboundRequests.filter(r => r.isMatched || r.status === 'MATCHED');

        // PENDING: All active inbound matching requests awaiting cost sheet creation / visit conversion
        const pendingRequests = activeInboundRequests;

        const matchedReq = selectedMatchingId ? allMatchingRequestsEnriched.find(r => 
          (r.requestId && r.requestId.toLowerCase() === selectedMatchingId.toLowerCase()) || 
          (r.customerNumber && r.customerNumber.toLowerCase() === selectedMatchingId.toLowerCase())
        ) : null;
        const activeMatchingReq = matchedReq || null;

        // Helper to ignore external module queries (e.g. COST-SHEET-..., SRM-INV-...) in Matching Snapshot Vault
        const shouldIgnoreGlobalSearch = (q: string): boolean => {
          if (!q || !q.trim()) return false;
          const s = q.trim().toUpperCase();
          return (
            s.startsWith('COST-SHEET-') || 
            s.startsWith('SRM-CS-') || 
            s.startsWith('SRM-CSS-') || 
            s.startsWith('CS-') || 
            s.startsWith('SRM-INV-') || 
            s.startsWith('INV-') || 
            s.startsWith('SRM-AGR-') || 
            s.startsWith('AGR-') || 
            s.startsWith('SRM-PROP-') || 
            s.startsWith('PROP-') || 
            s.startsWith('SRM-VS-') || 
            s.startsWith('VIS-')
          );
        };

        // Filtered Vault for Cards and Table Views
        const allSearchMatchesCount = (searchQuery && searchQuery.trim() && !shouldIgnoreGlobalSearch(searchQuery))
          ? allMatchingRequestsEnriched.filter(req => matchesSearchQuery(req, searchQuery.trim())).length
          : 0;

        const filteredVault = allMatchingRequestsEnriched.filter(req => {
          if (matchingVaultFilter === 'PENDING_ONLY') {
            if (req.costSheetId || req.status === 'COST_SHEET_CREATED' || req.status === 'CONVERTED_TO_VISIT') return false;
          }

          if (matchingSearchQuery && matchingSearchQuery.trim()) {
            if (!matchesSearchQuery(req, matchingSearchQuery.trim())) return false;
          }

          if (searchQuery && searchQuery.trim() && !shouldIgnoreGlobalSearch(searchQuery)) {
            if (!matchesSearchQuery(req, searchQuery.trim())) return false;
          }

          return true;
        });

        return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* TOP MATCHING DASHBOARD KPI CARDS (SECTION 19) */}
          <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? 'repeat(2, 1fr)' : windowWidth <= 820 ? 'repeat(3, 1fr)' : windowWidth <= 1200 ? 'repeat(4, 1fr)' : 'repeat(7, 1fr)', gap: '10px' }}>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '10px 6px' : '12px 10px', borderRadius: '10px', textAlign: 'center', minWidth: 0 }}>
              <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', lineHeight: '1.2' }}>MATCHING REQUESTS</span>
              <h4 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: '#38bdf8', marginTop: '2px', margin: 0 }}>{allMatchingRequestsEnriched.length}</h4>
            </div>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '10px 6px' : '12px 10px', borderRadius: '10px', textAlign: 'center', minWidth: 0 }}>
              <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', lineHeight: '1.2' }}>PENDING</span>
              <h4 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: '#fbbf24', marginTop: '2px', margin: 0 }}>{pendingRequests.length}</h4>
            </div>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '10px 6px' : '12px 10px', borderRadius: '10px', textAlign: 'center', minWidth: 0 }}>
              <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', lineHeight: '1.2' }}>IN PROGRESS</span>
              <h4 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: '#38bdf8', marginTop: '2px', margin: 0 }}>{allMatchingRequestsEnriched.filter(r => r.status === 'IN_PROGRESS' || (selectedMatchingId && r.requestId === selectedMatchingId)).length}</h4>
            </div>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '10px 6px' : '12px 10px', borderRadius: '10px', textAlign: 'center', minWidth: 0 }}>
              <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', lineHeight: '1.2' }}>MATCHED</span>
              <h4 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: '#4ade80', marginTop: '2px', margin: 0 }}>{matchedRequests.length}</h4>
            </div>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '10px 6px' : '12px 10px', borderRadius: '10px', textAlign: 'center', minWidth: 0 }}>
              <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', lineHeight: '1.2' }}>SELECTED</span>
              <h4 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: '#4ade80', marginTop: '2px', margin: 0 }}>{allMatchingRequestsEnriched.filter(r => r.status === 'SELECTED' || r.selectedCount > 0).length}</h4>
            </div>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '10px 6px' : '12px 10px', borderRadius: '10px', textAlign: 'center', minWidth: 0 }}>
              <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', lineHeight: '1.2' }}>SHARED WITH CUS</span>
              <h4 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: '#38bdf8', marginTop: '2px', margin: 0 }}>{allMatchingRequestsEnriched.filter(r => r.costSheetId || r.status === 'COST_SHEET_CREATED').length || costSheetShares.length}</h4>
            </div>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '10px 6px' : '12px 10px', borderRadius: '10px', textAlign: 'center', minWidth: 0 }}>
              <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', lineHeight: '1.2' }}>SITE VISIT REQ</span>
              <h4 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: '#22c55e', marginTop: '2px', margin: 0 }}>{allMatchingRequestsEnriched.filter(r => r.status === 'CONVERTED_TO_VISIT').length || scheduledVisits.length}</h4>
            </div>
          </div>

          {/* INBOUND MATCHING REQUESTS SNAPSHOT VAULT (SECTION 20) */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: windowWidth <= 480 ? '0.92rem' : windowWidth <= 640 ? '1rem' : '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>📥 INBOUND MATCHING REQUESTS SNAPSHOT VAULT ({allMatchingRequestsEnriched.length})</h3>
                <span style={{ background: '#22c55e', color: '#ffffff', padding: '2px 8px', borderRadius: '12px', fontSize: '0.72rem', fontWeight: '900' }}>QUALIFIED HANDOFF ACTIVE</span>
              </div>

              {/* VIEW MODE TOGGLE & VAULT FILTER TOGGLE BUTTONS */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                {/* VIEW MODE TOGGLE (CARDS vs TABLE) */}
                <div style={{ display: 'flex', gap: '2px', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '20px', padding: '2px' }}>
                  <button
                    type="button"
                    onClick={() => setVaultViewMode('cards')}
                    style={{
                      background: vaultViewMode === 'cards' ? '#0284c7' : 'transparent',
                      color: vaultViewMode === 'cards' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                      border: 'none',
                      padding: '4px 10px',
                      borderRadius: '18px',
                      fontWeight: '800',
                      fontSize: '0.72rem',
                      cursor: 'pointer'
                    }}
                  >
                    📱 Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaultViewMode('table')}
                    style={{
                      background: vaultViewMode === 'table' ? '#0284c7' : 'transparent',
                      color: vaultViewMode === 'table' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                      border: 'none',
                      padding: '4px 10px',
                      borderRadius: '18px',
                      fontWeight: '800',
                      fontSize: '0.72rem',
                      cursor: 'pointer'
                    }}
                  >
                    📋 Table
                  </button>
                </div>

                <button 
                  type="button"
                  onClick={() => {
                    setMatchingVaultFilter('PENDING_ONLY');
                    if (searchQuery && shouldIgnoreGlobalSearch(searchQuery)) setSearchQuery('');
                  }}
                  style={{ 
                    flex: windowWidth <= 640 ? '1' : 'none',
                    textAlign: 'center',
                    background: matchingVaultFilter === 'PENDING_ONLY' ? '#fbbf24' : '#0f172a', 
                    color: matchingVaultFilter === 'PENDING_ONLY' ? '#0f172a' : '#94a3b8', 
                    border: '1px solid #fbbf24', 
                    padding: windowWidth <= 640 ? '6px 10px' : '4px 12px', 
                    borderRadius: '20px', 
                    fontWeight: '900', 
                    fontSize: windowWidth <= 640 ? '0.7rem' : '0.75rem', 
                    cursor: 'pointer' 
                  }}
                >
                  ⚡ PENDING ({pendingRequests.length})
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    setMatchingVaultFilter('ALL');
                    if (searchQuery && shouldIgnoreGlobalSearch(searchQuery)) setSearchQuery('');
                  }}
                  style={{ 
                    flex: windowWidth <= 640 ? '1' : 'none',
                    textAlign: 'center',
                    background: matchingVaultFilter === 'ALL' ? '#0284c7' : '#0f172a', 
                    color: matchingVaultFilter === 'ALL' ? '#ffffff' : '#94a3b8', 
                    border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', 
                    padding: windowWidth <= 640 ? '6px 10px' : '4px 12px', 
                    borderRadius: '20px', 
                    fontWeight: '900', 
                    fontSize: windowWidth <= 640 ? '0.7rem' : '0.75rem', 
                    cursor: 'pointer' 
                  }}
                >
                  📋 ALL ({allMatchingRequestsEnriched.length})
                </button>
              </div>
            </div>

            {/* SEARCH BANNER IF GLOBAL SEARCH IS ACTIVE */}
            {searchQuery && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: shouldIgnoreGlobalSearch(searchQuery) ? 'rgba(251, 191, 36, 0.12)' : 'rgba(56, 189, 248, 0.12)', border: shouldIgnoreGlobalSearch(searchQuery) ? '1px solid #fbbf24' : '1px solid #0284c7', borderRadius: '8px', padding: '6px 12px', fontSize: '0.8rem', color: shouldIgnoreGlobalSearch(searchQuery) ? '#fbbf24' : '#38bdf8' }}>
                <span>
                  {shouldIgnoreGlobalSearch(searchQuery) ? (
                    <>⚠️ Universal Search active for <strong>"{searchQuery}"</strong> (from Cost Sheet/Billing). Snapshot Vault displays all active inbound requests.</>
                  ) : (
                    <>🔍 Filtered by Universal Search: <strong>"{searchQuery}"</strong> ({filteredVault.length} matching request(s) found)</>
                  )}
                </span>
                <button 
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{ background: shouldIgnoreGlobalSearch(searchQuery) ? '#fbbf24' : '#0284c7', color: shouldIgnoreGlobalSearch(searchQuery) ? '#0f172a' : '#ffffff', border: 'none', borderRadius: '4px', padding: '3px 10px', fontSize: '0.72rem', fontWeight: '900', cursor: 'pointer' }}
                >
                  Clear Search ✕
                </button>
              </div>
            )}

            {/* CONDITIONAL RENDER: RESPONSIVE CARDS VIEW vs FULL TABLE VIEW */}
            {vaultViewMode === 'cards' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {filteredVault.length === 0 ? (
                  <div style={{ padding: '36px 16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                    <div style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '4px' }}>
                      📭 No Matching Requests Found
                    </div>
                    <div style={{ fontSize: '0.8rem' }}>
                      {matchingSearchQuery ? (
                        <>
                          No requests matched search "{matchingSearchQuery}".{' '}
                          <button 
                            type="button"
                            onClick={() => setMatchingSearchQuery('')}
                            style={{ color: '#38bdf8', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '800' }}
                          >
                            Clear Search
                          </button>
                        </>
                      ) : searchQuery && !shouldIgnoreGlobalSearch(searchQuery) ? (
                        <>
                          {matchingVaultFilter === 'PENDING_ONLY' && allSearchMatchesCount > 0 ? (
                            <>
                              Found <strong style={{ color: '#fbbf24' }}>{allSearchMatchesCount}</strong> matching record(s) for "{searchQuery}" in <strong>ALL</strong> (already moved to Cost Sheet / Visit).{' '}
                              <button
                                type="button"
                                onClick={() => setMatchingVaultFilter('ALL')}
                                style={{ color: '#38bdf8', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '800', marginRight: '8px' }}
                              >
                                Show in ALL ({allSearchMatchesCount})
                              </button>
                            </>
                          ) : (
                            <>No requests matched "{searchQuery}".{' '}</>
                          )}
                          <button 
                            type="button"
                            onClick={() => setSearchQuery('')}
                            style={{ color: '#38bdf8', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '800' }}
                          >
                            Clear Universal Search
                          </button>
                        </>
                      ) : (
                        'There are currently no active property matching requests in the vault.'
                      )}
                    </div>
                  </div>
                ) : (
                  filteredVault.map((req) => {
                    const isCostSheetCreated = !!req.costSheetId;
                    const isSelected = selectedMatchingId === req.requestId;
                    return (
                      <div 
                        key={req.requestId} 
                        style={{ 
                          background: isLight ? '#f8fafc' : '#0f172a', 
                          border: isSelected ? '2px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), 
                          borderRadius: '12px', 
                          padding: '14px', 
                          display: 'flex', 
                          flexDirection: 'column', 
                          gap: '12px',
                          boxShadow: isSelected ? '0 4px 14px rgba(2, 132, 199, 0.25)' : 'none'
                        }}
                      >
                        {/* CARD TOP INFO HEADER */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span 
                              onClick={() => openIdDetailsModal(req.requestId, 'MATCHING_ID')}
                              style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', cursor: 'pointer', textDecoration: 'underline', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '2px 8px', borderRadius: '6px' }}
                              title="Click to view full Matching Request details"
                            >
                              🎯 {req.requestId}
                            </span>
                            <span 
                              onClick={() => openIdDetailsModal(req.customerNumber, 'CUSTOMER_ID')}
                              style={{ fontFamily: 'monospace', color: '#4ade80', fontWeight: '900', cursor: 'pointer', textDecoration: 'underline', background: 'rgba(34, 197, 94, 0.12)', border: '1px solid rgba(34, 197, 94, 0.3)', padding: '2px 8px', borderRadius: '6px' }}
                              title="Click to view full Customer details"
                            >
                              🆔 {req.customerNumber}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>{req.date}</span>
                          </div>

                          {/* COST SHEET STATUS BADGE */}
                          {isCostSheetCreated ? (
                            <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '3px 10px', borderRadius: '12px', fontWeight: '900', fontSize: '0.75rem' }}>
                              🟢 COST SHEET CREATED ({req.costSheetId})
                            </span>
                          ) : req.isMatched ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', alignItems: 'flex-end' }}>
                              <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '3px 10px', borderRadius: '12px', fontWeight: '900', fontSize: '0.75rem' }}>
                                🎯 MATCHED ({req.matchCount} Prop • {req.topScore}% WMI)
                              </span>
                              <span style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: '700' }}>
                                ⚡ Ready for Cost Sheet
                              </span>
                            </div>
                          ) : (
                            <span style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#fbbf24', border: '1px solid #fbbf24', padding: '3px 10px', borderRadius: '12px', fontWeight: '900', fontSize: '0.75rem' }}>
                              ⚡ PENDING (0 Matches • Needs Sourcing)
                            </span>
                          )}
                        </div>

                        {/* CARD CONTENT GRID */}
                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '10px', fontSize: '0.82rem' }}>
                          <div>
                            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Customer Name & Contact:</span>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.92rem' }}>{req.customerName}</strong>
                            <span style={{ color: '#4ade80', display: 'block', fontSize: '0.76rem', fontWeight: '800', fontFamily: 'monospace' }}>{req.mobile}</span>
                          </div>

                          <div>
                            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Requirement & Location:</span>
                            <span style={{ color: '#fbbf24', fontWeight: '800' }}>{req.configuration} {req.propertyType}</span>
                            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>{req.preferredArea} (Radius: {(req.radiusKm !== undefined && req.radiusKm !== null) ? req.radiusKm : ((req.radius_km !== undefined && req.radius_km !== null) ? req.radius_km : 2)} KM)</span>
                          </div>

                          <div>
                            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Target Budget:</span>
                            <strong style={{ color: '#4ade80', fontSize: '0.92rem' }}>{req.budget}</strong>
                          </div>
                        </div>

                        {/* NOTES & REMARKS BANNER */}
                        {(req.handoffNote || req.notes || req.remarks) && (
                          <div style={{ background: 'rgba(251, 191, 36, 0.15)', border: '1px solid #fbbf24', borderRadius: '4px', padding: '4px 8px', fontSize: '0.72rem', color: '#fbbf24', fontWeight: '800' }}>
                            📝 {req.handoffNote ? `Shift Note: ${req.handoffNote}` : `Note: ${req.notes || req.remarks}`}
                          </div>
                        )}

                        {/* ACTION BUTTONS ROW - 100% VISIBLE ON SCREEN WITH ZERO CLIPPING */}
                        <div style={{ borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          {isCostSheetCreated ? (
                            <button 
                              onClick={() => navigateToCostSheetSharing()} 
                              style={{ flex: '1 1 100%', justifyContent: 'center', background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                              📋 View in Cost Sheet Sharing →
                            </button>
                          ) : (
                            <>
                              <button 
                                onClick={() => {
                                  setSelectedMatchingId(req.requestId);
                                  const cust = customers.find(c => c.customer_number === req.customerNumber || c.name === req.customerName);
                                  if (cust) setSelectedCust(cust);
                                  setSourcingModalRequest(req);
                                  setSelectedSourcingReasons(['🚫 No properties matching requirement in current inventory']);
                                  setSourcingReasonInput('🚫 No properties matching requirement in current inventory');
                                  setSourcingError('');
                                }} 
                                style={{ flex: windowWidth <= 1024 ? '1 1 150px' : '1', minWidth: windowWidth <= 640 ? '100%' : '140px', justifyContent: 'center', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)' }}
                              >
                                📦 Property Sourcing Request
                              </button>
                              <button 
                                onClick={() => {
                                  const confirmed = window.confirm(`⚡ Run automated inventory matcher for ${req.customerName} (${req.requestId})?\n\nClick OK to match properties, or Cancel / ESC to abort.`);
                                  if (!confirmed) return;
                                  setSelectedMatchingId(req.requestId);
                                  const cust = customers.find(c => c.customer_number === req.customerNumber || c.name === req.customerName);
                                  if (cust) setSelectedCust(cust);
                                }} 
                                style={{ flex: windowWidth <= 1024 ? '1 1 110px' : 'none', minWidth: windowWidth <= 640 ? '100%' : '100px', justifyContent: 'center', background: '#22c55e', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                              >
                                Run Matcher
                              </button>
                            </>
                          )}
                          {isStrictSuperAdmin && (
                            <button
                              onClick={() => handleDeleteMatchingRequest(req)}
                              title={`Delete / Remove ${req.customerName || req.requestId}`}
                              style={{ flex: windowWidth <= 1024 ? '1 1 80px' : 'none', minWidth: windowWidth <= 640 ? '100%' : '80px', justifyContent: 'center', background: '#ef4444', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }))}
              </div>
            ) : (
              <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'thin' }}>
                <table style={{ width: '100%', minWidth: '1000px', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', minWidth: '140px' }}>Matching ID & Date</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', minWidth: '140px' }}>Customer & Contact</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', minWidth: '130px' }}>Customer ID</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', minWidth: '170px' }}>Structured Requirement</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', minWidth: '110px' }}>Budget</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', minWidth: '160px' }}>Cost Sheet Status</th>
                      <th style={{ padding: '10px 12px', textAlign: 'center', whiteSpace: 'nowrap', minWidth: '240px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVault.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ padding: '36px 16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                          <div style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '4px' }}>
                            📭 No Matching Requests Found
                          </div>
                          <div style={{ fontSize: '0.8rem' }}>
                            {matchingSearchQuery ? (
                              <>
                                No requests matched search "{matchingSearchQuery}".{' '}
                                <button 
                                  type="button"
                                  onClick={() => setMatchingSearchQuery('')}
                                  style={{ color: '#38bdf8', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '800' }}
                                >
                                  Clear Search
                                </button>
                              </>
                            ) : searchQuery && !shouldIgnoreGlobalSearch(searchQuery) ? (
                              <>
                                {matchingVaultFilter === 'PENDING_ONLY' && allSearchMatchesCount > 0 ? (
                                  <>
                                    Found <strong style={{ color: '#fbbf24' }}>{allSearchMatchesCount}</strong> matching record(s) for "{searchQuery}" in <strong>ALL</strong> (already moved to Cost Sheet / Visit).{' '}
                                    <button
                                      type="button"
                                      onClick={() => setMatchingVaultFilter('ALL')}
                                      style={{ color: '#38bdf8', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '800', marginRight: '8px' }}
                                    >
                                      Show in ALL ({allSearchMatchesCount})
                                    </button>
                                  </>
                                ) : (
                                  <>No requests matched "{searchQuery}".{' '}</>
                                )}
                                <button 
                                  type="button"
                                  onClick={() => setSearchQuery('')}
                                  style={{ color: '#38bdf8', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '800' }}
                                >
                                  Clear Universal Search
                                </button>
                              </>
                            ) : (
                              'There are currently no active property matching requests in the vault.'
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredVault.map((req) => {
                        const isCostSheetCreated = !!req.costSheetId;
                        return (
                          <tr key={req.requestId} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', background: selectedMatchingId === req.requestId ? 'rgba(2, 132, 199, 0.15)' : 'transparent' }}>
                            <td style={{ padding: '10px' }}>
                              <span 
                                onClick={() => openIdDetailsModal(req.requestId, 'MATCHING_ID')}
                                style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', cursor: 'pointer', textDecoration: 'underline', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '2px 8px', borderRadius: '6px', display: 'inline-block' }}
                                title="Click to view full Matching Request details"
                              >
                                🎯 {req.requestId}
                              </span>
                              <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px', display: 'block' }}>{req.date}</span>
                            </td>
                            <td style={{ padding: '10px' }}>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{req.customerName}</strong>
                              <br /><span style={{ fontSize: '0.72rem', color: '#4ade80' }}>{req.mobile}</span>
                              {(req.handoffNote || req.notes || req.remarks) && (
                                <div style={{ marginTop: '4px', background: 'rgba(251, 191, 36, 0.15)', border: '1px solid #fbbf24', borderRadius: '4px', padding: '3px 6px', fontSize: '0.7rem', color: '#fbbf24', fontWeight: '800', width: 'fit-content' }}>
                                  📝 {req.handoffNote ? `Shift Note: ${req.handoffNote}` : `Note: ${req.notes || req.remarks}`}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: '10px' }}>
                              <span 
                                onClick={() => openIdDetailsModal(req.customerNumber, 'CUSTOMER_ID')}
                                style={{ fontFamily: 'monospace', color: '#4ade80', fontWeight: '900', cursor: 'pointer', textDecoration: 'underline', background: 'rgba(34, 197, 94, 0.12)', border: '1px solid rgba(34, 197, 94, 0.3)', padding: '2px 8px', borderRadius: '6px', display: 'inline-block' }}
                                title="Click to view full Customer details"
                              >
                                🆔 {req.customerNumber}
                              </span>
                            </td>
                            <td style={{ padding: '10px' }}>
                              <span style={{ color: '#fbbf24', fontWeight: '800' }}>{req.configuration} {req.propertyType}</span>
                              {(req.propertyCode || req.propCode) && (
                                <div style={{ marginTop: '2px', marginBottom: '2px' }}>
                                  <span style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', color: '#38bdf8', fontSize: '0.72rem', fontWeight: '900', padding: '2px 7px', borderRadius: '4px', fontFamily: 'monospace', display: 'inline-block' }}>
                                    🏢 Property Code: {req.propertyCode || req.propCode}
                                  </span>
                                </div>
                              )}
                              <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>{req.preferredArea} (Radius: {(req.radiusKm !== undefined && req.radiusKm !== null) ? req.radiusKm : ((req.radius_km !== undefined && req.radius_km !== null) ? req.radius_km : 2)} KM)</span>
                            </td>
                            <td style={{ padding: '10px', color: '#4ade80', fontWeight: '900' }}>
                              {req.budget}
                            </td>
                            <td style={{ padding: '10px' }}>
                              {isCostSheetCreated ? (
                                <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '2px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.75rem', display: 'inline-block' }}>
                                  🟢 COST SHEET CREATED ({req.costSheetId})
                                </span>
                              ) : req.isMatched ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                  <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '2px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.75rem', display: 'inline-block' }}>
                                    🎯 MATCHED ({req.matchCount} Prop • {req.topScore}% WMI)
                                  </span>
                                  <span style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: '700' }}>
                                    ⚡ Ready for Cost Sheet
                                  </span>
                                </div>
                              ) : (
                                <span style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#fbbf24', border: '1px solid #fbbf24', padding: '2px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.75rem', display: 'inline-block' }}>
                                  ⚡ PENDING (0 Matches • Needs Sourcing)
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '10px', textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
                                {isCostSheetCreated ? (
                                  <button 
                                    onClick={() => navigateToCostSheetSharing()} 
                                    style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                                  >
                                    📋 View in Cost Sheet Sharing →
                                  </button>
                                ) : (
                                  <>
                                    <button 
                                      onClick={() => {
                                        setSelectedMatchingId(req.requestId);
                                        const cust = customers.find(c => c.customer_number === req.customerNumber || c.name === req.customerName);
                                        if (cust) setSelectedCust(cust);
                                        setSourcingModalRequest(req);
                                        setSelectedSourcingReasons(['🚫 No properties matching requirement in current inventory']);
                                        setSourcingReasonInput('🚫 No properties matching requirement in current inventory');
                                        setSourcingError('');
                                      }} 
                                      style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)' }}
                                    >
                                      📦 Property Sourcing Request
                                    </button>
                                    <button 
                                      onClick={() => {
                                        const confirmed = window.confirm(`⚡ Run automated inventory matcher for ${req.customerName} (${req.requestId})?\n\nClick OK to match properties, or Cancel / ESC to abort.`);
                                        if (!confirmed) return;
                                        setSelectedMatchingId(req.requestId);
                                        const cust = customers.find(c => c.customer_number === req.customerNumber || c.name === req.customerName);
                                        if (cust) setSelectedCust(cust);
                                      }} 
                                      style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '6px', fontWeight: '900', fontSize: '0.75rem', cursor: 'pointer' }}
                                    >
                                      Run Matcher
                                    </button>
                                  </>
                                )}
                                {isStrictSuperAdmin && (
                                  <button
                                    onClick={() => handleDeleteMatchingRequest(req)}
                                    title={`Delete / Remove ${req.customerName || req.requestId}`}
                                    style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '6px', fontWeight: '900', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                                  >
                                    <Trash2 size={13} /> Delete
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      }))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* PRIMARY SEARCH MATCHING REQUEST BAR (SECTION 1 & 31) */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Zap size={22} color="#38bdf8" />
                <div>
                  <h3 style={{ fontSize: windowWidth <= 480 ? '1.05rem' : '1.25rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>SEARCH MATCHING REQUEST</h3>
                  <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px', marginBottom: 0 }}>
                    Primary Operational ID: Select or enter Matching Request ID (e.g. SRM-MAT-2026-000421).
                  </p>
                </div>
              </div>

              <select 
                value={selectedMatchingId} 
                onChange={(e) => {
                  setSelectedMatchingId(e.target.value);
                  const req = allMatchingRequestsEnriched.find(r => r.requestId === e.target.value);
                  if (req) {
                    const cust = customers.find(c => c.customer_number === req.customerNumber || c.name === req.customerName);
                    if (cust) setSelectedCust(cust);
                  }
                }} 
                style={{ width: windowWidth <= 1100 ? '100%' : 'auto', maxWidth: '100%', background: isLight ? '#f8fafc' : '#0f172a', color: '#38bdf8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '8px 14px', fontSize: '0.85rem', fontWeight: '800' }}
              >
                <option value="">-- Select a Matching Request to Open Workspace --</option>
                {allMatchingRequestsEnriched
                  .filter(req => matchingVaultFilter === 'ALL' || (!req.costSheetId && req.status !== 'COST_SHEET_CREATED' && req.status !== 'CONVERTED_TO_VISIT'))
                  .map((req) => (
                    <option key={req.requestId} value={req.requestId}>
                      {req.isMatched ? '🎯' : '⚡'} {req.requestId} — {req.customerName} ({req.configuration}, {req.preferredArea}) {req.isMatched ? `[Matched: ${req.topScore}% WMI]` : '[Pending Match]'}
                    </option>
                  ))}
              </select>
            </div>

            {/* SEARCH INPUT BAR */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: windowWidth <= 640 ? '12px' : '16px' }}>
              <label style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '900', display: 'block', marginBottom: '4px' }}>🔍 Search Matching Request (Primary ID: SRM-MAT-2026-000421):</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', borderRadius: '6px', padding: '6px 10px' }}>
                <Search size={15} color="#38bdf8" />
                <input 
                  type="text" 
                  value={matchingSearchQuery} 
                  onChange={(e) => {
                    const val = e.target.value;
                    setMatchingSearchQuery(val);
                    if (val.trim()) {
                      const q = val.trim().toLowerCase();
                      const match = allMatchingRequestsEnriched.find(r => 
                        (r.requestId && r.requestId.toLowerCase().includes(q)) ||
                        (r.customerNumber && r.customerNumber.toLowerCase().includes(q)) ||
                        (r.customerName && r.customerName.toLowerCase().includes(q)) ||
                        (r.mobile && r.mobile.includes(q))
                      );
                      if (match) {
                        setSelectedMatchingId(match.requestId);
                        const cust = customers.find(c => c.customer_number === match.customerNumber || c.name === match.customerName);
                        if (cust) setSelectedCust(cust);
                      }
                    }
                  }} 
                  placeholder="Enter Matching ID (e.g. SRM-MAT-2026-000421), Customer ID, or Phone..." 
                  style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.85rem', width: '100%', fontWeight: '800' }} 
                />
                {matchingSearchQuery && (
                  <button 
                    type="button" 
                    onClick={() => setMatchingSearchQuery('')}
                    style={{ background: 'none', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer', fontSize: '0.9rem', padding: '0 4px', fontWeight: '900' }}
                    title="Clear search"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* MATCHING REQUEST HEADER & LOCKED SNAPSHOT (ONLY WHEN A REQUEST IS SELECTED) */}
            {activeMatchingReq && (
              <>
                {/* MATCHING REQUEST HEADER (SECTION 2 & 21) */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: windowWidth <= 640 ? '12px' : '16px', display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '12px', fontSize: '0.82rem' }}>
                  <div>
                    <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>PRIMARY MATCHING ID</span>
                    <h4 style={{ fontSize: '1rem', fontWeight: '900', color: '#38bdf8', fontFamily: 'monospace', margin: 0 }}>{activeMatchingReq.requestId}</h4>
                    <span style={{ fontSize: '0.72rem', color: '#4ade80', fontWeight: '800' }}>● MATCHING WORKSPACE ACTIVE</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>CUSTOMER IDENTITY</span>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>{activeMatchingReq.customerName}</h4>
                    <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{activeMatchingReq.customerNumber} ({activeMatchingReq.mobile})</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>LINKED REQ & LEAD IDs</span>
                    <h4 style={{ fontSize: '0.82rem', fontWeight: '800', color: '#fbbf24', fontFamily: 'monospace', margin: 0 }}>{(activeMatchingReq.requirementId && activeMatchingReq.requirementId !== 'SRM-REQ-2026-000094' && !activeMatchingReq.requirementId.endsWith('000094'))
                        ? activeMatchingReq.requirementId
                        : (activeMatchingReq.requestId ? activeMatchingReq.requestId.replace('SRM-MAT-', 'SRM-REQ-') : 'SRM-REQ-2026-000001')}</h4>
                    <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontFamily: 'monospace' }}>{(activeMatchingReq.leadId && !activeMatchingReq.leadId.includes('000184'))
                        ? activeMatchingReq.leadId
                        : (activeMatchingReq.requestId ? activeMatchingReq.requestId.replace('SRM-MAT-', 'SRM-LEAD-') : 'SRM-LEAD-2026-000001')}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>CREATED BY & STATUS</span>
                    <h4 style={{ fontSize: '0.82rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>{activeMatchingReq.assignedExecutive || 'Avishek Das (Super Admin)'}</h4>
                    <span style={{ background: activeMatchingReq.status === 'COST_SHEET_CREATED' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(234, 179, 8, 0.2)', color: activeMatchingReq.status === 'COST_SHEET_CREATED' ? '#4ade80' : '#fbbf24', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '900' }}>{activeMatchingReq.status}</span>
                  </div>
                </div>

                {/* COST SHEET CREATED & TRANSFERRED NOTIFICATION BANNER */}
                {(activeMatchingReq.status === 'COST_SHEET_CREATED' || activeMatchingReq.costSheetId) && (
                  <div style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid #22c55e', borderRadius: '12px', padding: windowWidth <= 640 ? '12px' : '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.92rem', margin: 0 }}>
                        🟢 COST SHEET CREATED & TRANSFERRED TO COST SHEET SHARING
                      </h4>
                      <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.78rem', margin: '2px 0 0 0' }}>
                        Cost Sheet ID: <strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{activeMatchingReq.costSheetId || 'SRM-CS-2026-000145'}</strong> has been generated for customer {activeMatchingReq.customerName}.
                      </p>
                    </div>
                    <button 
                      onClick={() => {
                        if (selectedPropertyIds.length > 0) {
                          const shouldCreate = window.confirm(
                            `You have ${selectedPropertyIds.length} selected property/properties (${selectedPropertyIds.join(', ')}) that do not have Cost Sheets created yet.\n\nClick OK to create their Cost Sheet(s) now before opening Cost Sheet Sharing, or Cancel to open Cost Sheet Sharing without creating.`
                          );
                          if (shouldCreate) {
                            if (selectedPropertyIds.length === 1) {
                              const codeUpper = String(selectedPropertyIds[0] || '').trim().toUpperCase();
                              const singleProp = properties.find(p => String(p.property_code || p.id || '').trim().toUpperCase() === codeUpper);
                              if (singleProp) {
                                handleRowLevelCreateCostSheet(singleProp);
                                return;
                              }
                            }
                            handleBulkCreateCostSheets();
                            return;
                          }
                        }
                        navigateToCostSheetSharing();
                      }} 
                      style={{ width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: 'center', background: '#22c55e', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      📋 Open in Cost Sheet Sharing →
                    </button>
                  </div>
                )}

                {/* LOCKED CUSTOMER REQUIREMENT SNAPSHOT (SECTION 3 & 24) */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: windowWidth <= 640 ? '12px' : '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '0.8rem', color: '#38bdf8', fontWeight: '900' }}>🔒 LOCKED CUSTOMER REQUIREMENT SNAPSHOT FOR {activeMatchingReq.requestId}</span>
                    <span style={{ background: '#334155', color: '#fbbf24', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800' }}>REQUIREMENT VERSION: {activeMatchingReq.version || 'SNAPSHOT V1'}</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? 'repeat(1, 1fr)' : windowWidth <= 768 ? 'repeat(2, 1fr)' : windowWidth <= 1024 ? 'repeat(3, 1fr)' : 'repeat(6, 1fr)', gap: '10px', fontSize: '0.8rem' }}>
                    <div><span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem' }}>Target Property Code:</span> <strong style={{ color: '#38bdf8', fontFamily: 'monospace', display: 'block', fontWeight: '900' }}>{activeMatchingReq.propertyCode || activeMatchingReq.propCode || 'N/A (Open Re-Rank Search)'}</strong></div>
                    <div><span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem' }}>Property Type:</span> <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>{activeMatchingReq.propertyType || 'Apartment / Flat'}</strong></div>
                    <div><span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem' }}>BHK Config:</span> <strong style={{ color: '#fbbf24', display: 'block' }}>{activeMatchingReq.configuration || '3 BHK'}</strong></div>
                    <div><span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem' }}>Budget Range:</span> <strong style={{ color: '#4ade80', display: 'block' }}>{activeMatchingReq.budget}</strong></div>
                    <div><span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem' }}>Preferred Location:</span> <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>{activeMatchingReq.preferredArea} ({(activeMatchingReq.radiusKm !== undefined && activeMatchingReq.radiusKm !== null) ? activeMatchingReq.radiusKm : ((activeMatchingReq.radius_km !== undefined && activeMatchingReq.radius_km !== null) ? activeMatchingReq.radius_km : 2)} KM)</strong></div>
                    <div><span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem' }}>Possession & Facing:</span> <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>{activeMatchingReq.possessionStatus || 'Ready to Move'} | {activeMatchingReq.facing || 'East Facing'}</strong></div>
                  </div>

                  {/* RUN MATCHER & DELETE BUTTONS (SECTION 4) - FULLY RESPONSIVE 1 ROW */}
                  <div style={{ borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '10px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    {isStrictSuperAdmin && (
                      <button 
                        onClick={() => handleDeleteMatchingRequest(activeMatchingReq)} 
                        title={`Delete Matching Request ${activeMatchingReq.requestId}`}
                        style={{ flex: '1 1 auto', minWidth: windowWidth <= 480 ? '100%' : '140px', justifyContent: 'center', background: '#ef4444', color: '#ffffff', border: 'none', padding: '10px 14px', borderRadius: '8px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.78rem' : '0.84rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                      >
                        <Trash2 size={14} /> 🗑️ {windowWidth <= 640 ? 'Delete Request' : `Delete Request (${activeMatchingReq.requestId})`}
                      </button>
                    )}
                    <button 
                      onClick={() => {
                        const confirmed = window.confirm(`⚡ Run property matching engine for ${activeMatchingReq.requestId} snapshot?\n\nClick OK to confirm, or Cancel / ESC to abort.`);
                        if (!confirmed) return;
                        alert(`⚡ Executed real-time property matching engine for ${activeMatchingReq.requestId} snapshot!`);
                      }} 
                      title={`Run property matcher engine for ${activeMatchingReq.requestId}`}
                      style={{ flex: '1 1 auto', minWidth: windowWidth <= 480 ? '100%' : '140px', justifyContent: 'center', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 14px', borderRadius: '8px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.78rem' : '0.84rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                    >
                      <Zap size={14} /> ⚡ {windowWidth <= 640 ? 'Run Matcher' : `Run Matcher (${activeMatchingReq.requestId})`}
                    </button>
                  </div>
                </div>

                {/* ALL PROPERTY CODES CREATED FOR THIS CUSTOMER BANNER */}
                {(() => {
                  const usedPropDetails = getCustomerUsedPropertyCodes(
                    activeMatchingReq.customerNumber || activeMatchingReq.customerId,
                    activeMatchingReq.customerName || activeMatchingReq.name,
                    activeMatchingReq.mobile,
                    activeIndividualCostSheets,
                    costSheetShares,
                    scheduledVisits
                  );
                  return (
                    <div style={{ background: isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.12)', border: '1.5px solid #0284c7', borderRadius: '12px', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <h4 style={{ color: '#38bdf8', fontWeight: '900', fontSize: '0.88rem', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          🏢 ALL PROPERTY CODES CREATED IN COST SHEETS FOR {activeMatchingReq.customerName.toUpperCase()} ({usedPropDetails.length})
                        </h4>
                        <span style={{ background: '#0284c7', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>
                          🔒 EXCLUDED FROM NEW MATCH SUGGESTIONS
                        </span>
                      </div>
                      {usedPropDetails.length === 0 ? (
                        <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: 0, fontStyle: 'italic' }}>
                          No property code has been used for cost sheet creation yet for this customer.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                          {usedPropDetails.map((item, idx) => (
                            <div key={idx} style={{ background: isLight ? '#ffffff' : '#0f172a', border: '1px solid #eab308', borderRadius: '8px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem' }}>
                              <span style={{ color: '#fbbf24', fontFamily: 'monospace', fontWeight: '900' }}>🏢 {item.propertyCode}</span>
                              {item.costSheetId && (
                                <span style={{ color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800', fontSize: '0.72rem' }}>
                                  ({item.costSheetId})
                                </span>
                              )}
                              <span style={{ color: isLight ? '#475569' : '#cbd5e1', fontWeight: '700' }}>— {item.propertyTitle}</span>
                              <span style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#fbbf24', border: '1px solid #eab308', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                CREATED IN COST SHEET
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>

          {/* IF NO MATCHING REQUEST IS SELECTED, SHOW CLEAN PROMPT; OTHERWISE SHOW MATCHED PROPERTIES & DISPATCHER */}
          {!activeMatchingReq ? (
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '20px 14px' : windowWidth <= 1100 ? '28px 18px' : '40px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', width: '100%', boxSizing: 'border-box' }}>
              <div style={{ width: windowWidth <= 640 ? '40px' : '48px', height: windowWidth <= 640 ? '40px' : '48px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Zap size={windowWidth <= 640 ? 20 : 24} color="#38bdf8" />
              </div>
              <h3 style={{ fontSize: windowWidth <= 640 ? '0.98rem' : windowWidth <= 1100 ? '1.05rem' : '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                No Matching Request Workspace Active
              </h3>
              <p style={{ fontSize: windowWidth <= 1100 ? '0.8rem' : '0.85rem', color: isLight ? '#64748b' : '#94a3b8', maxWidth: '560px', margin: 0, lineHeight: '1.5' }}>
                Click <strong style={{ color: '#0284c7' }}>"📂 Open Workspace"</strong> or <strong style={{ color: '#22c55e' }}>"Run Matcher"</strong> on any request in the <strong style={{ color: '#22c55e' }}>Inbound Vault above</strong>, or choose a Matching ID from the search bar to inspect customer requirements and matched properties.
              </p>
            </div>
          ) : (
            <>
              {/* MATCHED PROPERTIES RESULTS & TABLE (SECTION 5, 7, 8, 9) */}
              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h3 style={{ fontSize: windowWidth <= 480 ? '0.95rem' : '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>🎯 MATCHED PROPERTIES FOR {activeMatchingReq.requestId} ({activeMatchingReq.customerName})</h3>
                    <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px', marginBottom: 0 }}>{availableInventory.length} Live Available Units (Booked & Sold Excluded) • {properties.length} Total Inventory • Already used property codes excluded</p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {/* VIEW MODE TOGGLE (CARDS vs TABLE) FOR MATCHED PROPERTIES */}
                    <div style={{ display: 'flex', gap: '2px', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '20px', padding: '2px' }}>
                      <button
                        type="button"
                        onClick={() => setMatchedPropViewMode('cards')}
                        style={{
                          background: matchedPropViewMode === 'cards' ? '#0284c7' : 'transparent',
                          color: matchedPropViewMode === 'cards' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                          border: 'none',
                          borderRadius: '16px',
                          padding: '4px 10px',
                          fontSize: '0.72rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        📱 Cards {windowWidth <= 1024 && <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>(Rec.)</span>}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMatchedPropViewMode('table')}
                        style={{
                          background: matchedPropViewMode === 'table' ? '#0284c7' : 'transparent',
                          color: matchedPropViewMode === 'table' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                          border: 'none',
                          borderRadius: '16px',
                          padding: '4px 10px',
                          fontSize: '0.72rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        📋 Table
                      </button>
                    </div>
                    <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '4px 12px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '900', border: '1px solid #22c55e' }}>
                      {selectedPropertyIds.length} PROPERTIES SELECTED
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedPropertyIds.length === 0) {
                          alert('⚠️ Please select at least one property using the checkboxes to create individual Cost Sheets.');
                          return;
                        }
                        if (selectedPropertyIds.length === 1) {
                          const targetCodeUpper = String(selectedPropertyIds[0] || '').trim().toUpperCase();
                          const singleProp = properties.find(p =>
                            String(p.property_code || '').trim().toUpperCase() === targetCodeUpper ||
                            String(p.id || '').trim().toUpperCase() === targetCodeUpper
                          );
                          if (singleProp) {
                            handleRowLevelCreateCostSheet(singleProp);
                          } else {
                            handleBulkCreateCostSheets();
                          }
                        } else {
                          handleBulkCreateCostSheets();
                        }
                      }}
                      style={{
                        background: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
                        color: '#0f172a',
                        border: 'none',
                        padding: windowWidth <= 640 ? '6px 12px' : '6px 14px',
                        borderRadius: '8px',
                        fontWeight: '900',
                        fontSize: windowWidth <= 640 ? '0.74rem' : '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 4px 12px rgba(251, 191, 36, 0.35)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      📄 CREATE INDIVIDUAL COST SHEETS ({selectedPropertyIds.length} SELECTED) & SEND TO SHARING
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMatchingId('');
                        setPropertySearchQuery('');
                      }}
                      title="Close matching workspace"
                      style={{
                        background: 'rgba(239, 68, 68, 0.15)',
                        color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        borderRadius: '8px',
                        padding: '5px 10px',
                        fontSize: '0.76rem',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <X size={14} /> Close
                    </button>
                  </div>
                </div>

            {/* MANUAL PROPERTY SEARCH & MATCH SELECTION CONTROL PANEL */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '12px', padding: windowWidth <= 640 ? '12px' : '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  🔍 MANUAL PROPERTY SEARCH & DIRECT SELECTION (SEARCH BY PROPERTY ID / CODE / NAME)
                </span>
                <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>
                  SEARCH & FILTER INVENTORY IN REAL-TIME
                </span>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                {/* Search Input Bar */}
                <div style={{ flex: 1, minWidth: windowWidth <= 480 ? '100%' : '240px', display: 'flex', alignItems: 'center', gap: '8px', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', borderRadius: '8px', padding: '8px 12px' }}>
                  <Search size={16} color="#38bdf8" />
                  <input 
                    type="text" 
                    value={propertySearchQuery} 
                    onChange={(e) => setPropertySearchQuery(e.target.value)} 
                    placeholder="Enter Property Code (e.g. SRM-PROP-2026-000433), Title, or Developer..." 
                    style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.85rem', width: '100%', fontWeight: '800' }} 
                  />
                  {propertySearchQuery && (
                    <X size={14} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setPropertySearchQuery('')} />
                  )}
                </div>

                {/* Searchable Property Dropdown Picker */}
                {(() => {
                  const activeCustUsedProps = activeMatchingReq
                    ? getCustomerUsedPropertyCodes(
                        activeMatchingReq.customerNumber || activeMatchingReq.customerId,
                        activeMatchingReq.customerName || activeMatchingReq.name,
                        activeMatchingReq.mobile,
                        activeIndividualCostSheets,
                        costSheetShares,
                        scheduledVisits
                      )
                    : [];
                  const activeCustUsedCodesSet = new Set(activeCustUsedProps.map(p => (p.propertyCode || '').toString().trim().toUpperCase()));
                  const quickSelectValue = lastQuickSelectedCode && selectedPropertyIds.some(
                    id => String(id || '').trim().toUpperCase() === lastQuickSelectedCode.trim().toUpperCase()
                  ) ? lastQuickSelectedCode : '';
                  const quickSelectObj = quickSelectValue
                    ? availableInventory.find(p => String(p.property_code || '').trim().toUpperCase() === quickSelectValue.trim().toUpperCase())
                    : null;

                  const ddQuery = quickDropdownSearch.trim().toLowerCase();
                  const filteredDropdownInventory = ddQuery
                    ? availableInventory.filter(p =>
                        (p.property_code || '').toString().toLowerCase().includes(ddQuery) ||
                        (p.title || '').toString().toLowerCase().includes(ddQuery) ||
                        getProperPropertyLocality(p).toLowerCase().includes(ddQuery) ||
                        getProperPropertyFullAddress(p).toLowerCase().includes(ddQuery) ||
                        (p.configuration || p.bhk || '').toString().toLowerCase().includes(ddQuery) ||
                        getSuperBuiltupAreaDisplay(p).toLowerCase().includes(ddQuery) ||
                        getFloorDisplay(p).toLowerCase().includes(ddQuery) ||
                        (p.developer || '').toString().toLowerCase().includes(ddQuery)
                      )
                    : availableInventory;

                  const handleQuickPickProperty = (selectedCode: string) => {
                    if (!selectedCode) {
                      setLastQuickSelectedCode('');
                      setPropertySearchQuery('');
                      setIsQuickDropdownOpen(false);
                      return;
                    }
                    if (activeCustUsedCodesSet.has(selectedCode.toUpperCase())) {
                      const usedInfo = activeCustUsedProps.find(p => p.propertyCode.toUpperCase() === selectedCode.toUpperCase());
                      alert(`⚠️ Property Code ${selectedCode} has ALREADY been used for a Cost Sheet for ${activeMatchingReq.customerName} (Cost Sheet ID: ${usedInfo?.costSheetId || 'Active'}). It is excluded from new match suggestions.`);
                      return;
                    }
                    const exists = selectedPropertyIds.some(
                      id => String(id || '').trim().toUpperCase() === selectedCode.trim().toUpperCase()
                    );
                    if (!exists) {
                      setSelectedPropertyIds([...selectedPropertyIds, selectedCode]);
                    }
                    setLastQuickSelectedCode(selectedCode);
                    setPropertySearchQuery('');
                    setQuickDropdownSearch('');
                    setIsQuickDropdownOpen(false);
                  };

                  return (
                    <div ref={quickDropdownRef} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px', width: windowWidth <= 640 ? '100%' : 'auto', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setIsQuickDropdownOpen(prev => !prev)}
                        style={{
                          width: windowWidth <= 640 ? '100%' : '320px',
                          background: isLight ? '#ffffff' : '#1e293b',
                          color: '#38bdf8',
                          border: isQuickDropdownOpen ? '1px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          borderRadius: '8px',
                          padding: '8px 12px',
                          fontSize: '0.82rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          textAlign: 'left'
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {quickSelectObj
                            ? `${quickSelectObj.property_code} — ${quickSelectObj.title}`
                            : '-- Or Quick Select Property Code --'}
                        </span>
                        <ChevronDown size={15} style={{ flexShrink: 0, transform: isQuickDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
                      </button>

                      {isQuickDropdownOpen && (
                        <div
                          style={{
                            position: 'absolute',
                            top: 'calc(100% + 6px)',
                            left: 0,
                            width: windowWidth <= 640 ? '100%' : '420px',
                            maxWidth: '92vw',
                            background: isLight ? '#ffffff' : '#0f172a',
                            border: '1.5px solid #0284c7',
                            borderRadius: '10px',
                            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.45)',
                            zIndex: 60,
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden'
                          }}
                        >
                          {/* Search Input Inside Dropdown */}
                          <div style={{ padding: '10px', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', background: isLight ? '#f8fafc' : '#1e293b', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: isLight ? '#ffffff' : '#0f172a', border: '1px solid #0284c7', borderRadius: '7px', padding: '6px 10px' }}>
                              <Search size={14} color="#38bdf8" />
                              <input
                                type="text"
                                autoFocus
                                value={quickDropdownSearch}
                                onChange={(e) => setQuickDropdownSearch(e.target.value)}
                                placeholder="Search code, title, locality, BHK, area, floor..."
                                style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.8rem', width: '100%', fontWeight: '700' }}
                              />
                              {quickDropdownSearch && (
                                <X
                                  size={13}
                                  color="#94a3b8"
                                  style={{ cursor: 'pointer', flexShrink: 0 }}
                                  onClick={() => setQuickDropdownSearch('')}
                                />
                              )}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>
                              <span>Showing {filteredDropdownInventory.length} of {availableInventory.length} available units</span>
                              {quickSelectValue && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickPickProperty('')}
                                  style={{ background: 'transparent', border: 'none', color: '#f87171', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer', padding: 0 }}
                                >
                                  Clear Selection
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Filtered Options List */}
                          <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                            {filteredDropdownInventory.length === 0 ? (
                              <div style={{ padding: '16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.8rem' }}>
                                No properties found for "{quickDropdownSearch}".
                              </div>
                            ) : (
                              filteredDropdownInventory.map(p => {
                                const codeUpper = String(p.property_code || '').trim().toUpperCase();
                                const isUsed = activeCustUsedCodesSet.has(codeUpper);
                                const isAlreadySelected = selectedPropertyIds.some(
                                  id => String(id || '').trim().toUpperCase() === codeUpper
                                );
                                return (
                                  <button
                                    key={p.property_code}
                                    type="button"
                                    disabled={isUsed}
                                    onClick={() => handleQuickPickProperty(p.property_code)}
                                    style={{
                                      width: '100%',
                                      textAlign: 'left',
                                      background: isAlreadySelected
                                        ? (isLight ? 'rgba(2, 132, 199, 0.1)' : 'rgba(2, 132, 199, 0.2)')
                                        : 'transparent',
                                      border: 'none',
                                      borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b',
                                      padding: '9px 12px',
                                      cursor: isUsed ? 'not-allowed' : 'pointer',
                                      opacity: isUsed ? 0.55 : 1,
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '2px'
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                      <span style={{ fontSize: '0.78rem', fontWeight: '900', color: '#38bdf8', fontFamily: 'monospace' }}>
                                        {p.property_code}
                                      </span>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                        {(p.configuration || p.bhk) && (
                                          <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#fbbf24', background: 'rgba(251, 191, 36, 0.12)', padding: '1px 6px', borderRadius: '4px' }}>
                                            {p.configuration || p.bhk}
                                          </span>
                                        )}
                                        {(() => {
                                          const areaStr = getSuperBuiltupAreaDisplay(p);
                                          return areaStr && areaStr !== 'N/A' ? (
                                            <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#4ade80', background: 'rgba(74, 222, 128, 0.12)', padding: '1px 6px', borderRadius: '4px' }} title="Super Built-up Area">
                                              {areaStr}
                                            </span>
                                          ) : null;
                                        })()}
                                        {(() => {
                                          const floorStr = getFloorDisplay(p);
                                          return floorStr ? (
                                            <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#c084fc', background: 'rgba(192, 132, 252, 0.14)', padding: '1px 6px', borderRadius: '4px' }} title="Floor">
                                              {floorStr}
                                            </span>
                                          ) : null;
                                        })()}
                                        {isAlreadySelected && (
                                          <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#4ade80' }}>✓ Selected</span>
                                        )}
                                        {isUsed && (
                                          <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#f87171' }}>🔒 Used</span>
                                        )}
                                      </div>
                                    </div>
                                    <div style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#0f172a' : '#e2e8f0' }}>
                                      {p.title}
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                      📍 {getProperPropertyLocality(p)}{p.developer ? ` • ${p.developer}` : ''}
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}

                      {(quickSelectValue || propertySearchQuery.trim()) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (quickSelectValue) {
                              setSelectedPropertyIds(
                                selectedPropertyIds.filter(
                                  id => String(id || '').trim().toUpperCase() !== quickSelectValue.trim().toUpperCase()
                                )
                              );
                            }
                            setLastQuickSelectedCode('');
                            setPropertySearchQuery('');
                            setQuickDropdownSearch('');
                            setIsQuickDropdownOpen(false);
                          }}
                          title="Remove quick-selected property and clear filter"
                          style={{
                            background: 'rgba(239, 68, 68, 0.14)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            borderRadius: '8px',
                            padding: '8px 10px',
                            fontSize: '0.78rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <X size={13} /> Clear
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Manual Add / Select Button */}
                <button 
                  onClick={() => {
                    if (!propertySearchQuery.trim()) {
                      alert('⚠️ Please enter a Property ID / Code (e.g. SRM-PROP-2026-000433) to search and add manually.');
                      return;
                    }
                    const queryStr = propertySearchQuery.trim().toLowerCase();
                    const matchedProp = availableInventory.find(p => 
                      p && (
                        (p.property_code || '').toString().toLowerCase().includes(queryStr) ||
                        (p.title || '').toString().toLowerCase().includes(queryStr) ||
                        getProperPropertyFullAddress(p).toLowerCase().includes(queryStr)
                      )
                    );
                    if (matchedProp) {
                      const activeCustUsedProps = activeMatchingReq
                        ? getCustomerUsedPropertyCodes(
                            activeMatchingReq.customerNumber || activeMatchingReq.customerId,
                            activeMatchingReq.customerName || activeMatchingReq.name,
                            activeMatchingReq.mobile,
                            activeIndividualCostSheets,
                            costSheetShares,
                            scheduledVisits
                          )
                        : [];
                      const isUsed = activeCustUsedProps.some(p => p.propertyCode.toUpperCase() === matchedProp.property_code.toUpperCase());
                      if (isUsed) {
                        const usedInfo = activeCustUsedProps.find(p => p.propertyCode.toUpperCase() === matchedProp.property_code.toUpperCase());
                        alert(`⚠️ Property Code ${matchedProp.property_code} has ALREADY been used for a Cost Sheet for ${activeMatchingReq.customerName} (Cost Sheet ID: ${usedInfo?.costSheetId || 'Active'}). Suggestion excluded to prevent duplicate cost sheets.`);
                        return;
                      }
                      const existsInSelected = selectedPropertyIds.some(
                        id => String(id || '').trim().toUpperCase() === String(matchedProp.property_code || '').trim().toUpperCase()
                      );
                      if (!existsInSelected) {
                        setSelectedPropertyIds([...selectedPropertyIds, matchedProp.property_code]);
                        setLastQuickSelectedCode(matchedProp.property_code);
                        setPropertySearchQuery('');
                      } else {
                        setPropertySearchQuery('');
                        alert(`ℹ️ Property ${matchedProp.property_code} is already selected.`);
                      }
                    } else {
                      alert(`❌ No property found matching search query "${propertySearchQuery}". Please check the Property ID.`);
                    }
                  }}
                  style={{ width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: 'center', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
                >
                  ➕ Add / Select Property
                </button>
              </div>
            </div>

            {(() => {
              let displayProps = [...availableInventory];

              const activeCustUsedProps = activeMatchingReq
                ? getCustomerUsedPropertyCodes(
                    activeMatchingReq.customerNumber || activeMatchingReq.customerId,
                    activeMatchingReq.customerName || activeMatchingReq.name,
                    activeMatchingReq.mobile,
                    activeIndividualCostSheets,
                    costSheetShares,
                    scheduledVisits
                  )
                : [];
              const activeCustUsedCodesSet = new Set(activeCustUsedProps.map(p => (p.propertyCode || '').toString().trim().toUpperCase()));

              const currentMatchingCust = buildCustomerMatchContext(activeMatchingReq, true);
              const evaluatedPropsList = displayProps
                .map(p => {
                  const res = calculatePropertyMatchScore(currentMatchingCust, p);
                  const isBhkOk = res.isBhkMatch !== false && (res.breakdown?.bhk ?? 15) > 0;
                  const isBudOk = (res.breakdown?.bud ?? 0) > 0;
                  const isLocRadiusOk = (res.breakdown?.loc ?? 0) > 0;
                  const isCoreMatchOk = isBudOk && isLocRadiusOk;
                  let matchVal = typeof res.total === 'number' ? res.total : 0;
                  const targetPCode = activeMatchingReq.propertyCode || activeMatchingReq.propCode;
                  if (matchVal >= 80 && isBhkOk && isCoreMatchOk && targetPCode && p.property_code === targetPCode) {
                    matchVal = Math.max(matchVal, 96);
                  }
                  return { 
                    ...p, 
                    matchTotal: typeof matchVal === 'number' ? matchVal : 0, 
                    breakdown: res.breakdown || {
                      bud: 0,
                      loc: 0,
                      bhk: 0,
                      sqft: 0,
                      possession_facing: 0,
                      floor_pref: 0,
                      type: 0,
                      condition: 0,
                      parking: 0
                    }, 
                    isStrictMatch: isCoreMatchOk,
                    isBhkMatch: isBhkOk,
                    mismatchReasons: res.mismatchReasons || [],
                    mismatchReason: res.reason || ''
                  };
                });

                            // Dynamic Match Badge Generator (Dynamic achieved vs max score with color-coded status)
              const renderCriteriaBadge = (achieved: number | undefined, max: number, label: string) => {
                const val = typeof achieved === 'number' ? achieved : 0;
                const isFull = val >= max;
                const isPartial = val > 0 && val < max;
                const icon = isFull ? '✓' : isPartial ? '⚠️' : '❌';
                const borderColor = isFull ? '#22c55e' : isPartial ? '#eab308' : '#ef4444';
                const textColor = isFull ? '#4ade80' : isPartial ? '#fbbf24' : '#ef4444';
                const bg = isLight ? '#f8fafc' : '#0f172a';

                return (
                  <span 
                    key={label}
                    style={{ 
                      background: bg, 
                      border: `1px solid ${borderColor}`, 
                      padding: '2px 6px', 
                      borderRadius: '4px', 
                      color: textColor, 
                      fontWeight: '700',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <span>{icon}</span> {label} ({val}%/{max}% match)
                  </span>
                );
              };

const matchesPropertySearchFilter = (p: any): boolean => {
  if (!propertySearchQuery.trim()) return true;
  const q = propertySearchQuery.trim().toLowerCase();
  return (p.property_code || '').toString().toLowerCase().includes(q) ||
    (p.title || '').toString().toLowerCase().includes(q) ||
    getProperPropertyLocality(p).toLowerCase().includes(q) ||
    getProperPropertyFullAddress(p).toLowerCase().includes(q) ||
    (p.resolvedSearchText || '').toString().toLowerCase().includes(q) ||
    (p.developer || '').toString().toLowerCase().includes(q) ||
    (p.configuration || '').toString().toLowerCase().includes(q);
};

const selectedCodesUpperSet = new Set(
  (selectedPropertyIds || []).map(id => String(id || '').trim().toUpperCase()).filter(Boolean)
);

const matchedPropsList = evaluatedPropsList
                .map(p => {
                  const pCodeUpper = String(p.property_code || '').trim().toUpperCase();
                  const isSel = selectedCodesUpperSet.has(pCodeUpper);
                  return {
                    ...p,
                    isManualOverride: (p.matchTotal < 80 || p.isBhkMatch === false || p.isStrictMatch === false) && isSel
                  };
                })
                .filter(p => {
                  const isScoreAndBhkQualified = p.matchTotal >= 80 && p.isBhkMatch !== false && p.isStrictMatch !== false;
                  const pCodeUpper = String(p.property_code || '').trim().toUpperCase();
                  const isManuallySelected = selectedCodesUpperSet.has(pCodeUpper);
                  if (!isScoreAndBhkQualified && !isManuallySelected) return false;
                  return matchesPropertySearchFilter(p);
                })
                .sort((a, b) => {
                  const aIsUsed = activeCustUsedCodesSet.has((a.property_code || '').toString().trim().toUpperCase());
                  const bIsUsed = activeCustUsedCodesSet.has((b.property_code || '').toString().trim().toUpperCase());
                  if (!aIsUsed && bIsUsed) return -1;
                  if (aIsUsed && !bIsUsed) return 1;

                  const aIsSelected = selectedCodesUpperSet.has(String(a.property_code || '').trim().toUpperCase());
                  const bIsSelected = selectedCodesUpperSet.has(String(b.property_code || '').trim().toUpperCase());
                  if (aIsSelected && !bIsSelected) return -1;
                  if (!aIsSelected && bIsSelected) return 1;
                  return b.matchTotal - a.matchTotal;
                });

              const allNonMatchedPropsList = evaluatedPropsList
                .filter(p => p.matchTotal < 80 || p.isBhkMatch === false || p.isStrictMatch === false)
                .sort((a, b) => b.matchTotal - a.matchTotal);
              const nonMatchedPropsList = allNonMatchedPropsList.filter(p => {
                const pCodeUpper = String(p.property_code || '').trim().toUpperCase();
                return !selectedCodesUpperSet.has(pCodeUpper) && matchesPropertySearchFilter(p);
              });

              const renderEvaluatedMismatchPanel = () => {
                if (isMismatchPanelClosed) return null;
                return (
                  <div style={{ background: isLight ? '#ffffff' : '#0b1329', borderRadius: '12px', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          ⚠️ OTHER EVALUATED UNITS (&lt; 80%, BHK, LOCATION RADIUS, OR BUDGET MISMATCH) ({nonMatchedPropsList.length}{propertySearchQuery.trim() ? ` of ${allNonMatchedPropsList.length}` : ''})
                        </span>
                        {propertySearchQuery.trim() && (
                          <button
                            type="button"
                            onClick={() => setPropertySearchQuery('')}
                            style={{
                              background: 'rgba(56, 189, 248, 0.12)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <X size={12} /> Clear Filter
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                          Below 80% or BHK Mismatch • Click "+ Select Manually" to Add
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsMismatchPanelClosed(true)}
                          style={{
                            background: 'transparent',
                            color: '#94a3b8',
                            border: '1px solid #334155',
                            borderRadius: '6px',
                            padding: '2px 8px',
                            fontSize: '0.72rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <X size={12} /> Close
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {nonMatchedPropsList.length === 0 ? (
                        <div style={{ padding: '16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem' }}>
                          {propertySearchQuery.trim()
                            ? `No remaining inventory units (< 80% or BHK mismatch) found for "${propertySearchQuery}".`
                            : 'All remaining inventory units are already included or selected.'}
                        </div>
                      ) : nonMatchedPropsList.map((np: any) => {
                        const reasons: string[] = np.mismatchReasons && np.mismatchReasons.length > 0
                          ? np.mismatchReasons
                          : (np.mismatchReason ? [np.mismatchReason] : ['Below 80% Overall Match Threshold']);
                        return (
                          <div
                            key={np.id || np.property_code}
                            style={{
                              background: isLight ? '#f8fafc' : '#0f172a',
                              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                              borderRadius: '10px',
                              padding: '12px 14px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '8px'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <span style={{ fontFamily: 'monospace', fontWeight: '900', color: '#38bdf8', fontSize: '0.84rem', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '2px 8px', borderRadius: '4px' }}>
                                  {np.property_code}
                                </span>
                                <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.9rem' }}>
                                  {np.title || np.project || 'Inventory Unit'}
                                </strong>
                                <span style={{ background: np.matchTotal >= 50 ? 'rgba(234, 179, 8, 0.15)' : 'rgba(239, 68, 68, 0.15)', color: np.matchTotal >= 50 ? '#fbbf24' : '#f87171', border: `1px solid ${np.matchTotal >= 50 ? 'rgba(234, 179, 8, 0.4)' : 'rgba(239, 68, 68, 0.35)'}`, padding: '2px 8px', borderRadius: '12px', fontSize: '0.72rem', fontWeight: '900' }}>
                                  {np.matchTotal >= 50 ? '⚡' : '❄️'} {np.matchTotal}% MATCH
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!selectedPropertyIds.includes(np.property_code)) {
                                      setSelectedPropertyIds([...selectedPropertyIds, np.property_code]);
                                    }
                                  }}
                                  style={{
                                    background: 'rgba(2, 132, 199, 0.2)',
                                    color: '#38bdf8',
                                    border: '1px solid rgba(56, 189, 248, 0.45)',
                                    padding: '2px 10px',
                                    borderRadius: '6px',
                                    fontSize: '0.72rem',
                                    fontWeight: '800',
                                    cursor: 'pointer'
                                  }}
                                >
                                  + Select Manually
                                </button>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.76rem', color: isLight ? '#475569' : '#94a3b8' }}>
                                <span>📍 {getProperPropertyFullAddress(np)}</span>
                                <span>•</span>
                                <span>🏢 {np.configuration || 'BHK'}</span>
                                <span>•</span>
                                <span style={{ color: '#4ade80', fontWeight: '900' }}>{computeTotalBaseWithOtherCharges(np)}</span>
                              </div>
                            </div>

                            {/* MISMATCH REASON BADGES */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#ef4444', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                Specific Non-Match Reasons:
                              </span>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                {reasons.map((r: string, rIdx: number) => (
                                  <div
                                    key={rIdx}
                                    style={{
                                      background: 'rgba(239, 68, 68, 0.1)',
                                      color: isLight ? '#b91c1c' : '#f87171',
                                      border: '1px solid rgba(239, 68, 68, 0.25)',
                                      padding: '4px 10px',
                                      borderRadius: '6px',
                                      fontSize: '0.76rem',
                                      fontWeight: '700',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '6px'
                                    }}
                                  >
                                    <span style={{ color: '#ef4444' }}>❌</span> {r}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              };

              if (matchedPropsList.length === 0) {
                return (
                  <div style={{ padding: '24px 20px', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '14px', border: isLight ? '1.5px dashed #ef4444' : '1.5px dashed #ef4444', color: isLight ? '#64748b' : '#94a3b8', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ fontSize: '2.2rem' }}>🎯 🚫</div>
                        <div>
                          <div style={{ fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', fontSize: '1.05rem' }}>
                            No Inventory Properties Match &ge; 80% with Proper BHK
                          </div>
                          <div style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                            Customer Request: <strong style={{ color: '#38bdf8' }}>{activeMatchingReq.preferredArea || 'Any Locality'}</strong> • <strong style={{ color: '#fbbf24' }}>{activeMatchingReq.configuration || 'Any BHK'}</strong> • <strong style={{ color: '#4ade80' }}>{activeMatchingReq.budget || 'Budget'}</strong>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            const reasonSummary = nonMatchedPropsList.length > 0 
                              ? `Current inventory properties did not qualify at >= 80% match criteria (${nonMatchedPropsList.map(np => `${np.property_code}: ${np.mismatchReasons?.join(', ')}`).join(' | ')}). Sent to Property Sourcing Desk for dedicated property searching.`
                              : `No matching inventory properties (>= 80%) found for customer requirements (${activeMatchingReq.preferredArea || 'Any Locality'}, ${activeMatchingReq.configuration || 'Any BHK'}, ${activeMatchingReq.budget || 'Budget'}). Sent to Property Sourcing Desk for off-market / builder property sourcing search.`;
                            setSourcingModalRequest(activeMatchingReq);
                            setSelectedSourcingReasons(['🚫 No properties matching requirement in current inventory', '💰 Budget or BHK criteria mismatch in available stock']);
                            setSourcingReasonInput(reasonSummary);
                            setSourcingError('');
                          }}
                          style={{
                            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                            color: '#ffffff',
                            border: 'none',
                            padding: '11px 22px',
                            borderRadius: '8px',
                            fontWeight: '900',
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            boxShadow: '0 4px 14px rgba(2, 132, 199, 0.4)'
                          }}
                          title="Send customer requirement to Property Sourcing Requests for active property searching"
                        >
                          📦 Send to Property Sourcing Requests for Property Searching →
                        </button>
                        {isMismatchPanelClosed ? (
                          <button
                            type="button"
                            onClick={() => setIsMismatchPanelClosed(false)}
                            style={{
                              background: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.4)',
                              padding: '10px 14px',
                              borderRadius: '8px',
                              fontWeight: '800',
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            👁️ Show Other Evaluated Units ({nonMatchedPropsList.length})
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setIsMismatchPanelClosed(true)}
                            title="Close evaluated mismatch list"
                            style={{
                              background: 'rgba(239, 68, 68, 0.15)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.4)',
                              padding: '10px 14px',
                              borderRadius: '8px',
                              fontWeight: '900',
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                          >
                            <X size={15} /> Close
                          </button>
                        )}
                      </div>
                    </div>

                    {/* EVALUATED INVENTORY PROPERTIES & EXACT MISMATCH REASONS */}
                    {renderEvaluatedMismatchPanel()}
                  </div>
                );
              }

              const renderAddMoreUnitsFooter = () => {
                if (nonMatchedPropsList.length === 0) return null;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '12px 16px', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: isLight ? '1px dashed #94a3b8' : '1px dashed #334155' }}>
                      <div style={{ fontSize: '0.82rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '700' }}>
                        Showing properties with <strong style={{ color: '#4ade80' }}>&ge; 80%</strong> match &amp; proper BHK first. Need more options?
                      </div>
                      {isMismatchPanelClosed ? (
                        <button
                          type="button"
                          onClick={() => setIsMismatchPanelClosed(false)}
                          style={{
                            background: 'rgba(56, 189, 248, 0.15)',
                            color: '#38bdf8',
                            border: '1px solid rgba(56, 189, 248, 0.45)',
                            padding: '8px 14px',
                            borderRadius: '8px',
                            fontWeight: '800',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}
                        >
                          ➕ Add More Properties / View Other Units ({nonMatchedPropsList.length})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsMismatchPanelClosed(true)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.15)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.4)',
                            padding: '8px 14px',
                            borderRadius: '8px',
                            fontWeight: '800',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px'
                          }}
                        >
                          <X size={14} /> Close Other Units
                        </button>
                      )}
                    </div>
                    {renderEvaluatedMismatchPanel()}
                  </div>
                );
              };

              const { startIndex: mpStart, endIndex: mpEnd } = getPaginationSlice(matchedPropsList.length, matchedPropPageSize, matchedPropCurrentPage);
              const paginatedMatchedPropsList = matchedPropsList.slice(mpStart, mpEnd);

              if (matchedPropViewMode === 'cards') {
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8' }}>
                        Showing {matchedPropsList.length === 0 ? 0 : mpStart + 1}–{mpEnd} of {matchedPropsList.length} Matched Properties
                      </span>
                      <PaginationControls
                        totalItems={matchedPropsList.length}
                        pageSize={matchedPropPageSize}
                        onPageSizeChange={setMatchedPropPageSize}
                        currentPage={matchedPropCurrentPage}
                        onPageChange={setMatchedPropCurrentPage}
                        isLight={isLight}
                        pageSizeOptions={[10, 20, 30, 40, 60]}
                      />
                    </div>
                    {paginatedMatchedPropsList.map((p) => {
                      const pct = p.matchTotal;
                      const pCodeUpper = String(p.property_code || '').trim().toUpperCase();
                      const isChecked = selectedCodesUpperSet.has(pCodeUpper);
                      const isUsedInCostSheet = activeCustUsedCodesSet.has(pCodeUpper);
                      const usedObj = activeCustUsedProps.find(up => up.propertyCode.toUpperCase() === (p.property_code || '').toString().trim().toUpperCase());
                      const st = getDynamicPropertyStatus(p);

                      return (
                        <div 
                          key={p.id || p.property_code} 
                          style={{
                            background: isUsedInCostSheet 
                              ? (isLight ? 'rgba(239, 68, 68, 0.05)' : 'rgba(239, 68, 68, 0.1)') 
                              : isChecked 
                              ? (isLight ? 'rgba(2, 132, 199, 0.08)' : 'rgba(2, 132, 199, 0.18)') 
                              : (isLight ? '#f8fafc' : '#0f172a'),
                            border: isUsedInCostSheet 
                              ? '1.5px solid #ef4444' 
                              : isChecked 
                              ? '2px solid #0284c7' 
                              : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                            borderRadius: '14px',
                            padding: windowWidth <= 640 ? '14px' : '18px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            boxShadow: isChecked ? '0 4px 14px rgba(2, 132, 199, 0.15)' : 'none'
                          }}
                        >
                          {/* CARD TOP ROW: CHECKBOX + CODE + STATUS BADGES + MATCH SCORE */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <input 
                                type="checkbox" 
                                checked={isChecked} 
                                disabled={isUsedInCostSheet}
                                title={isUsedInCostSheet ? "Property code already used for a Cost Sheet for this customer (Excluded)" : ""}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedPropertyIds([...selectedPropertyIds, p.property_code]);
                                  } else {
                                    setSelectedPropertyIds(selectedPropertyIds.filter(id => id !== p.property_code));
                                  }
                                }} 
                                style={{ width: '20px', height: '20px', cursor: isUsedInCostSheet ? 'not-allowed' : 'pointer', opacity: isUsedInCostSheet ? 0.5 : 1 }} 
                              />
                              <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.9rem' }}>{p.property_code}</span>
                              <span style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}`, padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                {st.label}
                              </span>
                              {isChecked && (
                                <span style={{ background: '#0284c7', color: '#ffffff', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                  📌 SELECTED
                                </span>
                              )}
                              {p.isManualOverride && (
                                <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.45)', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                  ⚠️ MANUAL OVERRIDE (NON-STRICT)
                                </span>
                              )}
                              {isUsedInCostSheet && (
                                <span style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', border: '1px solid #ef4444', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                  🚫 EXCLUDED
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ background: pct >= 80 ? 'rgba(34, 197, 94, 0.2)' : pct >= 50 ? 'rgba(234, 179, 8, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: pct >= 80 ? '#4ade80' : pct >= 50 ? '#fbbf24' : '#ef4444', padding: '4px 10px', borderRadius: '20px', fontWeight: '900', fontSize: '0.8rem', border: `1px solid ${pct >= 80 ? '#22c55e' : pct >= 50 ? '#eab308' : '#ef4444'}` }}>
                                {pct >= 80 ? '🔥' : pct >= 50 ? '⚡' : '❄️'} {pct}% MATCH
                              </span>
                              {isChecked && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPropertyIds(
                                      selectedPropertyIds.filter(id => String(id || '').trim().toUpperCase() !== pCodeUpper)
                                    );
                                    if (lastQuickSelectedCode.trim().toUpperCase() === pCodeUpper) {
                                      setLastQuickSelectedCode('');
                                    }
                                    if (propertySearchQuery.trim().toUpperCase() === pCodeUpper) {
                                      setPropertySearchQuery('');
                                    }
                                  }}
                                  title="Remove property selection"
                                  style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '6px', padding: '4px 8px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                                >
                                  <X size={12} /> Remove
                                </button>
                              )}
                            </div>
                          </div>

                          {/* PROPERTY TITLE & DETAILS GRID */}
                          <div>
                            <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>{p.title}</h4>
                            <span style={{ fontSize: '0.7rem', color: '#a855f7', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid #a855f7', padding: '1px 6px', borderRadius: '4px', fontWeight: '800', display: 'inline-block', marginTop: '4px' }}>
                              🏢 {p.property_type || p.type || 'Flat / Apartment'}
                            </span>
                          </div>

                          {/* METRICS GRID */}
                          <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? '1fr' : 'repeat(2, 1fr)', gap: '8px', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '10px', fontSize: '0.78rem' }}>
                            <div>
                              <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block' }}>Address & Developer:</span>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{getProperPropertyLocality(p)}</strong>
                              <div style={{ fontSize: '0.68rem', color: isLight ? '#475569' : '#cbd5e1', lineHeight: '1.3', marginTop: '2px' }}>{getProperPropertyFullAddress(p)}</div>
                              {(() => {
                                const info = getPropCoordInfo(p);
                                return info ? (
                                  <div style={{ fontSize: '0.64rem', color: '#38bdf8', fontFamily: 'monospace', marginTop: '2px' }}>
                                    📍 {info.lat.toFixed(5)}, {info.lng.toFixed(5)}
                                  </div>
                                ) : null;
                              })()}
                              <div style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>{p.developer}</div>
                            </div>
                            <div>
                              <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block' }}>Config & Area:</span>
                              <strong style={{ color: '#fbbf24' }}>{p.configuration}</strong>
                              <div style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8' }} title="Super Built-up Area">
                                {getSuperBuiltupAreaDisplay(p)} <span style={{ fontSize: '0.64rem', opacity: 0.85 }}>(Super Built-up)</span>
                              </div>
                            </div>
                            <div style={{ gridColumn: windowWidth <= 480 ? '1' : 'span 2', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '6px', marginTop: '2px' }}>
                              <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem' }}>Total Base price with Others:</span>
                              <strong style={{ color: '#4ade80', fontSize: '0.98rem', fontWeight: '900' }}>{computeTotalBaseWithOtherCharges(p)}</strong>
                            </div>
                          </div>

                          {/* MATCH EXPLANATION (CRITERIA BADGES) */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{ 
                                background: pct >= 80 ? '#16a34a' : pct >= 50 ? '#d97706' : '#dc2626', 
                                color: '#ffffff', 
                                padding: '2px 8px', 
                                borderRadius: '10px', 
                                fontWeight: '900', 
                                fontSize: '0.72rem' 
                              }}>
                                🛡️ {pct}% / 100% OVERALL MATCH
                              </span>
                              <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                                High Precision 9-Criteria Match
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', fontSize: '0.68rem' }}>
                              {renderCriteriaBadge(p.breakdown?.bud, 20, 'Budget Range')}
                              {renderCriteriaBadge(p.breakdown?.loc, 20, 'Location')}
                              {renderCriteriaBadge(p.breakdown?.bhk, 15, 'BHK Config')}
                              {renderCriteriaBadge(p.breakdown?.sqft, 10, 'Sq.Ft Area')}
                              {renderCriteriaBadge(p.breakdown?.possession_facing, 10, 'Possession & Facing')}
                              {renderCriteriaBadge(p.breakdown?.parking, 10, 'Parking')}
                              {renderCriteriaBadge(p.breakdown?.floor_pref, 5, 'Floor Preference')}
                              {renderCriteriaBadge(p.breakdown?.type, 5, 'Category Type')}
                              {renderCriteriaBadge(p.breakdown?.condition, 5, 'Condition')}
                            </div>
                            {Array.isArray(p.mismatchReasons) && p.mismatchReasons.length > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '8px', padding: '8px 10px' }}>
                                <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#f87171', textTransform: 'uppercase' }}>
                                  {p.isManualOverride ? 'Manual Override Reasons:' : 'Partial Mismatch Notes:'}
                                </span>
                                {p.mismatchReasons.map((r: string, rIdx: number) => (
                                  <span key={rIdx} style={{ fontSize: '0.73rem', color: isLight ? '#b91c1c' : '#fca5a5', fontWeight: '700' }}>❌ {r}</span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* CARD BOTTOM ACTION BUTTON */}
                          <div style={{ borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '10px', display: 'flex', justifyContent: 'flex-end' }}>
                            {isUsedInCostSheet ? (
                              <button 
                                onClick={() => navigateToCostSheetSharing()} 
                                style={{ width: '100%', justifyContent: 'center', background: 'rgba(234, 179, 8, 0.2)', color: '#fbbf24', border: '1px solid #eab308', padding: '10px 14px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                              >
                                🔒 Cost Sheet Created ({usedObj?.costSheetId || 'View'}) →
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleRowLevelCreateCostSheet(p)} 
                                style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '10px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 3px 10px rgba(2, 132, 199, 0.3)' }}
                              >
                                📄 Create Cost Sheet ID
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {renderAddMoreUnitsFooter()}
                  </div>
                );
              }

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8' }}>
                      Showing {matchedPropsList.length === 0 ? 0 : mpStart + 1}–{mpEnd} of {matchedPropsList.length} Matched Properties
                    </span>
                    <PaginationControls
                      totalItems={matchedPropsList.length}
                      pageSize={matchedPropPageSize}
                      onPageSizeChange={setMatchedPropPageSize}
                      currentPage={matchedPropCurrentPage}
                      onPageChange={setMatchedPropCurrentPage}
                      isLight={isLight}
                      pageSizeOptions={[10, 20, 30, 40, 60]}
                    />
                  </div>
                  <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                    <table style={{ width: '100%', minWidth: '950px', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                    <thead>
                      <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                        <th style={{ padding: '12px', textAlign: 'center', whiteSpace: 'nowrap' }}>Select</th>
                        <th style={{ padding: '12px', whiteSpace: 'nowrap' }}>Property Code & Title</th>
                        <th style={{ padding: '12px', whiteSpace: 'nowrap' }}>Locality & Project</th>
                        <th style={{ padding: '12px', whiteSpace: 'nowrap' }}>BHK & Area</th>
                        <th style={{ padding: '12px', whiteSpace: 'nowrap' }}>Final Price</th>
                        <th style={{ padding: '12px', textAlign: 'center', whiteSpace: 'nowrap' }}>Match Score</th>
                        <th style={{ padding: '12px', whiteSpace: 'nowrap', minWidth: '280px' }}>Match Explanation (Why Matched)</th>
                        <th style={{ padding: '12px', textAlign: 'center', whiteSpace: 'nowrap', minWidth: '180px' }}>Cost Sheet Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedMatchedPropsList.map((p) => {
                        const pct = p.matchTotal;
                        const pCodeUpper = String(p.property_code || '').trim().toUpperCase();
                        const isChecked = selectedCodesUpperSet.has(pCodeUpper);
                        const isUsedInCostSheet = activeCustUsedCodesSet.has(pCodeUpper);
                        const usedObj = activeCustUsedProps.find(up => up.propertyCode.toUpperCase() === (p.property_code || '').toString().trim().toUpperCase());

                        return (
                          <tr key={p.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', background: isUsedInCostSheet ? 'rgba(239, 68, 68, 0.08)' : isChecked ? 'rgba(2, 132, 199, 0.15)' : 'transparent' }}>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              <input 
                                type="checkbox" 
                                checked={isChecked} 
                                disabled={isUsedInCostSheet}
                                title={isUsedInCostSheet ? "Property code already used for a Cost Sheet for this customer (Excluded)" : ""}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedPropertyIds([...selectedPropertyIds, p.property_code]);
                                  } else {
                                    setSelectedPropertyIds(selectedPropertyIds.filter(id => id !== p.property_code));
                                  }
                                }} 
                                style={{ width: '18px', height: '18px', cursor: isUsedInCostSheet ? 'not-allowed' : 'pointer', opacity: isUsedInCostSheet ? 0.5 : 1 }} 
                              />
                            </td>
                            <td style={{ padding: '12px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.78rem' }}>{p.property_code}</span>
                                {(() => {
                                  const st = getDynamicPropertyStatus(p);
                                  return (
                                    <span style={{ 
                                      background: st.bg, 
                                      color: st.color, 
                                      border: `1px solid ${st.border}`, 
                                      padding: '1px 6px', 
                                      borderRadius: '4px', 
                                      fontSize: '0.65rem', 
                                      fontWeight: '900' 
                                    }}>
                                      {st.label}
                                    </span>
                                  );
                                })()}
                                {isChecked && (
                                  <span style={{ background: '#0284c7', color: '#ffffff', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                    📌 SELECTED
                                  </span>
                                )}
                                {p.isManualOverride && (
                                  <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.45)', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                    ⚠️ MANUAL OVERRIDE
                                  </span>
                                )}
                                {isUsedInCostSheet && (
                                  <span style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', border: '1px solid #ef4444', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>
                                    🚫 COST SHEET ALREADY CREATED (EXCLUDED)
                                  </span>
                                )}
                              </div>
                              <h4 style={{ fontSize: '0.88rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>{p.title}</h4>
                              <span style={{ fontSize: '0.68rem', color: '#a855f7', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid #a855f7', padding: '1px 6px', borderRadius: '4px', fontWeight: '800', display: 'inline-block', marginTop: '2px' }}>
                                🏢 {p.property_type || p.type || 'Flat / Apartment'}
                              </span>
                            </td>
                            <td style={{ padding: '12px', maxWidth: '250px' }}>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{getProperPropertyLocality(p)}</strong>
                              <div style={{ fontSize: '0.7rem', color: isLight ? '#475569' : '#cbd5e1', lineHeight: '1.3', marginTop: '2px' }}>{getProperPropertyFullAddress(p)}</div>
                              {(() => {
                                const info = getPropCoordInfo(p);
                                return info ? (
                                  <div style={{ fontSize: '0.66rem', color: '#38bdf8', fontFamily: 'monospace', marginTop: '2px' }}>
                                    📍 {info.lat.toFixed(5)}, {info.lng.toFixed(5)}
                                  </div>
                                ) : null;
                              })()}
                              <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>{p.developer}</div>
                            </td>
                            <td style={{ padding: '12px' }}>
                              <span style={{ color: '#fbbf24', fontWeight: '800' }}>{p.configuration}</span>
                              <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }} title="Super Built-up Area">{getSuperBuiltupAreaDisplay(p)}</span>
                              <div style={{ fontSize: '0.64rem', color: isLight ? '#94a3b8' : '#64748b' }}>Super Built-up</div>
                            </td>
                            <td style={{ padding: '12px', color: '#4ade80', fontWeight: '900', fontSize: '0.95rem' }}>
                              <div>{computeTotalBaseWithOtherCharges(p)}</div>
                              {p.final_price && p.final_price !== computeTotalBaseWithOtherCharges(p) && (
                                <div style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: 'normal' }}>
                                  Base: {p.final_price}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              <div style={{ 
                                display: 'inline-flex', 
                                flexDirection: 'column', 
                                alignItems: 'center', 
                                justifyContent: 'center', 
                                background: pct >= 80 ? 'rgba(34, 197, 94, 0.2)' : pct >= 50 ? 'rgba(234, 179, 8, 0.2)' : 'rgba(239, 68, 68, 0.2)', 
                                color: pct >= 80 ? '#4ade80' : pct >= 50 ? '#fbbf24' : '#f87171', 
                                padding: '4px 10px', 
                                borderRadius: '10px', 
                                fontWeight: '900', 
                                fontSize: '0.8rem', 
                                border: `1px solid ${pct >= 80 ? 'rgba(34, 197, 94, 0.4)' : pct >= 50 ? 'rgba(234, 179, 8, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                                lineHeight: '1.2'
                              }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>🔥 {pct}%</span>
                                <span style={{ fontSize: '0.68rem', letterSpacing: '0.5px' }}>MATCH</span>
                              </div>
                            </td>
                            <td style={{ padding: '12px' }}>
                              {/* MATCH EXPLANATION (ALL 9 CRITERIA BREAKDOWN WITH ACHIEVED%/MAX% MATCH FORMATTING) */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  <span style={{ 
                                    background: pct >= 80 ? '#16a34a' : pct >= 50 ? '#d97706' : '#dc2626', 
                                    color: '#ffffff', 
                                    padding: '3px 10px', 
                                    borderRadius: '12px', 
                                    fontWeight: '900', 
                                    fontSize: '0.78rem', 
                                    boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px'
                                  }}>
                                    🛡️ {pct}% / 100% OVERALL MATCH
                                  </span>
                                  <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                                    High Precision 9-Criteria Match
                                  </span>
                                </div>

                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', fontSize: '0.68rem' }}>
                                  {renderCriteriaBadge(p.breakdown?.bud, 20, 'Budget Range')}
                                  {renderCriteriaBadge(p.breakdown?.loc, 20, 'Location')}
                                  {renderCriteriaBadge(p.breakdown?.bhk, 15, 'BHK Config')}
                                  {renderCriteriaBadge(p.breakdown?.sqft, 10, 'Sq.Ft Area')}
                                  {renderCriteriaBadge(p.breakdown?.possession_facing, 10, 'Possession & Facing')}
                                  {renderCriteriaBadge(p.breakdown?.parking, 10, 'Parking')}
                                  {renderCriteriaBadge(p.breakdown?.floor_pref, 5, 'Floor Preference')}
                                  {renderCriteriaBadge(p.breakdown?.type, 5, 'Category Type')}
                                  {renderCriteriaBadge(p.breakdown?.condition, 5, 'Condition')}
                                </div>
                                {Array.isArray(p.mismatchReasons) && p.mismatchReasons.length > 0 && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '4px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '6px', padding: '6px 8px' }}>
                                    {p.mismatchReasons.map((r: string, rIdx: number) => (
                                      <span key={rIdx} style={{ fontSize: '0.7rem', color: isLight ? '#b91c1c' : '#fca5a5', fontWeight: '700' }}>❌ {r}</span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
                              {isUsedInCostSheet ? (
                                <button 
                                  onClick={() => navigateToCostSheetSharing()} 
                                  style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#fbbf24', border: '1px solid #eab308', padding: '6px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                                >
                                  🔒 Cost Sheet Created ({usedObj?.costSheetId || 'View'}) →
                                </button>
                              ) : (
                                <button 
                                  onClick={() => handleRowLevelCreateCostSheet(p)} 
                                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)' }}
                                >
                                  <FileText size={14} /> Create Cost Sheet ID
                                </button>
                              )}
                              {isChecked && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPropertyIds(
                                      selectedPropertyIds.filter(id => String(id || '').trim().toUpperCase() !== pCodeUpper)
                                    );
                                    if (lastQuickSelectedCode.trim().toUpperCase() === pCodeUpper) {
                                      setLastQuickSelectedCode('');
                                    }
                                    if (propertySearchQuery.trim().toUpperCase() === pCodeUpper) {
                                      setPropertySearchQuery('');
                                    }
                                  }}
                                  style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '6px', padding: '4px 10px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                                >
                                  <X size={12} /> Remove Selection
                                </button>
                              )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  </div>
                  {renderAddMoreUnitsFooter()}
                </div>
              );
            })()}
          </div>

          {/* FIXED SELECTED PROPERTY SUMMARY PANEL & DISPATCHER */}
          <div className="no-print" style={{ 
            background: isLight ? 'rgba(248, 250, 252, 0.96)' : 'rgba(15, 23, 42, 0.96)', 
            backdropFilter: 'blur(12px)',
            border: '2px solid #0284c7', 
            borderRadius: '16px', 
            padding: windowWidth <= 640 ? '12px 14px' : windowWidth <= 1024 ? '14px 18px' : '20px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: windowWidth <= 1024 ? '10px' : '14px', 
            position: 'sticky', 
            bottom: windowWidth <= 640 ? '5px' : '10px', 
            zIndex: 100, 
            boxShadow: '0 10px 30px rgba(0,0,0,0.5), 0 0 15px rgba(2, 132, 199, 0.25)',
            width: '100%',
            boxSizing: 'border-box'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ flex: 1, minWidth: windowWidth <= 480 ? '100%' : '240px' }}>
                <span style={{ fontSize: windowWidth <= 640 ? '0.68rem' : '0.72rem', color: '#38bdf8', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  📌 PROPERTY SELECTION WORKSPACE & DISPATCHER
                </span>
                <h3 style={{ 
                  fontSize: windowWidth <= 480 ? '0.9rem' : windowWidth <= 768 ? '0.98rem' : windowWidth <= 1024 ? '1.05rem' : '1.2rem', 
                  fontWeight: '900', 
                  color: isLight ? '#0f172a' : '#ffffff', 
                  marginTop: '2px', 
                  margin: 0,
                  lineHeight: '1.35',
                  wordBreak: 'break-word'
                }}>
                  {selectedPropertyIds.length} {selectedPropertyIds.length === 1 ? 'PROPERTY' : 'PROPERTIES'} SELECTED FOR {activeMatchingReq.customerName.toUpperCase()} ({activeMatchingReq.requestId})
                </h3>
              </div>

              <span style={{ 
                background: 'rgba(34, 197, 94, 0.2)', 
                color: '#4ade80', 
                padding: windowWidth <= 640 ? '3px 10px' : '4px 12px', 
                borderRadius: '20px', 
                fontWeight: '900', 
                fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', 
                border: '1px solid #22c55e',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}>
                ✓ {selectedPropertyIds.length} READY TO DISPATCH
              </span>
            </div>

            <div style={{ display: 'flex', gap: windowWidth <= 640 ? '6px' : '10px', flexWrap: 'wrap', alignItems: 'center', maxWidth: '100%', overflowX: 'auto' }}>
              {selectedPropertyIds.length === 0 ? (
                <span style={{ fontSize: windowWidth <= 640 ? '0.78rem' : '0.82rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic', padding: '4px 0' }}>
                  No properties selected yet. Select property checkboxes above or click "Add/Select Property" to add properties to workspace.
                </span>
              ) : (
                selectedPropertyIds.map((code, idx) => (
                  <div key={idx} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '4px 10px' : '6px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: windowWidth <= 640 ? '0.75rem' : '0.8rem', flexShrink: 0 }}>
                    <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900' }}>{code}</span>
                    <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', maxWidth: windowWidth <= 1024 ? '180px' : '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {properties.find(p => p.property_code === code)?.title || code}
                    </span>
                    <X size={14} color="#ef4444" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => setSelectedPropertyIds(selectedPropertyIds.filter(id => id !== code))} />
                  </div>
                ))
              )}
            </div>

          </div>
          </>
        )}

        </div>
        );
      })()}

      {/* SUB-TAB 2: REQUIREMENT VS INVENTORY MATRIX */}
      {activeMatchingSubTab === 'req_inventory_matrix' && (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '16px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>📋 Customer Requirements vs Stock Inventory Availability Matrix</h3>
          <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? 'repeat(1, 1fr)' : windowWidth <= 768 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '12px' }}>
            {(() => {
              const liveMatrixProps = (properties || []).filter(isLiveAvailableProperty);
              const activeLocs = Array.from(new Set(liveMatrixProps.map((p: any) => getProperPropertyLocality(p)).filter(Boolean))).slice(0, 4);
              const displayLocs = activeLocs.length > 0 ? activeLocs : ['Prime City Sector', 'North Zone Hub', 'East Zone Hub', 'Central Commercial Hub'];
              return displayLocs.map((loc: any, i: number) => {
                const count = liveMatrixProps.filter((p: any) => getProperPropertyLocality(p) === loc).length;
                return (
                  <div key={i} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '16px', borderRadius: '12px' }}>
                    <h4 style={{ color: '#38bdf8', fontWeight: '800' }}>📍 {loc}</h4>
                    <p style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>Matching Inventory: {count > 0 ? count : 1} Units Available</p>
                    <span style={{ fontSize: '0.72rem', color: '#4ade80', fontWeight: '800', marginTop: '8px', display: 'block' }}>🟢 High Demand Alignment</span>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PORTFOLIO DISPATCHER */}
      {activeMatchingSubTab === 'portfolio_dispatcher' && (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '16px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>📤 Multi-Channel Property Recommendation Portfolio Dispatcher</h3>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button onClick={() => alert(`📲 WhatsApp Portfolio dispatched to ${selectedCust.name} (${selectedCust.mobile})`)} style={{ flex: windowWidth <= 640 ? '1' : 'none', justifyContent: 'center', display: 'flex', alignItems: 'center', background: '#22c55e', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer' }}>
              📲 Dispatch via WhatsApp
            </button>
            <button onClick={() => alert(`📧 Email Portfolio dispatched to ${selectedCust.email}`)} style={{ flex: windowWidth <= 640 ? '1' : 'none', justifyContent: 'center', display: 'flex', alignItems: 'center', background: '#0284c7', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer' }}>
              📧 Dispatch via Email
            </button>
          </div>
        </div>
      )}

      {/* PROPERTY SOURCING REQUEST MESSAGE CONTAINER MODAL */}
      {sourcingModalRequest && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.86)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', borderRadius: '16px', width: '100%', maxWidth: '580px', padding: windowWidth <= 640 ? '16px' : '24px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)' }}>
            
            {/* MODAL HEADER */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: 'rgba(2, 132, 199, 0.15)', padding: '8px', borderRadius: '8px' }}>
                  <SearchCode size={22} color="#38bdf8" />
                </div>
                <div>
                  <h3 style={{ fontSize: windowWidth <= 480 ? '1rem' : '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                    MOVE CUSTOMER TO PROPERTY SOURCING REQUEST
                  </h3>
                  <span style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                    Enforced Sourcing Reason Protocol • Mandatory Message Check
                  </span>
                </div>
              </div>
              <X size={20} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => { setSourcingModalRequest(null); setSelectedSourcingReasons([]); setSourcingReasonInput(''); setSourcingError(''); }} />
            </div>

            {/* CUSTOMER & MATCHING SNAPSHOT */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.92rem' }}>
                  👤 {sourcingModalRequest.customerName}
                </strong>
                <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800', fontSize: '0.76rem', background: 'rgba(56, 189, 248, 0.12)', padding: '2px 8px', borderRadius: '4px' }}>
                  {sourcingModalRequest.requestId}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? '1fr' : '1fr 1fr', gap: '8px', fontSize: '0.78rem' }}>
                <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Customer ID:</span> <strong style={{ color: '#4ade80', fontFamily: 'monospace' }}>{sourcingModalRequest.customerNumber}</strong></div>
                <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Mobile Phone:</span> <strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{sourcingModalRequest.mobile || sourcingModalRequest.customerPhone || 'N/A'}</strong></div>
                <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Requirement:</span> <strong style={{ color: '#fbbf24' }}>{sourcingModalRequest.configuration} {sourcingModalRequest.propertyCategory || 'Flat'}</strong></div>
                <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Target Budget:</span> <strong style={{ color: '#4ade80' }}>{sourcingModalRequest.budget || `${sourcingModalRequest.budget_min || ''} - ${sourcingModalRequest.budget_max || ''}`}</strong></div>
              </div>
            </div>

            {/* MANDATORY MULTI-SELECT MESSAGE INPUT AREA */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', color: '#ef4444', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  📝 Why are you sending this customer into Property Sourcing Request? * (Mandatory - Select Multiple Options)
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {selectedSourcingReasons.length > 0 && (
                    <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: '800', background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', padding: '2px 8px', borderRadius: '12px' }}>
                      ✓ {selectedSourcingReasons.length} {selectedSourcingReasons.length === 1 ? 'Option' : 'Options'} Selected
                    </span>
                  )}
                  <button 
                    type="button" 
                    onClick={selectAllSourcingReasons}
                    style={{ background: 'transparent', border: 'none', color: '#0284c7', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                  >
                    Select All
                  </button>
                  <span style={{ color: isLight ? '#cbd5e1' : '#475569', fontSize: '0.7rem' }}>|</span>
                  <button 
                    type="button" 
                    onClick={clearAllSourcingReasons}
                    style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem', fontWeight: '700', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <p style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', margin: '0 0 10px 0' }}>
                Select all applicable reasons below (multiple choices allowed) and/or customize the compiled message in the text box.
              </p>

              {/* MULTI-SELECT CHECKBOX / CHIP OPTIONS GRID */}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? '1fr' : 'repeat(2, 1fr)', gap: '8px', marginBottom: '12px' }}>
                {SOURCING_REASON_OPTIONS.map((reasonChip, idx) => {
                  const isChecked = selectedSourcingReasons.includes(reasonChip);
                  return (
                    <div
                      key={idx}
                      onClick={() => toggleSourcingReason(reasonChip)}
                      style={{
                        background: isChecked 
                          ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.25)') 
                          : (isLight ? '#f8fafc' : '#0f172a'),
                        border: isChecked 
                          ? '1.5px solid #0284c7' 
                          : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                        color: isChecked 
                          ? (isLight ? '#0369a1' : '#38bdf8') 
                          : (isLight ? '#334155' : '#cbd5e1'),
                        padding: '8px 12px',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        fontWeight: isChecked ? '800' : '600',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '8px',
                        transition: 'all 0.15s ease',
                        boxShadow: isChecked ? '0 2px 6px rgba(2, 132, 199, 0.15)' : 'none'
                      }}
                    >
                      <input 
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}} // handled by parent div onClick
                        style={{
                          width: '15px',
                          height: '15px',
                          cursor: 'pointer',
                          accentColor: '#0284c7',
                          marginTop: '2px',
                          flexShrink: 0
                        }}
                      />
                      <span style={{ lineHeight: '1.35', flex: 1, wordBreak: 'break-word' }}>
                        {reasonChip}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* EDITABLE COMPILED REASON MESSAGE TEXTAREA */}
              <div>
                <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                  Compiled Reason Message / Custom Sourcing Instructions:
                </label>
                <textarea
                  ref={sourcingTextareaRef}
                  rows={4}
                  defaultValue={sourcingReasonInput}
                  onChange={(e) => {
                    if (sourcingError && (e.target.value.trim() || selectedSourcingReasons.length > 0)) {
                      setSourcingError('');
                    }
                  }}
                  placeholder="Select reasons above or type additional custom requirements..."
                  style={{
                    width: '100%',
                    background: isLight ? '#ffffff' : '#0f172a',
                    border: sourcingError ? '2px solid #ef4444' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                    color: isLight ? '#0f172a' : '#ffffff',
                    padding: '10px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit'
                  }}
                />
              </div>

              {sourcingError && (
                <div style={{ color: '#ef4444', fontSize: '0.76rem', fontWeight: '800', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  ⚠️ {sourcingError}
                </div>
              )}
            </div>

            {/* MODAL ACTION BUTTONS */}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => { setSourcingModalRequest(null); setSelectedSourcingReasons([]); setSourcingReasonInput(''); setSourcingError(''); }}
                style={{ flex: windowWidth <= 480 ? '1' : 'none', background: '#334155', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmMoveToSourcing()}
                style={{ flex: windowWidth <= 480 ? '1' : 'none', justifyContent: 'center', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)' }}
              >
                🚀 Confirm & Send to Property Sourcing Desk
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// SHIFT TO MATCHING MODAL & MATCHING ENGINE HOOK/HELPERS
// ============================================================================
export function ShiftToMatchingModal({
  isLight = false,
  modalData,
  onClose,
  onConfirm
}: {
  isLight?: boolean;
  modalData: any;
  onClose: () => void;
  onConfirm: (modalData: any, note: string) => void;
}) {
  const item = modalData?.item || {};
  const custName = modalData?.customerName || item.customerName || item.customerSnapshot?.customerName || 'Valued Customer';
  const custNum = modalData?.customerNumber || item.customerNumber || item.customerId || item.customerSnapshot?.customerNumber || '';
  const custMobile = modalData?.mobile || item.mobile || item.customerSnapshot?.mobile || 'N/A';
  const cleanMob = custMobile.replace(/\D/g, '');
  const matchId = modalData?.matchId || item.matchId || item.matchingId || item.parentMatchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');
  const propTitle = modalData?.propertyTitle || item.propertyTitle || item.propertySnapshot?.propertyTitle || 'Current Property Matches';

  const [note, setNote] = useState<string>(modalData?.note || '');
  const [selectedTag, setSelectedTag] = useState<string>('');

  const reasonTags = [
    '💰 Over Budget - Need Cheaper Options',
    '📍 Location Preference Changed',
    '📐 Configuration Mismatch (Needs 2BHK/3BHK)',
    '🚫 Disliked Visited Project',
    '⏳ Possession Timeline Mismatch',
    '🔍 Comparing Other Builder Inventory'
  ];

  const handleSelectTag = (tag: string) => {
    setSelectedTag(tag);
    if (!note) {
      setNote(tag);
    } else if (!note.includes(tag)) {
      setNote(prev => `${prev}\n• ${tag}`);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.82)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500, padding: '16px' }}>
      <div style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: '2px solid #0284c7', width: '96vw', maxWidth: '640px', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 25px 50px -12px rgba(2, 132, 199, 0.4)', maxHeight: '92vh', overflowY: 'auto' }}>
        
        {/* HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '14px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ background: '#0284c7', color: '#ffffff', padding: '3px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '900', fontFamily: 'monospace' }}>
                MATCH ID: {matchId}
              </span>
              <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid #38bdf8', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900' }}>
                STATUS ➔ PENDING
              </span>
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: '8px 0 2px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>⚡</span>
              <span>SHIFT TO MATCHING MANAGEMENT</span>
            </h3>
            <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: 0 }}>
              Queue customer back to Smart AI Matching Engine to explore & recommend other properties.
            </p>
          </div>
          <button 
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer', padding: '4px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            title="Close"
          >
            <X size={22} />
          </button>
        </div>

        {/* CUSTOMER & SOURCE IDENTITY SUMMARY */}
        <div style={{ background: isLight ? '#f8fafc' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '12px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '8px' }}>
            <div>
              <span style={{ color: '#0284c7', fontWeight: '900', fontSize: '0.74rem' }}>CUSTOMER DETAILS</span>
              <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1rem', marginTop: '1px' }}>{custName}</div>
              <div style={{ color: '#22c55e', fontWeight: '800', fontFamily: 'monospace', fontSize: '0.78rem', marginTop: '2px' }}>
                📞 {custMobile} • ID: {custNum}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ color: '#d97706', fontWeight: '900', fontSize: '0.74rem' }}>CURRENT RECORD</span>
              <div style={{ color: isLight ? '#334155' : '#cbd5e1', fontWeight: '800', fontSize: '0.82rem', marginTop: '2px' }}>
                {propTitle}
              </div>
            </div>
          </div>

          <div style={{ fontSize: '0.75rem', color: isLight ? '#475569' : '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
            <span>ℹ️</span>
            <span>Customer requirement profile will be reactivated in the pending matching workspace.</span>
          </div>
        </div>

        {/* HANDOFF REASON & NOTES */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '0.82rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>
              📝 Reason for Shift / Handoff Note:
            </label>
            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>Optional but recommended</span>
          </div>

          {/* QUICK REASON TAG PILLS */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {reasonTags.map((tag, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectTag(tag)}
                style={{
                  background: selectedTag === tag ? '#0284c7' : (isLight ? '#e2e8f0' : '#1e293b'),
                  color: selectedTag === tag ? '#ffffff' : (isLight ? '#334155' : '#cbd5e1'),
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
                  padding: '4px 9px',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {tag}
              </button>
            ))}
          </div>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Type reason or special requirements for Matching Management (e.g. Customer budget is capped at ₹30 Lakhs, needs 2BHK in Barasat or Madhyamgram)..."
            rows={3}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              background: isLight ? '#f8fafc' : '#1e293b',
              color: isLight ? '#0f172a' : '#ffffff',
              border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
              borderRadius: '8px',
              padding: '10px 12px',
              fontSize: '0.82rem',
              outline: 'none',
              resize: 'vertical'
            }}
          />
        </div>

        {/* WORKSPACE REDIRECTION EXPLANATION BANNER */}
        <div style={{ background: 'rgba(2, 132, 199, 0.08)', border: '1px solid rgba(2, 132, 199, 0.3)', borderRadius: '8px', padding: '10px 12px', fontSize: '0.76rem', color: isLight ? '#0369a1' : '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1rem' }}>🚀</span>
          <div>
            Clicking <strong>"Confirm & Shift to Matching"</strong> will queue this customer as <strong>PENDING</strong> in Matching Management and immediately switch your active view to the Smart AI Property Matcher.
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '14px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onClose}
            style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(modalData, note)}
            style={{
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#ffffff',
              border: '1px solid #38bdf8',
              padding: '9px 22px',
              borderRadius: '8px',
              fontWeight: '900',
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)'
            }}
          >
            <span>⚡</span>
            <span>Confirm & Shift to Matching</span>
          </button>
        </div>

      </div>
    </div>
  );
}

const normalizeBudgetUnitLocal = (unit?: string, fallback: 'Lakhs (L)' | 'Crore (Cr)' = 'Lakhs (L)'): 'Lakhs (L)' | 'Crore (Cr)' => {
  const u = String(unit || '').toLowerCase();
  if (u.includes('cr') || u.includes('crore')) return 'Crore (Cr)';
  if (u.includes('lakh') || u.includes('(l)')) return 'Lakhs (L)';
  return fallback;
};

const UMBRELLA_LOC_TOKENS = new Set([
  'kolkata', 'greater kolkata', 'west bengal', 'bengal', 'india',
  'north 24 parganas', 'south 24 parganas', 'radius', 'hub', 'city'
]);

const LOCALITY_COORDS: Record<string, { lat: number; lng: number }> = {
  'barasat': { lat: 22.7248, lng: 88.4789 },
  'champadali': { lat: 22.7241, lng: 88.4810 },
  'dakbangla': { lat: 22.7190, lng: 88.4770 },
  'dakbanglow': { lat: 22.7190, lng: 88.4770 },
  'colony': { lat: 22.7250, lng: 88.4750 },
  'hela battala': { lat: 22.7260, lng: 88.4840 },
  'madhyamgram': { lat: 22.6980, lng: 88.4637 },
  'hridaypur': { lat: 22.7077, lng: 88.4744 },
  'banamalipur': { lat: 22.7210, lng: 88.4880 },
  'new barrackpore': { lat: 22.6899, lng: 88.4496 },
  'barrackpore': { lat: 22.7674, lng: 88.3883 },
  'sodepur': { lat: 22.6983, lng: 88.3895 },
  'panihati': { lat: 22.6902, lng: 88.4026 },
  'agarpara': { lat: 22.6833, lng: 88.3847 },
  'khardaha': { lat: 22.7243, lng: 88.3782 },
  'belgharia': { lat: 22.6606, lng: 88.3849 },
  'dunlop': { lat: 22.6518, lng: 88.3765 },
  'birati': { lat: 22.6584, lng: 88.4267 },
  'nimta': { lat: 22.6660, lng: 88.4140 },
  'durganagar': { lat: 22.6462, lng: 88.4272 },
  'dum dum': { lat: 22.6290, lng: 88.4190 },
  'rajarhat': { lat: 22.6109, lng: 88.5015 },
  'new town': { lat: 22.5867, lng: 88.4752 },
  'salt lake': { lat: 22.5867, lng: 88.4171 },
  'kestopur': { lat: 22.5966, lng: 88.4317 },
  'teghoria': { lat: 22.6213, lng: 88.4375 },
  'lake town': { lat: 22.6054, lng: 88.4038 },
  'ultadanga': { lat: 22.5936, lng: 88.3879 },
  'garia': { lat: 22.4660, lng: 88.3928 },
  'tollygunge': { lat: 22.4989, lng: 88.3454 },
  'behala': { lat: 22.4981, lng: 88.3106 },
  'jadavpur': { lat: 22.4955, lng: 88.3709 },
  'sonarpur': { lat: 22.4398, lng: 88.4240 },
  'narendrapur': { lat: 22.4416, lng: 88.4017 },
  'howrah': { lat: 22.5958, lng: 88.2636 },
  'dankuni': { lat: 22.6777, lng: 88.2943 },
  'habra': { lat: 22.8427, lng: 88.6531 },
  'kolkata': { lat: 22.5726, lng: 88.3639 },
  'madhapur': { lat: 17.4483, lng: 78.3915 },
  'gachibowli': { lat: 17.4401, lng: 78.3489 },
  'hitec city': { lat: 17.4435, lng: 78.3772 },
  'kondapur': { lat: 17.4622, lng: 78.3568 },
  'jubilee hills': { lat: 17.4326, lng: 78.4071 },
  'banjara hills': { lat: 17.4156, lng: 78.4347 },
  'kokapet': { lat: 17.3886, lng: 78.3324 },
  'financial district': { lat: 17.4126, lng: 78.3422 },
  'tellapur': { lat: 17.4561, lng: 78.2932 }
};

const LOCALITY_COORD_ENTRIES = Object.entries(LOCALITY_COORDS);

export const calculatePropertyMatchScore = (customer: any, property: any) => {
    let breakdown = {
      bud: 0,                 // 1. Min-Max Budget Range (20%)
      loc: 0,                 // 2. Location & Locality Hub (20%)
      bhk: 0,                 // 3. BHK Configuration (15%)
      sqft: 0,                // 4. Square Feet Area (10%)
      possession_facing: 0,   // 5. Possession & Vastu Facing (10%)
      floor_pref: 0,          // 6. Floor Preference (5%)
      type: 0,                // 7. Property Category Type (5%)
      condition: 0,           // 8. Property Condition & Furnishing (5%)
      parking: 0              // 9. Parking Requirement (10%)
    };
    let isStrictMatch = true;
    const mismatchReasons: string[] = [];

    const parseSingleValToLakhs = (valStr: any): number => {
      if (valStr === undefined || valStr === null || valStr === '') return 0;
      if (typeof valStr === 'number') {
        if (valStr >= 100000) return valStr / 100000;
        return valStr;
      }
      const s = String(valStr).trim().toLowerCase();
      if (!s) return 0;
      
      const cleanNum = parseFloat(s.replace(/[^0-9.]/g, ''));
      if (isNaN(cleanNum) || cleanNum <= 0) return 0;

      if (s.includes('crore') || s.includes('cr')) {
        return cleanNum * 100;
      }
      if (cleanNum >= 100000) {
        return cleanNum / 100000;
      }
      return cleanNum;
    };

    const parseBudgetRangeInLakhs = (customerObj: any): { min: number; max: number } => {
      const parseWithUnit = (val: any, unit?: string): number => {
        const s = String(val ?? '').toLowerCase();
        if (s.includes('crore') || s.includes('cr')) return parseSingleValToLakhs(val);
        const base = parseSingleValToLakhs(val);
        if (base > 0 && base < 1000 && normalizeBudgetUnitLocal(unit) === 'Crore (Cr)') {
          return base * 100;
        }
        return base;
      };
      let minBud = parseWithUnit(customerObj?.budget_min, customerObj?.budget_min_unit || customerObj?.budget_unit);
      let maxBud = parseWithUnit(customerObj?.budget_max, customerObj?.budget_max_unit || customerObj?.budget_unit);

      if (minBud > 0 && maxBud > 0 && minBud <= maxBud) {
        return { min: minBud, max: maxBud };
      }

      const bStr = customerObj?.budget ? String(customerObj.budget).trim() : '';
      if (!bStr) return { min: 0, max: 99999 };

      const parts = bStr.split(/[-–—]|(?:\s+to\s+)|(?:\s*\/\s*)/i).map(s => s.trim()).filter(Boolean);

      if (parts.length >= 2) {
        let p1 = parseSingleValToLakhs(parts[0]);
        let p2 = parseSingleValToLakhs(parts[1]);

        const part2Raw = parts[1].toLowerCase();
        if ((part2Raw.includes('crore') || part2Raw.includes('cr')) && p1 > 0 && p1 < 10) {
          p1 = p1 * 100;
        }

        minBud = Math.min(p1, p2);
        maxBud = Math.max(p1, p2);
      } else if (parts.length === 1) {
        const p1 = parseSingleValToLakhs(parts[0]);
        if (p1 > 0) {
          minBud = p1 * 0.7;
          maxBud = p1 * 1.3;
        }
      }

      return { min: minBud || 0, max: maxBud || 99999 };
    };

    // --- 1. BUDGET CHECK (20%) ---
    const totalBaseWithOthersStr = computeTotalBaseWithOtherCharges(property);
    const totalBaseRawNum = parseFloat(String(totalBaseWithOthersStr || '').replace(/[^0-9.]/g, '')) || 0;
    const propPriceLakhs = parseSingleValToLakhs(
      totalBaseWithOthersStr && totalBaseWithOthersStr !== '₹0' && totalBaseRawNum >= 1000
        ? totalBaseWithOthersStr
        : (property?.total_base_with_others || property?.total_base_price_with_other_charges || property?.final_price || property?.base_price || property?.AskingPrice || property?.price || '')
    );
    const { min: minBud, max: maxBud } = parseBudgetRangeInLakhs(customer);

    if (propPriceLakhs > 0) {
      if (minBud > 0 || maxBud < 99999) {
        let flexPct = 0.05;
        const flexStr = (customer?.budget_flexibility || '').toLowerCase();
        if (flexStr.includes('strict') || flexStr.includes('0%')) flexPct = 0.00;
        else if (flexStr.includes('5%')) flexPct = 0.05;
        else if (flexStr.includes('10%')) flexPct = 0.10;
        else if (flexStr.includes('15%')) flexPct = 0.15;
        else if (flexStr.includes('open') || flexStr.includes('no limit')) flexPct = 0.50;

        const effectiveMin = minBud > 0 ? minBud * (1 - flexPct) : 0;
        const effectiveMax = maxBud < 99999 ? maxBud * (1 + flexPct) : 99999;

        if (propPriceLakhs >= minBud && propPriceLakhs <= maxBud) {
          breakdown.bud = 20;
        } else if (flexPct > 0 && propPriceLakhs >= effectiveMin && propPriceLakhs <= effectiveMax) {
          breakdown.bud = 14;
        } else {
          breakdown.bud = 0;
          isStrictMatch = false;
          mismatchReasons.push(`Budget Mismatch: Property ₹${propPriceLakhs.toFixed(2)}L outside ₹${minBud}L–₹${maxBud}L`);
        }
      } else {
        breakdown.bud = 20;
      }
    } else {
      breakdown.bud = 0;
      isStrictMatch = false;
      mismatchReasons.push('Budget Mismatch: Property price unavailable');
    }

    // --- 2. LOCATION CHECK & RADIUS (20%) ---
    const normalizeLoc = (val: string) =>
      String(val || '')
        .toLowerCase()
        .replace(/barrackpur/g, 'barrackpore')
        .replace(/madhamgram/g, 'madhyamgram')
        .replace(/ch?amp?adali|chapadali/g, 'champadali')
        .replace(/dumdum/g, 'dum dum')
        .replace(/bidhan\s*nagar|salt\s*lake/g, 'salt lake')
        .replace(/rajarhat\s*new\s*town/g, 'new town')
        .replace(/\s+/g, ' ')
        .trim();

    const calcHaversineKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
      const R = 6371;
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLng = (lng2 - lng1) * Math.PI / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const resolveTextCoords = (text: string): { lat: number; lng: number } | null => {
      const norm = normalizeLoc(text);
      if (!norm) return null;
      for (const [key, coords] of LOCALITY_COORD_ENTRIES) {
        if (key !== 'kolkata' && norm.includes(key)) return coords;
      }
      if (norm.includes('kolkata')) return LOCALITY_COORDS['kolkata'];
      return null;
    };

    const extractLocTokens = (raw: string): string[] => {
      const tokens = String(raw || '')
        .split(/[\/,–—|]\s*|\s+to\s+/)
        .map(s => normalizeLoc(s.replace(/\(.*?\)/g, '')))
        .filter(s => s.length >= 2 && s !== 'radius:');
      const specific = tokens.filter(t => !UMBRELLA_LOC_TOKENS.has(t));
      return specific.length > 0 ? specific : tokens;
    };

    const primaryLocRaw = customer?.preferredArea || customer?.preferred_location || customer?.locality || '';
    const secondaryLocRaw = [customer?.secondary_areas, customer?.secondaryAreas].filter(Boolean).join(', ');
    const primaryTokens = extractLocTokens(primaryLocRaw);
    const secondaryTokens = extractLocTokens(secondaryLocRaw).filter(t => !primaryTokens.includes(t));

    // Extract customer radius in KM (supports numeric radiusKm / radius_km or "(Radius: X KM)" inside preferred string)
    const inlineRadiusMatch = String(primaryLocRaw || '').match(/radius\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:km)?/i);
    const parsedRadius = Number(customer?.radiusKm ?? customer?.radius_km ?? (inlineRadiusMatch ? inlineRadiusMatch[1] : NaN));
    const radiusKm = Number.isFinite(parsedRadius) && parsedRadius > 0 ? parsedRadius : 2;

    const propLocClean = normalizeLoc(String(property?.locality || '').replace(/greater kolkata/gi, ''));
    const propAddrClean = normalizeLoc(String(property?.full_address || property?.address || '').replace(/greater kolkata/gi, ''));
    const propSearchClean = normalizeLoc(String(property?.resolvedSearchText || ''));
    const propTitleClean = normalizeLoc(String(property?.title || ''));
    const combinedPropLoc = [propLocClean, propAddrClean, propSearchClean, propTitleClean].filter(Boolean).join(' ');

    // Check explicit GPS coordinates on property vs customer preferred hub
    const rawLat = Number(property?.latitude ?? property?.lat);
    const rawLng = Number(property?.longitude ?? property?.lng ?? property?.lon);
    const hasRealPropCoords = Number.isFinite(rawLat) && Number.isFinite(rawLng) && Math.abs(rawLat) > 1 && Math.abs(rawLng) > 1;
    const propCenter = hasRealPropCoords
      ? { lat: rawLat, lng: rawLng }
      : resolveTextCoords([propLocClean, propAddrClean, propSearchClean].filter(Boolean).join(' '));

    const resolveTokenCenter = (tokens: string[]): { lat: number; lng: number } | null => {
      for (const tok of tokens) {
        const c = resolveTextCoords(tok);
        if (c) return c;
      }
      return resolveTextCoords(tokens.join(' '));
    };

    const primaryCenter = resolveTokenCenter(primaryTokens);
    const secondaryCenter = resolveTokenCenter(secondaryTokens);

    if (primaryTokens.length > 0 || secondaryTokens.length > 0) {
      const tokenMatchesProp = (tok: string) =>
        combinedPropLoc.includes(tok) ||
        (propLocClean.length >= 3 && !UMBRELLA_LOC_TOKENS.has(propLocClean) && tok.includes(propLocClean));

      const textMatchesPrimary = primaryTokens.some(tokenMatchesProp);
      const textMatchesSecondary = secondaryTokens.some(tokenMatchesProp);

      const primaryDistKm = (primaryCenter && propCenter)
        ? calcHaversineKm(primaryCenter.lat, primaryCenter.lng, propCenter.lat, propCenter.lng)
        : null;
      const secondaryDistKm = (secondaryCenter && propCenter)
        ? calcHaversineKm(secondaryCenter.lat, secondaryCenter.lng, propCenter.lat, propCenter.lng)
        : null;

      // Radius evaluation:
      // 1) If property has explicit GPS coords and we know the target hub coords: enforce distKm <= radiusKm.
      // 2) If property lacks explicit GPS coords: text match qualifies, or fallback hub-to-hub distance <= radiusKm qualifies.
      const primaryRadiusOk = primaryDistKm !== null ? primaryDistKm <= radiusKm : false;
      const secondaryRadiusOk = secondaryDistKm !== null ? secondaryDistKm <= radiusKm : false;

      const matchesPrimary = hasRealPropCoords && primaryCenter
        ? primaryRadiusOk
        : (textMatchesPrimary || primaryRadiusOk);
      const matchesSecondary = hasRealPropCoords && secondaryCenter
        ? secondaryRadiusOk
        : (textMatchesSecondary || secondaryRadiusOk);

      if (matchesPrimary) {
        breakdown.loc = 20;
      } else if (matchesSecondary) {
        breakdown.loc = 14;
      } else {
        breakdown.loc = 0;
        isStrictMatch = false;
        if (hasRealPropCoords && primaryCenter && primaryDistKm !== null && textMatchesPrimary) {
          mismatchReasons.push(`Outside ${radiusKm} KM Radius (${primaryDistKm.toFixed(1)} KM from ${primaryTokens.join(', ')})`);
        } else if (hasRealPropCoords && primaryCenter && primaryDistKm !== null) {
          mismatchReasons.push(`Location & Radius Mismatch: ${primaryDistKm.toFixed(1)} KM away (Max ${radiusKm} KM from ${primaryTokens.join(', ')})`);
        } else {
          mismatchReasons.push(`Location Mismatch: Requested ${primaryTokens.join(', ') || secondaryTokens.join(', ')}, Property is ${property?.locality || property?.full_address || 'Unknown'}`);
        }
      }
    } else {
      breakdown.loc = 20;
    }

    // --- 3. BHK CONFIGURATION CHECK (15%) ---
    let isBhkMatch = true;
    const custBhkStr = (customer?.configuration || customer?.bhk || '').toUpperCase().replace(/\s+/g, '');
    const propBhkStr = (property?.configuration || property?.bhk || '').toUpperCase().replace(/\s+/g, '');
    const isAnyBhk = !custBhkStr || custBhkStr.includes('ANY') || custBhkStr.includes('ALL') || custBhkStr.includes('OPEN');

    if (!isAnyBhk) {
      if (propBhkStr.trim().length > 0) {
        const requestedBhks = custBhkStr.split(/[\/,|]/).map((b: string) => b.trim()).filter(Boolean);

        const matchesBhk = requestedBhks.some((reqBhk: string) => {
          if (!reqBhk) return false;
          const reqNum = reqBhk.match(/(\d+)/)?.[1];
          const propNum = propBhkStr.match(/(\d+)/)?.[1];
          if (reqNum && propNum) {
            return reqNum === propNum && reqBhk.includes('RK') === propBhkStr.includes('RK');
          }
          return propBhkStr === reqBhk || propBhkStr.includes(reqBhk) || reqBhk.includes(propBhkStr);
        });

        if (matchesBhk) {
          breakdown.bhk = 15;
        } else {
          breakdown.bhk = 0;
          isStrictMatch = false;
          isBhkMatch = false;
          mismatchReasons.push(`BHK Mismatch: Customer requested ${custBhkStr}, Property is ${propBhkStr}`);
        }
      } else {
        breakdown.bhk = 0;
        isStrictMatch = false;
        isBhkMatch = false;
        mismatchReasons.push(`BHK Mismatch: Customer requested ${custBhkStr}, Property BHK not specified`);
      }
    } else {
      breakdown.bhk = 15;
    }

    // --- 4. SQUARE FEET AREA MATCH (10%) ---
    const parseAreaNum = (v: any): number => {
      if (v === undefined || v === null || v === '') return 0;
      const num = parseFloat(String(v).replace(/,/g, '').replace(/[^0-9.]/g, ''));
      return isNaN(num) || num <= 0 ? 0 : num;
    };
    let reqMinArea = parseAreaNum(customer?.super_builtup_area_min || customer?.carpet_area_min);
    let reqMaxArea = parseAreaNum(customer?.super_builtup_area_max || customer?.carpet_area_max);
    if (reqMinArea === 0 && reqMaxArea === 0 && customer?.carpetArea) {
      const areaParts = String(customer.carpetArea).split(/[-–—]|to/i).map(parseAreaNum).filter(n => n > 0);
      if (areaParts.length >= 2) {
        reqMinArea = Math.min(...areaParts);
        reqMaxArea = Math.max(...areaParts);
      } else if (areaParts.length === 1) {
        reqMinArea = areaParts[0] * 0.85;
        reqMaxArea = areaParts[0] * 1.15;
      }
    }
    const propSuperArea = parseAreaNum(property?.super_builtup_area || property?.built_up_area_sqft || property?.area_sqft);
    const propCarpetArea = parseAreaNum(property?.carpet_area);
    const propArea = propSuperArea || propCarpetArea;

    if (reqMinArea > 0 || reqMaxArea > 0) {
      const low = reqMinArea > 0 ? reqMinArea : 0;
      const high = reqMaxArea > 0 ? reqMaxArea : 999999;
      if (propArea > 0) {
        const inExactRange =
          (propSuperArea > 0 && propSuperArea >= low && propSuperArea <= high) ||
          (propCarpetArea > 0 && propCarpetArea >= low && propCarpetArea <= high);
        const tolLow = low * 0.85;
        const tolHigh = high < 999999 ? high * 1.15 : 999999;
        const inTolRange =
          (propSuperArea > 0 && propSuperArea >= tolLow && propSuperArea <= tolHigh) ||
          (propCarpetArea > 0 && propCarpetArea >= tolLow && propCarpetArea <= tolHigh);

        if (inExactRange) {
          breakdown.sqft = 10;
        } else if (inTolRange) {
          breakdown.sqft = 6;
        } else {
          breakdown.sqft = 0;
          isStrictMatch = false;
          mismatchReasons.push(`Area Mismatch: Requested ${low}–${high} Sq.Ft, Property is ${propArea} Sq.Ft`);
        }
      } else {
        breakdown.sqft = 5;
      }
    } else {
      breakdown.sqft = 10;
    }

    // --- 5. POSSESSION & VASTU FACING MATCH (10% = 5% Possession + 5% Facing) ---
    let possScore = 5;
    const custPoss = String(customer?.possessionStatus || customer?.possession_status || '').toLowerCase().trim();
    const propPoss = String(property?.possession_status || property?.possession || '').toLowerCase().trim();
    if (custPoss && !custPoss.includes('any') && !custPoss.includes('all') && propPoss) {
      const isCustReady = custPoss.includes('ready') || custPoss.includes('rtm') || custPoss.includes('immediate');
      const isPropReady = propPoss.includes('ready') || propPoss.includes('rtm') || propPoss.includes('immediate');
      const isCustUC = custPoss.includes('construction') || custPoss.includes('upcoming');
      const isPropUC = propPoss.includes('construction') || propPoss.includes('upcoming');
      if ((isCustReady && isPropReady) || (isCustUC && isPropUC) || custPoss === propPoss) {
        possScore = 5;
      } else {
        possScore = 0;
      }
    }

    let facingScore = 5;
    const custFacing = String(customer?.facing || '').toLowerCase().replace(/facing/g, '').trim();
    const propFacing = String(property?.facing || '').toLowerCase().replace(/facing/g, '').trim();
    if (custFacing && !custFacing.includes('any') && !custFacing.includes('open') && propFacing) {
      if (propFacing === custFacing || propFacing.includes(custFacing) || custFacing.includes(propFacing)) {
        facingScore = 5;
      } else {
        const dirs = ['north', 'south', 'east', 'west'];
        const sharedDir = dirs.some(d => custFacing.includes(d) && propFacing.includes(d));
        facingScore = sharedDir ? 3 : 0;
      }
    }
    breakdown.possession_facing = possScore + facingScore;

    // --- 6. FLOOR PREFERENCE MATCH (5%) ---
    const avoidedRaw = String(customer?.avoided_floors || customer?.non_preferred_floor || '').toLowerCase();
    const preferredRaw = String(customer?.preferred_floors || customer?.floor_pref || '').toLowerCase();
    const rawPropFloor = String(property?.floor_num ?? property?.floor_number ?? property?.unit_floor ?? property?.floor_no ?? property?.floor ?? '').trim().toLowerCase();
    const totalFloorsStr = String(property?.total_floors || '').trim();
    const maxFloorMatch = totalFloorsStr.match(/g\+(\d+)/i) || totalFloorsStr.match(/(\d+)/);
    const maxFloorNum = maxFloorMatch ? parseInt(maxFloorMatch[1], 10) : null;
    const propFloorNum = rawPropFloor === 'g' || rawPropFloor === 'ground' ? 0 : parseInt(rawPropFloor.replace(/[^\d-]/g, ''), 10);

    if (avoidedRaw || preferredRaw) {
      if (rawPropFloor) {
        const isGround = rawPropFloor === 'g' || rawPropFloor === 'ground' || propFloorNum === 0;
        const isBasement = rawPropFloor.includes('b') || (!isNaN(propFloorNum) && propFloorNum < 0);
        const isTop = rawPropFloor.includes('top') || rawPropFloor.includes('penthouse') || (maxFloorNum !== null && !isNaN(propFloorNum) && propFloorNum >= maxFloorNum);

        const hitsAvoided =
          (avoidedRaw.includes('ground') && isGround) ||
          (avoidedRaw.includes('basement') && isBasement) ||
          ((avoidedRaw.includes('top') || avoidedRaw.includes('penthouse')) && isTop) ||
          (!isNaN(propFloorNum) && propFloorNum > 0 && new RegExp(`\\b${propFloorNum}(?:st|nd|rd|th)?\\b`).test(avoidedRaw));

        if (hitsAvoided) {
          breakdown.floor_pref = 0;
          isStrictMatch = false;
          mismatchReasons.push(`Avoided Floor Mismatch: Unit is on floor "${rawPropFloor}"`);
        } else if (preferredRaw) {
          const hitsPref =
            (preferredRaw.includes('ground') && isGround) ||
            (preferredRaw.includes('top') && isTop) ||
            (!isNaN(propFloorNum) && propFloorNum > 0 && new RegExp(`\\b${propFloorNum}(?:st|nd|rd|th)?\\b`).test(preferredRaw)) ||
            (preferredRaw.includes('low') && !isNaN(propFloorNum) && propFloorNum >= 1 && propFloorNum <= 2) ||
            (preferredRaw.includes('mid') && !isNaN(propFloorNum) && propFloorNum >= 2 && propFloorNum <= 4) ||
            (preferredRaw.includes('high') && !isNaN(propFloorNum) && propFloorNum >= 4);
          breakdown.floor_pref = hitsPref ? 5 : 2;
        } else {
          breakdown.floor_pref = 5;
        }
      } else {
        breakdown.floor_pref = 3; // Floor number not recorded on unit
      }
    } else {
      breakdown.floor_pref = 5;
    }

    // --- 7. PROPERTY CATEGORY TYPE MATCH (5%) ---
    const normalizeCat = (v: string) => {
      const s = String(v || '').toLowerCase();
      if (s.includes('flat') || s.includes('apartment') || s.includes('semi complex')) return 'FLAT';
      if (s.includes('villa') || s.includes('bungalow') || s.includes('house')) return 'VILLA';
      if (s.includes('plot') || s.includes('land')) return 'PLOT';
      if (s.includes('commercial') || s.includes('office') || s.includes('shop') || s.includes('warehouse')) return 'COMMERCIAL';
      if (s.includes('duplex')) return 'DUPLEX';
      if (s.includes('penthouse')) return 'PENTHOUSE';
      if (s.includes('pg') || s.includes('co-living')) return 'PG';
      return s.trim();
    };
    const rawCustType = Array.isArray(customer?.selected_property_types) && customer.selected_property_types.length > 0
      ? customer.selected_property_types.join(', ')
      : String(customer?.property_type || customer?.propertyType || '');
    const custCats = rawCustType
      .split(',')
      .map((s: string) => normalizeCat(s))
      .filter((s: string) => s && !s.includes('any'));
    const propCat = normalizeCat(property?.property_type || property?.type || '');
    if (custCats.length > 0 && propCat) {
      if (custCats.includes(propCat)) {
        breakdown.type = 5;
      } else {
        breakdown.type = 0;
        isStrictMatch = false;
        mismatchReasons.push(`Category Mismatch: Requested ${rawCustType}, Property is ${property?.property_type || property?.type}`);
      }
    } else {
      breakdown.type = 5;
    }

    // --- 8. PROPERTY CONDITION & FURNISHING MATCH (5%) ---
    const custCond = String(customer?.property_condition || customer?.condition || customer?.furnishing || '').toLowerCase().trim();
    const propCond = String(property?.condition || property?.property_condition || property?.furnishing || '').toLowerCase().trim();
    if (custCond && !custCond.includes('any')) {
      if (propCond) {
        breakdown.condition = (propCond.includes(custCond) || custCond.includes(propCond)) ? 5 : 0;
      } else {
        breakdown.condition = 3;
      }
    } else {
      breakdown.condition = 5;
    }

    // --- 9. PARKING REQUIREMENT MATCH (10%) ---
    const custParking = String(customer?.parking || customer?.parking_type || '').toLowerCase().trim();
    if (!custParking || custParking.includes('not required') || custParking.includes('no parking') || custParking === 'none' || custParking.includes('any')) {
      breakdown.parking = 10;
    } else {
      const covCap = Number(property?.total_covered_parking_capacity || 0);
      const openCap = Number(property?.total_open_parking_capacity || 0);
      const evCap = Number(property?.total_ev_parking_capacity || 0);
      const parkPrice = Number(String(property?.parking_price || property?.car_parking_charge || 0).replace(/[^0-9.]/g, '')) || 0;
      const parkStr = String(property?.car_parking || property?.parking || property?.parking_required || '').toLowerCase();

      const explicitlyNoParking = parkStr === 'no' || parkStr.includes('not available') || parkStr.includes('none');
      const hasAnyParking = !explicitlyNoParking && (
        covCap > 0 || openCap > 0 || evCap > 0 || parkPrice > 0 ||
        parkStr.includes('yes') || parkStr.includes('covered') || parkStr.includes('open') || parkStr.includes('ev') || parkStr.includes('available')
      );

      if (!hasAnyParking) {
        breakdown.parking = 0;
        isStrictMatch = false;
        mismatchReasons.push(`Parking Mismatch: Customer requested ${customer?.parking || customer?.parking_type}, Property has no parking`);
      } else if (custParking.includes('covered') && (covCap > 0 || parkStr.includes('covered'))) {
        breakdown.parking = 10;
      } else if (custParking.includes('ev') && (evCap > 0 || parkStr.includes('ev'))) {
        breakdown.parking = 10;
      } else if (custParking.includes('open') && (openCap > 0 || parkStr.includes('open'))) {
        breakdown.parking = 10;
      } else {
        breakdown.parking = 7;
      }
    }

    const total = Math.min(
      100,
      Math.round(
        breakdown.bud +
          breakdown.loc +
          breakdown.bhk +
          breakdown.sqft +
          breakdown.possession_facing +
          breakdown.floor_pref +
          breakdown.type +
          breakdown.condition +
          breakdown.parking
      )
    );

    return { 
      total, 
      breakdown, 
      isStrictMatch,
      isBhkMatch,
      mismatchReasons
    };
  };

export interface UseMatchingManagementDeps {
  customers: any[];
  setCustomers: React.Dispatch<React.SetStateAction<any[]>>;
  selectedCust: any;
  setSelectedCust: React.Dispatch<React.SetStateAction<any>>;
  individualCostSheets: any[];
  setIndividualCostSheets: React.Dispatch<React.SetStateAction<any[]>>;
  costSheetShares: any[];
  scheduledVisits: any[];
  setScheduledVisits: React.Dispatch<React.SetStateAction<any[]>>;
  setVisitPlans: React.Dispatch<React.SetStateAction<any[]>>;
  recycledItems: any[];
  generateNextCustomerCode: () => string;
  syncAllToMongoDB: (overrideData?: any) => Promise<any>;
  setSelectedPropertyIds: React.Dispatch<React.SetStateAction<string[]>>;
  setPropertySearchQuery: React.Dispatch<React.SetStateAction<string>>;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void;
}

export const useMatchingManagement = (deps: UseMatchingManagementDeps) => {
  const {
    customers,
    setCustomers,
    selectedCust,
    setSelectedCust,
    individualCostSheets,
    setIndividualCostSheets,
    costSheetShares,
    scheduledVisits,
    setScheduledVisits,
    setVisitPlans,
    recycledItems,
    generateNextCustomerCode,
    syncAllToMongoDB,
    setSelectedPropertyIds,
    setPropertySearchQuery,
    searchQuery,
    setSearchQuery,
    setActiveTab,
    downloadFormattedCSV
  } = deps;

  const [activeMatchingSubTab, setActiveMatchingSubTab] = useState<string>('ai_matching_engine');
  const [matchingVaultFilter, setMatchingVaultFilter] = useState<string>('PENDING_ONLY');
  const [matchingRequestsQueue, setMatchingRequestsQueue] = useState<any[]>([]);
  const [selectedMatchingId, setSelectedMatchingId] = useState<string>('');
  const [matchingSearchQuery, setMatchingSearchQuery] = useState<string>('');
  const [activeSelectionRecord, setActiveSelectionRecord] = useState<{ selectionId: string; matchingId: string; customerId: string; propertyIds: string[]; date: string; status: string } | null>(null);
  const [showShiftToMatchingModal, setShowShiftToMatchingModal] = useState<{
    open: boolean;
    item?: any;
    customerName?: string;
    customerNumber?: string;
    mobile?: string;
    matchId?: string;
    propertyTitle?: string;
    note?: string;
    groupItems?: any[];
  } | null>(null);

  useEffect(() => {
    if (Array.isArray(matchingRequestsQueue) && matchingRequestsQueue.length > 0) {
      setCustomers(prevCusts => {
        let updated = [...(prevCusts || [])];
        let changed = false;
        matchingRequestsQueue.forEach((m: any) => {
          const custNo = m.customerNumber || m.customerId || m.customer_number;
          const mob = (m.mobile || m.phone || '').replace(/\D/g, '');
          const name = m.customerName || m.name || m.customer_name;
          if (!custNo && !mob && !name) return;

          const exists = updated.some((c: any) => 
            (custNo && (c.customer_number === custNo || c.id === custNo)) ||
            (mob && mob.length >= 7 && c.mobile && c.mobile.replace(/\D/g, '') === mob) ||
            (name && (c.name || '').toLowerCase() === name.toLowerCase())
          );

          if (!exists && name && name.toLowerCase() !== 'customer') {
            changed = true;
            const fallbackCustNum = generateNextCustomerCode();
            updated.unshift({
              id: `CUS-${Date.now()}-${Math.floor(Math.random()*1000)}`,
              customer_number: custNo || fallbackCustNum,
              name: name,
              full_name: name,
              mobile: m.mobile || m.phone || '',
              phone: m.mobile || m.phone || '',
              email: m.email || '',
              city: 'Kolkata',
              locality: m.preferredArea || 'Barasat',
              property_type: m.propertyType || 'Flat / Apartment',
              budget: m.budget || '₹25 Lakhs - ₹50 Lakhs',
              priority: m.priority || 'HOT',
              score: 88,
              lead_score: 88,
              status: m.status || 'NEW_LEAD',
              assigned_salesperson: m.assignedExecutive || '',
              assigned_to: m.assignedExecutive || '',
              is_new_today: true,
              created_at: m.requestDate || new Date().toISOString()
            });
          }
        });
        if (changed) {
          return updated;
        }
        return prevCusts;
      });
    }
  }, [matchingRequestsQueue]);

  const generateNextMatchingCode = (): string => {
    const allNums: number[] = [];

    const extractMatNum = (str?: string) => {
      if (!str || typeof str !== 'string') return;
      const clean = str.trim();
      const match = clean.match(/SRM-MAT-(?:20\d{2}-)?(\d+)/i) || clean.match(/^MAT-(\d{1,6})$/i);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > 0 && val < 10000) allNums.push(val);
      }
    };

    (matchingRequestsQueue || []).forEach((m: any) => {
      if (!m) return;
      extractMatNum(m.requestId);
      extractMatNum(m.matchingId);
      extractMatNum(m.id);
    });

    (customers || []).forEach((c: any) => {
      if (!c) return;
      extractMatNum(c.matchingId);
      extractMatNum(c.matchId);
      extractMatNum(c.requestId);
    });

    (individualCostSheets || []).forEach((cs: any) => {
      if (!cs) return;
      extractMatNum(cs.matchId);
      extractMatNum(cs.matchingId);
      extractMatNum(cs.matchingRequestId);
    });

    (costSheetShares || []).forEach((cs: any) => {
      if (!cs) return;
      extractMatNum(cs.matchId);
      extractMatNum(cs.matchingId);
    });

    (recycledItems || []).forEach((r: any) => {
      if (!r) return;
      const cat = (r.category || r.type || '').toString().toLowerCase();
      if (cat && !cat.includes('match') && !cat.includes('customer')) return;
      extractMatNum(r.id);
      extractMatNum(r.originalData?.requestId);
      extractMatNum(r.originalData?.matchingId);
      extractMatNum(r.originalData?.matchId);
    });

    const currentMax = allNums.length > 0 ? Math.max(...allNums) : 0;
    return previewNextCode('matching', currentMax);
  };

  const resolveCurrentMatchingReq = (targetMatchingId?: string) => {
    const searchId = (targetMatchingId || selectedMatchingId || '').trim();
    const searchLower = searchId.toLowerCase();

    // 1. Search in matchingRequestsQueue
    if (searchLower) {
      const foundInQueue = matchingRequestsQueue.find((r: any) => {
        const rReqId = (r.requestId || r.id || '').toString().toLowerCase();
        const rCustNum = (r.customerNumber || r.customerId || '').toString().toLowerCase();
        const rMob = (r.mobile || '').toString().replace(/\D/g, '');
        const sMob = searchId.replace(/\D/g, '');
        return (
          (rReqId && rReqId === searchLower) ||
          (rCustNum && rCustNum === searchLower) ||
          (sMob && sMob.length >= 7 && rMob === sMob)
        );
      });
      if (foundInQueue) return foundInQueue;
    }

    // 2. Search in customers list
    const foundCust = (customers || []).find((c: any) => {
      const cCustNum = (c.customer_number || c.customer_id || c.id || '').toString().toLowerCase();
      const cName = (c.name || c.full_name || '').toString().toLowerCase();
      const cMob = (c.mobile || c.phone || '').toString().replace(/\D/g, '');
      const sMob = searchId.replace(/\D/g, '');
      const numDigits = (c.id || c.customer_number || '').toString().replace(/\D/g, '').slice(-6).padStart(6, '0');
      const reqId = `SRM-MAT-2026-${numDigits}`.toLowerCase();

      return (
        (searchLower && cCustNum && cCustNum === searchLower) ||
        (searchLower && reqId && reqId === searchLower) ||
        (searchLower && cName && cName === searchLower) ||
        (sMob && sMob.length >= 7 && cMob === sMob)
      );
    });

    if (foundCust) {
      const numDigits = (foundCust.id || foundCust.customer_number || '').toString().replace(/\D/g, '').slice(-6).padStart(6, '0');
      const reqId = `SRM-MAT-2026-${numDigits || '000001'}`;
      const custNum = foundCust.customer_number || foundCust.customer_id || (numDigits ? `SRM-CUS-2026-${numDigits}` : '');

      return {
        id: reqId,
        requestId: reqId,
        date: foundCust.created_at ? formatDateDDMMYYYY(foundCust.created_at, '04-09-2026') : '04-09-2026',
        customerName: foundCust.name || foundCust.full_name || 'Customer',
        customerNumber: custNum,
        leadId: foundCust.lead_number || `SRM-LEAD-2026-0012${numDigits.slice(-2)}`,
        requirementId: `SRM-REQ-2026-0000${numDigits.slice(-2)}`,
        mobile: foundCust.mobile || foundCust.phone || '',
        email: foundCust.email || `${(foundCust.name || 'customer').toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
        purpose: foundCust.investment_purpose || 'Self / End Use',
        propertyType: foundCust.property_type || 'Flat / Apartment',
        configuration: foundCust.configuration || '2BHK',
        budget: foundCust.budget || '₹25,00,000 - ₹50,00,000',
        budget_min: foundCust.budget_min || 2500000,
        budget_max: foundCust.budget_max || 5000000,
        preferredArea: foundCust.preferredArea || foundCust.preferred_location || foundCust.locality || 'Madhyamgram, Kolkata',
        secondaryAreas: foundCust.secondary_areas || '',
        radiusKm: (foundCust.radius_km !== undefined && foundCust.radius_km !== null) ? foundCust.radius_km : ((foundCust.radiusKm !== undefined && foundCust.radiusKm !== null) ? foundCust.radiusKm : 2),
        possessionStatus: foundCust.possession_status || 'Ready to Move',
        carpetArea: foundCust.carpet_area_min && foundCust.carpet_area_max ? `${foundCust.carpet_area_min} – ${foundCust.carpet_area_max} Sq.Ft.` : '650 – 1000 Sq.Ft.',
        facing: foundCust.facing || 'East Facing',
        parking: foundCust.parking || 'Covered Slot',
        amenities: foundCust.amenities || '24/7 Power Backup, Security',
        completenessScore: foundCust.score || foundCust.quality_score || 90,
        priority: foundCust.priority || 'HOT',
        leadScore: foundCust.score || foundCust.quality_score || 90,
        assignedExecutive: foundCust.assigned_salesperson || 'Avishek Das (Super Admin)',
        status: 'PENDING'
      };
    }

    // 2b. Search in individualCostSheets if customer came from Cost Sheet Vault
    if (searchLower) {
      const foundCs = (individualCostSheets || []).find((cs: any) => {
        if (!cs) return false;
        const csMatchId = (cs.matchId || cs.matchingId || cs.matchingRequestId || '').toString().toLowerCase();
        const csCustNum = (cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerNumber || cs.customerSnapshot?.customerId || '').toString().toLowerCase();
        const csName = (cs.customerName || cs.customerSnapshot?.customerName || '').toString().toLowerCase();
        const csMob = (cs.mobile || cs.customerSnapshot?.mobile || '').toString().replace(/\D/g, '');
        const sMob = searchId.replace(/\D/g, '');
        return (
          (csMatchId && csMatchId === searchLower) ||
          (csCustNum && csCustNum === searchLower) ||
          (csName && csName === searchLower) ||
          (sMob && sMob.length >= 7 && csMob === sMob)
        );
      });
      if (foundCs) {
        const snap = foundCs.customerSnapshot || {};
        const csMob = foundCs.mobile || snap.mobile || '';
        const cleanMob = csMob.replace(/\D/g, '');
        const csCustNum = foundCs.customerId || foundCs.customerNumber || snap.customerNumber || snap.customerId || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : '');
        const numDigits = (csCustNum || '').replace(/\D/g, '').slice(-6).padStart(6, '0');
        const reqId = foundCs.matchId || foundCs.matchingId || `SRM-MAT-2026-${numDigits || '000001'}`;
        return {
          id: reqId,
          requestId: reqId,
          date: foundCs.createdAt || foundCs.created_at || '04 Sep 2026',
          customerName: foundCs.customerName || snap.customerName || 'Customer',
          customerNumber: csCustNum,
          leadId: foundCs.leadId || `SRM-LEAD-2026-${numDigits || '000001'}`,
          requirementId: foundCs.requirementId || `SRM-REQ-2026-${numDigits || '000001'}`,
          mobile: csMob,
          email: foundCs.email || snap.email || `${(foundCs.customerName || snap.customerName || 'customer').toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
          purpose: foundCs.investment_purpose || snap.purpose || 'Self / End Use',
          propertyType: foundCs.propertyType || foundCs.propertySnapshot?.property_type || 'Flat / Apartment',
          configuration: foundCs.configuration || foundCs.propertySnapshot?.bhk || '2BHK',
          budget: foundCs.budget || snap.budget || '₹35L - ₹50L',
          budget_min: foundCs.budget_min || 3500000,
          budget_max: foundCs.budget_max || 5000000,
          preferredArea: foundCs.preferredArea || snap.preferredLocation || foundCs.propertySnapshot?.locality || 'Madhyamgram, Kolkata',
          secondaryAreas: '',
          radiusKm: 2,
          possessionStatus: 'Ready to Move',
          carpetArea: '650 – 1000 Sq.Ft.',
          facing: 'East Facing',
          parking: 'Covered Slot',
          amenities: '24/7 Power Backup, Security',
          completenessScore: 90,
          priority: foundCs.priority || 'HOT',
          leadScore: 90,
          assignedExecutive: foundCs.createdBy || snap.assignedSalesperson || 'Avishek Das (Super Admin)',
          status: 'PENDING'
        };
      }
    }

    // 3. Fallback to selectedCust if available
    if (selectedCust) {
      const numDigits = (selectedCust.id || selectedCust.customer_number || '').toString().replace(/\D/g, '').slice(-6).padStart(6, '0');
      const reqId = `SRM-MAT-2026-${numDigits || '000001'}`;
      const custNum = selectedCust.customer_number || selectedCust.customer_id || (numDigits ? `SRM-CUS-2026-${numDigits}` : '');

      return {
        id: reqId,
        requestId: reqId,
        date: selectedCust.created_at ? formatDateDDMMYYYY(selectedCust.created_at, '04-09-2026') : '04-09-2026',
        customerName: selectedCust.name || selectedCust.full_name || 'Customer',
        customerNumber: custNum,
        leadId: selectedCust.lead_number || `SRM-LEAD-2026-0012${numDigits.slice(-2)}`,
        requirementId: `SRM-REQ-2026-0000${numDigits.slice(-2)}`,
        mobile: selectedCust.mobile || selectedCust.phone || '',
        email: selectedCust.email || `${(selectedCust.name || 'customer').toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
        purpose: selectedCust.investment_purpose || 'Self / End Use',
        propertyType: selectedCust.property_type || 'Flat / Apartment',
        configuration: selectedCust.configuration || '2BHK',
        budget: selectedCust.budget || '₹25,00,000 - ₹50,00,000',
        budget_min: selectedCust.budget_min || 2500000,
        budget_max: selectedCust.budget_max || 5000000,
        preferredArea: selectedCust.preferredArea || selectedCust.preferred_location || selectedCust.locality || 'Madhyamgram, Kolkata',
        secondaryAreas: selectedCust.secondary_areas || '',
        radiusKm: (selectedCust.radius_km !== undefined && selectedCust.radius_km !== null) ? selectedCust.radius_km : ((selectedCust.radiusKm !== undefined && selectedCust.radiusKm !== null) ? selectedCust.radiusKm : 2),
        possessionStatus: selectedCust.possession_status || 'Ready to Move',
        carpetArea: selectedCust.carpet_area_min && selectedCust.carpet_area_max ? `${selectedCust.carpet_area_min} – ${selectedCust.carpet_area_max} Sq.Ft.` : '650 – 1000 Sq.Ft.',
        facing: selectedCust.facing || 'East Facing',
        parking: selectedCust.parking || 'Covered Slot',
        amenities: selectedCust.amenities || '24/7 Power Backup, Security',
        completenessScore: selectedCust.score || selectedCust.quality_score || 90,
        priority: selectedCust.priority || 'HOT',
        leadScore: selectedCust.score || selectedCust.quality_score || 90,
        assignedExecutive: selectedCust.assigned_salesperson || 'Avishek Das (Super Admin)',
        status: 'PENDING'
      };
    }

    // 4. Fallback to matchingRequestsQueue[0] or null
    return matchingRequestsQueue.length > 0 ? matchingRequestsQueue[0] : null;
  };

  const handleExecuteShiftToMatching = (modalData: any, handoffNote: string) => {
    if (!modalData) return;
    const item = modalData.item || {};
    const custName = modalData.customerName || item.customerName || item.customerSnapshot?.customerName || 'Customer';
    const custId = modalData.customerNumber || item.customerNumber || item.customerId || item.customerSnapshot?.customerNumber || '';
    const mob = modalData.mobile || item.mobile || item.customerSnapshot?.mobile || '';
    const cleanMob = mob.replace(/\D/g, '');
    const matchId = modalData.matchId || item.matchId || item.matchingId || item.parentMatchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');

    const targetVisitIdRaw = item.visitId || item.visitPlanId || item.visitScheduleId || '';
    const isFromVisit = Boolean(targetVisitIdRaw);
    const targetCsIdRaw = item.costSheetId || (!isFromVisit ? item.id : '') || '';
    const timestamp = new Date().toLocaleString('en-IN');
    const shiftOriginTag = isFromVisit ? 'Shifted from Visit' : 'Shifted from Cost Sheet';
    const noteEntry = handoffNote ? `[${shiftOriginTag} on ${timestamp}]: ${handoffNote}` : `[${shiftOriginTag} on ${timestamp}]`;

    // 1. Update matching requests queue with handoffNote and set status to 'PENDING'
    let matchedInQueue = false;
    const nextMatchingAfterShift = (matchingRequestsQueue || []).map((req: any) => {
      const reqMatchId = req.requestId || req.id || req.matchingId;
      const reqCustNum = req.customerNumber || req.customerId;
      if (reqMatchId === matchId || (reqCustNum && reqCustNum === custId) || (cleanMob && req.mobile && req.mobile.replace(/\D/g, '') === cleanMob)) {
        matchedInQueue = true;
        return {
          ...req,
          handoffNote: handoffNote,
          notes: req.notes ? `${req.notes}\n${noteEntry}` : noteEntry,
          status: 'PENDING',
          costSheetId: undefined,
          ...(isFromVisit ? { shiftedVisitId: targetVisitIdRaw, visitId: undefined } : {}),
          updatedAt: timestamp
        };
      }
      return req;
    });
    if (!matchedInQueue && (custName || custId)) {
      nextMatchingAfterShift.unshift({
        requestId: matchId,
        customerName: custName,
        customerNumber: custId || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : ''),
        mobile: mob || '',
        configuration: '3BHK / 2BHK',
        preferredArea: item.locality || item.propertyTitle || 'Barasat, Kolkata',
        budget: '₹40,00,000 - ₹80,00,000',
        status: 'PENDING',
        costSheetId: undefined,
        ...(isFromVisit ? { shiftedVisitId: targetVisitIdRaw } : {}),
        handoffNote: handoffNote,
        notes: noteEntry,
        date: formatDateDDMMYYYY(new Date())
      });
    }
    setMatchingRequestsQueue(nextMatchingAfterShift);

    // 2. REMOVE from scheduledVisits & visitPlans ONLY when shifting from Visit Management (never wipe unrelated visits when shifting a Cost Sheet)
    const nextVisitsAfterShift = isFromVisit
      ? (scheduledVisits || []).filter((sv: any) => {
          const svCustNo = (sv.customerNumber || sv.customerId || '').toString().toLowerCase().trim();
          const svMob = (sv.mobile || '').toString().replace(/\D/g, '');
          const svVisitId = (sv.visitId || sv.id || sv.visitScheduleId || '').toString().toLowerCase().trim();
          const svMatchId = (sv.matchId || sv.matchingId || '').toString().toLowerCase().trim();
          const svCostSheetId = (sv.costSheetId || '').toString().toLowerCase().trim();
          const targetVisitId = String(targetVisitIdRaw).toLowerCase().trim();
          const targetCostSheetId = String(targetCsIdRaw).toLowerCase().trim();

          if (targetVisitId && svVisitId && (svVisitId === targetVisitId || svVisitId.includes(targetVisitId))) return false;
          if (targetCostSheetId && svCostSheetId && svCostSheetId === targetCostSheetId) return false;
          if (custId && svCustNo && (svCustNo === custId.toLowerCase() || svCustNo.includes(custId.toLowerCase()))) return false;
          if (cleanMob && svMob && svMob.length >= 7 && (svMob === cleanMob || svMob.includes(cleanMob))) return false;
          if (matchId && svMatchId && svMatchId === matchId.toLowerCase()) return false;
          return true;
        })
      : (scheduledVisits || []);
    if (isFromVisit) {
      setScheduledVisits(nextVisitsAfterShift);
      setVisitPlans((prev: any[]) => {
        const updated = (prev || []).filter(vp => {
          const vpCustNo = (vp.customerNumber || vp.customerId || '').toString().toLowerCase().trim();
          const vpMob = (vp.mobile || '').toString().replace(/\D/g, '');
          const vpPlanId = (vp.visitPlanId || vp.visitScheduleId || vp.id || '').toString().toLowerCase().trim();
          const targetPlanId = String(targetVisitIdRaw).toLowerCase().trim();

          if (targetPlanId && vpPlanId && (vpPlanId === targetPlanId || vpPlanId.includes(targetPlanId))) return false;
          if (custId && vpCustNo && (vpCustNo === custId.toLowerCase() || vpCustNo.includes(custId.toLowerCase()))) return false;
          if (cleanMob && vpMob && vpMob.length >= 7 && (vpMob === cleanMob || vpMob.includes(cleanMob))) return false;
          return true;
        });
        return updated;
      });
    }

    // 3. Update individualCostSheets: mark all Cost Sheets of this customer (and any groupItems/stops) as SHIFTED_TO_MATCHING so all Cost Sheets & details move cleanly to Matching Management
    const visitCsSet = new Set<string>();
    if (targetCsIdRaw) visitCsSet.add(String(targetCsIdRaw).trim().toLowerCase());
    if (Array.isArray(modalData.groupItems)) {
      modalData.groupItems.forEach((gi: any) => {
        if (gi?.costSheetId) visitCsSet.add(String(gi.costSheetId).trim().toLowerCase());
        if (gi?.id) visitCsSet.add(String(gi.id).trim().toLowerCase());
      });
    }
    if (Array.isArray(item.stops)) {
      item.stops.forEach((st: any) => {
        if (st?.costSheetId) visitCsSet.add(String(st.costSheetId).trim().toLowerCase());
      });
    }
    const cleanCustLower = (custId || '').toLowerCase().trim();
    const cleanMatchLower = (matchId || '').toLowerCase().trim();
    const nextCostSheetsAfterShift = (individualCostSheets || []).map((cs: any) => {
      if (!cs || cs.status === 'CANCELLED' || cs.status === 'SENT_TO_FOLLOWUP') return cs;
      const csId = String(cs.costSheetId || cs.id || '').trim().toLowerCase();
      if (csId && visitCsSet.has(csId)) {
        return { ...cs, status: 'SHIFTED_TO_MATCHING', visitId: undefined };
      }
      const csCustId = String(cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerId || cs.customerSnapshot?.customerNumber || '').toLowerCase().trim();
      const csMatchId = String(cs.matchId || cs.matchingId || cs.requestId || '').toLowerCase().trim();
      const csMob = cs.customerSnapshot?.mobile || cs.mobile || '';
      const csCleanMob = csMob.replace(/\D/g, '');
      if (
        (cleanCustLower && csCustId === cleanCustLower) ||
        (cleanMatchLower && csMatchId === cleanMatchLower) ||
        (cleanMob && cleanMob.length >= 7 && csCleanMob === cleanMob)
      ) {
        return { ...cs, status: 'SHIFTED_TO_MATCHING', visitId: undefined };
      }
      return cs;
    });
    setIndividualCostSheets(nextCostSheetsAfterShift);

    if (syncAllToMongoDB) {
      const removedShiftVisitIds = isFromVisit
        ? Array.from(new Set(
            (scheduledVisits || [])
              .filter((sv: any) => !nextVisitsAfterShift.includes(sv))
              .flatMap((sv: any) => [sv?.visitId, sv?.visitScheduleId, sv?.id].filter(Boolean).map(String))
              .concat(targetVisitIdRaw ? [String(targetVisitIdRaw)] : [])
          ))
        : [];
      syncAllToMongoDB({
        matching_requests: nextMatchingAfterShift,
        ...(isFromVisit ? {
          site_visits: nextVisitsAfterShift,
          ...(removedShiftVisitIds.length > 0 ? { deleted_visit_ids: removedShiftVisitIds } : {})
        } : {}),
        cost_sheets: nextCostSheetsAfterShift
      });
    }

    // 4. Set filter to PENDING_ONLY
    setMatchingVaultFilter('PENDING_ONLY');

    // 5. Select matching ID and customer
    setSelectedMatchingId(matchId);
    let targetCust = customers.find((c: any) => 
      (c.customer_number && c.customer_number === custId) ||
      (c.name && c.name.toLowerCase() === custName.toLowerCase()) ||
      (cleanMob && c.mobile && c.mobile.replace(/\D/g, '') === cleanMob)
    );
    if (!targetCust && (custName || custId)) {
      targetCust = {
        id: custId || `CUS-${Date.now()}`,
        customer_number: custId || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : 'SRM-CUS-2026-000001'),
        full_name: custName,
        name: custName,
        mobile: mob,
        city: 'Kolkata',
        status: 'PENDING'
      };
      setCustomers((prev: any[]) => [targetCust, ...prev]);
    }
    if (targetCust) {
      setSelectedCust(targetCust);
    }

    // 6. Close modal and switch tab to Matching Management (Smart AI Matcher)
    setSelectedPropertyIds([]);
    setPropertySearchQuery('');
    setShowShiftToMatchingModal(null);
    if (searchQuery) setSearchQuery('');
    setActiveTab('matching_management');
    setActiveMatchingSubTab('ai_matching_engine');

    alert(`⚡ SHIFTED BACK TO MATCHING MANAGEMENT (PENDING QUEUE) FOR ${custName} (${matchId})\n\n📌 Handoff Note Logged:\n"${handoffNote || 'No note specified'}"\n\n• Customer removed from Visit Management\n• Customer queued as PENDING in Matching Management workspace.`);
  };

  const exportMatchingCSV = () => {
    const rows = (matchingRequestsQueue || []).map((r: any) => ({
      'Matching ID': r.requestId || r.matchingId || r.id || '',
      'Date': r.requestDate ? formatDateDDMMYYYY(r.requestDate, String(r.requestDate)) : formatDateDDMMYYYY(r.createdAt || r.date, r.createdAt || r.date || ''),
      'Customer Name': r.customerName || r.name || '',
      'Contact Mobile': r.mobile || r.phone || '',
      'Customer Tracking ID': r.customerNumber || r.customerId || '',
      'Property Type': r.property_type || r.propertyType || 'Flat / Apartment',
      'Configuration (BHK)': r.configuration || r.bhk || '',
      'Preferred Area': r.preferredArea || r.locality || '',
      'Secondary Areas': r.secondary_areas || r.secondaryAreas || '',
      'Radius (KM)': (r.radiusKm !== undefined && r.radiusKm !== null) ? r.radiusKm : ((r.radius_km !== undefined && r.radius_km !== null) ? r.radius_km : 2),
      'Target Budget': r.budget || '',
      'Carpet Area Range (Sq.Ft.)': (r.carpet_area_min || r.carpet_area_max) ? `${r.carpet_area_min || 'Any'} - ${r.carpet_area_max || 'Any'}` : '',
      'Parking Required': r.parking || r.parking_type || 'Required',
      'Possession Status': r.possessionStatus || r.possession_status || '',
      'Facing': r.facing || '',
      'Matching Status': r.status || 'PENDING',
      'Priority': r.priority || 'HOT',
      'Score': r.score || 85,
      'Assigned Sales Executive': r.assignedExecutive || r.assigned_employee_name || '',
      'Notes / Special Instructions': r.notes || r.remarks || r.handoffNote || '',
      'Source Channel': r.source || 'Direct Intake'
    }));
    downloadFormattedCSV(rows, 'Matching_Management_Export');
  };

  return {
    activeMatchingSubTab,
    setActiveMatchingSubTab,
    matchingVaultFilter,
    setMatchingVaultFilter,
    matchingRequestsQueue,
    setMatchingRequestsQueue,
    selectedMatchingId,
    setSelectedMatchingId,
    matchingSearchQuery,
    setMatchingSearchQuery,
    activeSelectionRecord,
    setActiveSelectionRecord,
    showShiftToMatchingModal,
    setShowShiftToMatchingModal,
    generateNextMatchingCode,
    resolveCurrentMatchingReq,
    handleExecuteShiftToMatching,
    exportMatchingCSV
  };
};
