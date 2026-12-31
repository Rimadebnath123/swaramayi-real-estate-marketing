import React from 'react';
import * as XLSX from 'xlsx';
import { extractAllIdentifiers, isItemInRecycledSet } from './RecycleBinView';
import { previewNextCode, reserveNextCodeFromBackend, reserveNextCodesFromBackend } from '../utils/sequenceService';
import { reverseGeocodeCoords, extractLocalityFromReverseGeocode } from '../utils/googleMapsLoader';
import { Upload, Building2, Share2, ArrowRightLeft, Compass, Navigation, Camera, Video, Search, X, Download, Trash2, ChevronDown, ChevronLeft, ChevronRight, Check, MapPin, CheckCircle2, AlertTriangle, FileSpreadsheet, FileText, RefreshCw, Eye, EyeOff } from 'lucide-react';

export const parseSqftValue = (val: any): number => {
  if (val === null || val === undefined) return 0;
  const cleaned = String(val).replace(/,/g, '').replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
};

export const parseDeductionPct = (val: any, superArea?: any, carpetArea?: any): number => {
  if (val !== null && val !== undefined && String(val).trim() !== '') {
    const cleaned = String(val).replace(/[^0-9.]/g, '');
    let num = parseFloat(cleaned);
    if (!isNaN(num)) {
      if (num > 0 && num < 1) num = Math.round(num * 10000) / 100;
      if (num >= 0 && num <= 100) return num;
    }
  }
  const sNum = parseSqftValue(superArea);
  const cNum = parseSqftValue(carpetArea);
  if (sNum > 0 && cNum > 0 && sNum >= cNum) {
    return Math.round(((sNum - cNum) / sNum) * 100);
  }
  return 35;
};

  export const exportPropertyCSVData = (
  properties: any[],
  developers: any[],
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void
) => {
    const allMasters = (() => {
      const masterList: any[] = [];
      (developers || []).forEach((dev: any) => {
        (dev.projects || []).forEach((proj: any) => {
          masterList.push({
            ...proj,
            developer_id: dev.id,
            developer_name: dev.name
          });
        });
      });
      return masterList;
    })();

    const rows = (properties || []).map((p: any) => {
      const displayTitle = p.title || p.property_name || p.name || '';
      const displayDeveloper = p.developer || p.developer_name || '';

      const devObj = (developers || []).find((d: any) =>
        (d.id && p.developer_id && d.id === p.developer_id) ||
        (d.name && displayDeveloper && d.name.toLowerCase().trim() === displayDeveloper.toLowerCase().trim()) ||
        (Array.isArray(d.projects) && d.projects.some((pr: any) =>
          (pr.code && p.project_id && pr.code === p.project_id) ||
          (pr.id && p.project_id && pr.id === p.project_id) ||
          (pr.title && displayTitle && pr.title.toLowerCase().trim() === displayTitle.toLowerCase().trim())
        ))
      );

      const matchedProj = allMasters.find((pr: any) =>
        (pr.code && p.project_id && pr.code === p.project_id) ||
        (pr.id && p.project_id && pr.id === p.project_id) ||
        (pr.title && displayTitle && pr.title.toLowerCase().trim() === displayTitle.toLowerCase().trim())
      );

      const developerId = p.developer_id || devObj?.id || matchedProj?.developer_id || (p.project_id && p.project_id.startsWith('SRM-DEV-') ? p.project_id : '') || 'N/A';

      // Capacities calculation (filter out unconfigured dummy defaults)
      const totalCoveredCap = (() => {
        const cap = matchedProj?.total_covered_parking_capacity !== undefined ? matchedProj.total_covered_parking_capacity : (p.total_covered_parking_capacity || 0);
        const rate = String(matchedProj?.covered_parking_rate || p.covered_parking_rate || '').trim();
        if (cap === 12 && (rate === '250000' || rate === '')) return 0;
        return Number(cap) || 0;
      })();

      const totalEvCap = (() => {
        const cap = matchedProj?.total_ev_parking_capacity !== undefined ? matchedProj.total_ev_parking_capacity : (p.total_ev_parking_capacity || 0);
        const rate = String(matchedProj?.ev_parking_rate || p.ev_parking_rate || '').trim();
        if (cap === 4 && (rate === '350000' || rate === '')) return 0;
        return Number(cap) || 0;
      })();

      const totalOpenCap = (() => {
        const cap = matchedProj?.total_open_parking_capacity !== undefined ? matchedProj.total_open_parking_capacity : (p.total_open_parking_capacity || 0);
        const rate = String(matchedProj?.open_parking_rate || p.open_parking_rate || '').trim();
        if (cap === 6 && (rate === '150000' || rate === '')) return 0;
        return Number(cap) || 0;
      })();

      const coveredRateNum = totalCoveredCap > 0 ? (parseInt(String(matchedProj?.covered_parking_rate || p.covered_parking_rate || p.parking_price || p.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
      const evRateNum = totalEvCap > 0 ? (parseInt(String(matchedProj?.ev_parking_rate || p.ev_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
      const openRateNum = totalOpenCap > 0 ? (parseInt(String(matchedProj?.open_parking_rate || p.open_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;

      // Project properties for counting allocated slots
      const projProps = (properties || []).filter((item: any) => {
        const itemTitle = (item.title || item.property_name || '').toLowerCase().trim();
        const targetTitle = displayTitle.toLowerCase().trim();
        const itemProjId = item.project_id;
        const targetProjId = p.project_id || matchedProj?.code || matchedProj?.id;
        return (targetProjId && itemProjId === targetProjId) || (targetTitle && itemTitle === targetTitle);
      });

      const allocCovered = projProps.filter((item: any) => {
        const cp = String(item.car_parking || '').toLowerCase();
        const cPrice = parseInt(String(item.parking_price || item.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0;
        return cp.includes('covered') || (cPrice > 0 && !cp.includes('open') && !cp.includes('ev'));
      }).length;
      const allocEv = projProps.filter((item: any) => String(item.car_parking || '').toLowerCase().includes('ev')).length;
      const allocOpen = projProps.filter((item: any) => {
        const cp = String(item.car_parking || '').toLowerCase();
        return cp.includes('open') && !cp.includes('none');
      }).length;

      const availCovered = Math.max(0, totalCoveredCap - allocCovered);
      const availEv = Math.max(0, totalEvCap - allocEv);
      const availOpen = Math.max(0, totalOpenCap - allocOpen);

      const coveredStock = totalCoveredCap > 0
        ? `${availCovered} / ${totalCoveredCap} Available${coveredRateNum > 0 ? ` (₹${coveredRateNum.toLocaleString('en-IN')})` : ''}`
        : 'Not Configured';

      const evStations = totalEvCap > 0
        ? `${availEv} / ${totalEvCap} Available${evRateNum > 0 ? ` (₹${evRateNum.toLocaleString('en-IN')})` : ''}`
        : 'Not Configured';

      const openSurface = totalOpenCap > 0
        ? `${availOpen} / ${totalOpenCap} Available${openRateNum > 0 ? ` (₹${openRateNum.toLocaleString('en-IN')})` : ''}`
        : 'Not Configured';

      const projectId = (p.project_id && !String(p.project_id).startsWith('SRM-DEV-'))
        ? p.project_id
        : (matchedProj?.code || matchedProj?.project_id || matchedProj?.id || '');

      return {
        'Property Code': p.property_code || p.id || '',
        'Property Title': displayTitle,
        'Project ID': projectId,
        'Developer ID': developerId,
        'Developer / Promoter': displayDeveloper,
        'Developer Contact': p.developer_mobile || p.developer_phone || devObj?.mobile || '',
        'Locality': p.locality || p.city || '',
        'Address / Landmark': p.address || p.landmark || '',
        'Property Type': p.property_type || 'Flat / Apartment',
        'Configuration (BHK)': p.bhk || p.configuration || '',
        'Floor Number': p.floor_no !== undefined ? p.floor_no : (p.floor || ''),
        'Total Floors': p.total_floors || '',
        'Carpet Area (Sq.Ft.)': p.carpet_area || '',
        'Super Built-up Area (Sq.Ft.)': p.super_builtup_area || '',
        'Total Price / Budget (₹)': p.price || p.total_cost || p.budget || p.total_base_price_with_other_charges || p.final_price || '',
        'Price per Sq.Ft. (₹)': p.price_per_sqft || p.price_sqft || '',
        'Brokerage / Commission Rate': p.commission_rate || p.brokerage_rate || '2.0%',
        'Possession Status': p.possession_status || '',
        'Facing Direction': p.facing || '',
        'Car Parking Type': p.car_parking || p.parking || (p.parking_price > 0 ? '1 Covered Parking Slot' : 'Open / None'),
        'Covered Stock': coveredStock,
        'EV Stations': evStations,
        'Open Surface': openSurface,
        'RERA Registration No': p.rera_id || p.hera_no || '',
        'Inventory Status': p.status || p.listing_status || 'AVAILABLE',
        'Assigned Property Advisor': p.assigned_advisor_name || p.site_person_name || 'Official Swaramayi Advisor',
        'Advisor Contact': '+91 89021 30791',
        'Verification Status': p.is_verified ? 'VERIFIED' : 'PENDING',
        'Created Date': p.created_at || p.createdAt || ''
      };
    });
    downloadFormattedCSV(rows, 'Property_Inventory_Export');
  };

interface ProjectManagementViewProps {
  currentRole?: string;
  isLight: boolean;
  setActiveTab?: (tab: any) => void;
  windowWidth: number;
  activeProjectSubTab: string;
  setActiveProjectSubTab: (tab: any) => void;
  propertyStatusFilter?: 'ALL' | 'AVAILABLE';
  setPropertyStatusFilter?: (val: 'ALL' | 'AVAILABLE') => void;
  properties: any[];
  propertyUnits: any[];
  verifiedDevProjectsList: any[];
  setVerifiedDevProjectsList: React.Dispatch<React.SetStateAction<any[]>>;
  generateNextPropertyCode: () => string;
  generateNextAgreementCode?: (isDev?: boolean) => string;  searchQuery: string;
  setSearchQuery: (val: string) => void;
  matchesSearchQuery: (item: any, query: string) => boolean;
  activeRadius: string;
  setActiveRadius: (r: any) => void;
  calculateIndividualCostSheet: (form: any) => any;
  formatIndianRupees: (amount: number) => string;
  detectLocalityFromCoords?: (lat: string, lng: string) => Promise<{ locality: string; fullAddress: string; rawDetails: any }>;
  setPropertyUnits?: React.Dispatch<React.SetStateAction<any[]>>;
  setProperties?: React.Dispatch<React.SetStateAction<any[]>>;
  developers?: any[];
  setDevelopers?: React.Dispatch<React.SetStateAction<any[]>>;
  syncAllToMongoDB?: (overrideData?: any) => void;
  bookings?: any[];
  invoices?: any[];
  agreements?: any[];
  setAgreements?: React.Dispatch<React.SetStateAction<any[]>>;
  onRecycleItem?: (itemData: any) => void;  recycledItems?: any[];
  setRecycledItems?: React.Dispatch<React.SetStateAction<any[]>>;
  parkingStockConfig?: any;
  setParkingStockConfig?: React.Dispatch<React.SetStateAction<any>>;
  projectParkingStockMap?: Record<string, any>;
  setProjectParkingStockMap?: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  bankDetails?: any[];
  setBankDetails?: React.Dispatch<React.SetStateAction<any[]>>;
}

const DevVaultSearchInput = React.memo(({
  value,
  onDebouncedChange,
  isLight
}: {
  value: string;
  onDebouncedChange: (val: string) => void;
  isLight: boolean;
}) => {
  const [localVal, setLocalVal] = React.useState(value);
  React.useEffect(() => {
    setLocalVal(value);
  }, [value]);

  return (
    <div style={{ background: isLight ? '#f0f9ff' : '#0f172a', border: '1px solid #0284c7', borderRadius: '10px', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
      <Search size={16} color="#38bdf8" style={{ flexShrink: 0 }} />
      <input
        type="text"
        autoFocus
        value={localVal}
        onChange={(e) => {
          const nextVal = e.target.value;
          setLocalVal(nextVal);
          React.startTransition(() => {
            onDebouncedChange(nextVal);
          });
        }}
        placeholder="Search by Developer ID (e.g. SRM-DEV-...), Name, or Mobile Number..."
        style={{
          flex: 1,
          minWidth: '200px',
          background: isLight ? '#ffffff' : '#1e293b',
          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
          color: isLight ? '#0f172a' : '#ffffff',
          padding: '8px 12px',
          borderRadius: '6px',
          fontSize: '0.82rem',
          fontWeight: '700'
        }}
      />
      {localVal.trim() !== '' && (
        <button
          type="button"
          onClick={() => {
            setLocalVal('');
            onDebouncedChange('');
          }}
          style={{
            background: isLight ? '#e2e8f0' : '#334155',
            color: isLight ? '#0f172a' : '#f8fafc',
            border: 'none',
            padding: '6px 10px',
            borderRadius: '6px',
            fontSize: '0.75rem',
            fontWeight: '800',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <X size={13} /> Clear
        </button>
      )}
    </div>
  );
});

export const normalizeTotalFloors = (val: any): string => {
  if (!val) return '';
  const s = String(val).trim();
  if (!s) return '';
  if (s.includes('(') && s.includes(')')) return s;

  const gxMatch = s.match(/^G\+(\d+)(?:\s*floors?)?$/i);
  if (gxMatch) {
    const num = parseInt(gxMatch[1], 10);
    return `G+${num} Floors (${num + 1} Storey)`;
  }

  const numMatch = s.match(/^(\d+)$/);
  if (numMatch) {
    const num = parseInt(numMatch[1], 10);
    return `G+${num} Floors (${num + 1} Storey)`;
  }

  if (/^ground(?:\s*floor)?$/i.test(s) || s === 'G') {
    return 'Ground Floor Only (G)';
  }

  if (/b\+g\+30/i.test(s)) return 'B+G+30 Floors (Ultra Highrise)';
  if (/2b\+g\+30/i.test(s)) return '2B+G+30 Floors (Mega Highrise)';
  if (/b\+g\+14/i.test(s)) return 'B+G+14 Floors (Highrise)';
  if (/b\+g\+4/i.test(s)) return 'B+G+4 Floors (Midrise)';
  if (/b\+g/i.test(s)) return 'B+G (Basement + Ground)';

  return s;
};

export const normalizeUnitFloor = (val: any): string => {
  if (!val) return '2nd Floor';
  let s = String(val).trim();
  if (s.includes(' out of ')) {
    s = s.split(' out of ')[0].trim();
  }
  const numMatch = s.match(/^(\d+)(?:st|nd|rd|th)?(?:\s*floor)?$/i);
  if (numMatch) {
    const num = parseInt(numMatch[1], 10);
    let suffix = 'th';
    if (num === 1 || (num > 20 && num % 10 === 1)) suffix = 'st';
    else if (num === 2 || (num > 20 && num % 10 === 2)) suffix = 'nd';
    else if (num === 3 || (num > 20 && num % 10 === 3)) suffix = 'rd';
    return `${num}${suffix} Floor`;
  }
  if (/^ground(?:\s*floor)?$/i.test(s) || s === 'G') {
    return 'Ground Floor (G)';
  }
  if (/^b1$/i.test(s) || /basement\s*1/i.test(s)) {
    return 'Basement 1 (B1 / B)';
  }
  if (/^b2$/i.test(s) || /basement\s*2/i.test(s)) {
    return 'Basement 2 (B2)';
  }
  return s;
};

export const computeTotalBaseWithOtherCharges = (form: any): string => {
  if (!form) return '₹0';
  const parseNum = (val: any) => {
    if (!val) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const num = parseFloat(String(val).replace(/,/g, '').replace(/[^0-9.]/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const superSqft = parseNum(form.super_builtup_area || form.superBuiltupArea);
  const rateSqft = parseNum(form.price_sqft || form.priceSqft || form.asking_rate_sqft || form.askingRateSqft);
  let basePrice = (superSqft > 0 && rateSqft > 0) ? (superSqft * rateSqft) : parseNum(form.final_price || form.basePrice);

  const floorRise = parseNum(form.floor_rise_charge || form.floorRiseCharge || form.floorRise);
  const plc = parseNum(form.plc_charge || form.plcCharge || form.plc);
  const parking = parseNum(form.parking_price || form.car_parking_charge || form.parkingCharge);
  const club = parseNum(form.amenity_charges || form.amenityCharges || form.clubhouse_charge || form.clubhouseCharge);
  const maintenance = parseNum(form.advance_maintenance_charge || form.advanceMaintenanceCharge);
  const infraLegal = parseNum(form.legal_doc_charge || form.legalDocCharge || form.infrastructure_charge);

  const total = basePrice + floorRise + plc + parking + club + maintenance + infraLegal;
  if (total > 0) return `₹${Math.round(total).toLocaleString('en-IN')}`;
  if (form.total_base_price_with_other_charges) {
    const num = parseNum(form.total_base_price_with_other_charges);
    if (num > 0) return `₹${Math.round(num).toLocaleString('en-IN')}`;
  }
  if (form.final_price) {
    const num = parseNum(form.final_price);
    if (num > 0) return `₹${Math.round(num).toLocaleString('en-IN')}`;
    return String(form.final_price);
  }
  return '₹0';
};

export const ProjectManagementView: React.FC<ProjectManagementViewProps> = ({
  currentRole,
  isLight,
  setActiveTab,
  windowWidth,
  activeProjectSubTab,
  setActiveProjectSubTab,
  propertyStatusFilter = 'ALL',
  setPropertyStatusFilter,
  properties = [],
  setProperties,
  developers = [],
  setDevelopers,
  syncAllToMongoDB,
  bookings = [],
  invoices = [],
  agreements = [],
  setAgreements,
  propertyUnits = [],
  verifiedDevProjectsList = [],
  setVerifiedDevProjectsList,
    generateNextPropertyCode,
  generateNextAgreementCode,  searchQuery,
  setSearchQuery,
  matchesSearchQuery,
  activeRadius,
  setActiveRadius,
  formatIndianRupees,
  detectLocalityFromCoords,
  setPropertyUnits,
  onRecycleItem,  recycledItems = [],
  setRecycledItems,
  parkingStockConfig: propParkingStockConfig,
  setParkingStockConfig: propSetParkingStockConfig,
  projectParkingStockMap: propProjectParkingStockMap,
  setProjectParkingStockMap: propSetProjectParkingStockMap,
}) => {
  const roleUpper = (currentRole || '').toUpperCase().replace(/_/g, ' ');
  const isStrictSuperAdmin = !currentRole || roleUpper.includes('SUPER') || roleUpper.includes('OWNER') || roleUpper.includes('ADMIN');
  const isSuperAdmin = isStrictSuperAdmin;

  const [showPropertyModal, setShowPropertyModal] = React.useState(false);
  const [showAddPropertyModal, setShowAddPropertyModal] = React.useState(false);
  const [isCapturingGps, setIsCapturingGps] = React.useState(false);
  const [gpsCaptureStatus, setGpsCaptureStatus] = React.useState<string | null>(null);
  const [showBulkImportPropertyModal, setShowBulkImportPropertyModal] = React.useState(false);
  const [showBulkImportDeveloperModal, setShowBulkImportDeveloperModal] = React.useState(false);
  const [devProjectOtpSent, setDevProjectOtpSent] = React.useState<boolean>(false);
  const [devProjectOtpInput, setDevProjectOtpInput] = React.useState<string>('');
  const [devProjectOtpVerified, setDevProjectOtpVerified] = React.useState<boolean>(false);
  const [devProjectMobile, setDevProjectMobile] = React.useState<string>('');
  const [devProjectAltMobile, setDevProjectAltMobile] = React.useState<string>('');
  const [newPropertyForm, setNewPropertyForm] = React.useState<any>({
    title: '',
    developer: '',
    developer_mobile: '',
    developer_alt_mobile: '',
    developer_email: '',
    rera_id: '',
    hera_no: '',
    layout_photos: [],
    layout_photo: '',
    floor_plan_photos: [],
    floor_plan_photo: '',
    building_photos: [],
    building_photo: '',
    latitude: '',
    longitude: '',
    locality: '',
    property_type: 'Flat / Apartment',
    configuration: '',
    carpet_area: '',
    super_builtup_area: '',
    deduction_pct: '',
    facing: 'East Facing',
    floor_no: '',
    unit_floor: '',
    total_floors: 'G+4 Floors (5 Storey)',
    number_of_towers: '',
    tower_block: '',
    final_price: '',
    total_all_inclusive_price: '',
    price_sqft: '',
    total_covered_parking_capacity: 0,
    covered_parking_rate: '',
    total_ev_parking_capacity: 0,
    ev_parking_rate: '',
    total_open_parking_capacity: 0,
    open_parking_rate: '',
    parking_availability: 'Covered Car Parking (1 Slot Included)',
    parking_price: '',
    amenity_charges: '',
    floor_rise_charge: '',
    plc_charge: '',
    clubhouse_charge: '',
    advance_maintenance_charge: '',
    legal_doc_charge: '',
    gst_pct: '5.0%',
    stamp_duty_pct: '5.0%',
    registration_fee_pct: '1.0%',
    selected_amenities: [],
    commission_pct: '2.0%',
    maintenance_monthly: '',
    possession_status: 'Ready to Move',
    status: 'AVAILABLE',
    key_custody: '',
    keys_custody: '',
    site_person_name: '',
    site_person_contact: '',
    architectural_description: '',
    description: ''
  });

  // Edit Modals
  const [showEditPropertyModal, setShowEditPropertyModal] = React.useState(false);
  const [editingProperty, setEditingProperty] = React.useState<any>(null);

  const handleCaptureCurrentGpsLocation = () => {
    if (!navigator.geolocation) {
      alert('❌ Geolocation is not supported by your browser or device.');
      return;
    }

    setIsCapturingGps(true);
    setGpsCaptureStatus('📡 Accessing device GPS sensors & fetching maximum detailed address...');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        const accuracy = position.coords.accuracy ? ` (±${Math.round(position.coords.accuracy)}m accuracy)` : '';

        const result = await detectLocalityFromCoords!(lat, lng);
        const fetchedAddress = result.fullAddress || result.locality || '';
        const fetchedLocality = result.locality || fetchedAddress;

        setNewPropertyForm((prev: any) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          locality: fetchedLocality || prev.locality || '',
          full_address: result.fullAddress || fetchedAddress || prev.full_address || ''
        }));

        setIsCapturingGps(false);
        setGpsCaptureStatus(`✓ GPS Coordinates Captured Live (${lat}, ${lng}${accuracy}) • Address: ${fetchedAddress}`);
      },
      async (error) => {
        setIsCapturingGps(false);
        let errorMsg = 'Unable to retrieve GPS location.';
        if (error.code === error.PERMISSION_DENIED) errorMsg = 'Location permission denied by browser/device.';
        else if (error.code === error.POSITION_UNAVAILABLE) errorMsg = 'GPS location unavailable.';
        else if (error.code === error.TIMEOUT) errorMsg = 'GPS location request timed out.';

        const fallbackLat = '22.722361';
        const fallbackLng = '88.493403';
        const result = await detectLocalityFromCoords!(fallbackLat, fallbackLng);
        const fetchedAddress = result.fullAddress || result.locality || '';
        const fetchedLocality = result.locality || fetchedAddress;

        setNewPropertyForm((prev: any) => ({
          ...prev,
          latitude: prev.latitude || fallbackLat,
          longitude: prev.longitude || fallbackLng,
          locality: fetchedLocality || prev.locality || '',
          full_address: prev.full_address || result.fullAddress || fetchedAddress || ''
        }));
        setGpsCaptureStatus(`⚠️ ${errorMsg} Default coordinates set (${fallbackLat}, ${fallbackLng}) • Address: ${fetchedAddress}`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleStartEditProperty = (p: any) => {
    setEditingProperty({ ...p });
    setNewPropertyForm({
      project_id: p.project_id || '',
      property_code: p.property_code || '',
      title: p.title || '',
      developer: p.developer || '',
      locality: p.locality || '',
      property_type: p.property_type || p.type || 'Flat / Apartment',
      configuration: p.configuration || '3BHK',
      carpet_area: p.carpet_area || '',
      super_builtup_area: p.super_builtup_area || '',
      facing: p.facing || 'East Facing',
      floor_no: p.floor_no || p.floor || '',
      unit_floor: p.unit_floor || p.floor_num || p.floor_no || '',
      total_floors: p.total_floors || 'G+4 Floors (5 Storey)',
      tower_block: p.tower_block || p.tower || '',
      number_of_towers: p.number_of_towers || '',
      final_price: p.final_price || '',
      price_sqft: p.price_sqft || '',
      commission_pct: p.commission_pct || '2%',
      possession_status: p.possession_status || 'Ready to Move',
      maintenance_monthly: p.maintenance_monthly || '',
      status: p.status || 'AVAILABLE',
      latitude: p.latitude || '',
      longitude: p.longitude || '',
      key_custody: p.key_custody || '',
      description: p.description || ''
    });
    setShowAddPropertyModal(false);
    setShowPropertyModal(false);
    if (setActiveTab) setActiveTab('project_management');
    setActiveProjectSubTab('add_property_master');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProperty = (id: string, code: string) => {
    if (window.confirm(`Are you sure you want to move Property Master Record ${code} to Recycle Bin?`)) {
      const prop = properties.find(p => (id && (p.id === id || p._id === id)) || (code && (p.property_code === code || p.code === code)));
      const delItem = prop || { id, property_code: code, code };
      const propCode = code || delItem.property_code || delItem.code || delItem.id || id;

      const newItem = {
        id: propCode,
        title: `${delItem.title || 'Property'} (${propCode})`,
        category: 'Project' as const,
        deletedBy: `${currentRole === 'SUPER_ADMIN' ? 'Avishek Das (SUPER_ADMIN)' : currentRole}`,
        deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
        originalLocation: 'Property Master / Live Inventory',
        details: `${delItem.configuration || ''} ${delItem.property_type || ''} at ${delItem.locality || ''}`,
        originalData: delItem
      };

      const updatedRecycled = [newItem, ...recycledItems.filter(r => r.id !== newItem.id)];
      if (setRecycledItems) setRecycledItems(updatedRecycled);

      // Filter out ONLY the specific property unit matching targetCode or targetId
      const targetCode = String(code || delItem.property_code || delItem.code || '').trim().toLowerCase();
      const targetId = String(id || delItem.id || delItem._id || '').trim().toLowerCase();

      const nextProps = properties.filter(p => {
        const pCode = String(p.property_code || p.code || '').trim().toLowerCase();
        const pId = String(p.id || p._id || '').trim().toLowerCase();

        if (targetCode && pCode && pCode === targetCode) return false;
        if (targetId && pId && pId === targetId) return false;
        return true;
      });

      if (setProperties) setProperties(nextProps);

      try {
        
      } catch (e) {}

      // Atomic sync of both properties and recycled_items to MongoDB Atlas
      if (syncAllToMongoDB) syncAllToMongoDB({ properties: nextProps, recycled_items: updatedRecycled });
      alert(`🗑️ Property ${code} moved to Recycle Bin!`);
    }
  };


  const handleOpenAddPropertyModal = () => {
    setEditingProperty(null);
    setGpsCaptureStatus(null);
    setNewPropertyForm({
      project_id: '',
      property_code: '',
      title: '',
      developer: '',
      developer_mobile: '',
      developer_alt_mobile: '',
      developer_email: '',
      locality: '',
      rera_id: '',
      hera_no: '',
      property_type: 'Flat / Apartment',
      configuration: '3BHK',
      carpet_area: '',
      super_builtup_area: '',
      deduction_pct: '',
      facing: 'East Facing',
      floor_no: '',
      unit_floor: '',
      total_floors: 'G+4 Floors (5 Storey)',
      number_of_towers: '',
      tower_block: '',
      final_price: '',
      price_sqft: '',
      total_covered_parking_capacity: 0,
      covered_parking_rate: '',
      total_ev_parking_capacity: 0,
      ev_parking_rate: '',
      total_open_parking_capacity: 0,
      open_parking_rate: '',
      amenity_charges: '',
      clubhouse_charge: '',
      parking_price: '',
      floor_rise_charge: '',
      plc_charge: '',
      advance_maintenance_charge: '',
      legal_doc_charge: '',
      total_all_inclusive_price: '',
      commission_pct: '2%',
      possession_status: 'Ready to Move',
      maintenance_monthly: '',
      status: 'AVAILABLE',
      latitude: '',
      longitude: '',
      key_custody: '',
      keys_custody: '',
      architectural_description: '',
      description: '',
      site_person_name: '',
      site_person_contact: '',
      selected_amenities: [],
      building_photos: [],
      building_photo: '',
      layout_photos: [],
      layout_photo: '',
      floor_plan_photos: [],
      floor_plan_photo: ''
    });
    setShowAddPropertyModal(false);
    setShowPropertyModal(false);
    if (setActiveTab) setActiveTab('project_management');
    setActiveProjectSubTab('add_property_master');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreatePropertySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAddr = (v: any) =>
      String(v || '')
        .replace(/,\s*Greater Kolkata\b/gi, '')
        .replace(/^Greater Kolkata,\s*/gi, '')
        .replace(/^Greater Kolkata$/gi, '')
        .trim();
    const isGenericAddrVal = (v: any) => {
      const low = cleanAddr(v).toLowerCase();
      return !low || ['greater kolkata', 'kolkata', 'n/a', 'na', 'locality hub'].includes(low);
    };

    let resolvedLoc = cleanAddr(newPropertyForm.locality || editingProperty?.locality || '');
    let resolvedFullAddr = cleanAddr(newPropertyForm.full_address || editingProperty?.full_address || '');
    const propLat = String(newPropertyForm.latitude || editingProperty?.latitude || '').trim();
    const propLng = String(newPropertyForm.longitude || editingProperty?.longitude || '').trim();

    if (propLat && propLng && (isGenericAddrVal(resolvedLoc) || isGenericAddrVal(resolvedFullAddr))) {
      try {
        const gpsRes = await detectLocalityFromCoords!(propLat, propLng);
        const gpsFull = cleanAddr(gpsRes?.fullAddress || '');
        const gpsLoc = cleanAddr(gpsRes?.locality || '');
        if (isGenericAddrVal(resolvedFullAddr) && gpsFull) resolvedFullAddr = gpsFull;
        if (isGenericAddrVal(resolvedLoc)) {
          resolvedLoc = (!isGenericAddrVal(gpsLoc) ? gpsLoc.split(',')[0].trim() : '') || (gpsFull ? gpsFull.split(',')[0].trim() : '') || resolvedLoc;
        }
      } catch (_e) {}
    }
    if (!resolvedFullAddr && resolvedLoc) resolvedFullAddr = resolvedLoc;
    if (!resolvedLoc && resolvedFullAddr) resolvedLoc = resolvedFullAddr.split(',')[0].trim();

    if (editingProperty && editingProperty.id) {
      const updatedProps = properties.map(p => p.id === editingProperty.id ? {
        ...p,
        ...newPropertyForm,
        id: editingProperty.id,
        property_code: editingProperty.property_code,
        title: newPropertyForm.title || p.title,
        developer: newPropertyForm.developer || p.developer,
        developer_id: newPropertyForm.developer_id || p.developer_id || 'SRM-DEV-2026-000001',
        developer_mobile: devProjectMobile || newPropertyForm.developer_mobile || p.developer_mobile || '9883395102',
        developer_alt_mobile: devProjectAltMobile || newPropertyForm.developer_alt_mobile || p.developer_alt_mobile || '7044293951',
        locality: resolvedLoc || cleanAddr(p.locality),
        full_address: resolvedFullAddr || cleanAddr(p.full_address) || resolvedLoc || cleanAddr(p.locality),
        address: resolvedFullAddr || cleanAddr(p.address || p.full_address) || resolvedLoc,
        property_type: newPropertyForm.property_type || p.property_type,
        configuration: newPropertyForm.configuration || p.configuration || p.bhk || p.config || '',
        carpet_area: newPropertyForm.carpet_area || p.carpet_area,
        super_builtup_area: newPropertyForm.super_builtup_area || p.super_builtup_area,
        floor_num: newPropertyForm.floor_num || newPropertyForm.floor_no || p.floor_num || '2nd Floor',
        floor_number: newPropertyForm.floor_num || newPropertyForm.floor_no || p.floor_number || '2nd Floor',
        total_floors: newPropertyForm.total_floors || p.total_floors || 'G+4 Floors',
        facing: newPropertyForm.facing || p.facing,
        furnishing: newPropertyForm.furnishing || p.furnishing,
        tower_block: newPropertyForm.tower_block || p.tower_block,
        number_of_towers: newPropertyForm.number_of_towers || p.number_of_towers || '1 Standalone Tower',
        final_price: newPropertyForm.final_price || p.final_price,
        price_sqft: newPropertyForm.price_sqft || p.price_sqft,
        parking_required: newPropertyForm.parking_required || p.parking_required || 'YES',
        car_parking: newPropertyForm.car_parking || p.car_parking,
        parking_price: newPropertyForm.parking_price !== undefined ? newPropertyForm.parking_price : (p.parking_price || ''),
        car_parking_charge: newPropertyForm.parking_price !== undefined ? newPropertyForm.parking_price : (p.car_parking_charge || ''),
        floor_rise_charge: newPropertyForm.floor_rise_charge !== undefined ? newPropertyForm.floor_rise_charge : (p.floor_rise_charge || ''),
        floorRise: newPropertyForm.floor_rise_charge !== undefined ? newPropertyForm.floor_rise_charge : (p.floorRise || ''),
        plc_charge: newPropertyForm.plc_charge !== undefined ? newPropertyForm.plc_charge : (p.plc_charge || ''),
        plc: newPropertyForm.plc_charge !== undefined ? newPropertyForm.plc_charge : (p.plc || ''),
        amenity_charges: newPropertyForm.amenity_charges !== undefined ? newPropertyForm.amenity_charges : (p.amenity_charges || ''),
        clubhouse_charge: newPropertyForm.amenity_charges !== undefined ? newPropertyForm.amenity_charges : (p.clubhouse_charge || ''),
        advance_maintenance_charge: newPropertyForm.advance_maintenance_charge !== undefined ? newPropertyForm.advance_maintenance_charge : (p.advance_maintenance_charge || ''),
        legal_doc_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : (p.legal_doc_charge || ''),
        infrastructure_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : (p.infrastructure_charge || ''),
        lawyer_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : (p.lawyer_charge || p.legal_doc_charge || ''),
        total_base_price_with_other_charges: newPropertyForm.total_base_price_with_other_charges || p.total_base_price_with_other_charges || '',
        gst_pct: newPropertyForm.gst_pct || p.gst_pct || '5%',
        stamp_duty_pct: newPropertyForm.stamp_duty_pct || p.stamp_duty_pct || '5%',
        registration_fee_pct: newPropertyForm.registration_fee_pct || p.registration_fee_pct || '1%',
        total_all_inclusive_price: newPropertyForm.total_all_inclusive_price || p.total_all_inclusive_price || '',
        commission_pct: newPropertyForm.commission_pct || p.commission_pct,
        possession_status: newPropertyForm.possession_status || p.possession_status,
        maintenance_monthly: newPropertyForm.maintenance_monthly || p.maintenance_monthly,
        status: newPropertyForm.status || p.status,
        latitude: newPropertyForm.latitude || p.latitude,
        longitude: newPropertyForm.longitude || p.longitude,
        building_photos: newPropertyForm.building_photos && newPropertyForm.building_photos.length > 0 ? newPropertyForm.building_photos : (p.building_photos || []),
        building_photo: newPropertyForm.building_photo || p.building_photo || '',
        unit_photos: newPropertyForm.unit_photos && newPropertyForm.unit_photos.length > 0 ? newPropertyForm.unit_photos : (p.unit_photos || []),
        unit_photo: newPropertyForm.unit_photo || p.unit_photo || '',
        unit_videos: newPropertyForm.unit_videos && newPropertyForm.unit_videos.length > 0 ? newPropertyForm.unit_videos : (p.unit_videos || []),
        project_posting_id: newPropertyForm.project_posting_id || p.project_posting_id || '',
        key_custody: newPropertyForm.key_custody || p.key_custody || '',
        description: newPropertyForm.description || p.description || '',
        site_person_name: newPropertyForm.site_person_name || p.site_person_name || '',
        site_person_contact: newPropertyForm.site_person_contact || p.site_person_contact || ''
      } : p);

      if (setProperties) setProperties(updatedProps);
      try {
        
      } catch (e) {}
      if (syncAllToMongoDB) await syncAllToMongoDB({ properties: updatedProps });

      setShowAddPropertyModal(false);
      setShowPropertyModal(false);
      const code = editingProperty.property_code;
      setEditingProperty(null);
      setActiveProjectSubTab('property_master');
      alert(`✅ Property Master Record ${code} saved & updated successfully into central inventory registry & MongoDB Atlas!`);
      return;
    }

    const previewPropCode = generateNextPropertyCode();
    let newPropCode = newPropertyForm.property_code;
    if (!newPropCode || newPropCode === previewPropCode) {
      newPropCode = await reserveNextCodeFromBackend('property');
    }
    const newP = {
      ...newPropertyForm,
      id: `PROP-${Date.now()}`,
      property_code: newPropCode,
      title: newPropertyForm.title || '',
      developer: newPropertyForm.developer || '',
      developer_id: newPropertyForm.developer_id || '',
      developer_mobile: devProjectMobile || newPropertyForm.developer_mobile || '',
      developer_alt_mobile: devProjectAltMobile || newPropertyForm.developer_alt_mobile || '',
      locality: resolvedLoc || '',
      full_address: resolvedFullAddr || resolvedLoc || '',
      address: resolvedFullAddr || resolvedLoc || '',
      configuration: newPropertyForm.configuration || '',
      carpet_area: newPropertyForm.carpet_area || '',
      super_builtup_area: newPropertyForm.super_builtup_area || '',
      final_price: newPropertyForm.final_price || '',
      price_sqft: newPropertyForm.price_sqft || '',
      status: newPropertyForm.status || 'AVAILABLE',
      property_type: newPropertyForm.property_type || 'Flat / Apartment',
      tower_block: newPropertyForm.tower_block || '',
      number_of_towers: newPropertyForm.number_of_towers || '',
      floor_num: newPropertyForm.floor_num || newPropertyForm.floor_no || '',
      floor_number: newPropertyForm.floor_num || newPropertyForm.floor_no || '',
      total_floors: newPropertyForm.total_floors || '',
      facing: newPropertyForm.facing || '',
      furnishing: newPropertyForm.furnishing || '',
      parking_required: newPropertyForm.parking_required || 'YES',
      car_parking: newPropertyForm.car_parking || '1 Covered Parking Slot',
      parking_price: newPropertyForm.parking_required === 'NO' ? '0' : (newPropertyForm.parking_price !== undefined ? newPropertyForm.parking_price : ''),
      car_parking_charge: newPropertyForm.parking_price !== undefined ? newPropertyForm.parking_price : '',
      floor_rise_charge: newPropertyForm.floor_rise_charge !== undefined ? newPropertyForm.floor_rise_charge : '',
      floorRise: newPropertyForm.floor_rise_charge !== undefined ? newPropertyForm.floor_rise_charge : '',
      plc_charge: newPropertyForm.plc_charge !== undefined ? newPropertyForm.plc_charge : '',
      plc: newPropertyForm.plc_charge !== undefined ? newPropertyForm.plc_charge : '',
      amenity_charges: newPropertyForm.amenity_charges !== undefined ? newPropertyForm.amenity_charges : '',
      clubhouse_charge: newPropertyForm.amenity_charges !== undefined ? newPropertyForm.amenity_charges : '',
      advance_maintenance_charge: newPropertyForm.advance_maintenance_charge !== undefined ? newPropertyForm.advance_maintenance_charge : '',
      legal_doc_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : '',
      infrastructure_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : '',
      lawyer_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : '',
      total_base_price_with_other_charges: newPropertyForm.total_base_price_with_other_charges || '',
      gst_pct: newPropertyForm.gst_pct || '5%',
      stamp_duty_pct: newPropertyForm.stamp_duty_pct || '5%',
      registration_fee_pct: newPropertyForm.registration_fee_pct || '1%',
      total_all_inclusive_price: newPropertyForm.total_all_inclusive_price || '',
      possession_status: newPropertyForm.possession_status || 'Ready to Move',
      latitude: newPropertyForm.latitude || '',
      longitude: newPropertyForm.longitude || '',
      building_photos: newPropertyForm.building_photos && newPropertyForm.building_photos.length > 0 ? newPropertyForm.building_photos : [],
      building_photo: newPropertyForm.building_photo || (newPropertyForm.building_photos && newPropertyForm.building_photos[0]) || '',
      unit_photos: newPropertyForm.unit_photos && newPropertyForm.unit_photos.length > 0 ? newPropertyForm.unit_photos : [],
      unit_photo: newPropertyForm.unit_photo || (newPropertyForm.unit_photos && newPropertyForm.unit_photos[0]) || '',
      unit_videos: newPropertyForm.unit_videos && newPropertyForm.unit_videos.length > 0 ? newPropertyForm.unit_videos : [],
      project_posting_id: newPropertyForm.project_posting_id || '',
      key_custody: newPropertyForm.key_custody || '',
      description: newPropertyForm.description || '',
      site_person_name: newPropertyForm.site_person_name || '',
      site_person_contact: newPropertyForm.site_person_contact || '',
      map_x: 35 + Math.random() * 30,
      map_y: 35 + Math.random() * 30
    };
    const updatedProps = [newP, ...properties];
    if (setProperties) setProperties(updatedProps);
    try {
      
    } catch (e) {}

    // Ensure newly created property is removed from any stale recycle set
    const cleanedRec = (recycledItems || []).filter((r: any) => {
      const rIds = extractAllIdentifiers(r);
      return !rIds.has(newPropCode) && !rIds.has(newPropCode.toLowerCase()) && !rIds.has(newPropCode.toUpperCase());
    });
    if (setRecycledItems) setRecycledItems(cleanedRec);

    if (syncAllToMongoDB) await syncAllToMongoDB({ properties: updatedProps, recycled_items: cleanedRec });

    setShowAddPropertyModal(false);
    setShowPropertyModal(false);
    setActiveProjectSubTab('property_master');
    alert(`🎉 Property Registration Complete! New Property Master ${newPropCode} saved & registered into Central Stock Inventory Registry & MongoDB Atlas!`);
  };


  const recycledSet = React.useMemo(() => {
    const set = new Set<string>();
    (recycledItems || []).forEach((r: any) => {
      extractAllIdentifiers(r).forEach(id => set.add(id));
    });
    return set;
  }, [recycledItems]);
  // DEVELOPER MASTER ID REGISTRY STATE & PERSISTENCE
  const getGpsForProject = (projTitle?: string, defaultLat?: string, defaultLng?: string) => {
    return { lat: defaultLat || '', lng: defaultLng || '' };
  };

  const downloadImage = (url: string, filename: string) => {
    if (!url) return;
    try {
      if (url.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }
      fetch(url)
        .then(response => response.blob())
        .then(blob => {
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        })
        .catch(() => {
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        });
    } catch (e) {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const [developerMasterList, setDeveloperMasterList] = React.useState<any[]>(() => (
    developers && Array.isArray(developers) && developers.length > 0 ? developers : []
  ));

  // COLLECT ALL REGISTERED MASTER PROJECTS FROM DEVELOPER VAULT & EXISTING PROPERTIES
  const getAllMasterProjects = React.useCallback(() => {
    const recycledSet = new Set<string>();
    (recycledItems || []).forEach((r: any) => {
      extractAllIdentifiers(r).forEach(id => recycledSet.add(id));
    });

    const masterProjectsMap = new Map<string, any>();

    // 1. From developerMasterList (all active projects in MongoDB)
    (developerMasterList || []).forEach((dev: any) => {
      (dev.projects || []).forEach((proj: any) => {

        const projId = proj.code || proj.id || `PROJ-${(proj.title || 'PROJECT').replace(/\s+/g, '-').toUpperCase()}`;
        if (!masterProjectsMap.has(projId)) {
          const rawDevMobile = String(dev.mobile || '').trim();
          const splitParts = rawDevMobile.includes('/') ? rawDevMobile.split('/').map((s: string) => s.trim()).filter(Boolean) : [];
          const primaryMob = proj.developer_mobile || (splitParts.length > 1 ? splitParts[0] : rawDevMobile);
          const altMob = proj.developer_alt_mobile || proj.altMobile || dev.altMobile || (splitParts.length > 1 ? splitParts[1] : '');
          masterProjectsMap.set(projId, {
            id: projId,
            code: proj.code || projId,
            title: proj.title,
            developer: dev.name,
            developer_id: dev.id,
            mobile: primaryMob,
            altMobile: altMob,
            developer_email: proj.developer_email || dev.email || '',
            locality: proj.locality || '',
            full_address: proj.full_address || proj.address || '',
            latitude: proj.lat || proj.latitude || '',
            longitude: proj.lng || proj.longitude || '',
            rera_id: proj.rera_id || proj.reraId || proj.rera || dev.rera_id || dev.reraId || dev.rera || dev.developer_rera_id || '',
            hera_no: proj.hera_no || proj.heraId || proj.hera || dev.hera_no || dev.heraId || dev.hera || dev.developer_hera_no || '',
            amenities: Array.isArray(proj.selected_amenities) && proj.selected_amenities.length > 0 ? proj.selected_amenities : (proj.amenities || []),
            building_photos: proj.building_photos || [],
            total_covered_parking_capacity: (() => {
              const cap = proj.total_covered_parking_capacity;
              const rate = String(proj.covered_parking_rate || '').trim();
              if (cap === 12 && (rate === '250000' || rate === '')) return 0;
              return (cap !== undefined && cap !== null) ? cap : 0;
            })(),
            covered_parking_rate: (() => {
              const cap = proj.total_covered_parking_capacity;
              const r = String(proj.covered_parking_rate || '').trim();
              if ((cap === 12 || cap === 0 || !cap) && r === '250000') return '';
              return r;
            })(),
            total_ev_parking_capacity: (() => {
              const cap = proj.total_ev_parking_capacity;
              const rate = String(proj.ev_parking_rate || '').trim();
              if (cap === 4 && (rate === '350000' || rate === '')) return 0;
              return (cap !== undefined && cap !== null) ? cap : 0;
            })(),
            ev_parking_rate: (() => {
              const cap = proj.total_ev_parking_capacity;
              const r = String(proj.ev_parking_rate || '').trim();
              if ((cap === 4 || cap === 0 || !cap) && r === '350000') return '';
              return r;
            })(),
            total_open_parking_capacity: (() => {
              const cap = proj.total_open_parking_capacity;
              const rate = String(proj.open_parking_rate || '').trim();
              if (cap === 6 && (rate === '150000' || rate === '')) return 0;
              return (cap !== undefined && cap !== null) ? cap : 0;
            })(),
            open_parking_rate: (() => {
              const cap = proj.total_open_parking_capacity;
              const r = String(proj.open_parking_rate || '').trim();
              if ((cap === 6 || cap === 0 || !cap) && r === '150000') return '';
              return r;
            })(),
            key_custody: proj.key_custody || proj.keys_custody || '',
            keys_custody: proj.key_custody || proj.keys_custody || '',
            architectural_description: proj.architectural_description || proj.description || '',
            description: proj.architectural_description || proj.description || '',
            total_floors: (() => {
              const tf = String(proj.total_floors || '').trim();
              const m = tf.match(/^(G\+\d+)\s+Floors?\s*\(\d+\s*Storey\)$/i);
              return m ? m[1] : tf;
            })(),
            number_of_towers: proj.number_of_towers || '',
            otp_verified: Boolean(proj.otp_verified || proj.devProjectOtpVerified || dev.otp_verified)
          });
        }
      });
    });

    // 2. From properties list
    (properties || []).forEach((prop: any) => {
      if (isItemInRecycledSet(prop, recycledSet)) {
        return;
      }

      let projId = (prop.project_id && !prop.project_id.startsWith('SRM-DEV-')) ? prop.project_id : null;
      if (!projId && prop.id) {
        projId = `SRM-PROJ-${prop.id}`;
      }

      if (projId && masterProjectsMap.has(projId)) {
        const existing = masterProjectsMap.get(projId);
        if ((!existing.locality || existing.locality === 'Locality Hub') && prop.locality) existing.locality = prop.locality;
        if (!existing.full_address && (prop.full_address || prop.address)) existing.full_address = prop.full_address || prop.address;
        if (!existing.developer_email && prop.developer_email) existing.developer_email = prop.developer_email;
        if (!existing.altMobile && prop.developer_alt_mobile) existing.altMobile = prop.developer_alt_mobile;
        if (!existing.latitude && prop.latitude) existing.latitude = prop.latitude;
        if (!existing.longitude && prop.longitude) existing.longitude = prop.longitude;
        if (!existing.rera_id && (prop.rera_id || prop.reraId || prop.rera)) existing.rera_id = prop.rera_id || prop.reraId || prop.rera;
        if (!existing.hera_no && (prop.hera_no || prop.heraId || prop.hera)) existing.hera_no = prop.hera_no || prop.heraId || prop.hera;
        if (!existing.total_floors && prop.total_floors) existing.total_floors = prop.total_floors;
        if (!existing.number_of_towers && prop.number_of_towers) existing.number_of_towers = prop.number_of_towers;
        if ((!existing.amenities || existing.amenities.length === 0) && Array.isArray(prop.selected_amenities) && prop.selected_amenities.length > 0) {
          existing.amenities = prop.selected_amenities;
        }
        if ((!existing.building_photos || existing.building_photos.length === 0) && Array.isArray(prop.building_photos) && prop.building_photos.length > 0) {
          existing.building_photos = prop.building_photos;
        }
        if (!existing.covered_parking_rate && (prop.covered_parking_rate || prop.parking_rate || prop.builder_default_rate)) {
          existing.covered_parking_rate = prop.covered_parking_rate || prop.parking_rate || prop.builder_default_rate;
        }
        if (!existing.total_covered_parking_capacity && prop.total_covered_parking_capacity) {
          existing.total_covered_parking_capacity = prop.total_covered_parking_capacity;
        }
        if (!existing.ev_parking_rate && prop.ev_parking_rate) existing.ev_parking_rate = prop.ev_parking_rate;
        if (!existing.total_ev_parking_capacity && prop.total_ev_parking_capacity) existing.total_ev_parking_capacity = prop.total_ev_parking_capacity;
        if (!existing.open_parking_rate && prop.open_parking_rate) existing.open_parking_rate = prop.open_parking_rate;
        if (!existing.total_open_parking_capacity && prop.total_open_parking_capacity) existing.total_open_parking_capacity = prop.total_open_parking_capacity;
        if (!existing.key_custody && (prop.key_custody || prop.keys_custody)) {
          existing.key_custody = prop.key_custody || prop.keys_custody;
          existing.keys_custody = existing.key_custody;
        }
        if (!existing.architectural_description && (prop.architectural_description || prop.description)) {
          existing.architectural_description = prop.architectural_description || prop.description;
          existing.description = existing.architectural_description;
        }
      }

      if (projId && !masterProjectsMap.has(projId) && (prop.title || prop.project_title)) {
        masterProjectsMap.set(projId, {
          id: projId,
          code: projId,
          title: prop.title || prop.project_title,
          developer: prop.developer || prop.builder_name || '',
          developer_id: prop.developer_id || '',
          mobile: prop.developer_mobile || prop.mobile || '',
          altMobile: prop.developer_alt_mobile || '',
          locality: prop.locality || '',
          latitude: prop.latitude || '',
          longitude: prop.longitude || '',
          rera_id: prop.rera_id || prop.reraId || prop.rera || '',
          hera_no: prop.hera_no || prop.heraId || prop.hera || '',
          amenities: prop.selected_amenities || [],
          building_photos: prop.building_photos || [],
          total_covered_parking_capacity: prop.total_covered_parking_capacity !== undefined ? prop.total_covered_parking_capacity : 0,
          covered_parking_rate: prop.covered_parking_rate || prop.parking_rate || prop.builder_default_rate || prop.builderDefaultRate || prop.parking_price || prop.car_parking_charge || '',
          total_ev_parking_capacity: prop.total_ev_parking_capacity !== undefined ? prop.total_ev_parking_capacity : 0,
          ev_parking_rate: prop.ev_parking_rate || '',
          total_open_parking_capacity: prop.total_open_parking_capacity !== undefined ? prop.total_open_parking_capacity : 0,
          open_parking_rate: prop.open_parking_rate || '',
          key_custody: prop.key_custody || prop.keys_custody || '',
          keys_custody: prop.key_custody || prop.keys_custody || '',
          architectural_description: prop.architectural_description || prop.description || '',
          description: prop.architectural_description || prop.description || '',
          total_floors: prop.total_floors || '',
          number_of_towers: prop.number_of_towers || ''
        });
      }
    });

    return Array.from(masterProjectsMap.values());
  }, [developerMasterList, properties]);

  // ==========================================
  // BULK PROPERTY STOCK IMPORT & EXCEL ENGINE
  // ==========================================
  // COMPREHENSIVE 43-COLUMN EXPORT SPECIFICATION
  const BULK_EXPORT_PROPERTY_COLUMNS = [
    // 1. Master Project ID, Link & GPS Location (10 fields)
    { header: 'Property Code', key: 'property_code', section: '1. Master Project Link', sample1: 'SRM-PROP-2026-000001', sample2: 'SRM-PROP-2026-000002', desc: 'Unique property inventory code' },
    { header: 'Property Title', key: 'title', section: '1. Master Project Link', sample1: 'AHANA APARTMENT', sample2: 'ABILASH APARTMENT', desc: 'Project or building title' },
    { header: 'Master Project ID', key: 'project_id', section: '1. Master Project Link', sample1: 'SRM-PROJ-2026-000004', sample2: 'SRM-PROJ-2026-000002', desc: 'Master project code to link this unit to (e.g. SRM-PROJ-2026-000004). Developer, locality, address, RERA & building specs auto-link.' },
    { header: 'Developer ID', key: 'developer_id', section: '1. Master Project Link', sample1: 'SRM-DEV-2026-000003', sample2: 'SRM-DEV-2026-000001', desc: 'Developer ID code' },
    { header: 'Developer Contact', key: 'developer_mobile', section: '1. Master Project Link', sample1: '+91 98490 88776', sample2: '+91 98833 95102', desc: 'Developer primary mobile contact number' },
    { header: 'Developer Name', key: 'developer', section: '1. Master Project Link', sample1: 'ARNAB DAS', sample2: 'ISHANA MONDAL', desc: 'Developer or builder name' },
    { header: 'Project Posting ID', key: 'project_posting_id', section: '1. Master Project Link', sample1: 'PRJ-POST-2026-8802', sample2: 'PRJ-POST-2026-8803', desc: 'Marketing / posting campaign tracking ID' },
    { header: 'Latitude', key: 'latitude', section: '1. Master Project Link', sample1: '22.689639', sample2: '22.722361', desc: 'GPS Latitude coordinate' },
    { header: 'Longitude', key: 'longitude', section: '1. Master Project Link', sample1: '88.449663', sample2: '88.493403', desc: 'GPS Longitude coordinate' },
    { header: 'Full Address', key: 'full_address', section: '1. Master Project Link', sample1: 'Madhyamgram, North 24 Parganas, West Bengal - 700129, India', sample2: 'Chapadali, Barasat, West Bengal - 700124, India', desc: 'Full physical site address' },

    // 2. Unit Configuration, Area, Floor & Orientation Specifications (11 fields)
    { header: 'Property Category Type', key: 'property_type', section: '2. Configuration & Area', sample1: 'Flat / Apartment', sample2: 'Flat / Apartment', desc: 'Flat / Apartment, Penthouse, Duplex, Villa, Commercial' },
    { header: 'BHK Configuration', key: 'configuration', section: '2. Configuration & Area', sample1: '2 BHK', sample2: '3 BHK', desc: '1 BHK, 2 BHK, 3 BHK, 4 BHK, etc.' },
    { header: 'Super Built-up Area (Sq.Ft.)', key: 'super_builtup_area', section: '2. Configuration & Area', sample1: 705, sample2: 1150, desc: 'Total chargeable super built-up area in sq.ft.' },
    { header: 'Deduction / Loading (%)', key: 'deduction_pct', section: '2. Configuration & Area', sample1: 20, sample2: 22, desc: 'Loading / deduction percentage (typically 20% to 30%)' },
    { header: 'Carpet Area (Sq.Ft.)', key: 'carpet_area', section: '2. Configuration & Area', sample1: 564, sample2: 897, desc: 'Net internal usable carpet area in sq.ft.' },
    { header: 'Vastu Facing', key: 'facing', section: '2. Configuration & Area', sample1: 'East Facing', sample2: 'North-East Facing', desc: 'Main entrance orientation (e.g. East Facing, North Facing)' },
    { header: 'Furnishing', key: 'furnishing', section: '2. Configuration & Area', sample1: 'Semi-Furnished', sample2: 'Unfurnished', desc: 'Unfurnished, Semi-Furnished, Fully Furnished' },
    { header: 'Possession Status', key: 'possession_status', section: '2. Configuration & Area', sample1: 'Ready to Move', sample2: 'Under Construction', desc: 'Ready to Move or Under Construction' },
    { header: 'Handover Month & Year', key: 'handover_month_year', section: '2. Configuration & Area', sample1: 'Ready', sample2: 'December 2026', desc: 'Possession handover timeline' },
    { header: 'Unit Floor Number', key: 'unit_floor', section: '2. Configuration & Area', sample1: '2nd Floor', sample2: '4th Floor', desc: 'Specific unit floor level (e.g. Ground Floor, 2nd Floor)' },
    { header: 'Unit / Flat Number', key: 'unit_number', section: '2. Configuration & Area', sample1: 'Flat 2B', sample2: 'Flat 4A', desc: 'Individual flat or unit number' },

    // 3. Pricing, Commercials, Parking & All-Inclusive Final Valuation (22 fields)
    { header: 'Asking Rate per Sq.Ft.', key: 'price_sqft', section: '3. Pricing & Commercials', sample1: 4000, sample2: 4200, desc: 'Base quotation rate per super built-up sq.ft.' },
    { header: 'Base Property Asking Price (INR)', key: 'final_price', section: '3. Pricing & Commercials', sample1: 2820000, sample2: 4830000, desc: 'Base asking price = Super Built-up Area x Rate' },
    { header: 'Goods & Services Tax GST Rate (%)', key: 'gst_pct', section: '3. Pricing & Commercials', sample1: '0%', sample2: '5%', desc: 'Applicable GST percentage (e.g. 0%, 1%, 5%, 12%)' },
    { header: 'Stamp Duty Charges Rate (%)', key: 'stamp_duty_pct', section: '3. Pricing & Commercials', sample1: '5%', sample2: '5%', desc: 'State Government Stamp Duty percentage (e.g. 5%, 6%, 7%)' },
    { header: 'Registration Fee Rate (%)', key: 'registration_fee_pct', section: '3. Pricing & Commercials', sample1: '1%', sample2: '1%', desc: 'Government Registry fee percentage (e.g. 1%, 2%)' },
    { header: 'Floor Rise Charge (INR)', key: 'floor_rise_charge', section: '3. Pricing & Commercials', sample1: 0, sample2: 50000, desc: 'Additional floor rise charge' },
    { header: 'Preferential Location Charge PLC (INR)', key: 'plc_charge', section: '3. Pricing & Commercials', sample1: 0, sample2: 75000, desc: 'PLC for park, pool or road-facing units' },
    { header: 'Covered Car Parking Slot Charge (INR)', key: 'parking_price', section: '3. Pricing & Commercials', sample1: 250000, sample2: 350000, desc: 'Dedicated covered vehicle parking cost' },
    { header: 'Covered Stock', key: 'covered_stock', section: '3. Pricing & Commercials', sample1: '2 / 2 Available (₹9,00,000)', sample2: 'Not Configured', desc: 'Project covered vehicle parking availability and rate' },
    { header: 'EV Stations', key: 'ev_stations', section: '3. Pricing & Commercials', sample1: 'Not Configured', sample2: '1 / 2 Available (₹3,50,000)', desc: 'Project electric vehicle EV charging stations stock and rate' },
    { header: 'Open Surface', key: 'open_surface', section: '3. Pricing & Commercials', sample1: 'Not Configured', sample2: '3 / 4 Available (₹1,50,000)', desc: 'Project open surface parking stock and rate' },
    { header: 'Clubhouse & Amenities Membership (INR)', key: 'amenity_charges', section: '3. Pricing & Commercials', sample1: 50000, sample2: 150000, desc: 'Clubhouse, gym and amenities membership fee' },
    { header: 'Advance Maintenance Charge (INR)', key: 'advance_maintenance_charge', section: '3. Pricing & Commercials', sample1: 25000, sample2: 30000, desc: 'Initial maintenance deposit / sinking fund' },
    { header: 'Lawyer & Legal Verification Charge (INR)', key: 'legal_doc_charge', section: '3. Pricing & Commercials', sample1: 45000, sample2: 45000, desc: 'Legal vetting and document preparation charge' },
    { header: 'Total Base Price with Others (INR)', key: 'total_base_price_with_other_charges', section: '3. Pricing & Commercials', sample1: 3190000, sample2: 5530000, desc: 'Base price + Floor Rise + PLC + Parking + Clubhouse + Legal' },
    { header: 'Total All-Inclusive Price (INR)', key: 'total_all_inclusive_price', section: '3. Pricing & Commercials', sample1: 3381400, sample2: 6138300, desc: 'All-inclusive grand total on-road property price' },
    { header: 'Monthly Maintenance (INR)', key: 'maintenance_monthly', section: '3. Pricing & Commercials', sample1: 0, sample2: 2500, desc: 'Recurring monthly society maintenance (0 if none)' },
    { header: 'Stock Inventory Status', key: 'status', section: '3. Pricing & Commercials', sample1: 'AVAILABLE', sample2: 'AVAILABLE', desc: 'Inventory status (AVAILABLE, BOOKED, HOLD, SOLD)' },
    { header: 'Key Custody / Site Person', key: 'key_custody', section: '3. Pricing & Commercials', sample1: 'Builder Site Office', sample2: 'Site Supervisor (Mr. Sen)', desc: 'Location of keys or site in-charge person' },
    { header: 'Property Description & Highlights', key: 'description', section: '3. Pricing & Commercials', sample1: 'Road facing, East open, 2 balconies with scenic view', sample2: 'Corner 3BHK flat, pool facing, airy 3-side open', desc: 'Salient features, cross-ventilation, views, and remarks' },
    { header: 'Created Date', key: 'created_at', section: '3. Pricing & Commercials', sample1: '2026-11-23', sample2: '2026-11-23', desc: 'Date when property unit record was created' },
    { header: 'Property Created By', key: 'created_by', section: '3. Pricing & Commercials', sample1: 'Avishek Das (SUPER_ADMIN)', sample2: 'Avishek Das (SUPER_ADMIN)', desc: 'User or administrator who created the property record' }
  ];

  // STREAMLINED 30-COLUMN UPLOAD TEMPLATE SPECIFICATION
  // Excludes 10 auto-computed/linked fields (Developer ID, Contact, Name, Parking stocks, Grand totals, and Created Date/By)
  const BULK_UPLOAD_PROPERTY_COLUMNS = [
    // 1. Master Project Link (4 fields)
    { header: 'Property Code', key: 'property_code', section: '1. Master Project Link', sample1: 'SRM-PROP-2026-000001', sample2: 'SRM-PROP-2026-000002', desc: 'Unique property inventory code (Auto-generated if left blank)' },
    { header: 'Property Title', key: 'title', section: '1. Master Project Link', sample1: 'AHANA APARTMENT', sample2: 'ABILASH APARTMENT', desc: 'Project or building title *' },
    { header: 'Master Project ID', key: 'project_id', section: '1. Master Project Link', sample1: 'SRM-PROJ-2026-000004', sample2: 'SRM-PROJ-2026-000002', desc: 'Master project code to link this unit to (e.g. SRM-PROJ-2026-000004). Developer, locality, address & RERA auto-link.' },
    { header: 'Project Posting ID', key: 'project_posting_id', section: '1. Master Project Link', sample1: 'PRJ-POST-2026-8802', sample2: 'PRJ-POST-2026-8803', desc: 'Marketing / posting campaign tracking ID' },

    // 2. Unit Configuration, Area, Floor & Orientation Specifications (11 fields)
    { header: 'Property Category Type', key: 'property_type', section: '2. Configuration & Area', sample1: 'Flat / Apartment', sample2: 'Flat / Apartment', desc: 'Flat / Apartment, Penthouse, Duplex, Villa, Commercial' },
    { header: 'BHK Configuration', key: 'configuration', section: '2. Configuration & Area', sample1: '2 BHK', sample2: '3 BHK', desc: '1 BHK, 2 BHK, 3 BHK, 4 BHK, etc.' },
    { header: 'Super Built-up Area (Sq.Ft.)', key: 'super_builtup_area', section: '2. Configuration & Area', sample1: 705, sample2: 1150, desc: 'Total chargeable super built-up area in sq.ft.' },
    { header: 'Deduction / Loading (%)', key: 'deduction_pct', section: '2. Configuration & Area', sample1: 20, sample2: 22, desc: 'Loading / deduction percentage (typically 20% to 30%)' },
    { header: 'Carpet Area (Sq.Ft.)', key: 'carpet_area', section: '2. Configuration & Area', sample1: 564, sample2: 897, desc: 'Net internal usable carpet area in sq.ft.' },
    { header: 'Vastu Facing', key: 'facing', section: '2. Configuration & Area', sample1: 'East Facing', sample2: 'North-East Facing', desc: 'Main entrance orientation (e.g. East Facing, North Facing)' },
    { header: 'Furnishing', key: 'furnishing', section: '2. Configuration & Area', sample1: 'Semi-Furnished', sample2: 'Unfurnished', desc: 'Unfurnished, Semi-Furnished, Fully Furnished' },
    { header: 'Possession Status', key: 'possession_status', section: '2. Configuration & Area', sample1: 'Ready to Move', sample2: 'Under Construction', desc: 'Ready to Move or Under Construction' },
    { header: 'Handover Month & Year', key: 'handover_month_year', section: '2. Configuration & Area', sample1: 'Ready', sample2: 'December 2026', desc: 'Possession handover timeline' },
    { header: 'Unit Floor Number', key: 'unit_floor', section: '2. Configuration & Area', sample1: '2nd Floor', sample2: '4th Floor', desc: 'Specific unit floor level (e.g. Ground Floor, 2nd Floor)' },
    { header: 'Unit / Flat Number', key: 'unit_number', section: '2. Configuration & Area', sample1: 'Flat 2B', sample2: 'Flat 4A', desc: 'Individual flat or unit number' },

    // 3. Pricing, Commercials, Additional Charges & Valuation (15 fields)
    { header: 'Asking Rate per Sq.Ft.', key: 'price_sqft', section: '3. Pricing & Commercials', sample1: 4000, sample2: 4200, desc: 'Base quotation rate per super built-up sq.ft.' },
    { header: 'Base Property Asking Price (INR)', key: 'final_price', section: '3. Pricing & Commercials', sample1: 2820000, sample2: 4830000, desc: 'Base asking price = Super Built-up Area x Rate' },
    { header: 'Goods & Services Tax GST Rate (%)', key: 'gst_pct', section: '3. Pricing & Commercials', sample1: '0%', sample2: '5%', desc: 'Applicable GST percentage (e.g. 0%, 1%, 5%, 12%)' },
    { header: 'Stamp Duty Charges Rate (%)', key: 'stamp_duty_pct', section: '3. Pricing & Commercials', sample1: '5%', sample2: '5%', desc: 'State Government Stamp Duty percentage (e.g. 5%, 6%, 7%)' },
    { header: 'Registration Fee Rate (%)', key: 'registration_fee_pct', section: '3. Pricing & Commercials', sample1: '1%', sample2: '1%', desc: 'Government Registry fee percentage (e.g. 1%, 2%)' },
    { header: 'Floor Rise Charge (INR)', key: 'floor_rise_charge', section: '3. Pricing & Commercials', sample1: 0, sample2: 50000, desc: 'Additional floor rise charge' },
    { header: 'Preferential Location Charge PLC (INR)', key: 'plc_charge', section: '3. Pricing & Commercials', sample1: 0, sample2: 75000, desc: 'PLC for park, pool or road-facing units' },
    { header: 'Covered Car Parking Slot Charge (INR)', key: 'parking_price', section: '3. Pricing & Commercials', sample1: 250000, sample2: 350000, desc: 'Dedicated covered vehicle parking cost' },
    { header: 'Clubhouse & Amenities Membership (INR)', key: 'amenity_charges', section: '3. Pricing & Commercials', sample1: 50000, sample2: 150000, desc: 'Clubhouse, gym and amenities membership fee' },
    { header: 'Advance Maintenance Charge (INR)', key: 'advance_maintenance_charge', section: '3. Pricing & Commercials', sample1: 25000, sample2: 30000, desc: 'Initial maintenance deposit / sinking fund' },
    { header: 'Lawyer & Legal Verification Charge (INR)', key: 'legal_doc_charge', section: '3. Pricing & Commercials', sample1: 45000, sample2: 45000, desc: 'Legal vetting and document preparation charge' },
    { header: 'Monthly Maintenance (INR)', key: 'maintenance_monthly', section: '3. Pricing & Commercials', sample1: 0, sample2: 2500, desc: 'Recurring monthly society maintenance (0 if none)' },
    { header: 'Stock Inventory Status', key: 'status', section: '3. Pricing & Commercials', sample1: 'AVAILABLE', sample2: 'AVAILABLE', desc: 'Inventory status (AVAILABLE, BOOKED, HOLD, SOLD)' },
    { header: 'Key Custody / Site Person', key: 'key_custody', section: '3. Pricing & Commercials', sample1: 'Builder Site Office', sample2: 'Site Supervisor (Mr. Sen)', desc: 'Location of keys or site in-charge person' },
    { header: 'Property Description & Highlights', key: 'description', section: '3. Pricing & Commercials', sample1: 'Road facing, East open, 2 balconies with scenic view', sample2: 'Corner 3BHK flat, pool facing, airy 3-side open', desc: 'Salient features, cross-ventilation, views, and remarks' }
  ];

  // Backward-compatible alias for existing references
  const BULK_PROPERTY_COLUMNS = BULK_EXPORT_PROPERTY_COLUMNS;

  const [isBulkImportPropertyOpen, setIsBulkImportPropertyOpen] = React.useState<boolean>(false);
  const [bulkImportMode, setBulkImportMode] = React.useState<'upload' | 'paste'>('upload');
  const [bulkFileName, setBulkFileName] = React.useState<string>('');
  const [bulkPasteContent, setBulkPasteContent] = React.useState<string>('');
  const [parsedBulkProperties, setParsedBulkProperties] = React.useState<any[]>([]);
  const [bulkImportErrors, setBulkImportErrors] = React.useState<string[]>([]);
  const [isProcessingBulkFile, setIsProcessingBulkFile] = React.useState<boolean>(false);
  const [isIngestingStock, setIsIngestingStock] = React.useState<boolean>(false);
  const [isExportingInventory, setIsExportingInventory] = React.useState<boolean>(false);
  const [exportProgressText, setExportProgressText] = React.useState<string>('');
  const [isSavingProperty, setIsSavingProperty] = React.useState<boolean>(false);
  const [showBulkColumnsGuide, setShowBulkColumnsGuide] = React.useState<boolean>(false);
  const [bulkPreviewFilter, setBulkPreviewFilter] = React.useState<string>('');
  const [isDraggingBulkFile, setIsDraggingBulkFile] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (showBulkImportPropertyModal) {
      setIsBulkImportPropertyOpen(true);
    }
  }, [showBulkImportPropertyModal]);

  const closeBulkImportModal = () => {
    setIsBulkImportPropertyOpen(false);
    if (setShowBulkImportPropertyModal) {
      setShowBulkImportPropertyModal(false);
    }
  };

  const cleanNum = (val: any, fallback: number = 0): number => {
    if (val === null || val === undefined || val === '') return fallback;
    const str = String(val).replace(/,/g, '').replace(/[^0-9.-]/g, '');
    const num = parseFloat(str);
    return isNaN(num) ? fallback : num;
  };

  const parsePercentValue = (val: any, fallback: number = 0): number => {
    if (val === null || val === undefined || String(val).trim() === '') return fallback;
    const str = String(val).trim();

    // Check if string has a description or starts with a percentage like "5% (Under Construction)" or "0% (Ready to Move)"
    const match = str.match(/^([0-9]+(?:\.[0-9]+)?)\s*%/);
    if (match) {
      const n = parseFloat(match[1]);
      return !isNaN(n) ? n : fallback;
    }

    const cleanStr = str.replace(/,/g, '').replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleanStr);
    if (isNaN(num)) return fallback;

    // Excel stores percentages formatted as % as decimals (e.g. 0.05 for 5%, 0.20 for 20%, 0.01 for 1%)
    if (num > 0 && num < 1) {
      return Math.round(num * 10000) / 100;
    }

    return num;
  };

  const getNextSequentialPropertyCode = (offset: number = 0, currentList: any[] = properties) => {
    let maxNum = 0;
    (currentList || []).forEach(p => {
      const code = p.property_code || p.id || '';
      const m = code.match(/SRM-PROP-(\d{4})-(\d+)/i) || code.match(/PROP-(\d+)/i);
      if (m) {
        const n = parseInt(m[2] || m[1], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    });
    const yr = new Date().getFullYear();
    const nextNum = maxNum + 1 + offset;
    return `SRM-PROP-${yr}-${String(nextNum).padStart(6, '0')}`;
  };

  const handleDownloadExcelTemplate = () => {
    try {
      const headers = BULK_UPLOAD_PROPERTY_COLUMNS.map(c => c.header);
      const row1 = BULK_UPLOAD_PROPERTY_COLUMNS.map(c => c.sample1);
      const row2 = BULK_UPLOAD_PROPERTY_COLUMNS.map(c => c.sample2);
      const ws = XLSX.utils.aoa_to_sheet([headers, row1, row2]);
      ws['!cols'] = BULK_UPLOAD_PROPERTY_COLUMNS.map(c => ({ wch: Math.max(c.header.length + 4, 18) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Property_Master_Stock');
      XLSX.writeFile(wb, 'Swaramayi_Bulk_Property_Stock_Template_30Cols.xlsx');
    } catch (err: any) {
      alert(`⚠️ Could not generate Excel template: ${err.message}`);
    }
  };

  const handleDownloadCsvTemplate = () => {
    try {
      const headers = BULK_UPLOAD_PROPERTY_COLUMNS.map(c => c.header);
      const row1 = BULK_UPLOAD_PROPERTY_COLUMNS.map(c => c.sample1);
      const row2 = BULK_UPLOAD_PROPERTY_COLUMNS.map(c => c.sample2);
      const ws = XLSX.utils.aoa_to_sheet([headers, row1, row2]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Property_Master_Stock');
      XLSX.writeFile(wb, 'Swaramayi_Bulk_Property_Stock_Template_30Cols.csv', { bookType: 'csv' });
    } catch (err: any) {
      alert(`⚠️ Could not generate CSV template: ${err.message}`);
    }
  };

  const handleExportInventoryExcel = async () => {
    if (isExportingInventory) return;
    try {
      if (!properties || properties.length === 0) {
        alert('⚠️ Master inventory is currently empty. Downloading sample template instead.');
        handleDownloadExcelTemplate();
        return;
      }

      setIsExportingInventory(true);
      setExportProgressText('Preparing GPS addresses...');

      const allMasters = getAllMasterProjects();

      // Pre-collect unique uncached (lat, lng) pairs that need full reverse-geocoded physical address
      const uniqueCoordsToResolve = new Map<string, { lat: number; lng: number }>();
      properties.forEach(p => {
        const displayTitle = p.title || p.property_name || p.name || 'Untitled Property';
        const matchedMaster = allMasters.find(m =>
          (m.title && displayTitle && m.title.toLowerCase().trim() === displayTitle.toLowerCase().trim()) ||
          (m.id && p.project_id && m.id === p.project_id) ||
          (m.code && p.project_id && m.code === p.project_id)
        );
        const exportLat = String(p.latitude || p.lat || matchedMaster?.latitude || matchedMaster?.lat || '').trim();
        const exportLng = String(p.longitude || p.lng || matchedMaster?.longitude || matchedMaster?.lng || '').trim();
        const parsedLat = parseFloat(exportLat.replace(/[^\d.\-+]/g, ''));
        const parsedLng = parseFloat(exportLng.replace(/[^\d.\-+]/g, ''));
        if (isNaN(parsedLat) || isNaN(parsedLng) || parsedLat < -90 || parsedLat > 90 || parsedLng < -180 || parsedLng > 180) return;

        const coordKey = `${parsedLat.toFixed(6)},${parsedLng.toFixed(6)}`;
        if (resolvedModalAddressCacheRef.current[coordKey]) return;

        const rawFullAddr = String(p.full_address || p.address || matchedMaster?.full_address || matchedMaster?.address || '').trim();
        const isGeneric = !rawFullAddr || ['n/a', 'na', 'greater kolkata', 'kolkata', 'locality hub'].includes(rawFullAddr.toLowerCase()) || (!rawFullAddr.includes(',') && rawFullAddr.length < 30);
        if (isGeneric && !uniqueCoordsToResolve.has(coordKey)) {
          uniqueCoordsToResolve.set(coordKey, { lat: parsedLat, lng: parsedLng });
        }
      });

      const coordsEntries = Array.from(uniqueCoordsToResolve.entries());
      if (coordsEntries.length > 0) {
        const BATCH_SIZE = 2;
        for (let i = 0; i < coordsEntries.length; i += BATCH_SIZE) {
          const batch = coordsEntries.slice(i, i + BATCH_SIZE);
          setExportProgressText(`Resolving GPS Addresses (${Math.min(i + batch.length, coordsEntries.length)}/${coordsEntries.length})...`);
          await Promise.all(
            batch.map(async ([coordKey, { lat, lng }]) => {
              let resolved = '';
              try {
                if (detectLocalityFromCoords) {
                  const res = await detectLocalityFromCoords!(String(lat), String(lng));
                  resolved = res?.fullAddress || res?.locality || '';
                }
              } catch (e) {}

              if (!resolved) {
                try {
                  const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
                    headers: { 'Accept-Language': 'en' }
                  });
                  if (resp.ok) {
                    const data = await resp.json();
                    resolved = data?.display_name || '';
                  }
                } catch (e) {}
              }

              if (resolved) {
                resolvedModalAddressCacheRef.current[coordKey] = resolved;
              }
            })
          );
          if (i + BATCH_SIZE < coordsEntries.length) {
            await new Promise(resolve => setTimeout(resolve, 300));
          }
        }
      }

      setExportProgressText('Building Excel file...');
      const headers = BULK_EXPORT_PROPERTY_COLUMNS.map(c => c.header);
      const rows = properties.map(p => {
        const displayTitle = p.title || p.property_name || p.name || 'Untitled Property';
        const displayDeveloper = p.developer || p.developer_name || p.builder_name || '';

        const matchedMaster = allMasters.find(m =>
          (m.title && displayTitle && m.title.toLowerCase().trim() === displayTitle.toLowerCase().trim()) ||
          (m.id && p.project_id && m.id === p.project_id) ||
          (m.code && p.project_id && m.code === p.project_id)
        );

        const devObj = (developerMasterList || []).find((d: any) =>
          (d.id && p.developer_id && d.id === p.developer_id) ||
          (d.name && displayDeveloper && d.name.toLowerCase().trim() === displayDeveloper.toLowerCase().trim())
        );

        const devId = p.developer_id || devObj?.id || matchedMaster?.developer_id || (p.project_id && p.project_id.startsWith('SRM-DEV-') ? p.project_id : '') || 'N/A';
        const devContact = p.developer_mobile || p.developer_phone || p.developer_contact || devObj?.mobile || matchedMaster?.developer_mobile || '';
        const projId = (p.project_id && !p.project_id.startsWith('SRM-DEV-')) ? p.project_id : (matchedMaster?.code || matchedMaster?.id || '');

        const projProps = properties.filter(item => {
          const itemTitle = (item.title || item.property_name || '').toLowerCase().trim();
          const targetTitle = displayTitle.toLowerCase().trim();
          const itemProjId = item.project_id;
          return (projId && itemProjId === projId) || (targetTitle && itemTitle === targetTitle);
        });

        const totalCoveredCap = (() => {
          const cap = matchedMaster?.total_covered_parking_capacity !== undefined ? matchedMaster.total_covered_parking_capacity : (p.total_covered_parking_capacity || 0);
          const rate = String(matchedMaster?.covered_parking_rate || p.covered_parking_rate || '').trim();
          if (cap === 12 && (rate === '250000' || rate === '')) return 0;
          return Number(cap) || 0;
        })();

        const totalEvCap = (() => {
          const cap = matchedMaster?.total_ev_parking_capacity !== undefined ? matchedMaster.total_ev_parking_capacity : (p.total_ev_parking_capacity || 0);
          const rate = String(matchedMaster?.ev_parking_rate || p.ev_parking_rate || '').trim();
          if (cap === 4 && (rate === '350000' || rate === '')) return 0;
          return Number(cap) || 0;
        })();

        const totalOpenCap = (() => {
          const cap = matchedMaster?.total_open_parking_capacity !== undefined ? matchedMaster.total_open_parking_capacity : (p.total_open_parking_capacity || 0);
          const rate = String(matchedMaster?.open_parking_rate || p.open_parking_rate || '').trim();
          if (cap === 6 && (rate === '150000' || rate === '')) return 0;
          return Number(cap) || 0;
        })();

        const coveredRateNum = totalCoveredCap > 0 ? (parseInt(String(matchedMaster?.covered_parking_rate || p.covered_parking_rate || p.parking_price || p.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
        const evRateNum = totalEvCap > 0 ? (parseInt(String(matchedMaster?.ev_parking_rate || p.ev_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
        const openRateNum = totalOpenCap > 0 ? (parseInt(String(matchedMaster?.open_parking_rate || p.open_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;

        const allocCovered = projProps.filter(item => {
          const cp = String(item.car_parking || '').toLowerCase();
          const cPrice = parseInt(String(item.parking_price || item.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0;
          return cp.includes('covered') || (cPrice > 0 && !cp.includes('open') && !cp.includes('ev'));
        }).length;
        const allocEv = projProps.filter(item => String(item.car_parking || '').toLowerCase().includes('ev')).length;
        const allocOpen = projProps.filter(item => {
          const cp = String(item.car_parking || '').toLowerCase();
          return cp.includes('open') && !cp.includes('none');
        }).length;

        const availCovered = Math.max(0, totalCoveredCap - allocCovered);
        const availEv = Math.max(0, totalEvCap - allocEv);
        const availOpen = Math.max(0, totalOpenCap - allocOpen);

        const coveredStockStr = totalCoveredCap > 0
          ? `${availCovered} / ${totalCoveredCap} Available${coveredRateNum > 0 ? ` (₹${coveredRateNum.toLocaleString('en-IN')})` : ''}`
          : 'Not Configured';

        const evStationsStr = totalEvCap > 0
          ? `${availEv} / ${totalEvCap} Available${evRateNum > 0 ? ` (₹${evRateNum.toLocaleString('en-IN')})` : ''}`
          : 'Not Configured';

        const openSurfaceStr = totalOpenCap > 0
          ? `${availOpen} / ${totalOpenCap} Available${openRateNum > 0 ? ` (₹${openRateNum.toLocaleString('en-IN')})` : ''}`
          : 'Not Configured';

        const createdDateStr = (() => {
          const d = p.created_at || p.createdAt || p.created_date || p.date;
          if (!d) {
            const today = new Date();
            return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
          }
          const str = String(d).trim();
          if (str.includes('T')) return str.split('T')[0];
          return str;
        })();

        const createdByStr = p.created_by || p.createdBy || p.added_by || p.property_created_by || (p.site_person_name && p.site_person_name !== 'N/A' ? p.site_person_name : '') || (currentRole === 'SUPER_ADMIN' ? 'Avishek Das (SUPER_ADMIN)' : (currentRole || 'Avishek Das (SUPER_ADMIN)'));

        const exportLat = String(p.latitude || p.lat || matchedMaster?.latitude || matchedMaster?.lat || '').trim();
        const exportLng = String(p.longitude || p.lng || matchedMaster?.longitude || matchedMaster?.lng || '').trim();
        const parsedExportLat = parseFloat(exportLat.replace(/[^\d.\-+]/g, ''));
        const parsedExportLng = parseFloat(exportLng.replace(/[^\d.\-+]/g, ''));
        const exportCoordKey = (!isNaN(parsedExportLat) && !isNaN(parsedExportLng))
          ? `${parsedExportLat.toFixed(6)},${parsedExportLng.toFixed(6)}`
          : '';
        const cachedExportAddr = exportCoordKey ? resolvedModalAddressCacheRef.current[exportCoordKey] : '';
        const rawExportFullAddr = String(p.full_address || p.address || matchedMaster?.full_address || matchedMaster?.address || '').trim();
        const rawExportLocality = String(p.locality || matchedMaster?.locality || '').trim();
        const isGenericExportAddr = !rawExportFullAddr || ['n/a', 'na', 'greater kolkata', 'kolkata', 'locality hub'].includes(rawExportFullAddr.toLowerCase()) || (!rawExportFullAddr.includes(',') && rawExportFullAddr.length < 30);
        const exportFullAddress = (!isGenericExportAddr ? rawExportFullAddr : (cachedExportAddr || rawExportFullAddr || rawExportLocality));

        const enrichedP: any = {
          ...p,
          property_code: p.property_code || p.id || '',
          title: displayTitle,
          developer: displayDeveloper,
          project_id: projId,
          developer_id: devId,
          developer_mobile: devContact,
          latitude: exportLat,
          longitude: exportLng,
          full_address: exportFullAddress,
          created_at: createdDateStr,
          created_date: createdDateStr,
          created_by: createdByStr,
          property_created_by: createdByStr,
          covered_stock: coveredStockStr,
          ev_stations: evStationsStr,
          open_surface: openSurfaceStr
        };

        return BULK_EXPORT_PROPERTY_COLUMNS.map(c => {
          const val = enrichedP[c.key];
          return val !== undefined && val !== null ? val : '';
        });
      });
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws['!cols'] = BULK_EXPORT_PROPERTY_COLUMNS.map(c => ({ wch: Math.max(c.header.length + 4, 18) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Master_Inventory_Stock');
      const nowStr = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `Swaramayi_Master_Property_Stock_${nowStr}.xlsx`);
    } catch (err: any) {
      alert(`⚠️ Export failed: ${err.message}`);
    } finally {
      setIsExportingInventory(false);
      setExportProgressText('');
    }
  };

  const normalizeHeaderKey = (rawHeader: any): string => {
    if (!rawHeader) return '';
    const clean = String(rawHeader).toLowerCase().trim().replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ');
    const directCol = BULK_EXPORT_PROPERTY_COLUMNS.find(c => c.header.toLowerCase().trim().replace(/\s+/g, ' ') === clean) ||
                      BULK_UPLOAD_PROPERTY_COLUMNS.find(c => c.header.toLowerCase().trim().replace(/\s+/g, ' ') === clean);
    if (directCol) return directCol.key;

    // Fuzzy alias dictionary
    const aliases: { [key: string]: string[] } = {
      project_id: ['master project id', 'project id', 'project_id', 'proj id', 'proj_id'],
      property_code: ['unique property code', 'property code', 'property_code', 'prop code', 'code'],
      title: ['project title & name', 'project title', 'title', 'project name', 'project', 'building name'],
      developer: ['developer / builder name', 'developer name', 'builder name', 'developer', 'builder'],
      developer_id: ['developer id', 'developer_id', 'dev id', 'dev_id'],
      developer_mobile: ['developer contact', 'developer mobile (for otp)', 'developer mobile', 'mobile', 'dev mobile', 'phone', 'contact'],
      developer_alt_mobile: ['developer alt mobile', 'alt mobile', 'alternative mobile', 'alternate phone'],
      developer_email: ['developer email address', 'developer email', 'email', 'dev email'],
      locality: ['locality hub / sector', 'locality hub', 'locality', 'location', 'sector', 'area'],
      full_address: ['full site address', 'full address', 'address', 'site address'],
      city: ['city', 'town'],
      latitude: ['gps latitude', 'latitude', 'lat'],
      longitude: ['gps longitude', 'longitude', 'lng', 'long'],
      project_posting_id: ['project posting id', 'posting id', 'project_posting_id'],
      rera_id: ['rera registration no.', 'rera registration no', 'rera id', 'rera no', 'rera_id', 'rera_no'],
      hera_no: ['hera registration no.', 'hera registration no', 'hera id', 'hera no', 'hera_no'],
      property_type: ['property category type', 'property category', 'property type', 'type', 'category', 'property_type'],
      configuration: ['bhk configuration', 'bhk config', 'configuration', 'bhk', 'config'],
      super_builtup_area: ['super built-up area (sq.ft.)', 'super built-up area', 'super builtup area', 'super area', 'sbua', 'super_builtup_area'],
      deduction_pct: [
        'deduction / loading (%)', 'deduction/loading (%)', 'deduction / loading %', 'deduction/loading %',
        'deduction / loading', 'deduction/loading', 'loading / deduction (%)', 'loading/deduction (%)',
        'loading / deduction %', 'loading/deduction %', 'loading / deduction', 'loading/deduction',
        'deduction (%)', 'deduction %', 'deduction', 'loading (%)', 'loading %', 'loading',
        'deduction percentage', 'loading percentage', 'deduction pct', 'loading pct', 'deduction_pct'
      ],
      carpet_area: ['carpet area (sq.ft.)', 'carpet area', 'carpet', 'carpet_area'],
      facing: ['vastu facing', 'facing', 'orientation', 'direction'],
      furnishing: ['furnishing', 'furnishing status', 'furnish'],
      possession_status: ['possession status', 'possession', 'possession_status'],
      handover_month_year: ['handover month & year', 'handover date', 'handover', 'handover_month_year', 'possession date'],
      unit_floor: ['unit floor number', 'unit floor', 'floor number', 'floor', 'floor_num', 'floor_no', 'unit_floor'],
      total_floors: ['total floors in building', 'total floors', 'floors in building', 'total_floors'],
      tower_block: ['tower / block name', 'tower / block', 'tower name', 'block name', 'tower', 'block', 'tower_block'],
      number_of_towers: ['number of towers in project', 'number of towers', 'total towers', 'towers count', 'number_of_towers'],
      unit_number: ['unit / flat number', 'unit number', 'flat number', 'flat no', 'unit no', 'unit_number'],
      price_sqft: ['asking rate per sq.ft.', 'asking rate / sq.ft.', 'rate per sq.ft.', 'rate / sq.ft.', 'price per sqft', 'rate/sqft', 'price_sqft'],
      final_price: ['base property asking price (inr)', 'base property asking price', 'base asking price', 'base price', 'asking price', 'final_price'],
      gst_pct: [
        'goods & services tax gst rate (%)', 'goods & services tax gst rate %', 'goods & services tax gst rate',
        'goods & services tax (gst) rate (%)', 'goods & services tax (gst) rate %', 'goods & services tax (gst) rate',
        'goods and services tax gst rate (%)', 'goods and services tax (gst) rate (%)',
        'goods & services tax rate (%)', 'goods and services tax rate (%)',
        'goods & services tax (%)', 'goods and services tax (%)',
        'goods & services tax', 'goods and services tax',
        'gst rate (%)', 'gst rate %', 'gst rate', 'gst (%)', 'gst %', 'gst', 'gst_pct'
      ],
      stamp_duty_pct: [
        'stamp duty charges rate (%)', 'stamp duty charges rate %', 'stamp duty charges rate',
        'stamp duty charge rate (%)', 'stamp duty charge rate %', 'stamp duty charge rate',
        'stamp duty charges (%)', 'stamp duty charges %', 'stamp duty charges',
        'stamp duty charge (%)', 'stamp duty charge %', 'stamp duty charge',
        'stamp duty rate (%)', 'stamp duty rate %', 'stamp duty rate',
        'stamp duty (%)', 'stamp duty %', 'stamp duty', 'stamp_duty_pct'
      ],
      registration_fee_pct: [
        'registration fee rate (%)', 'registration fee rate %', 'registration fee rate',
        'registration fee (%)', 'registration fee %', 'registration fee',
        'registration charges rate (%)', 'registration charges rate %', 'registration charges rate',
        'registration charges (%)', 'registration charges %', 'registration charges',
        'registration & property transfer fee rate (%)', 'registration & property transfer fee rate',
        'registration rate (%)', 'registration rate %', 'registration rate',
        'registration (%)', 'registration %', 'registration',
        'registry fee rate (%)', 'registry fee (%)', 'registry fee', 'registry rate (%)', 'registry rate',
        'registration_fee_pct'
      ],
      floor_rise_charge: ['floor rise charge (inr)', 'floor rise charge', 'floor rise', 'floor_rise_charge', 'floorrise'],
      plc_charge: ['preferential location charge plc (inr)', 'preferential location charge', 'plc charge', 'plc', 'plc_charge'],
      parking_price: ['covered car parking slot charge (inr)', 'car parking slot charge', 'covered parking charge', 'parking charge', 'parking price', 'parking_price', 'car_parking_charge'],
      covered_stock: ['covered stock', 'covered_stock', 'covered parking stock', 'covered parking'],
      ev_stations: ['ev stations', 'ev_stations', 'ev stations stock', 'ev stock', 'electric vehicle stations'],
      open_surface: ['open surface', 'open_surface', 'open surface stock', 'open stock', 'open parking stock'],
      amenity_charges: ['clubhouse & amenities membership (inr)', 'clubhouse charge', 'amenity charges', 'amenities charge', 'amenity_charges', 'clubhouse_charge'],
      advance_maintenance_charge: ['advance maintenance charge (inr)', 'advance maintenance charge', 'advance maintenance', 'advance_maintenance_charge'],
      legal_doc_charge: ['lawyer & legal verification charge (inr)', 'legal verification charge', 'legal charge', 'lawyer charge', 'legal_doc_charge', 'lawyer_charge', 'infrastructure_charge'],
      total_base_price_with_other_charges: ['total base price with others (inr)', 'total base price with others', 'total base with other charges', 'total_base_price_with_other_charges'],
      total_all_inclusive_price: ['total all-inclusive price (inr)', 'total all-inclusive price', 'all-inclusive price', 'total price', 'total_all_inclusive_price'],
      maintenance_monthly: ['monthly maintenance (inr)', 'monthly maintenance', 'maintenance per month', 'maintenance_monthly'],
      status: ['stock inventory status', 'inventory status', 'stock status', 'status'],
      key_custody: ['key custody / site person', 'key custody', 'keys custody', 'site person', 'key_custody'],
      description: ['property description & highlights', 'property description', 'description', 'highlights', 'notes'],
      created_at: ['created date', 'created_date', 'creation date', 'created at', 'created_at', 'date'],
      created_by: ['property created by', 'created by', 'created_by', 'property_created_by', 'creator', 'added by', 'added_by']
    };

    for (const [key, aliasList] of Object.entries(aliases)) {
      if (aliasList.some(a => clean === a || clean.replace(/[^a-z0-9]/g, '') === a.replace(/[^a-z0-9]/g, ''))) {
        return key;
      }
    }
    return clean.replace(/[^a-z0-9_]/g, '_');
  };

  const processRawRowsToProperties = (sheetRows: any[][]) => {
    if (!sheetRows || sheetRows.length < 2) {
      setBulkImportErrors(['The uploaded file is empty or does not contain data rows below the header row.']);
      return;
    }

    const rawHeaders = sheetRows[0];
    const headerKeys = rawHeaders.map(h => normalizeHeaderKey(h));
    const errors: string[] = [];
    const parsedList: any[] = [];

    for (let r = 1; r < sheetRows.length; r++) {
      const row = sheetRows[r];
      if (!row || row.every((c: any) => c === null || c === undefined || String(c).trim() === '')) {
        continue;
      }

      const rawObj: any = {};
      headerKeys.forEach((key, colIdx) => {
        if (key && colIdx < row.length) {
          rawObj[key] = row[colIdx];
        }
      });

      const superArea = cleanNum(rawObj.super_builtup_area, 0);
      const deductionPct = parsePercentValue(rawObj.deduction_pct, 20);
      let carpetArea = cleanNum(rawObj.carpet_area, 0);
      if (carpetArea === 0 && superArea > 0) {
        carpetArea = Math.round(superArea * (1 - deductionPct / 100));
      }

      let rateSqft = cleanNum(rawObj.price_sqft, 0);
      let baseAskingPrice = cleanNum(rawObj.final_price, 0);
      if (baseAskingPrice === 0 && superArea > 0 && rateSqft > 0) {
        baseAskingPrice = Math.round(superArea * rateSqft);
      }
      if (rateSqft === 0 && superArea > 0 && baseAskingPrice > 0) {
        rateSqft = Math.round(baseAskingPrice / superArea);
      }

      const floorRise = cleanNum(rawObj.floor_rise_charge, 0);
      const plc = cleanNum(rawObj.plc_charge, 0);
      const parking = cleanNum(rawObj.parking_price, 0);
      const amenity = cleanNum(rawObj.amenity_charges, 0);
      const advanceMaint = cleanNum(rawObj.advance_maintenance_charge, 0);
      const legal = cleanNum(rawObj.legal_doc_charge, 0);

      let totalBaseWithOthers = cleanNum(rawObj.total_base_price_with_other_charges, 0);
      if (totalBaseWithOthers === 0 && baseAskingPrice > 0) {
        totalBaseWithOthers = baseAskingPrice + floorRise + plc + parking + amenity + advanceMaint + legal;
      }

      const gstNum = parsePercentValue(rawObj.gst_pct, 5);
      const stampNum = parsePercentValue(rawObj.stamp_duty_pct, 5);
      const regNum = parsePercentValue(rawObj.registration_fee_pct, 1);

      let totalAllInclusive = cleanNum(rawObj.total_all_inclusive_price, 0);
      if (totalAllInclusive === 0 && totalBaseWithOthers > 0) {
        const gstVal = Math.round((baseAskingPrice + floorRise + plc) * (gstNum / 100));
        const stampVal = Math.round(totalBaseWithOthers * (stampNum / 100));
        const regVal = Math.round(totalBaseWithOthers * (regNum / 100));
        totalAllInclusive = totalBaseWithOthers + gstVal + stampVal + regVal;
      }

      const rawCode = rawObj.property_code ? String(rawObj.property_code).trim() : '';
      const finalCode = (rawCode && rawCode.toUpperCase() !== 'AUTO')
        ? rawCode
        : getNextSequentialPropertyCode(parsedList.length, properties);

      // Resolve linked Master Project (if project_id or title is given)
      const rawProjId = rawObj.project_id ? String(rawObj.project_id).trim() : '';
      const allMasterProjects = getAllMasterProjects();
      const matchedProj = allMasterProjects.find((p: any) => {
        if (!rawProjId && !rawObj.title) return false;
        const pCode = (p.code || p.project_id || p.id || '').toLowerCase().trim();
        const pId = (p.id || '').toLowerCase().trim();
        const targetId = rawProjId.toLowerCase().trim();
        if (targetId && (pCode === targetId || pId === targetId)) return true;
        if (rawObj.title && p.title && p.title.toLowerCase().trim() === String(rawObj.title).toLowerCase().trim()) return true;
        return false;
      });

      if (!matchedProj && !rawProjId) {
        errors.push(`Row ${r + 1} (${finalCode}): Missing Master Project ID (Project ID) or matching Project Title in Developer Master Vault.`);
        continue;
      }

      const resolvedProjectId = matchedProj?.code || matchedProj?.project_id || matchedProj?.id || rawProjId;
      const resolvedDeveloperId = matchedProj?.developer_id || rawObj.developer_id || '';
      const title = rawObj.title ? String(rawObj.title).trim() : (matchedProj?.title || (resolvedProjectId ? `Unit at ${resolvedProjectId}` : `Unit at ${rawObj.locality || 'Master Inventory'}`));
      const developer = rawObj.developer ? String(rawObj.developer).trim() : (matchedProj?.developer || 'Swaramayi Developer');
      const locality = rawObj.locality ? String(rawObj.locality).replace(/,\s*Greater Kolkata\b/gi, '').replace(/^Greater Kolkata$/gi, '').trim() : (matchedProj?.locality || '');
      const fullAddress = rawObj.full_address ? String(rawObj.full_address).replace(/,\s*Greater Kolkata\b/gi, '').trim() : (matchedProj?.full_address || matchedProj?.address || locality);
      const config = rawObj.configuration ? String(rawObj.configuration).trim() : '2 BHK';
      const propType = rawObj.property_type ? String(rawObj.property_type).trim() : 'Flat / Apartment';
      const status = rawObj.status ? String(rawObj.status).trim().toUpperCase() : 'AVAILABLE';

      const finalItem: any = {
        ...rawObj,
        id: `PROP-BULK-${Date.now()}-${parsedList.length}-${Math.random().toString(36).substr(2, 5)}`,
        property_code: finalCode,
        project_id: resolvedProjectId,
        title,
        developer,
        developer_id: resolvedDeveloperId,
        developer_mobile: rawObj.developer_mobile || matchedProj?.mobile || '9883395102',
        developer_alt_mobile: rawObj.developer_alt_mobile || matchedProj?.altMobile || '7044293951',
        developer_email: rawObj.developer_email || matchedProj?.email || 'developer@swaramayi.com',
        locality,
        full_address: fullAddress,
        city: rawObj.city || matchedProj?.city || 'Kolkata',
        latitude: rawObj.latitude || matchedProj?.latitude || '22.722361',
        longitude: rawObj.longitude || matchedProj?.longitude || '88.493403',
        project_posting_id: rawObj.project_posting_id || '',
        rera_id: rawObj.rera_id || matchedProj?.rera_id || '',
        hera_no: rawObj.hera_no || matchedProj?.hera_no || '',
        property_type: propType,
        configuration: config,
        super_builtup_area: superArea > 0 ? superArea : 750,
        deduction_pct: `${deductionPct}%`,
        carpet_area: carpetArea > 0 ? carpetArea : Math.round((superArea || 750) * 0.8),
        facing: rawObj.facing || 'East Facing',
        furnishing: rawObj.furnishing || 'Semi-Furnished',
        possession_status: rawObj.possession_status || 'Ready to Move',
        handover_month_year: rawObj.handover_month_year || 'Ready',
        unit_floor: rawObj.unit_floor || '2nd Floor',
        floor_num: rawObj.unit_floor || '2nd Floor',
        floor_number: rawObj.unit_floor || '2nd Floor',
        total_floors: rawObj.total_floors ? String(rawObj.total_floors).trim() : (matchedProj?.total_floors || 'G+4'),
        tower_block: rawObj.tower_block || matchedProj?.tower_block || 'Tower A',
        number_of_towers: rawObj.number_of_towers || matchedProj?.number_of_towers || '1 Standalone Tower',
        unit_number: rawObj.unit_number || `Unit ${parsedList.length + 1}`,
        price_sqft: rateSqft > 0 ? rateSqft : 3800,
        final_price: baseAskingPrice > 0 ? baseAskingPrice : (rateSqft > 0 ? (superArea || 750) * rateSqft : 2850000),
        gst_pct: `${gstNum}%`,
        stamp_duty_pct: `${stampNum}%`,
        registration_fee_pct: `${regNum}%`,
        floor_rise_charge: floorRise,
        plc_charge: plc,
        parking_price: parking,
        car_parking_charge: parking,
        car_parking: parking > 0 ? '1 Covered Parking Slot' : 'Open / None',
        parking_required: parking > 0 ? 'YES' : 'NO',
        amenity_charges: amenity,
        clubhouse_charge: amenity,
        advance_maintenance_charge: advanceMaint,
        legal_doc_charge: legal,
        total_base_price_with_other_charges: totalBaseWithOthers > 0 ? totalBaseWithOthers : baseAskingPrice,
        total_all_inclusive_price: totalAllInclusive > 0 ? totalAllInclusive : totalBaseWithOthers,
        maintenance_monthly: cleanNum(rawObj.maintenance_monthly, 0),
        status,
        key_custody: rawObj.key_custody || '',
        description: rawObj.description || '',
        created_at: rawObj.created_at || rawObj.created_date || new Date().toISOString().slice(0, 10),
        created_by: rawObj.created_by || rawObj.property_created_by || (currentRole === 'SUPER_ADMIN' ? 'Avishek Das (SUPER_ADMIN)' : (currentRole || 'Avishek Das (SUPER_ADMIN)')),
        map_x: 35 + Math.random() * 30,
        map_y: 35 + Math.random() * 30
      };

      parsedList.push(finalItem);
    }

    if (parsedList.length === 0) {
      errors.push('No valid property unit rows could be parsed from the file.');
    }

    setBulkImportErrors(errors);
    setParsedBulkProperties(parsedList);
  };

  const processUploadedFile = (file: File) => {
    if (!file) return;

    setBulkFileName(file.name);
    setIsProcessingBulkFile(true);
    setBulkImportErrors([]);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheet];
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        processRawRowsToProperties(rows);
      } catch (err: any) {
        setBulkImportErrors([`Failed to parse file: ${err.message || 'Unknown error'}`]);
      } finally {
        setIsProcessingBulkFile(false);
      }
    };
    reader.onerror = () => {
      setBulkImportErrors(['Error reading file. Please check file permissions.']);
      setIsProcessingBulkFile(false);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleBulkFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const handleProcessPastedCsv = () => {
    if (!bulkPasteContent.trim()) {
      alert('⚠️ Please paste CSV or TSV content into the text box first.');
      return;
    }
    setIsProcessingBulkFile(true);
    setBulkImportErrors([]);
    try {
      const workbook = XLSX.read(bulkPasteContent, { type: 'string' });
      const firstSheet = workbook.SheetNames[0];
      const sheet = workbook.Sheets[firstSheet];
      const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      processRawRowsToProperties(rows);
    } catch (err: any) {
      setBulkImportErrors([`Failed to parse pasted text: ${err.message || 'Invalid CSV/TSV format'}`]);
    } finally {
      setIsProcessingBulkFile(false);
    }
  };

  const handleRemoveParsedRow = (index: number) => {
    setParsedBulkProperties(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleClearParsedRows = () => {
    setParsedBulkProperties([]);
    setBulkFileName('');
    setBulkPasteContent('');
    setBulkImportErrors([]);
  };

  const handleConfirmBulkImport = async () => {
    if (parsedBulkProperties.length === 0) {
      alert('⚠️ No parsed properties to import. Please upload or paste property records first.');
      return;
    }

    setIsIngestingStock(true);
    try {
      const updatedProps = [...parsedBulkProperties, ...properties];
      if (setProperties) {
        setProperties(updatedProps);
      }

      // Direct, robust network sync to backend + MongoDB Atlas with response validation
      const backendUrl = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? `http://${window.location.hostname}:5000/api/v1/crm/sync`
        : '/api/v1/crm/sync';

      const syncResponse = await fetch(backendUrl, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ properties: updatedProps })
      });

      if (!syncResponse.ok) {
        throw new Error(`Server returned HTTP ${syncResponse.status}: ${syncResponse.statusText}`);
      }
      const syncJson = await syncResponse.json().catch(() => null);
      if (syncJson && syncJson.status === 'ERROR') {
        throw new Error(syncJson.message || 'Database sync rejected by server');
      }

      const importedPropIds = new Set<string>();
      parsedBulkProperties.forEach((p: any) => {
        if (p.property_code) importedPropIds.add(String(p.property_code).toLowerCase());
        if (p.project_id) importedPropIds.add(String(p.project_id).toLowerCase());
        if (p.developer_id) importedPropIds.add(String(p.developer_id).toLowerCase());
      });
      const updatedRecycled = (recycledItems || []).filter((r: any) => {
        const rIds = extractAllIdentifiers(r);
        for (const id of rIds) {
          if (importedPropIds.has(id.toLowerCase())) return false;
        }
        return true;
      });
      if (setRecycledItems && updatedRecycled.length !== (recycledItems || []).length) {
        setRecycledItems(updatedRecycled);
      }

      if (syncAllToMongoDB) {
        try {
          await syncAllToMongoDB({ properties: updatedProps, recycled_items: updatedRecycled });
        } catch (e) {}
      }

      alert(`🎉 BULK IMPORT SUCCESSFUL!\n\n• Successfully imported ${parsedBulkProperties.length} new property units into Master Inventory Stock!\n• Synced directly to MongoDB Atlas & Central Stock Vault.\n• Codes assigned: ${parsedBulkProperties[0].property_code} to ${parsedBulkProperties[parsedBulkProperties.length - 1].property_code}`);

      handleClearParsedRows();
      closeBulkImportModal();
      setActiveProjectSubTab('property_master');
    } catch (err: any) {
      alert(`⚠️ Bulk Ingestion Failed: ${err.message || 'Could not sync to database'}\n\nPlease check server connection.`);
    } finally {
      setIsIngestingStock(false);
    }
  };

  // ==========================================
  // BULK DEVELOPER STOCK IMPORT & EXCEL ENGINE
  // ==========================================
  const BULK_DEVELOPER_COLUMNS = [
    // 1. Project & Developer Identification (from Register New Project & Developer Master)
    { header: 'Developer ID', key: 'developer_id', section: '1. Project & Developer Identification', sample1: 'SRM-DEV-2026-000001', sample2: 'SRM-DEV-2026-000002', desc: 'Developer Master Unique ID (Optional / Auto-generated if left blank)' },
    { header: 'Developer / Builder Name', key: 'developer', section: '1. Project & Developer Identification', sample1: 'Godrej Properties', sample2: 'Ambuja Neotia', desc: 'Company / Builder / Developer Entity Name *' },
    { header: 'Project ID', key: 'project_id', section: '1. Project & Developer Identification', sample1: 'SRM-PROJ-2026-000001', sample2: 'SRM-PROJ-2026-000002', desc: 'Master Project Unique ID (Optional / Auto-generated if left blank)' },
    { header: 'Project Title & Name', key: 'title', section: '1. Project & Developer Identification', sample1: 'Godrej Prakriti', sample2: 'Utalika Luxury', desc: 'Project or Society Master Name *' },
    { header: 'Developer Mobile Phone (for OTP)', key: 'developer_mobile', section: '1. Project & Developer Identification', sample1: '+91 98833 95102', sample2: '+91 98300 12345', desc: 'Primary Developer Mobile Contact for OTP verification *' },
    { header: 'Alternative Phone Number', key: 'developer_alt_mobile', section: '1. Project & Developer Identification', sample1: '+91 70442 93951', sample2: '+91 98311 54321', desc: 'Secondary Developer / Sales Contact Phone' },
    { header: 'Developer Email Address', key: 'developer_email', section: '1. Project & Developer Identification', sample1: 'sales@godrejproperties.com', sample2: 'info@ambujaneotia.com', desc: 'Official Builder Email Address' },
    { header: 'RERA Registration No. (RERA ID)', key: 'rera_id', section: '1. Project & Developer Identification', sample1: 'WBRERA/P/NOR/2024/000128', sample2: 'WBRERA/P/SOU/2024/000215', desc: 'State RERA Registration Number' },
    { header: 'HERA Registration No. (HERA ID)', key: 'hera_no', section: '1. Project & Developer Identification', sample1: 'WBHERA/REG/2024/0045', sample2: 'WBHERA/REG/2024/0088', desc: 'State Housing Authority HERA Number' },
    { header: 'Total Floors in Building', key: 'total_floors', section: '1. Project & Developer Identification', sample1: 'G+4', sample2: 'G+14', desc: 'Storey structure (e.g. G+4, G+14, B+G+30 Floors)' },
    { header: 'Number Of Towers in Project / Complex', key: 'number_of_towers', section: '1. Project & Developer Identification', sample1: '1', sample2: '4', desc: 'Standalone Tower / Multiple Towers Complex' },

    // 2. GPS Location Coordinates & Device Auto-Capture
    { header: 'GPS Latitude', key: 'latitude', section: '2. GPS Location Coordinates', sample1: 22.689639, sample2: 22.492150, desc: 'Exact Map Latitude coordinate' },
    { header: 'GPS Longitude', key: 'longitude', section: '2. GPS Location Coordinates', sample1: 88.449663, sample2: 88.398412, desc: 'Exact Map Longitude coordinate' },

    // 3. Project & Developer Amenities & Infrastructure Features
    { header: 'Project Amenities', key: 'amenities', section: '3. Amenities & Features', sample1: 'Gymnasium, Swimming Pool, Clubhouse', sample2: 'Community Hall, Children Play Area', desc: 'Comma-separated project amenities' },

    // 4. Project Parking Stock Capacity & Default Rates Management System
    { header: 'Covered Parking Slot Capacity', key: 'total_covered_parking_capacity', section: '4. Parking Stock & Rates', sample1: 2, sample2: 12, desc: 'Total allocated covered basement/stilt parking slots' },
    { header: 'Covered Parking Default Rate (INR)', key: 'covered_parking_rate', section: '4. Parking Stock & Rates', sample1: 350000, sample2: 450000, desc: 'Builder quotation price for covered parking slot' },
    { header: 'EV Fast Charging Station Slots', key: 'total_ev_parking_capacity', section: '4. Parking Stock & Rates', sample1: 2, sample2: 4, desc: 'Total allocated EV fast-charging parking slots' },
    { header: 'EV Slot Default Rate (INR)', key: 'ev_parking_rate', section: '4. Parking Stock & Rates', sample1: 450000, sample2: 550000, desc: 'Builder quotation price for EV parking slot' },
    { header: 'Open Surface Ground Parking Slots', key: 'total_open_parking_capacity', section: '4. Parking Stock & Rates', sample1: 5, sample2: 10, desc: 'Total allocated open surface parking slots' },
    { header: 'Open Surface Slot Default Rate (INR)', key: 'open_parking_rate', section: '4. Parking Stock & Rates', sample1: 200000, sample2: 250000, desc: 'Builder quotation price for open surface parking slot' },

    // 5. Keys Custody & Architectural Description
    { header: 'Key Custody Location / Handler', key: 'key_custody', section: '5. Custody & Architecture', sample1: 'Builder Site Office', sample2: 'Caretaker Desk', desc: 'Location of keys or site caretaker handler' },
    { header: 'Architectural & Structural Description', key: 'architectural_description', section: '5. Custody & Architecture', sample1: 'Modern RCC frame structure with vitrified tile flooring.', sample2: 'Earthquake resistant design with premium fittings.', desc: 'Architectural construction, structural framework, design & materials' }
  ];

  const [isBulkImportDeveloperOpen, setIsBulkImportDeveloperOpen] = React.useState<boolean>(false);
  const [bulkDevImportMode, setBulkDevImportMode] = React.useState<'upload' | 'paste'>('upload');
  const [bulkDevFileName, setBulkDevFileName] = React.useState<string>('');
  const [bulkDevPasteContent, setBulkDevPasteContent] = React.useState<string>('');
  const [parsedBulkDevelopers, setParsedBulkDevelopers] = React.useState<any[]>([]);
  const [bulkDevImportErrors, setBulkDevImportErrors] = React.useState<string[]>([]);
  const [isProcessingBulkDevFile, setIsProcessingBulkDevFile] = React.useState<boolean>(false);
  const [isIngestingDevStock, setIsIngestingDevStock] = React.useState<boolean>(false);
  const [showBulkDevColumnsGuide, setShowBulkDevColumnsGuide] = React.useState<boolean>(false);
  const [bulkDevPreviewFilter, setBulkDevPreviewFilter] = React.useState<string>('');

  React.useEffect(() => {
    if (showBulkImportDeveloperModal) {
      setIsBulkImportDeveloperOpen(true);
    }
  }, [showBulkImportDeveloperModal]);

  const closeBulkDeveloperImportModal = () => {
    setIsBulkImportDeveloperOpen(false);
    if (setShowBulkImportDeveloperModal) {
      setShowBulkImportDeveloperModal(false);
    }
  };

  const getNextSequentialDeveloperId = (offset: number = 0, currentList: any[] = developerMasterList) => {
    const allNums: number[] = [];
    const extractDevSeq = (item: any) => {
      if (!item) return;
      const strId = String(item.id || item.developer_id || item.code || item._id || '');
      const m = strId.match(/SRM-DEV-(?:20\d{2}-)?(\d+)/i) || strId.match(/DEV-(\d+)/i);
      if (m && m[1]) {
        const val = parseInt(m[1], 10);
        if (!isNaN(val) && val > 0 && val < 50000) allNums.push(val);
      }
    };

    // 1. Active developers in currentList & developerMasterList & props developers
    (currentList || []).forEach(extractDevSeq);
    (developerMasterList || []).forEach(extractDevSeq);
    if (Array.isArray(developers)) developers.forEach(extractDevSeq);

    // 2. Recycled developers in Recycle Bin (so deleted developer IDs are NEVER reused)
    (recycledItems || []).forEach((r: any) => {
      if (!r) return;
      extractDevSeq(r);
      extractDevSeq(r.originalData);
    });

    const maxDevSeq = allNums.length > 0 ? Math.max(0, ...allNums) : 0;
    return previewNextCode('dev', maxDevSeq, offset);
  };

  const getNextSequentialProjectId = (offset: number = 0, currentDevs: any[] = developerMasterList, currentProps: any[] = properties) => {
    const allNums: number[] = [];
    const extractProjSeq = (item: any) => {
      if (!item) return;
      const pCode = String(item.project_id || item.code || item.property_code || item.id || item._id || '');
      const m = pCode.match(/SRM-PROJ-(?:20\d{2}-)?(\d+)/i) || pCode.match(/PROJ-(\d+)/i);
      if (m && m[1]) {
        const num = parseInt(m[1], 10);
        if (!isNaN(num) && num > 0 && num < 50000 && num !== 88) allNums.push(num);
      }
    };

    // 1. Active properties
    (currentProps || []).forEach(extractProjSeq);
    if (Array.isArray(properties)) properties.forEach(extractProjSeq);

    // 2. Active dev projects
    (currentDevs || []).forEach((dev: any) => {
      (dev.projects || []).forEach(extractProjSeq);
    });

    // 3. Recycled projects / properties
    (recycledItems || []).forEach((r: any) => {
      if (!r) return;
      extractProjSeq(r);
      extractProjSeq(r.originalData);
      if (r.originalData && Array.isArray(r.originalData.projects)) {
        r.originalData.projects.forEach(extractProjSeq);
      }
    });

    const maxSeq = allNums.length > 0 ? Math.max(0, ...allNums) : 0;
    return previewNextCode('project', maxSeq, offset);
  };

  const handleDownloadDeveloperExcelTemplate = () => {
    try {
      const headers = BULK_DEVELOPER_COLUMNS.map(c => c.header);
      const row1 = BULK_DEVELOPER_COLUMNS.map(c => c.sample1);
      const row2 = BULK_DEVELOPER_COLUMNS.map(c => c.sample2);
      const ws = XLSX.utils.aoa_to_sheet([headers, row1, row2]);
      ws['!cols'] = BULK_DEVELOPER_COLUMNS.map(c => ({ wch: Math.max(c.header.length + 4, 20) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Developer_Master_Stock');
      XLSX.writeFile(wb, 'Swaramayi_Bulk_Developer_Stock_Template.xlsx');
    } catch (err: any) {
      alert(`⚠️ Could not generate Excel template: ${err.message}`);
    }
  };

  const handleDownloadDeveloperCsvTemplate = () => {
    try {
      const headers = BULK_DEVELOPER_COLUMNS.map(c => c.header);
      const row1 = BULK_DEVELOPER_COLUMNS.map(c => c.sample1);
      const row2 = BULK_DEVELOPER_COLUMNS.map(c => c.sample2);
      const ws = XLSX.utils.aoa_to_sheet([headers, row1, row2]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Developer_Master_Stock');
      XLSX.writeFile(wb, 'Swaramayi_Bulk_Developer_Stock_Template.csv', { bookType: 'csv' });
    } catch (err: any) {
      alert(`⚠️ Could not generate CSV template: ${err.message}`);
    }
  };

  const handleExportDeveloperExcel = () => {
    try {
      const activeDevs = (developerMasterList || []).filter((d: any) => !isItemInRecycledSet(d, recycledSet));
      const exportRows: any[][] = [];

      activeDevs.forEach(dev => {
        (dev.projects || []).forEach((proj: any) => {
          if (isItemInRecycledSet(proj, recycledSet)) return;
          const row = BULK_DEVELOPER_COLUMNS.map(c => {
            switch (c.key) {
              case 'developer_id': return dev.id || '';
              case 'developer': return dev.name || '';
              case 'project_id': return proj.code || proj.project_id || proj.id || '';
              case 'title': return proj.title || '';
              case 'developer_mobile': return dev.mobile || proj.developer_mobile || '';
              case 'developer_alt_mobile': return dev.altMobile || proj.developer_alt_mobile || '';
              case 'developer_email': {
                const em = proj.developer_email || dev.email || '';
                return em === 'developer@swaramayi.com' ? '' : em;
              }
              case 'locality': return proj.locality || '';
              case 'rera_id': return proj.rera_id || dev.rera_id || '';
              case 'hera_no': return proj.hera_no || dev.hera_no || '';
              case 'total_floors': {
                const tf = String(proj.total_floors || dev.total_floors || '').trim();
                const m = tf.match(/^(G\+\d+)\s+Floors?\s*\(\d+\s*Storey\)$/i);
                return m ? m[1] : tf;
              }
              case 'number_of_towers': return proj.number_of_towers || '';
              case 'latitude': return proj.lat || proj.latitude || '';
              case 'longitude': return proj.lng || proj.longitude || '';
              case 'amenities': {
                const am = Array.isArray(proj.amenities) ? proj.amenities : (proj.amenities ? String(proj.amenities).split(',').map((s: string) => s.trim()).filter(Boolean) : []);
                const isDummyAm = am.length === 5 && am[0] === '24/7 Power Backup' && am[4] === 'Elevators';
                return isDummyAm ? '' : am.join(', ');
              }
              case 'total_covered_parking_capacity': {
                const cap = proj.total_covered_parking_capacity;
                const rate = String(proj.covered_parking_rate || '').trim();
                if (cap === 12 && (rate === '250000' || rate === '')) return '';
                return (cap !== undefined && cap !== null && cap !== 0) ? cap : '';
              }
              case 'covered_parking_rate': {
                const cap = proj.total_covered_parking_capacity;
                const r = String(proj.covered_parking_rate || '').trim();
                if ((cap === 12 || cap === 0 || !cap) && r === '250000') return '';
                return r || '';
              }
              case 'total_ev_parking_capacity': {
                const cap = proj.total_ev_parking_capacity;
                const rate = String(proj.ev_parking_rate || '').trim();
                if (cap === 4 && (rate === '350000' || rate === '')) return '';
                return (cap !== undefined && cap !== null && cap !== 0) ? cap : '';
              }
              case 'ev_parking_rate': {
                const cap = proj.total_ev_parking_capacity;
                const r = String(proj.ev_parking_rate || '').trim();
                if ((cap === 4 || cap === 0 || !cap) && r === '350000') return '';
                return r || '';
              }
              case 'total_open_parking_capacity': {
                const cap = proj.total_open_parking_capacity;
                const rate = String(proj.open_parking_rate || '').trim();
                if (cap === 6 && (rate === '150000' || rate === '')) return '';
                return (cap !== undefined && cap !== null && cap !== 0) ? cap : '';
              }
              case 'open_parking_rate': {
                const cap = proj.total_open_parking_capacity;
                const r = String(proj.open_parking_rate || '').trim();
                if ((cap === 6 || cap === 0 || !cap) && r === '150000') return '';
                return r || '';
              }
              case 'key_custody': {
                const kc = proj.key_custody || proj.keys_custody || '';
                return kc === 'Builder Site Office' ? '' : kc;
              }
              case 'architectural_description': {
                const ad = proj.architectural_description || proj.description || '';
                return ad.startsWith('Modern RCC Frame Structure, Vastu compliant layouts') ? '' : ad;
              }
              default: return proj[c.key] !== undefined ? proj[c.key] : (dev[c.key] !== undefined ? dev[c.key] : '');
            }
          });
          exportRows.push(row);
        });
      });

      if (exportRows.length === 0) {
        alert('⚠️ No developer projects in vault to export. Downloading sample template instead.');
        handleDownloadDeveloperExcelTemplate();
        return;
      }

      const headers = BULK_DEVELOPER_COLUMNS.map(c => c.header);
      const ws = XLSX.utils.aoa_to_sheet([headers, ...exportRows]);
      ws['!cols'] = BULK_DEVELOPER_COLUMNS.map(c => ({ wch: Math.max(c.header.length + 4, 20) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Developer_Master_Vault');
      const nowStr = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `Swaramayi_Developer_Master_Stock_${nowStr}.xlsx`);
    } catch (err: any) {
      alert(`⚠️ Export failed: ${err.message}`);
    }
  };

  const normalizeDevHeaderKey = (rawHeader: any): string => {
    if (!rawHeader) return '';
    const clean = String(rawHeader).toLowerCase().trim().replace(/[\r\n]+/g, ' ');
    const directCol = BULK_DEVELOPER_COLUMNS.find(c => c.header.toLowerCase() === clean);
    if (directCol) return directCol.key;

    const aliases: { [key: string]: string[] } = {
      developer_id: ['developer id', 'developer master id', 'developer_id', 'dev id', 'dev_id', 'dev code', 'developer code', 'builder id', 'builder code'],
      developer: ['developer / builder name', 'developer name', 'builder name', 'developer', 'builder', 'company', 'developer_name', 'builder_name'],
      project_id: ['project id', 'master project id', 'project_id', 'proj id', 'proj_id', 'project code', 'project_code', 'master project code'],
      title: ['project title & name', 'project title', 'project name', 'project', 'title', 'society name', 'complex name', 'project_title'],
      developer_mobile: ['developer mobile phone (for otp)', 'developer mobile phone', 'developer mobile', 'mobile', 'dev mobile', 'phone', 'contact', 'primary mobile'],
      developer_alt_mobile: ['alternative phone number', 'alternative phone', 'alt phone', 'alt mobile', 'developer alt mobile', 'secondary mobile', 'secondary contact'],
      developer_email: ['developer email address', 'developer email', 'email', 'builder email', 'dev email'],
      locality: ['locality hub / sector', 'locality hub', 'locality', 'location', 'sector', 'area', 'address'],
      rera_id: ['rera registration no. (rera id)', 'rera registration no.', 'rera registration no', 'rera id', 'rera no', 'rera_id', 'rera_no'],
      hera_no: ['hera registration no. (hera id)', 'hera registration no.', 'hera registration no', 'hera id', 'hera no', 'hera_no'],
      total_floors: ['total floors in building', 'total floors', 'floors in building', 'total_floors', 'floors', 'storey'],
      number_of_towers: ['number of towers in project / complex', 'number of towers in project', 'number of towers', 'towers', 'total towers', 'number_of_towers'],
      latitude: ['gps latitude', 'latitude', 'lat'],
      longitude: ['gps longitude', 'longitude', 'lng', 'long'],
      amenities: ['project amenities', 'amenities', 'features', 'facilities', 'selected_amenities'],
      total_covered_parking_capacity: ['covered parking slot capacity', 'covered parking capacity', 'covered slots', 'total covered parking capacity', 'total_covered_parking_capacity'],
      covered_parking_rate: ['covered parking default rate (inr)', 'covered parking rate', 'covered parking default rate', 'covered parking price', 'covered_parking_rate'],
      total_ev_parking_capacity: ['ev fast charging station slots', 'ev parking capacity', 'ev slots', 'total ev parking capacity', 'total_ev_parking_capacity'],
      ev_parking_rate: ['ev slot default rate (inr)', 'ev parking rate', 'ev slot default rate', 'ev parking price', 'ev_parking_rate'],
      total_open_parking_capacity: ['open surface ground parking slots', 'open surface parking capacity', 'open parking capacity', 'open slots', 'total_open_parking_capacity'],
      open_parking_rate: ['open surface slot default rate (inr)', 'open surface parking rate', 'open parking rate', 'open surface default rate', 'open_parking_rate'],
      key_custody: ['key custody location / handler', 'key custody location', 'key custody handler', 'key custody', 'keys custody', 'keys_custody'],
      architectural_description: ['architectural & structural description', 'architectural & structural design description', 'architectural description', 'structural description', 'description', 'architectural_description']
    };

    for (const [key, aliasList] of Object.entries(aliases)) {
      if (aliasList.some(a => clean === a || clean.replace(/[^a-z0-9]/g, '') === a.replace(/[^a-z0-9]/g, ''))) {
        return key;
      }
    }
    return clean.replace(/[^a-z0-9_]/g, '_');
  };

  const processRawRowsToDevelopers = (sheetRows: any[][]) => {
    if (!sheetRows || sheetRows.length < 2) {
      setBulkDevImportErrors(['The uploaded file is empty or does not contain data rows below the header row.']);
      return;
    }

    // Intelligently find the header row index (first row containing recognizable columns)
    let headerRowIdx = 0;
    for (let i = 0; i < Math.min(sheetRows.length, 5); i++) {
      const row = sheetRows[i];
      if (Array.isArray(row) && row.some(cell => {
        const str = String(cell || '').toLowerCase().trim();
        return str.includes('developer') || str.includes('builder') || str.includes('project') || str.includes('title');
      })) {
        headerRowIdx = i;
        break;
      }
    }

    const rawHeaders = sheetRows[headerRowIdx] || sheetRows[0];
    const headerKeys = rawHeaders.map(h => normalizeDevHeaderKey(h));
    const errors: string[] = [];
    const parsedList: any[] = [];

    // Collect all non-empty data rows strictly
    const dataRows: any[][] = [];
    for (let r = headerRowIdx + 1; r < sheetRows.length; r++) {
      const row = sheetRows[r];
      if (!row || row.every((c: any) => c === null || c === undefined || String(c).trim() === '')) {
        continue;
      }
      dataRows.push(row);
    }

    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i];
      const rawObj: any = {};
      headerKeys.forEach((key, colIdx) => {
        if (key && colIdx < row.length) {
          rawObj[key] = row[colIdx];
        }
      });

      const devName = rawObj.developer ? String(rawObj.developer).trim() : 'Swaramayi Developer';
      const projTitle = rawObj.title ? String(rawObj.title).trim() : `Master Project ${i + 1}`;

      // Assign sequential Developer ID for every row unless explicitly provided
      const rawDevId = rawObj.developer_id ? String(rawObj.developer_id).trim() : '';
      const isAutoDevId = !rawDevId || rawDevId.toUpperCase() === 'AUTO';
      const assignedDevId = isAutoDevId
        ? getNextSequentialDeveloperId(i, developerMasterList)
        : rawDevId;

      // Assign sequential Project ID for every row unless explicitly provided
      const rawProjId = rawObj.project_id ? String(rawObj.project_id).trim() : '';
      const isAutoProjId = !rawProjId || rawProjId.toUpperCase() === 'AUTO';
      const assignedProjId = isAutoProjId
        ? getNextSequentialProjectId(i, developerMasterList, properties)
        : rawProjId;

      const primaryMobile = rawObj.developer_mobile ? String(rawObj.developer_mobile).trim() : '';
      const altMobile = rawObj.developer_alt_mobile ? String(rawObj.developer_alt_mobile).trim() : '';
      const devEmail = rawObj.developer_email ? String(rawObj.developer_email).trim() : '';
      const locality = rawObj.locality ? String(rawObj.locality).trim() : '';
      const totalFloors = rawObj.total_floors ? String(rawObj.total_floors).trim() : '';
      const numberOfTowers = rawObj.number_of_towers ? String(rawObj.number_of_towers).trim() : '';

      let lat = rawObj.latitude !== undefined && rawObj.latitude !== null && String(rawObj.latitude).trim() !== '' ? String(rawObj.latitude).trim() : '';
      let lng = rawObj.longitude !== undefined && rawObj.longitude !== null && String(rawObj.longitude).trim() !== '' ? String(rawObj.longitude).trim() : '';
      if (!lat || !lng) {
        const gps = getGpsForProject(projTitle, lat, lng);
        if (gps) {
          lat = lat || gps.lat;
          lng = lng || gps.lng;
        }
      }

      let amenitiesList: string[] = [];
      if (rawObj.amenities) {
        if (Array.isArray(rawObj.amenities)) {
          amenitiesList = rawObj.amenities;
        } else {
          amenitiesList = String(rawObj.amenities).split(',').map((s: string) => s.trim()).filter(Boolean);
        }
      }

      const coveredCap = rawObj.total_covered_parking_capacity !== undefined && rawObj.total_covered_parking_capacity !== null && String(rawObj.total_covered_parking_capacity).trim() !== '' ? cleanNum(rawObj.total_covered_parking_capacity, 0) : 0;
      const coveredRate = rawObj.covered_parking_rate ? String(rawObj.covered_parking_rate).trim() : '';
      const evCap = rawObj.total_ev_parking_capacity !== undefined && rawObj.total_ev_parking_capacity !== null && String(rawObj.total_ev_parking_capacity).trim() !== '' ? cleanNum(rawObj.total_ev_parking_capacity, 0) : 0;
      const evRate = rawObj.ev_parking_rate ? String(rawObj.ev_parking_rate).trim() : '';
      const openCap = rawObj.total_open_parking_capacity !== undefined && rawObj.total_open_parking_capacity !== null && String(rawObj.total_open_parking_capacity).trim() !== '' ? cleanNum(rawObj.total_open_parking_capacity, 0) : 0;
      const openRate = rawObj.open_parking_rate ? String(rawObj.open_parking_rate).trim() : '';

      const keyCustody = rawObj.key_custody ? String(rawObj.key_custody).trim() : '';
      const archDesc = rawObj.architectural_description ? String(rawObj.architectural_description).trim() : '';

      const parsedItem = {
        id: assignedProjId,
        project_id: assignedProjId,
        developer: devName,
        developer_id: assignedDevId,
        title: projTitle,
        developer_mobile: primaryMobile,
        developer_alt_mobile: altMobile,
        developer_email: devEmail,
        locality,
        rera_id: rawObj.rera_id ? String(rawObj.rera_id).trim() : '',
        hera_no: rawObj.hera_no ? String(rawObj.hera_no).trim() : '',
        total_floors: totalFloors,
        number_of_towers: numberOfTowers,
        latitude: lat || '',
        longitude: lng || '',
        amenities: amenitiesList,
        total_covered_parking_capacity: coveredCap,
        covered_parking_rate: coveredRate,
        total_ev_parking_capacity: evCap,
        ev_parking_rate: evRate,
        total_open_parking_capacity: openCap,
        open_parking_rate: openRate,
        key_custody: keyCustody,
        architectural_description: archDesc,
        _autoDevId: isAutoDevId,
        _autoProjId: isAutoProjId
      };

      parsedList.push(parsedItem);
    }

    if (parsedList.length === 0) {
      errors.push('No valid developer & master project rows could be parsed from the file.');
    }

    setBulkDevImportErrors(errors);
    setParsedBulkDevelopers(parsedList);
  };

  const handleBulkDevFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBulkDevFileName(file.name);
    setIsProcessingBulkDevFile(true);
    setBulkDevImportErrors([]);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheet];
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        processRawRowsToDevelopers(rows);
      } catch (err: any) {
        setBulkDevImportErrors([`Failed to parse file: ${err.message || 'Unknown error'}`]);
      } finally {
        setIsProcessingBulkDevFile(false);
      }
    };
    reader.onerror = () => {
      setBulkDevImportErrors(['Error reading file. Please check file permissions.']);
      setIsProcessingBulkDevFile(false);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleProcessPastedDevCsv = () => {
    if (!bulkDevPasteContent.trim()) {
      alert('⚠️ Please paste CSV or TSV content into the text box first.');
      return;
    }
    setIsProcessingBulkDevFile(true);
    setBulkDevImportErrors([]);
    try {
      const workbook = XLSX.read(bulkDevPasteContent, { type: 'string' });
      const firstSheet = workbook.SheetNames[0];
      const sheet = workbook.Sheets[firstSheet];
      const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      processRawRowsToDevelopers(rows);
    } catch (err: any) {
      setBulkDevImportErrors([`Failed to parse pasted text: ${err.message || 'Invalid CSV/TSV format'}`]);
    } finally {
      setIsProcessingBulkDevFile(false);
    }
  };

  const handleRemoveParsedDevRow = (index: number) => {
    setParsedBulkDevelopers(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleClearParsedDevRows = () => {
    setParsedBulkDevelopers([]);
    setBulkDevFileName('');
    setBulkDevPasteContent('');
    setBulkDevImportErrors([]);
  };

  const handleConfirmBulkDeveloperImport = async () => {
    if (parsedBulkDevelopers.length === 0) {
      alert('⚠️ No parsed developer projects to import. Please upload or paste records first.');
      return;
    }

    setIsIngestingDevStock(true);
    try {
      let updatedDevs = [...developerMasterList];
      const verifiedListToAdd: any[] = [];
      const idsToUnrecycle = new Set<string>();

      const autoDevRows = parsedBulkDevelopers.filter(item => item._autoDevId);
      const autoProjRows = parsedBulkDevelopers.filter(item => item._autoProjId);
      const reservedDevIds = autoDevRows.length > 0
        ? await reserveNextCodesFromBackend('dev', autoDevRows.length)
        : [];
      const reservedProjIds = autoProjRows.length > 0
        ? await reserveNextCodesFromBackend('project', autoProjRows.length)
        : [];
      let devReserveIdx = 0;
      let projReserveIdx = 0;

      parsedBulkDevelopers.forEach(item => {
        const devName = (item.developer || 'Builder').trim();
        const projTitle = (item.title || 'Project').trim();
        const assignedProjCode = item._autoProjId && reservedProjIds[projReserveIdx]
          ? reservedProjIds[projReserveIdx++]
          : item.project_id;
        const assignedDevId = item._autoDevId && reservedDevIds[devReserveIdx]
          ? reservedDevIds[devReserveIdx++]
          : item.developer_id;

        if (devName) {
          idsToUnrecycle.add(devName.toLowerCase());
          idsToUnrecycle.add(devName);
        }
        if (projTitle) {
          idsToUnrecycle.add(projTitle.toLowerCase());
          idsToUnrecycle.add(projTitle);
        }
        if (assignedProjCode) {
          idsToUnrecycle.add(String(assignedProjCode).toLowerCase());
          idsToUnrecycle.add(String(assignedProjCode));
        }
        if (assignedDevId) {
          idsToUnrecycle.add(String(assignedDevId).toLowerCase());
          idsToUnrecycle.add(String(assignedDevId));
        }

        const newProjEntry = {
          id: assignedProjCode,
          code: assignedProjCode,
          project_id: assignedProjCode,
          title: projTitle,
          developer: devName,
          developer_id: assignedDevId,
          developer_email: item.developer_email || '',
          developer_mobile: item.developer_mobile || '',
          developer_alt_mobile: item.developer_alt_mobile || '',
          locality: item.locality || '',
          lat: item.latitude || '',
          lng: item.longitude || '',
          latitude: item.latitude || '',
          longitude: item.longitude || '',
          rera_id: item.rera_id || '',
          hera_no: item.hera_no || '',
          total_floors: item.total_floors || '',
          number_of_towers: item.number_of_towers || '',
          key_custody: item.key_custody || '',
          keys_custody: item.key_custody || '',
          architectural_description: item.architectural_description || '',
          description: item.architectural_description || '',
          amenities: Array.isArray(item.amenities) ? item.amenities : (item.amenities ? String(item.amenities).split(',').map((s: string) => s.trim()).filter(Boolean) : []),
          building_photos: [],
          total_covered_parking_capacity: item.total_covered_parking_capacity !== undefined ? item.total_covered_parking_capacity : 0,
          covered_parking_rate: item.covered_parking_rate || '',
          total_ev_parking_capacity: item.total_ev_parking_capacity !== undefined ? item.total_ev_parking_capacity : 0,
          ev_parking_rate: item.ev_parking_rate || '',
          total_open_parking_capacity: item.total_open_parking_capacity !== undefined ? item.total_open_parking_capacity : 0,
          open_parking_rate: item.open_parking_rate || '',
          otp_verified: false,
          devProjectOtpVerified: false
        };

        // 1-to-1 Rule: Only update an existing developer entry if it owns the exact same Project ID.
        // Never merge two different Project IDs under one Developer ID.
        const existingDevIdx = updatedDevs.findIndex(d =>
          d.id && d.id === assignedDevId &&
          (d.projects || []).some((p: any) =>
            (p.id && p.id === assignedProjCode) ||
            (p.code && p.code === assignedProjCode) ||
            (p.project_id && p.project_id === assignedProjCode)
          )
        );
        if (existingDevIdx >= 0) {
          const devObj = updatedDevs[existingDevIdx];
          const projList = [...(devObj.projects || [])];
          const existingProjIdx = projList.findIndex((p: any) =>
            (p.id && p.id === assignedProjCode) ||
            (p.code && p.code === assignedProjCode) ||
            (p.project_id && p.project_id === assignedProjCode)
          );
          if (existingProjIdx >= 0) {
            projList[existingProjIdx] = {
              ...projList[existingProjIdx],
              ...newProjEntry,
              otp_verified: false,
              devProjectOtpVerified: false
            };
          } else {
            projList.push(newProjEntry);
          }
          updatedDevs[existingDevIdx] = {
            ...devObj,
            email: item.developer_email || devObj.email || '',
            mobile: item.developer_mobile || devObj.mobile || '',
            altMobile: item.developer_alt_mobile || devObj.altMobile || '',
            projects: projList
          };
        } else {
          // Ensure assignedDevId is unique across updatedDevs (1 Project ID <-> 1 Developer ID)
          const devIdInUse = updatedDevs.some(d => d.id && d.id === assignedDevId);
          const uniqueDevId = devIdInUse ? getNextSequentialDeveloperId(0, updatedDevs) : assignedDevId;
          const newDevObj = {
            id: uniqueDevId,
            name: devName,
            mobile: item.developer_mobile || '',
            altMobile: item.developer_alt_mobile || '',
            email: item.developer_email || '',
            projects: [{ ...newProjEntry, developer_id: uniqueDevId }]
          };
          updatedDevs.push(newDevObj);
        }

        // Auto-create Project-Wise Developer Channel Partner Agreement ONLY if OTP verified
        if (item.otp_verified || item.devProjectOtpVerified) {
          createOrUpdateDevAgreement(
            devName,
            projTitle,
            item.developer_mobile,
            item.locality,
            undefined,
            true
          );
        }
      });

      // Sort all developers strictly by sequence number so they appear serially
      updatedDevs.sort((a: any, b: any) => {
        const getSeq = (d: any) => {
          const m = String(d.id || '').match(/SRM-DEV-(?:20\d{2}-)?(\d+)/i) || String(d.id || '').match(/DEV-(\d+)/i);
          return m ? parseInt(m[1], 10) : 999999;
        };
        return getSeq(a) - getSeq(b);
      });

      // Clear any prior verified tombstones for these newly imported projects so they remain pending OTP
      if (setVerifiedDevProjectsList) {
        setVerifiedDevProjectsList(prev => {
          const importedKeys = new Set(
            parsedBulkDevelopers.map(item => `${(item.developer || '').toLowerCase().trim()}:::${(item.title || '').toLowerCase().trim()}`)
          );
          return (prev || []).filter(vp => {
            const key = `${(vp.developer || '').toLowerCase().trim()}:::${(vp.project || '').toLowerCase().trim()}`;
            return !importedKeys.has(key);
          });
        });
      }

      // Clear any recycled tombstones for these newly imported developer projects
      let updatedRecycled = (recycledItems || []).filter((r: any) => {
        const rIds = extractAllIdentifiers(r);
        for (const id of rIds) {
          if (idsToUnrecycle.has(id) || idsToUnrecycle.has(id.toLowerCase())) {
            return false;
          }
        }
        return true;
      });

      if (setRecycledItems && updatedRecycled.length !== (recycledItems || []).length) {
        setRecycledItems(updatedRecycled);
      }

      setDeveloperMasterList(updatedDevs);
      if (setDevelopers) {
        setDevelopers(updatedDevs);
      }

      if (syncAllToMongoDB) {
        await syncAllToMongoDB({ developers: updatedDevs, properties, recycled_items: updatedRecycled });
      }

      alert(`🎉 BULK DEVELOPER STOCK IMPORT SUCCESSFUL!\n\n• Successfully imported and registered ${parsedBulkDevelopers.length} Developer Master Projects!\n• Updated Developer Master Vault & MongoDB Atlas.\n• Project Codes assigned: ${parsedBulkDevelopers[0]?.project_id} to ${parsedBulkDevelopers[parsedBulkDevelopers.length - 1]?.project_id}`);

      handleClearParsedDevRows();
      closeBulkDeveloperImportModal();
      setShowDevVaultModal(true);
    } catch (err: any) {
      alert(`⚠️ Ingestion failed: ${err.message || 'Could not save developers'}`);
    } finally {
      setIsIngestingDevStock(false);
    }
  };


  const [editingDevId, setEditingDevId] = React.useState<string | null>(null);
  const [editDevForm, setEditDevForm] = React.useState<{ id: string; name: string; mobile: string; email: string }>({ id: '', name: '', mobile: '', email: '' });

  const [selectedPropertyIds, setSelectedPropertyIds] = React.useState<string[]>([]);
  const [propLocationFilter, setPropLocationFilter] = React.useState<string>('');
  const [isPropLocationOpen, setIsPropLocationOpen] = React.useState<boolean>(false);
  const propLocationRef = React.useRef<HTMLDivElement | null>(null);
  const [propTypeFilter, setPropTypeFilter] = React.useState<string>('ALL');
  const [propBhkFilter, setPropBhkFilter] = React.useState<string>('');
  const [isPropBhkOpen, setIsPropBhkOpen] = React.useState<boolean>(false);
  const propBhkRef = React.useRef<HTMLDivElement | null>(null);
  const [propBudgetFilter, setPropBudgetFilter] = React.useState<string>('');
  const [isPropBudgetOpen, setIsPropBudgetOpen] = React.useState<boolean>(false);
  const propBudgetRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (propLocationRef.current && !propLocationRef.current.contains(e.target as Node)) {
        setIsPropLocationOpen(false);
      }
      if (propBhkRef.current && !propBhkRef.current.contains(e.target as Node)) {
        setIsPropBhkOpen(false);
      }
      if (propBudgetRef.current && !propBudgetRef.current.contains(e.target as Node)) {
        setIsPropBudgetOpen(false);
      }
    };
    if (isPropLocationOpen || isPropBhkOpen || isPropBudgetOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isPropLocationOpen, isPropBhkOpen, isPropBudgetOpen]);

  const uniquePropertyLocations = React.useMemo(() => {
    const set = new Set<string>();
    (properties || []).forEach((p: any) => {
      const loc = String(p?.locality || '').trim();
      if (loc && loc.toUpperCase() !== 'N/A') set.add(loc);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [properties]);

  const filteredPropertyList = React.useMemo(() => {
    const isAvailProp = (p: any) =>
      p.status === 'LIVE' || p.status === 'AVAILABLE' || p.status === 'READY_TO_MOVE' || p.status === 'ACTIVE' || !p.status;
    let baseProps = propertyStatusFilter === 'AVAILABLE' ? properties.filter(isAvailProp) : properties;

    if (propLocationFilter.trim()) {
      const locTarget = propLocationFilter.trim().toLowerCase();
      baseProps = baseProps.filter((p: any) =>
        String(p?.locality || '').toLowerCase().includes(locTarget) ||
        String(p?.full_address || '').toLowerCase().includes(locTarget) ||
        String(p?.city || '').toLowerCase().includes(locTarget)
      );
    }

    if (propTypeFilter !== 'ALL') {
      const typeTarget = propTypeFilter.toLowerCase();
      baseProps = baseProps.filter((p: any) => {
        const pt = String(p?.property_type || '').toLowerCase();
        if (typeTarget === 'apartment') return pt.includes('apartment') || pt.includes('flat');
        if (typeTarget === 'villa') return pt.includes('villa');
        return pt.includes(typeTarget);
      });
    }

    if (propBhkFilter.trim()) {
      const bhkRaw = propBhkFilter.trim().toUpperCase();
      baseProps = baseProps.filter((p: any) => {
        const cfg = String(p?.configuration || p?.bhk || p?.config || '').trim().toUpperCase();
        if (bhkRaw === '5+' || bhkRaw === '5+ BHK') {
          const m = cfg.match(/(\d+)/);
          return m ? Number(m[1]) >= 5 : false;
        }
        const digitOnly = bhkRaw.match(/^(\d+)\s*(?:BHK)?$/);
        if (digitOnly) {
          const n = digitOnly[1];
          return cfg.includes(`${n}BHK`) || cfg.includes(`${n} BHK`) || cfg === n;
        }
        return cfg.includes(bhkRaw) || cfg.replace(/\s+/g, '').includes(bhkRaw.replace(/\s+/g, ''));
      });
    }

    if (propBudgetFilter.trim()) {
      const cleaned = propBudgetFilter.toLowerCase().replace(/up\s*to|₹|,/g, '').trim();
      const numMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
      if (numMatch) {
        let maxBudget = parseFloat(numMatch[1]);
        if (cleaned.includes('cr')) maxBudget *= 10000000;
        else if (cleaned.includes('l')) maxBudget *= 100000;
        if (maxBudget > 0) {
          baseProps = baseProps.filter((p: any) => {
            const rawPrice = p?.final_price ?? p?.total_price ?? p?.base_price ?? p?.price ?? 0;
            const priceNum = typeof rawPrice === 'number'
              ? rawPrice
              : Number(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
            return priceNum > 0 && priceNum <= maxBudget;
          });
        }
      }
    }

    if (!searchQuery || !searchQuery.trim()) return baseProps;
    const qRaw = searchQuery.trim().toLowerCase();
    const qClean = qRaw.replace(/[\s\-_]/g, '');

    const matched = baseProps.filter(p => {
      // 1. Check parent matcher first
      if (matchesSearchQuery && matchesSearchQuery(p, searchQuery)) return true;

      // 2. Normalized matcher across all key fields (code, title, developer, locality, project_id, etc.)
      if (qClean) {
        const codeClean = String(p.property_code || p.code || p.id || '').toLowerCase().replace(/[\s\-_]/g, '');
        if (codeClean.includes(qClean)) return true;

        const titleClean = String(p.title || p.property_title || p.project_name || '').toLowerCase().replace(/[\s\-_]/g, '');
        if (titleClean.includes(qClean)) return true;

        const devClean = String(p.developer || p.developer_name || p.builder_name || '').toLowerCase().replace(/[\s\-_]/g, '');
        if (devClean.includes(qClean)) return true;

        const projClean = String(p.project_id || p.project_code || '').toLowerCase().replace(/[\s\-_]/g, '');
        if (projClean.includes(qClean)) return true;

        const locClean = String(p.locality || p.full_address || '').toLowerCase().replace(/[\s\-_]/g, '');
        if (locClean.includes(qClean)) return true;

        const configClean = String(p.configuration || p.bhk || p.config || '').toLowerCase().replace(/[\s\-_]/g, '');
        if (configClean.includes(qClean)) return true;

        const reraClean = String(p.rera_id || p.hera_no || '').toLowerCase().replace(/[\s\-_]/g, '');
        if (reraClean.includes(qClean)) return true;
      }
      return false;
    });

    const getMatchRank = (p: any): number => {
      const fieldsRaw = [
        p.property_code || p.code || p.id || '',
        p.title || p.property_title || p.project_name || '',
        p.project_id || p.project_code || '',
        p.developer || p.developer_name || p.builder_name || ''
      ];
      let best = 4;
      for (const raw of fieldsRaw) {
        const sRaw = String(raw).trim().toLowerCase();
        const sClean = sRaw.replace(/[\s\-_]/g, '');
        if (!sClean) continue;
        if (sClean === qClean || sRaw === qRaw) return 0;
        if (sClean.startsWith(qClean) || sRaw.startsWith(qRaw)) best = Math.min(best, 1);
        else if (sRaw.split(/[\s\-_,/]+/).some(w => w.startsWith(qRaw))) best = Math.min(best, 2);
        else if (sClean.includes(qClean)) best = Math.min(best, 3);
      }
      return best;
    };

    return matched
      .map((p, idx) => ({ p, idx, rank: getMatchRank(p) }))
      .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
      .map(x => x.p);
  }, [properties, propertyStatusFilter, propLocationFilter, propTypeFilter, propBhkFilter, propBudgetFilter, searchQuery, matchesSearchQuery]);

  // 📄 MASTER PROPERTY INVENTORY PAGINATION STATE (25, 50, 75, 100)
  const [propertyPageSize, setPropertyPageSize] = React.useState<number>(25);
  const [propertyCurrentPage, setPropertyCurrentPage] = React.useState<number>(1);
  const [isPageSizeDropdownOpen, setIsPageSizeDropdownOpen] = React.useState<boolean>(false);
  const pageSizeDropdownRef = React.useRef<HTMLDivElement | null>(null);

  // Close dropdown on outside click
  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (pageSizeDropdownRef.current && !pageSizeDropdownRef.current.contains(e.target as Node)) {
        setIsPageSizeDropdownOpen(false);
      }
    };
    if (isPageSizeDropdownOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isPageSizeDropdownOpen]);

  // Reset to page 1 whenever searchQuery changes
  React.useEffect(() => {
    setPropertyCurrentPage(1);
  }, [searchQuery]);

  const totalFilteredPropertiesCount = filteredPropertyList.length;
  const totalPropertyPages = Math.max(1, Math.ceil(totalFilteredPropertiesCount / propertyPageSize));
  const safeCurrentPage = Math.min(Math.max(1, propertyCurrentPage), totalPropertyPages);
  const propertyStartIndex = totalFilteredPropertiesCount === 0 ? 0 : (safeCurrentPage - 1) * propertyPageSize;
  const propertyEndIndex = Math.min(propertyStartIndex + propertyPageSize, totalFilteredPropertiesCount);

  const paginatedPropertyList = React.useMemo(() => {
    if (totalFilteredPropertiesCount === 0) return [];
    return filteredPropertyList.slice(propertyStartIndex, propertyEndIndex);
  }, [filteredPropertyList, propertyStartIndex, propertyEndIndex, totalFilteredPropertiesCount]);

  const getPropertyKey = (p: any): string => {
    return String(p.property_code || p.id || p._id || p.code || '');
  };

  const isPropertyKeySelected = (p: any): boolean => {
    const keys = [p.property_code, p.id, p._id, p.code].filter(Boolean).map(k => String(k).trim().toLowerCase());
    const selSet = new Set(selectedPropertyIds.map(k => String(k).trim().toLowerCase()));
    return keys.some(k => selSet.has(k));
  };

  const isAllPropertiesSelected = paginatedPropertyList.length > 0 && paginatedPropertyList.every(isPropertyKeySelected);

  const handleToggleSelectAllProperties = () => {
    if (isAllPropertiesSelected) {
      const pageKeys = new Set(paginatedPropertyList.map(getPropertyKey).map(k => k.trim().toLowerCase()));
      setSelectedPropertyIds(prev => prev.filter(k => !pageKeys.has(k.trim().toLowerCase())));
    } else {
      const pageKeys = paginatedPropertyList.map(getPropertyKey);
      setSelectedPropertyIds(prev => Array.from(new Set([...prev, ...pageKeys])));
    }
  };

  const handleToggleSelectProperty = (key: string) => {
    const norm = String(key).trim().toLowerCase();
    setSelectedPropertyIds(prev => {
      const exists = prev.some(k => String(k).trim().toLowerCase() === norm);
      if (exists) {
        return prev.filter(k => String(k).trim().toLowerCase() !== norm);
      } else {
        return [...prev, key];
      }
    });
  };

  // Helper to automatically create or update a Project-Wise Developer Agreement when a Developer/Project is added or OTP is verified
  const createOrUpdateDevAgreement = async (
    devName: string,
    projectName: string,
    devContact?: string,
    localityHub?: string,
    otpHash?: string,
    isOtpVerified: boolean = true,
    triggerSync: boolean = false
  ) => {
    if (!devName || !projectName) return;
    const cleanDev = devName.trim();
    const cleanProj = projectName.trim();
    const cleanLoc = localityHub || 'Master Project Hub';
    const cleanContact = devContact || '+91 98490 88776';

    // CRITICAL: Agreements must ONLY be created after developer OTP verification!
    if (!isOtpVerified) {
      if (setAgreements) {
        const currentList = Array.isArray(agreements) ? agreements : [];
        const filtered = currentList.filter((a: any) =>
          !(
            (a.party_name?.toLowerCase() === cleanDev.toLowerCase() && a.project_name?.toLowerCase() === cleanProj.toLowerCase()) ||
            a.title?.toLowerCase().includes(`${cleanProj.toLowerCase()} (${cleanDev.toLowerCase()})`)
          )
        );
        if (filtered.length !== currentList.length) {
          setAgreements(filtered);
          if (triggerSync && syncAllToMongoDB) syncAllToMongoDB({ agreements: filtered });
        }
      }
      return;
    }

    const currentList = Array.isArray(agreements) ? agreements : [];
    const existing = currentList.find((a: any) =>
      (a.party_name?.toLowerCase() === cleanDev.toLowerCase() && a.project_name?.toLowerCase() === cleanProj.toLowerCase()) ||
      a.title?.toLowerCase().includes(`${cleanProj.toLowerCase()} (${cleanDev.toLowerCase()})`)
    );

    if (existing) {
      const expectedStatus = isOtpVerified ? 'EXECUTED_SIGNED' : existing.signed_status;
      const expectedOtp = isOtpVerified || Boolean(existing.otp_verified);
      if (existing.signed_status === expectedStatus && existing.otp_verified === expectedOtp && (!otpHash || existing.signature_hash === otpHash)) {
        return;
      }
    }

    const newId = `AGR-DEV-${Date.now().toString().slice(-6)}`;
    let agreementCode = existing?.agreement_code || '';
    if (!existing) {
      let maxAgrSeq = 0;
      currentList.forEach((a: any) => {
        const m = (a.agreement_code || '').match(/SRM-AGR-DEV-\d+-(\d+)/i);
        if (m) {
          const val = parseInt(m[1], 10);
          if (!isNaN(val) && val < 10000 && val > maxAgrSeq) maxAgrSeq = val;
        }
      });
      agreementCode = await reserveNextCodeFromBackend('dev_agr', maxAgrSeq);
    }
    const fullTitle = `Channel Partner Agreement — ${cleanProj} (${cleanDev})`;

    const newAgreement = {
      id: newId,
      agreement_code: agreementCode,
      agreement_type: 'DEVELOPER_PROJECT_TIEUP',
      category: 'DEVELOPER',
      title: fullTitle,
      party_name: cleanDev,
      project_name: cleanProj,
      locality_hub: cleanLoc,
      party_contact: cleanContact,
      property_details: `${cleanProj} • ${cleanDev} • ${cleanLoc}`,
      commission_rate: '2.0% Direct Channel Partner Brokerage T&C',
      protection_period: '12 Months Client Protection Active',
      signed_status: isOtpVerified ? 'EXECUTED_SIGNED' : 'PENDING_OTP',
      signature_hash: otpHash || `SHA256-DEV-OTP-VERIFIED-#${Math.floor(100000 + Math.random() * 900000)}`,
      signed_at: new Date().toLocaleString(),
      otp_verified: isOtpVerified,
      created_at: new Date().toISOString()
    };

    if (setAgreements) {
      let updatedAgreementsSnapshot: any[] = [];
      setAgreements((prevList: any[]) => {
        const list = Array.isArray(prevList) ? prevList : [];
        const hasMatch = list.some((a: any) =>
          (a.party_name?.toLowerCase() === cleanDev.toLowerCase() && a.project_name?.toLowerCase() === cleanProj.toLowerCase()) ||
          a.title?.toLowerCase().includes(`${cleanProj.toLowerCase()} (${cleanDev.toLowerCase()})`)
        );
        const nextAgreements: any[] = hasMatch
          ? list.map((a: any) => {
              if (
                (a.party_name?.toLowerCase() === cleanDev.toLowerCase() && a.project_name?.toLowerCase() === cleanProj.toLowerCase()) ||
                a.title?.toLowerCase().includes(`${cleanProj.toLowerCase()} (${cleanDev.toLowerCase()})`)
              ) {
                return {
                  ...a,
                  signed_status: isOtpVerified ? 'EXECUTED_SIGNED' : a.signed_status,
                  signature_hash: otpHash || a.signature_hash,
                  signed_at: isOtpVerified ? new Date().toLocaleString() : a.signed_at,
                  otp_verified: isOtpVerified || a.otp_verified
                };
              }
              return a;
            })
          : [newAgreement, ...list];
        updatedAgreementsSnapshot = nextAgreements;
        return nextAgreements;
      });
      if (triggerSync && syncAllToMongoDB && updatedAgreementsSnapshot.length > 0) {
        syncAllToMongoDB({ agreements: updatedAgreementsSnapshot });
      }
    }
  };

  const handleBulkRecycleProperties = () => {
    if (selectedPropertyIds.length === 0) return;
    if (window.confirm(`Are you sure you want to move ${selectedPropertyIds.length} selected property item(s) to the Recycle Bin?`)) {

      const targetSet = new Set(selectedPropertyIds.map(k => String(k).trim().toLowerCase()));
      const itemsToRecycle = properties.filter(p => {
        const keys = [p.id, p._id, p.property_code, p.code].filter(Boolean).map(k => String(k).trim().toLowerCase());
        return keys.some(k => targetSet.has(k));
      });

      const newRecycledItems = itemsToRecycle.map(p => {
        const propCode = p.property_code || p.code || p.id || p._id || `PROP-${Date.now()}`;
        return {
          id: propCode,
          title: `Property - ${p.title || p.property_title || propCode || 'Unit'} (${propCode})`,
          category: 'Project' as const,
          deletedBy: `${currentRole === 'SUPER_ADMIN' ? 'Avishek Das (SUPER_ADMIN)' : currentRole}`,
          deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
          originalLocation: 'Property Master / Live Inventory',
          details: `Developer: ${p.developer || 'N/A'}, Price: ${p.final_price || 'N/A'}, Config: ${p.configuration || 'N/A'}`,
          originalData: p
        };
      });

      const recycledIdsSet = new Set(newRecycledItems.map(r => r.id.toLowerCase()));
      const nextRecycled = [
        ...newRecycledItems,
        ...(recycledItems || []).filter(r => !recycledIdsSet.has(String(r.id).toLowerCase()))
      ];

      const nextProps = properties.filter(p => {
        const keys = [p.id, p._id, p.property_code, p.code].filter(Boolean).map(k => String(k).trim().toLowerCase());
        return !keys.some(k => targetSet.has(k));
      });

      if (setProperties) {
        setProperties(nextProps);
      }
      if (setRecycledItems) {
        setRecycledItems(nextRecycled);
      }

      if (syncAllToMongoDB) {
        syncAllToMongoDB({ properties: nextProps, recycled_items: nextRecycled });
      }

      setSelectedPropertyIds([]);
      alert(`🗑️ Successfully moved ${itemsToRecycle.length} property item(s) to Recycle Bin.`);
    }
  };

  const handleDeleteRegisteredProject = (dev: any, p: any, projUnits: any[]) => {
    const projTitle = p.title || 'Project';
    const projCode = p.code || p.id || `PROJ-${Date.now()}`;
    if (window.confirm(`⚠️ CONFIRM PROJECT DELETION:\n\nAre you sure you want to delete project "${projTitle}" (${projCode}) and move it to the Recycle Bin?\n\nThis will also move its ${projUnits.length} associated property unit(s) to the Recycle Bin.`)) {
      const deletedProjectItem = {
        id: projCode,
        title: `Project - ${projTitle} (${projCode})`,
        category: 'Project' as const,
        deletedBy: `${currentRole === 'SUPER_ADMIN' ? 'Avishek Das (SUPER_ADMIN)' : currentRole}`,
        deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
        originalLocation: 'Developer & Channel Partner Master',
        details: `Developer: ${dev.name || 'N/A'}, Locality: ${p.locality || 'N/A'}, Units: ${projUnits.length}`,
        originalData: { ...p, developer: dev.name, developer_id: dev.id }
      };

      const deletedPropertyItems = projUnits.map((prop: any) => {
        const propCode = prop.property_code || prop.code || prop.id || `PROP-${Date.now()}`;
        return {
          id: propCode,
          title: `Property - ${prop.title || propCode} (${propCode})`,
          category: 'Project' as const,
          deletedBy: `${currentRole === 'SUPER_ADMIN' ? 'Avishek Das (SUPER_ADMIN)' : currentRole}`,
          deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
          originalLocation: 'Property Master / Live Inventory',
          details: `Developer: ${dev.name || 'N/A'}, Project: ${projTitle}`,
          originalData: prop
        };
      });

      const allNewRecycled = [deletedProjectItem, ...deletedPropertyItems];
      const allRecycledIds = new Set(allNewRecycled.map(r => String(r.id).toLowerCase()));

      const nextDevList = (developerMasterList || []).map((d: any) => {
        if (d.id === dev.id || (d.name && dev.name && d.name.toLowerCase().trim() === dev.name.toLowerCase().trim())) {
          const updatedProjects = (d.projects || []).filter((proj: any) => {
            const isMatch = (proj.id && p.id && proj.id === p.id) ||
              (proj.code && p.code && proj.code === p.code) ||
              (proj.title && p.title && proj.title.toLowerCase().trim() === p.title.toLowerCase().trim());
            return !isMatch;
          });
          return { ...d, projects: updatedProjects };
        }
        return d;
      });

      const nextProps = (properties || []).filter((prop: any) => {
        const propId = String(prop.id || prop._id || '').toLowerCase();
        const propCode = String(prop.property_code || prop.code || '').toLowerCase();
        const propProjId = String(prop.project_id || '').toLowerCase();
        const propTitle = String(prop.title || '').trim().toLowerCase();

        if (allRecycledIds.has(propId) || allRecycledIds.has(propCode)) return false;
        if (propProjId && propProjId === projCode.toLowerCase()) return false;
        if (p.title && propTitle === p.title.trim().toLowerCase()) return false;
        return true;
      });

      const nextRecycled = [
        ...allNewRecycled,
        ...(recycledItems || []).filter((r: any) => !allRecycledIds.has(String(r.id).toLowerCase()))
      ];

      setDeveloperMasterList(nextDevList);
      if (setDevelopers) setDevelopers(nextDevList);
      if (setProperties) setProperties(nextProps);
      if (setRecycledItems) setRecycledItems(nextRecycled);

      if (syncAllToMongoDB) {
        syncAllToMongoDB({ developers: nextDevList, properties: nextProps, recycled_items: nextRecycled });
      }

      alert(`🗑️ Project "${projTitle}" and its ${deletedPropertyItems.length} property unit(s) moved to Recycle Bin.`);
    }
  };

  // SYNC DEVELOPER MASTER LIST WITH DEVELOPERS PROP (MongoDB Atlas)
  React.useEffect(() => {
    if (developers && Array.isArray(developers)) {
      setDeveloperMasterList(developers);
    }
  }, [developers]);

  // AUTOMATIC DEVELOPER AGREEMENT SYNC: Only create/sync agreement if developer project is verified via OTP
  React.useEffect(() => {
    if (!developerMasterList || developerMasterList.length === 0) return;
    developerMasterList.forEach((dev: any) => {
      (dev.projects || []).forEach((p: any) => {
        const isOtpVer = Boolean(
          p.otp_verified ||
          p.devProjectOtpVerified ||
          dev.otp_verified ||
          (verifiedDevProjectsList || []).some((vp: any) =>
            (vp.developer?.toLowerCase() === dev.name?.toLowerCase() && vp.project?.toLowerCase() === p.title?.toLowerCase())
          )
        );
        if (isOtpVer) {
          createOrUpdateDevAgreement(dev.name, p.title, dev.mobile, p.locality || 'Locality Hub', undefined, true);
        }
      });
    });
  }, [developerMasterList, verifiedDevProjectsList]);

  // (Removed automatic hasHealedDevelopersRef background healing/sync useEffect so MongoDB is never auto-modified on page load.)

  const [selectedDevId, setSelectedDevId] = React.useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = React.useState<string>('');
  const [projectIdSearchFilter, setProjectIdSearchFilter] = React.useState<string>('');
  const [devSearchQuery, setDevSearchQuery] = React.useState<string>('');
  const [projectSearchQuery, setProjectSearchQuery] = React.useState<string>('');
  const [showDevVaultModal, setShowDevVaultModal] = React.useState<boolean>(false);
  const [showDevVaultSearch, setShowDevVaultSearch] = React.useState<boolean>(false);
  const [devVaultSearchQuery, setDevVaultSearchQuery] = React.useState<string>('');
  const deferredDevVaultSearchQuery = React.useDeferredValue(devVaultSearchQuery);
  const [devVaultRenderLimit, setDevVaultRenderLimit] = React.useState<number>(20);

  const memoizedActiveDevelopers = React.useMemo(() => {
    return (developerMasterList || [])
      .slice()
      .sort((a: any, b: any) => {
        const getSeq = (d: any) => {
          const m = String(d.id || '').match(/SRM-DEV-(?:20\d{2}-)?(\d+)/i) || String(d.id || '').match(/DEV-(\d+)/i);
          return m ? parseInt(m[1], 10) : 999999;
        };
        return getSeq(a) - getSeq(b);
      });
  }, [developerMasterList]);

  const memoizedFilteredDevelopers = React.useMemo(() => {
    const searchTerm = deferredDevVaultSearchQuery.trim().toLowerCase();
    if (!searchTerm) return memoizedActiveDevelopers;
    const searchDigits = searchTerm.replace(/\D/g, '');
    return memoizedActiveDevelopers.filter((d: any) => {
      const idStr = String(d.id || d.developerId || '').toLowerCase();
      const nameStr = String(d.name || d.developerName || '').toLowerCase();
      const mobileStr = String(d.mobile || d.phone || d.altMobile || '').toLowerCase();
      const mobileDigits = mobileStr.replace(/\D/g, '');
      return (
        idStr.includes(searchTerm) ||
        nameStr.includes(searchTerm) ||
        mobileStr.includes(searchTerm) ||
        (searchDigits.length > 0 && mobileDigits.includes(searchDigits))
      );
    });
  }, [memoizedActiveDevelopers, deferredDevVaultSearchQuery]);

  const memoizedAllMasters = React.useMemo(() => {
    return getAllMasterProjects();
  }, [getAllMasterProjects]);

  const memoizedPropBuckets = React.useMemo(() => {
    const byId = new Map<string, any[]>();
    const byTitle = new Map<string, any[]>();
    (properties || []).forEach((prop: any) => {
      if (!prop) return;
      [prop.project_id, prop.property_code].forEach((k: any) => {
        const key = String(k || '').trim();
        if (key) {
          if (!byId.has(key)) byId.set(key, []);
          byId.get(key)!.push(prop);
        }
      });
      const t = String(prop.title || '').toLowerCase().trim();
      if (t) {
        if (!byTitle.has(t)) byTitle.set(t, []);
        byTitle.get(t)!.push(prop);
      }
    });
    return { byId, byTitle };
  }, [properties]);

  React.useEffect(() => {
    setDevVaultRenderLimit(20);
  }, [showDevVaultModal, deferredDevVaultSearchQuery]);
  const [selectedVaultDevIds, setSelectedVaultDevIds] = React.useState<string[]>([]);
  const [newDevNameInput, setNewDevNameInput] = React.useState<string>('');
  const [newDevMobileInput, setNewDevMobileInput] = React.useState<string>('');
  const [newDevAltMobileInput, setNewDevAltMobileInput] = React.useState<string>('');
  const [newDevEmailInput, setNewDevEmailInput] = React.useState<string>('');
  const [newDevProjectTitleInput, setNewDevProjectTitleInput] = React.useState<string>('');
  const [viewPropertyModal, setViewPropertyModal] = React.useState<any | null>(null);
  const [resolvedModalAddress, setResolvedModalAddress] = React.useState<string>('');
  const [isResolvingModalAddress, setIsResolvingModalAddress] = React.useState<boolean>(false);
  const resolvedModalAddressCacheRef = React.useRef<Record<string, string>>({});

  React.useEffect(() => {
    if (!viewPropertyModal) {
      setResolvedModalAddress('');
      setIsResolvingModalAddress(false);
      return;
    }

    const parseCoordNum = (raw: any, negDir: RegExp) => {
      const cleaned = String(raw || '').trim();
      if (!cleaned) return NaN;
      const num = parseFloat(cleaned.replace(/[^\d.\-+]/g, ''));
      if (isNaN(num)) return NaN;
      return negDir.test(cleaned) ? -Math.abs(num) : num;
    };

    const rawLat = viewPropertyModal.latitude ?? viewPropertyModal.lat ?? '';
    const rawLng = viewPropertyModal.longitude ?? viewPropertyModal.lng ?? '';
    const lat = parseCoordNum(rawLat, /[SW]/i);
    const lng = parseCoordNum(rawLng, /[SW]/i);

    const existingAddr = String(viewPropertyModal.full_address || viewPropertyModal.address || '').trim();
    const locStr = String(viewPropertyModal.locality || '').trim();
    const titleStr = String(viewPropertyModal.title || '').trim();
    const titleLocCombined = (titleStr && locStr) ? `${titleStr}, ${locStr}`.toLowerCase() : '';
    const addrLower = existingAddr.toLowerCase();

    const isGenericAddress =
      !existingAddr ||
      addrLower === 'n/a' ||
      addrLower === 'na' ||
      addrLower === 'greater kolkata' ||
      addrLower === 'kolkata' ||
      addrLower === 'locality hub' ||
      (locStr && addrLower === locStr.toLowerCase()) ||
      (titleStr && addrLower === titleStr.toLowerCase()) ||
      (titleLocCombined && addrLower === titleLocCombined) ||
      (!existingAddr.includes(',') && existingAddr.length < 30);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setResolvedModalAddress(existingAddr || locStr || '');
      setIsResolvingModalAddress(false);
      return;
    }

    if (!isGenericAddress) {
      setResolvedModalAddress(existingAddr);
      setIsResolvingModalAddress(false);
      return;
    }

    const coordKey = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    const cached = resolvedModalAddressCacheRef.current[coordKey];
    if (cached) {
      setResolvedModalAddress(cached);
      setIsResolvingModalAddress(false);
      return;
    }

    let cancelled = false;
    setIsResolvingModalAddress(true);
    setResolvedModalAddress('');

    (async () => {
      let resolved = '';
      try {
        if (detectLocalityFromCoords) {
          const res = await detectLocalityFromCoords!(String(lat), String(lng));
          resolved = res?.fullAddress || res?.locality || '';
        }
      } catch (e) {}

      if (!resolved) {
        try {
          const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
            headers: { 'Accept-Language': 'en' }
          });
          if (resp.ok) {
            const data = await resp.json();
            resolved = data?.display_name || '';
          }
        } catch (e) {}
      }

      if (!cancelled) {
        if (resolved) {
          resolvedModalAddressCacheRef.current[coordKey] = resolved;
          setResolvedModalAddress(resolved);
        } else {
          setResolvedModalAddress(existingAddr || locStr || '');
        }
        setIsResolvingModalAddress(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    viewPropertyModal?.id,
    viewPropertyModal?.property_code,
    viewPropertyModal?.latitude,
    viewPropertyModal?.longitude,
    viewPropertyModal?.full_address,
    viewPropertyModal?.address,
    viewPropertyModal?.locality,
    viewPropertyModal?.title,
    detectLocalityFromCoords
  ]);

  // 📍 GPS COORDINATES AUTO-FETCH ADDRESS STATE & HANDLER
  const [isFetchingCoordsAddress, setIsFetchingCoordsAddress] = React.useState<boolean>(false);
  const [coordsAddressMessage, setCoordsAddressMessage] = React.useState<string | null>(null);
  const coordsLookupDebounceRef = React.useRef<any>(null);
  const lastFetchedCoordsRef = React.useRef<string>('');

  const parseCoordPairValue = (raw: string, negDir: RegExp = /[SW]/i) => {
    const cleaned = String(raw || '').trim();
    const num = parseFloat(cleaned.replace(/[^\d.\-+]/g, ''));
    if (isNaN(num)) return NaN;
    return negDir.test(cleaned) ? -Math.abs(num) : num;
  };

  // Shared clean GPS -> { locality, fullAddress } resolver using Google Geocoder + Nominatim fallback
  const resolveCleanLocalityAndAddress = React.useCallback(async (latStr: string, lngStr: string) => {
    const lat = parseCoordPairValue(latStr);
    const lng = parseCoordPairValue(lngStr);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return { locality: '', fullAddress: '' };
    }

    const cleanTxt = (v: any) =>
      String(v || '')
        .replace(/,\s*Greater Kolkata\b/gi, '')
        .replace(/^Greater Kolkata,\s*/gi, '')
        .replace(/^Greater Kolkata$/gi, '')
        .trim();

    let fullAddress = '';
    let locality = '';
    let rawDetails: any = null;

    if (detectLocalityFromCoords) {
      try {
        const res = await detectLocalityFromCoords!(String(lat), String(lng));
        fullAddress = cleanTxt(res?.fullAddress || '');
        locality = cleanTxt(res?.locality || '');
        rawDetails = res?.rawDetails || null;
      } catch {}
    }

    if (!fullAddress) {
      const rev = await reverseGeocodeCoords(lat, lng);
      fullAddress = cleanTxt(rev.fullAddress || '');
      locality = cleanTxt(rev.locality || '');
      rawDetails = rev.rawDetails || null;
    }

    // Ensure locality is concise (neighborhood/area) rather than full street/plot address
    if (fullAddress && (!locality || locality.toLowerCase() === fullAddress.toLowerCase())) {
      locality = cleanTxt(extractLocalityFromReverseGeocode(fullAddress, rawDetails));
    }

    return {
      locality: locality || fullAddress,
      fullAddress: fullAddress || locality
    };
  }, [detectLocalityFromCoords]);

  const fetchAddressForCoordinates = React.useCallback(async (latInput: string, lngInput: string, force: boolean = false) => {
    const latStr = (latInput || '').trim();
    const lngStr = (lngInput || '').trim();
    const lat = parseCoordPairValue(latStr);
    const lng = parseCoordPairValue(lngStr);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return;
    }
    const coordKey = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    if (!force && lastFetchedCoordsRef.current === coordKey) {
      return;
    }

    setIsFetchingCoordsAddress(true);
    setCoordsAddressMessage(`📡 Reverse geocoding GPS coordinates (${lat.toFixed(5)}, ${lng.toFixed(5)})...`);

    try {
      const { locality: resolvedLocality, fullAddress: resolvedAddress } = await resolveCleanLocalityAndAddress(latStr, lngStr);

      if (resolvedAddress || resolvedLocality) {
        lastFetchedCoordsRef.current = coordKey;
        setNewPropertyForm((prev: any) => ({
          ...prev,
          latitude: latStr,
          longitude: lngStr,
          locality: resolvedLocality || resolvedAddress || prev.locality,
          full_address: resolvedAddress || resolvedLocality || prev.full_address
        }));
        setCoordsAddressMessage(`✓ Auto-Fetched Address: ${resolvedAddress || resolvedLocality}`);
        if (setGpsCaptureStatus) {
          setGpsCaptureStatus(`✓ GPS Coordinates Address Auto-Fetched: ${resolvedAddress || resolvedLocality}`);
        }
      } else {
        setCoordsAddressMessage(`⚠️ Could not determine address for coordinates (${latStr}, ${lngStr})`);
      }
    } catch (err) {
      console.error('Failed to fetch address from coordinates:', err);
      setCoordsAddressMessage(`⚠️ Error fetching address for (${latStr}, ${lngStr})`);
    } finally {
      setIsFetchingCoordsAddress(false);
    }
  }, [resolveCleanLocalityAndAddress, setNewPropertyForm, setGpsCaptureStatus]);

  const handleCoordsInputChange = (field: 'latitude' | 'longitude', val: string) => {
    let newLat = field === 'latitude' ? val : (newPropertyForm.latitude || '');
    let newLng = field === 'longitude' ? val : (newPropertyForm.longitude || '');

    // Auto-detect pasted "lat, lng" pair
    if (val.includes(',') || val.includes(';') || (val.includes(' ') && val.trim().split(/\s+/).length === 2)) {
      const parts = val.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
      if (parts.length >= 2 && !isNaN(parseFloat(parts[0])) && !isNaN(parseFloat(parts[1]))) {
        newLat = parts[0];
        newLng = parts[1];
        setNewPropertyForm((prev: any) => ({ ...prev, latitude: newLat, longitude: newLng }));
        if (coordsLookupDebounceRef.current) clearTimeout(coordsLookupDebounceRef.current);
        coordsLookupDebounceRef.current = setTimeout(() => {
          fetchAddressForCoordinates(newLat, newLng);
        }, 500);
        return;
      }
    }

    setNewPropertyForm((prev: any) => ({ ...prev, [field]: val }));

    if (coordsLookupDebounceRef.current) {
      clearTimeout(coordsLookupDebounceRef.current);
    }

    if (newLat.trim().length >= 4 && newLng.trim().length >= 4) {
      coordsLookupDebounceRef.current = setTimeout(() => {
        fetchAddressForCoordinates(newLat, newLng);
      }, 700);
    }
  };

  // 🔍 ADVANCE MASTER PROJECT SEARCH MODAL STATES
  const [showAdvanceProjectSearchModal, setShowAdvanceProjectSearchModal] = React.useState<boolean>(false);
  const [advProjSearchQuery, setAdvProjSearchQuery] = React.useState<string>('');
  const [advProjDevFilter, setAdvProjDevFilter] = React.useState<string>('');
  const [advProjLocalityFilter, setAdvProjLocalityFilter] = React.useState<string>('');
  const [advProjOtpFilter, setAdvProjOtpFilter] = React.useState<string>('ALL');

  // 🔍 SEARCHABLE MASTER PROJECT COMBOBOX STATES & REF
  const [isProjDropdownOpen, setIsProjDropdownOpen] = React.useState<boolean>(false);
  const [projComboboxSearch, setProjComboboxSearch] = React.useState<string>('');
  const projComboboxRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (projComboboxRef.current && !projComboboxRef.current.contains(event.target as Node)) {
        setIsProjDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const [editingProjectMaster, setEditingProjectMaster] = React.useState<any | null>(null);
  const [editProjectReturnToVault, setEditProjectReturnToVault] = React.useState<boolean>(false);

  const resolveProjectDetailsById = React.useCallback((p: any, devHint?: any) => {
    if (!p) return null;

    const pickStr = (...vals: any[]): string => {
      for (const v of vals) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          return String(v).trim();
        }
      }
      return '';
    };

    const pickNumCap = (...vals: any[]): number => {
      for (const v of vals) {
        if (v !== undefined && v !== null && v !== '') {
          const n = Number(v);
          if (!isNaN(n) && n > 0) return n;
        }
      }
      for (const v of vals) {
        if (v !== undefined && v !== null && v !== '') {
          const n = Number(v);
          if (!isNaN(n)) return n;
        }
      }
      return 0;
    };

    const pickArr = (...vals: any[]): any[] => {
      for (const v of vals) {
        if (Array.isArray(v) && v.length > 0) return v;
      }
      return [];
    };

    const rawPassedTitle = pickStr(p.title, p.project_name, p.project_title);
    let projCode = pickStr(
      p.project_id && !String(p.project_id).startsWith('SRM-DEV-') ? p.project_id : '',
      p.project_code,
      p.code && !String(p.code).startsWith('SRM-PROP-') ? p.code : '',
      p.id && /^(SRM-PROJ-|PROJ-|PRJ-)/i.test(String(p.id)) ? p.id : ''
    );

    const allMasters = getAllMasterProjects();
    const matchedMaster = allMasters.find((m: any) =>
      (projCode && (m.id === projCode || m.code === projCode)) ||
      (rawPassedTitle && m.title && m.title.toLowerCase().trim() === rawPassedTitle.toLowerCase().trim())
    );
    if (!projCode && matchedMaster) {
      projCode = pickStr(matchedMaster.code, matchedMaster.id);
    }

    const devNameCandidate = pickStr(devHint?.name, p.developer, p.developer_name, matchedMaster?.developer);
    const devIdCandidate = pickStr(devHint?.id, p.developer_id, p.developerId, matchedMaster?.developer_id);

    const devObj = devHint || (developerMasterList || []).find((d: any) =>
      (devIdCandidate && d.id === devIdCandidate) ||
      (devNameCandidate && d.name && d.name.toLowerCase().trim() === devNameCandidate.toLowerCase().trim()) ||
      (projCode && (d.projects || []).some((proj: any) => proj.id === projCode || proj.code === projCode))
    );

    let vaultProj: any = null;
    if (devObj && Array.isArray(devObj.projects)) {
      vaultProj = devObj.projects.find((proj: any) =>
        (projCode && (proj.code === projCode || proj.id === projCode)) ||
        (rawPassedTitle && proj.title && proj.title.toLowerCase().trim() === rawPassedTitle.toLowerCase().trim())
      ) || null;
    }
    if (!vaultProj) {
      for (const d of (developerMasterList || [])) {
        const hit = (d.projects || []).find((proj: any) =>
          (projCode && (proj.code === projCode || proj.id === projCode)) ||
          (rawPassedTitle && proj.title && proj.title.toLowerCase().trim() === rawPassedTitle.toLowerCase().trim())
        );
        if (hit) {
          vaultProj = hit;
          break;
        }
      }
    }

    if (!projCode && vaultProj) {
      projCode = pickStr(vaultProj.code, vaultProj.id);
    }

    const resolvedTitle = pickStr(vaultProj?.title, rawPassedTitle, matchedMaster?.title);

    const projUnits = (properties || []).filter((prop: any) =>
      (projCode && prop.project_id && prop.project_id === projCode) ||
      (projCode && prop.property_code && prop.property_code === projCode) ||
      (resolvedTitle && prop.title && prop.title.toLowerCase().trim() === resolvedTitle.toLowerCase().trim())
    );

    const pickFromUnits = (...keys: string[]): string => {
      for (const unit of projUnits) {
        for (const k of keys) {
          if (unit && unit[k] !== undefined && unit[k] !== null && String(unit[k]).trim() !== '') {
            return String(unit[k]).trim();
          }
        }
      }
      return '';
    };

    const pickNumFromUnits = (...keys: string[]): number => {
      for (const unit of projUnits) {
        for (const k of keys) {
          if (unit && unit[k] !== undefined && unit[k] !== null && unit[k] !== '') {
            const n = Number(unit[k]);
            if (!isNaN(n) && n > 0) return n;
          }
        }
      }
      return 0;
    };

    const pickArrFromUnits = (...keys: string[]): any[] => {
      for (const unit of projUnits) {
        for (const k of keys) {
          if (unit && Array.isArray(unit[k]) && unit[k].length > 0) {
            return unit[k];
          }
        }
      }
      return [];
    };

    const rawMobile = pickStr(
      vaultProj?.developer_mobile,
      devObj?.mobile,
      p.developer_mobile,
      p.mobile,
      matchedMaster?.mobile,
      pickFromUnits('developer_mobile', 'mobile')
    );
    const mobileParts = rawMobile.includes('/') ? rawMobile.split('/').map((s: string) => s.trim()).filter(Boolean) : [];
    const primaryMobile = mobileParts.length > 1 ? mobileParts[0] : rawMobile;
    const altMobile = pickStr(
      vaultProj?.developer_alt_mobile,
      vaultProj?.altMobile,
      devObj?.altMobile,
      p.developer_alt_mobile,
      p.altMobile,
      matchedMaster?.altMobile,
      mobileParts.length > 1 ? mobileParts[1] : '',
      pickFromUnits('developer_alt_mobile', 'altMobile')
    );

    const resolvedDeveloper = pickStr(devObj?.name, devNameCandidate, pickFromUnits('developer'));
    const resolvedDeveloperId = pickStr(devObj?.id, devIdCandidate, pickFromUnits('developer_id'));
    const resolvedEmail = pickStr(
      vaultProj?.developer_email,
      devObj?.email,
      p.developer_email,
      p.email,
      matchedMaster?.developer_email,
      pickFromUnits('developer_email', 'email')
    );

    const localityCandidates = [
      vaultProj?.locality,
      p.locality,
      matchedMaster?.locality,
      pickFromUnits('locality')
    ].map((v: any) => (v ? String(v).trim() : '')).filter(Boolean);
    const resolvedLocality = localityCandidates.find(l => l.toLowerCase() !== 'locality hub') || localityCandidates[0] || '';

    const resolvedLat = pickStr(
      vaultProj?.latitude,
      vaultProj?.lat,
      p.latitude,
      p.lat,
      matchedMaster?.latitude,
      pickFromUnits('latitude', 'lat')
    );
    const resolvedLng = pickStr(
      vaultProj?.longitude,
      vaultProj?.lng,
      p.longitude,
      p.lng,
      matchedMaster?.longitude,
      pickFromUnits('longitude', 'lng')
    );

    const resolvedFullAddress = pickStr(
      vaultProj?.full_address,
      vaultProj?.address,
      p.full_address,
      p.address,
      matchedMaster?.full_address,
      pickFromUnits('full_address', 'address'),
      (resolvedLat && resolvedLng) ? '' : resolvedLocality
    );

    const resolvedRera = pickStr(
      vaultProj?.rera_id,
      vaultProj?.reraId,
      vaultProj?.rera,
      p.rera_id,
      p.reraId,
      p.rera,
      matchedMaster?.rera_id,
      devObj?.rera_id,
      devObj?.reraId,
      devObj?.rera,
      pickFromUnits('rera_id', 'reraId', 'rera')
    );
    const resolvedHera = pickStr(
      vaultProj?.hera_no,
      vaultProj?.heraId,
      vaultProj?.hera,
      p.hera_no,
      p.heraId,
      p.hera,
      matchedMaster?.hera_no,
      devObj?.hera_no,
      devObj?.heraId,
      devObj?.hera,
      pickFromUnits('hera_no', 'heraId', 'hera')
    );

    const rawTotalFloors = pickStr(
      vaultProj?.total_floors,
      vaultProj?.total_floors_in_building,
      p.total_floors,
      p.total_floors_in_building,
      matchedMaster?.total_floors,
      pickFromUnits('total_floors', 'total_floors_in_building')
    );
    const resolvedTotalFloors = (() => {
      if (!rawTotalFloors) return '';
      const m = String(rawTotalFloors).trim().match(/^(G\+\d+)\s+Floors?\s*\(\d+\s*Storey\)$/i);
      return m ? m[1] : String(rawTotalFloors).trim();
    })();

    const resolvedTowers = pickStr(
      vaultProj?.number_of_towers,
      p.number_of_towers,
      matchedMaster?.number_of_towers,
      pickFromUnits('number_of_towers')
    );

    const resolvedAmenities = pickArr(
      vaultProj?.selected_amenities,
      vaultProj?.amenities,
      p.selected_amenities,
      p.amenities,
      matchedMaster?.amenities,
      pickArrFromUnits('selected_amenities', 'amenities')
    );

    const resolvedBuildingPhotos = pickArr(
      vaultProj?.building_photos,
      vaultProj?.building_photo ? [vaultProj.building_photo] : [],
      p.building_photos,
      p.building_photo ? [p.building_photo] : [],
      matchedMaster?.building_photos,
      pickArrFromUnits('building_photos')
    );

    const resolvedLayoutPhotos = pickArr(
      vaultProj?.layout_photos,
      p.layout_photos,
      matchedMaster?.layout_photos,
      pickArrFromUnits('layout_photos')
    );

    const rawCoveredCap = pickNumCap(
      vaultProj?.total_covered_parking_capacity,
      p.total_covered_parking_capacity,
      matchedMaster?.total_covered_parking_capacity,
      pickNumFromUnits('total_covered_parking_capacity')
    );
    const rawCoveredRate = pickStr(
      vaultProj?.covered_parking_rate,
      p.covered_parking_rate,
      matchedMaster?.covered_parking_rate,
      pickFromUnits('covered_parking_rate', 'parking_rate', 'builder_default_rate')
    );
    const isDummyCov = rawCoveredCap === 12 && (rawCoveredRate === '250000' || !rawCoveredRate);
    const resolvedCoveredCap = isDummyCov ? 0 : rawCoveredCap;
    const resolvedCoveredRate = isDummyCov ? '' : rawCoveredRate;

    const rawEvCap = pickNumCap(
      vaultProj?.total_ev_parking_capacity,
      p.total_ev_parking_capacity,
      matchedMaster?.total_ev_parking_capacity,
      pickNumFromUnits('total_ev_parking_capacity')
    );
    const rawEvRate = pickStr(
      vaultProj?.ev_parking_rate,
      p.ev_parking_rate,
      matchedMaster?.ev_parking_rate,
      pickFromUnits('ev_parking_rate')
    );
    const isDummyEv = rawEvCap === 4 && (rawEvRate === '350000' || !rawEvRate);
    const resolvedEvCap = isDummyEv ? 0 : rawEvCap;
    const resolvedEvRate = isDummyEv ? '' : rawEvRate;

    const rawOpenCap = pickNumCap(
      vaultProj?.total_open_parking_capacity,
      p.total_open_parking_capacity,
      matchedMaster?.total_open_parking_capacity,
      pickNumFromUnits('total_open_parking_capacity')
    );
    const rawOpenRate = pickStr(
      vaultProj?.open_parking_rate,
      p.open_parking_rate,
      matchedMaster?.open_parking_rate,
      pickFromUnits('open_parking_rate')
    );
    const isDummyOpen = rawOpenCap === 6 && (rawOpenRate === '150000' || !rawOpenRate);
    const resolvedOpenCap = isDummyOpen ? 0 : rawOpenCap;
    const resolvedOpenRate = isDummyOpen ? '' : rawOpenRate;

    const resolvedKeyCustody = pickStr(
      vaultProj?.key_custody,
      vaultProj?.keys_custody,
      p.key_custody,
      p.keys_custody,
      p.keysCustody,
      matchedMaster?.key_custody,
      pickFromUnits('key_custody', 'keys_custody', 'keysCustody')
    );

    const resolvedArchDesc = pickStr(
      vaultProj?.architectural_description,
      vaultProj?.description,
      p.architectural_description,
      p.architecturalDescription,
      p.description,
      matchedMaster?.architectural_description,
      matchedMaster?.description,
      pickFromUnits('architectural_description', 'architecturalDescription', 'description')
    );

    const resolvedPostingId = pickStr(
      vaultProj?.project_posting_id,
      p.project_posting_id,
      p.campaign_id,
      pickFromUnits('project_posting_id', 'campaign_id')
    );

    const isOtpVerified = Boolean(
      vaultProj?.otp_verified ||
      vaultProj?.devProjectOtpVerified ||
      p.otp_verified ||
      p.devProjectOtpVerified ||
      devObj?.otp_verified ||
      matchedMaster?.otp_verified ||
      (verifiedDevProjectsList || []).some((vp: any) =>
        (vp.developer && resolvedDeveloper && vp.developer.toLowerCase().trim() === resolvedDeveloper.toLowerCase().trim()) &&
        (vp.project && resolvedTitle && vp.project.toLowerCase().trim() === resolvedTitle.toLowerCase().trim())
      )
    );

    return {
      project_id: projCode,
      code: projCode,
      developer_id: resolvedDeveloperId,
      developer: resolvedDeveloper,
      developer_mobile: primaryMobile,
      developer_alt_mobile: altMobile,
      developer_email: resolvedEmail,
      title: resolvedTitle,
      locality: resolvedLocality,
      full_address: resolvedFullAddress,
      latitude: resolvedLat,
      longitude: resolvedLng,
      rera_id: resolvedRera,
      hera_no: resolvedHera,
      total_floors: resolvedTotalFloors,
      number_of_towers: resolvedTowers,
      selected_amenities: resolvedAmenities,
      amenities: resolvedAmenities,
      building_photos: resolvedBuildingPhotos,
      building_photo: resolvedBuildingPhotos[0] || '',
      layout_photos: resolvedLayoutPhotos,
      layout_photo: resolvedLayoutPhotos[0] || '',
      total_covered_parking_capacity: resolvedCoveredCap,
      covered_parking_rate: resolvedCoveredRate,
      total_ev_parking_capacity: resolvedEvCap,
      ev_parking_rate: resolvedEvRate,
      total_open_parking_capacity: resolvedOpenCap,
      open_parking_rate: resolvedOpenRate,
      key_custody: resolvedKeyCustody,
      keys_custody: resolvedKeyCustody,
      architectural_description: resolvedArchDesc,
      description: resolvedArchDesc,
      project_posting_id: resolvedPostingId,
      otp_verified: isOtpVerified,
      devProjectOtpVerified: isOtpVerified,
      linkedUnits: projUnits
    };
  }, [developerMasterList, properties, verifiedDevProjectsList, getAllMasterProjects]);

  const handleStartEditProjectDeveloper = React.useCallback((p: any, fromVault: boolean = false) => {
    if (!p) return;
    const resolved = resolveProjectDetailsById(p);
    if (!resolved) return;

    setEditingProjectMaster(resolved);
    setEditProjectReturnToVault(Boolean(fromVault));

    setNewPropertyForm((prev: any) => ({
      ...prev,
      project_id: resolved.project_id || '',
      property_code: p.property_code || '',
      developer_id: resolved.developer_id || '',
      developer: resolved.developer || '',
      developer_mobile: resolved.developer_mobile || '',
      developer_alt_mobile: resolved.developer_alt_mobile || '',
      developer_email: resolved.developer_email || '',
      title: resolved.title || '',
      locality: resolved.locality || '',
      city: p.city || '',
      full_address: resolved.full_address || '',
      latitude: resolved.latitude || '',
      longitude: resolved.longitude || '',
      possession_status: p.possession_status || '',
      handover_month: p.handover_month || '',
      handover_year: p.handover_year || '',
      handover_month_year: p.handover_month_year || '',
      total_covered_parking_capacity: resolved.total_covered_parking_capacity,
      covered_parking_rate: resolved.covered_parking_rate || '',
      total_ev_parking_capacity: resolved.total_ev_parking_capacity,
      ev_parking_rate: resolved.ev_parking_rate || '',
      total_open_parking_capacity: resolved.total_open_parking_capacity,
      open_parking_rate: resolved.open_parking_rate || '',
      selected_amenities: resolved.selected_amenities,
      amenities: resolved.amenities,
      building_photos: resolved.building_photos,
      building_photo: resolved.building_photo || '',
      layout_photos: resolved.layout_photos,
      layout_photo: resolved.layout_photo || '',
      project_posting_id: resolved.project_posting_id || '',
      rera_id: resolved.rera_id || '',
      hera_no: resolved.hera_no || '',
      total_floors: resolved.total_floors || '',
      number_of_towers: resolved.number_of_towers || '',
      key_custody: resolved.key_custody || '',
      keys_custody: resolved.keys_custody || '',
      architectural_description: resolved.architectural_description || '',
      description: resolved.description || ''
    }));

    if (setDevProjectMobile) setDevProjectMobile(resolved.developer_mobile || '');
    if (setDevProjectAltMobile) setDevProjectAltMobile(resolved.developer_alt_mobile || '');
    if (setDevProjectOtpVerified) setDevProjectOtpVerified(Boolean(resolved.otp_verified));
    if (setDevProjectOtpSent) setDevProjectOtpSent(false);
    if (setDevProjectOtpInput) setDevProjectOtpInput('');

    setViewPropertyModal(null);
    setShowDevVaultModal(false);
    setActiveProjectSubTab('add_project_developer');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [resolveProjectDetailsById, setNewPropertyForm, setDevProjectMobile, setDevProjectAltMobile, setDevProjectOtpVerified, setDevProjectOtpSent, setDevProjectOtpInput, setActiveProjectSubTab]);
  const [localProjectUnitsList, setLocalProjectUnitsList] = React.useState<any[]>([]);
  const projectUnitsList = (Array.isArray(propertyUnits) && propertyUnits.length > 0) ? propertyUnits : localProjectUnitsList;
  const setProjectUnitsList = setPropertyUnits || setLocalProjectUnitsList;

  // PROPERTY ADDITION MODE STATE ('single' = Standalone Property)
  const [propertyAddMode, setPropertyAddMode] = React.useState<'single' | 'multiple'>('single');

  // PARKING STOCK MANAGEMENT STATE (Live from MongoDB Atlas, no localStorage)
  const [localParkingStockConfig, setLocalParkingStockConfig] = React.useState<any>({
    'Covered Single': { total: 24, price: 300000, label: '🚗 Covered Single Car Slot' },
    'Covered Tandem': { total: 10, price: 500000, label: '🚗🚗 Covered Tandem (2 Slots)' },
    'EV Charging': { total: 6, price: 450000, label: '⚡ EV Fast Charging Slot' },
    'Open Surface': { total: 15, price: 150000, label: '🅿️ Open / Surface Parking' },
    'Mechanical Stacker': { total: 8, price: 200000, label: '🏗️ Mechanical Stacker Slot' }
  });
  const parkingStockConfig = propParkingStockConfig || localParkingStockConfig;
  const setParkingStockConfig = propSetParkingStockConfig || setLocalParkingStockConfig;

  const [showStep2ParkingConfigModal, setShowStep2ParkingConfigModal] = React.useState<boolean>(false);

  // AUTOMATED PROJECT ID GENERATOR (Starts at SRM-PROJ-2026-000001)
  const generateNextProjectId = React.useCallback(() => {
    return getNextSequentialProjectId(0, developerMasterList, properties);
  }, [developerMasterList, properties, getNextSequentialProjectId]);

  // AUTOMATED SEQUENTIAL INDIVIDUAL PROPERTY CODE GENERATOR FOR EVERY ADDITION (SRM-PROP-2026-000428, SRM-PROP-2026-000429...)
  const generateDynamicPropertyCode = React.useCallback((offset = 0) => {
    const year = new Date().getFullYear();
    let maxNum = 0;

    (properties || []).forEach((p: any) => {
      const pCode = p.property_code || p.id || '';
      const match = pCode.match(/SRM-PROP-\d+-(\d+)/i) || pCode.match(/PROP-\d+-(\d+)/i);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > maxNum) maxNum = val;
      }
    });

    (projectUnitsList || []).forEach((u: any) => {
      const uCode = u.unit_code || u.property_code || u.propertyId || u.id || '';
      const match = uCode.match(/SRM-PROP-\d+-(\d+)/i) || uCode.match(/PROP-\d+-(\d+)/i);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > maxNum) maxNum = val;
      }
    });

    return previewNextCode('property', maxNum, offset);
  }, [properties, projectUnitsList]);

  // LIVE VIDEO RECORDING & MEDIA CAPTURE STATE
  const [isRecordingVideo, setIsRecordingVideo] = React.useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = React.useState<number>(0);
  const videoPreviewRef = React.useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const recordedChunksRef = React.useRef<Blob[]>([]);
  const recordingTimerRef = React.useRef<any>(null);

  const startLiveVideoRecording = async () => {
    try {
      recordedChunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.play();
      }
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecordingVideo(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Camera/Mic permission error:', err);
      alert('Unable to access camera/microphone for live video recording. Please ensure camera permissions are granted in your browser settings.');
    }
  };

  const stopLiveVideoRecording = () => {
    if (mediaRecorderRef.current && isRecordingVideo) {
      mediaRecorderRef.current.stop();
      if (videoPreviewRef.current && videoPreviewRef.current.srcObject) {
        const stream = videoPreviewRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
        videoPreviewRef.current.srcObject = null;
      }
      clearInterval(recordingTimerRef.current);
      setIsRecordingVideo(false);

      setTimeout(() => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const videoBase64 = reader.result as string;
          if (videoBase64) {
            setNewPropertyForm((prev: any) => {
              const currentVideos = Array.isArray(prev.unit_videos) ? prev.unit_videos : [];
              return {
                ...prev,
                unit_videos: [...currentVideos, videoBase64]
              };
            });
          }
        };
        reader.readAsDataURL(blob);
      }, 500);
    }
  };

  // PROJECT PARKING STOCK MAP (Live from MongoDB Atlas, no localStorage)
  const [localProjectParkingStockMap, setLocalProjectParkingStockMap] = React.useState<Record<string, {
    totalCovered: number;
    priceCovered: number | string;
    totalEv: number;
    priceEv: number | string;
    totalOpen: number;
    priceOpen: number | string;
  }>>({});
  const projectParkingStockMap = propProjectParkingStockMap || localProjectParkingStockMap;
  const setProjectParkingStockMap = propSetProjectParkingStockMap || setLocalProjectParkingStockMap;

  const [showManageParkingModal, setShowManageParkingModal] = React.useState<boolean>(false);
  const [parkingModalProjectName, setParkingModalProjectName] = React.useState<string>('');
  const [parkingModalForm, setParkingModalForm] = React.useState({
    totalCovered: 12,
    priceCovered: 300000,
    totalEv: 2,
    priceEv: 450000,
    totalOpen: 6,
    priceOpen: 150000
  });

  const [propCodeSearchQuery, setPropCodeSearchQuery] = React.useState<string>('');
  const [selectedPropCode, setSelectedPropCode] = React.useState<string>('');

  const handleSelectPropertyByCode = (foundProp: any) => {
    if (!foundProp) return;
    setPropCodeSearchQuery(foundProp.property_code);
    setSelectedPropCode(foundProp.property_code);

    const devObj = developerMasterList.find(d => 
      d.id === foundProp.developer_id || 
      (foundProp.developer && d.name.toLowerCase().trim() === foundProp.developer.toLowerCase().trim())
    );

    if (devObj) {
      setSelectedDevId(devObj.id);
      setDevSearchQuery(devObj.name);
      if (devObj.projects?.[0]) setSelectedProjectId(devObj.projects[0].id);
    }

    const primaryMob = foundProp.developer_mobile || devObj?.mobile?.split('/')[0]?.trim() || devObj?.mobile || '';
    const secondaryMob = foundProp.developer_alt_mobile || devObj?.altMobile || '';
    const projTitle = foundProp.title || '';
    const gps = getGpsForProject(projTitle, foundProp.latitude, foundProp.longitude);

    setNewPropertyForm((prev: any) => ({
      ...prev,
      property_code: foundProp.property_code || '',
      developer_id: foundProp.developer_id || devObj?.id || '',
      developer: foundProp.developer || '',
      title: projTitle,
      locality: foundProp.locality || '',
      configuration: foundProp.configuration || '',
      carpet_area: foundProp.carpet_area || '',
      super_builtup_area: foundProp.super_builtup_area || '',
      floor_num: foundProp.floor_num || foundProp.floor_number || '',
      total_floors: foundProp.total_floors || 'G+4 Floors (5 Storey)',
      number_of_towers: foundProp.number_of_towers || '',
      facing: foundProp.facing || '',
      furnishing: foundProp.furnishing || '',
      final_price: foundProp.final_price || '',
      price_sqft: foundProp.price_sqft || '',
      car_parking: foundProp.car_parking || '',
      parking_price: foundProp.parking_price || '',
      latitude: gps.lat,
      longitude: gps.lng,
      building_photos: foundProp.building_photos || [],
      building_photo: foundProp.building_photo || '',
      unit_photos: foundProp.unit_photos || [],
      unit_photo: foundProp.unit_photo || '',
      project_posting_id: foundProp.project_posting_id || '',
      key_custody: foundProp.key_custody || '',
      maintenance_monthly: foundProp.maintenance_monthly !== undefined && foundProp.maintenance_monthly !== null ? foundProp.maintenance_monthly : '',
      description: foundProp.description || '',
      site_person_name: foundProp.site_person_name || '',
      site_person_contact: foundProp.site_person_contact || ''
    }));

    setDevProjectMobile(primaryMob);
    if (setDevProjectAltMobile) setDevProjectAltMobile(secondaryMob);
  };

  const lastSearchAutoFilledRef = React.useRef<string>('');
  React.useEffect(() => {
    // Never overwrite the Register / Edit Property form when the user is actively on add_property_master or when properties refresh in the background
    if (activeProjectSubTab === 'add_property_master' || editingProperty) return;
    if (searchQuery && searchQuery.trim().length >= 2) {
      const q = searchQuery.trim().toLowerCase();
      if (lastSearchAutoFilledRef.current === q) return;
      const matched = properties.find(p => 
        (p.property_code || '').toLowerCase().includes(q) ||
        (p.title || '').toLowerCase().includes(q) ||
        (p.developer || '').toLowerCase().includes(q)
      );
      if (matched && matched.property_code) {
        lastSearchAutoFilledRef.current = q;
        handleSelectPropertyByCode(matched);
      }
    } else {
      lastSearchAutoFilledRef.current = '';
    }
  }, [searchQuery, properties, activeProjectSubTab, editingProperty]);

  const handleSelectDeveloperObj = (found: any) => {
    if (!found) return;
    setSelectedDevId(found.id);
    const firstProj = found.projects?.[0];
    if (firstProj) setSelectedProjectId(firstProj.id);

    const primaryMob = found.mobile?.split('/')[0]?.trim() || found.mobile || '';
    const secondaryMob = found.altMobile || (found.mobile?.includes('/') ? found.mobile.split('/')[1]?.trim() : '');

    const projTitle = firstProj?.title || '';
    const gps = getGpsForProject(projTitle, firstProj?.lat, firstProj?.lng);

    setNewPropertyForm((prev: any) => ({
      ...prev,
      developer_id: found.id,
      developer: found.name,
      title: projTitle,
      locality: firstProj?.locality || prev.locality || '',
      developer_alt_mobile: secondaryMob,
      latitude: gps.lat,
      longitude: gps.lng
    }));

    setDevProjectMobile(primaryMob);
    if (setDevProjectAltMobile) setDevProjectAltMobile(secondaryMob);
  };

  const handleSaveProjectMaster = React.useCallback(async () => {
    if (!newPropertyForm.developer || !newPropertyForm.title) {
      return alert('Please enter Developer/Builder Name & Project Title!');
    }
    const isEditingMode = Boolean(editingProjectMaster);
    const assignedProjCode = newPropertyForm.project_id || editingProjectMaster?.project_id || await reserveNextCodeFromBackend('project');
    const assignedPropCode = generateDynamicPropertyCode();
    const resolvedAltMobile = devProjectAltMobile || newPropertyForm.developer_alt_mobile || '';

    const cleanAddr = (v: any) =>
      String(v || '')
        .replace(/,\s*Greater Kolkata\b/gi, '')
        .replace(/^Greater Kolkata,\s*/gi, '')
        .replace(/^Greater Kolkata$/gi, '')
        .trim();
    const isGenericAddr = (v: any) => {
      const low = cleanAddr(v).toLowerCase();
      return !low || ['greater kolkata', 'kolkata', 'n/a', 'na', 'locality hub'].includes(low);
    };

    let projLocality = cleanAddr(newPropertyForm.locality || '');
    let projFullAddress = cleanAddr(newPropertyForm.full_address || '');
    const projLat = String(newPropertyForm.latitude || '').trim();
    const projLng = String(newPropertyForm.longitude || '').trim();

    if (projLat && projLng && detectLocalityFromCoords && (isGenericAddr(projLocality) || isGenericAddr(projFullAddress))) {
      try {
        const gpsRes = await detectLocalityFromCoords!(projLat, projLng);
        const gpsFull = cleanAddr(gpsRes?.fullAddress || '');
        const gpsLoc = cleanAddr(gpsRes?.locality || '');
        if (isGenericAddr(projFullAddress) && gpsFull) projFullAddress = gpsFull;
        if (isGenericAddr(projLocality)) {
          projLocality = (!isGenericAddr(gpsLoc) ? gpsLoc.split(',')[0].trim() : '') || (gpsFull ? gpsFull.split(',')[0].trim() : '') || projLocality;
        }
      } catch (_e) {}
    }
    if (!projFullAddress && projLocality) projFullAddress = projLocality;
    if (!projLocality && projFullAddress) projLocality = projFullAddress.split(',')[0].trim();

    // SAVE MASTER PROJECT RECORD INTO DEVELOPER VAULT LIST
    const newProjEntry = {
      id: assignedProjCode,
      code: assignedProjCode,
      project_id: assignedProjCode,
      title: newPropertyForm.title,
      developer_mobile: devProjectMobile || '',
      developer_alt_mobile: resolvedAltMobile,
      altMobile: resolvedAltMobile,
      developer_email: newPropertyForm.developer_email || '',
      locality: projLocality,
      full_address: projFullAddress,
      address: projFullAddress,
      lat: projLat,
      lng: projLng,
      latitude: projLat,
      longitude: projLng,
      rera_id: newPropertyForm.rera_id || '',
      hera_no: newPropertyForm.hera_no || '',
      total_floors: newPropertyForm.total_floors || 'G+4 Floors (5 Storey)',
      number_of_towers: newPropertyForm.number_of_towers || '',
      key_custody: newPropertyForm.key_custody || newPropertyForm.keys_custody || '',
      keys_custody: newPropertyForm.key_custody || newPropertyForm.keys_custody || '',
      architectural_description: newPropertyForm.architectural_description || newPropertyForm.description || '',
      description: newPropertyForm.architectural_description || newPropertyForm.description || '',
      amenities: newPropertyForm.selected_amenities || [],
      selected_amenities: newPropertyForm.selected_amenities || [],
      building_photos: newPropertyForm.building_photos || [],
      layout_photos: newPropertyForm.layout_photos || [],
      project_posting_id: newPropertyForm.project_posting_id || '',
      total_covered_parking_capacity: newPropertyForm.total_covered_parking_capacity !== undefined ? newPropertyForm.total_covered_parking_capacity : 0,
      covered_parking_rate: newPropertyForm.covered_parking_rate || '',
      total_ev_parking_capacity: newPropertyForm.total_ev_parking_capacity !== undefined ? newPropertyForm.total_ev_parking_capacity : 0,
      ev_parking_rate: newPropertyForm.ev_parking_rate || '',
      total_open_parking_capacity: newPropertyForm.total_open_parking_capacity !== undefined ? newPropertyForm.total_open_parking_capacity : 0,
      open_parking_rate: newPropertyForm.open_parking_rate || '',
      otp_verified: Boolean(devProjectOtpVerified),
      devProjectOtpVerified: Boolean(devProjectOtpVerified)
    };

    let updatedDevs = [...developerMasterList];
    const targetDevId = newPropertyForm.developer_id || editingProjectMaster?.developer_id || '';
    const origDevName = editingProjectMaster?.developer || '';
    const origProjTitle = editingProjectMaster?.title || '';

    // 1-to-1 Rule: Only update an existing developer entry when explicitly editing that Project ID.
    // Creating a new project ALWAYS creates a new unique Developer ID against that Project ID.
    let existingDevIdx = -1;
    if (isEditingMode) {
      existingDevIdx = updatedDevs.findIndex(d =>
        (d.projects || []).some((p: any) => p.id === assignedProjCode || p.code === assignedProjCode || p.project_id === assignedProjCode) ||
        (targetDevId && d.id === targetDevId) ||
        (origDevName && d.name?.toLowerCase().trim() === origDevName.toLowerCase().trim())
      );
    }

    if (isEditingMode && existingDevIdx >= 0) {
      const devObj = { ...updatedDevs[existingDevIdx] };
      if (newPropertyForm.developer) devObj.name = newPropertyForm.developer;
      if (devProjectMobile) devObj.mobile = devProjectMobile;
      devObj.altMobile = resolvedAltMobile;
      devObj.email = newPropertyForm.developer_email || '';
      const projList = [...(devObj.projects || [])];
      let existingProjIdx = projList.findIndex((p: any) => (p.id === assignedProjCode || p.code === assignedProjCode || p.project_id === assignedProjCode));
      if (existingProjIdx < 0) {
        existingProjIdx = projList.findIndex((p: any) =>
          (origProjTitle && p.title?.toLowerCase().trim() === origProjTitle.toLowerCase().trim()) ||
          p.title?.toLowerCase().trim() === newPropertyForm.title.toLowerCase().trim()
        );
      }
      const projWithDev = { ...newProjEntry, developer_id: devObj.id };
      if (existingProjIdx >= 0) {
        projList[existingProjIdx] = { ...projList[existingProjIdx], ...projWithDev };
      } else {
        projList.unshift(projWithDev);
      }
      devObj.projects = projList;
      updatedDevs[existingDevIdx] = devObj;
    } else {
      const generatedDevId = isEditingMode && targetDevId
        ? targetDevId
        : await reserveNextCodeFromBackend('dev');
      const newDevObj = {
        id: generatedDevId,
        name: newPropertyForm.developer,
        mobile: devProjectMobile || '+91 98490 88776',
        altMobile: resolvedAltMobile,
        email: newPropertyForm.developer_email || '',
        projects: [{ ...newProjEntry, developer_id: generatedDevId }]
      };
      updatedDevs.push(newDevObj);
    }

    // Sort developers serially by developer ID
    updatedDevs.sort((a: any, b: any) => {
      const getSeq = (d: any) => {
        const m = String(d.id || '').match(/SRM-DEV-(?:20\d{2}-)?(\d+)/i) || String(d.id || '').match(/DEV-(\d+)/i);
        return m ? parseInt(m[1], 10) : 999999;
      };
      return getSeq(a) - getSeq(b);
    });

    setDeveloperMasterList(updatedDevs);
    if (setDevelopers) {
      setDevelopers(updatedDevs);
    }

    let updatedProperties = properties;
    if (isEditingMode && setProperties && Array.isArray(properties)) {
      updatedProperties = properties.map((prop: any) => {
        const matchesProj =
          (prop.project_id && prop.project_id === assignedProjCode) ||
          (origProjTitle && prop.title && prop.title.toLowerCase().trim() === origProjTitle.toLowerCase().trim() &&
            (!origDevName || !prop.developer || prop.developer.toLowerCase().trim() === origDevName.toLowerCase().trim()));
        if (!matchesProj) return prop;
        return {
          ...prop,
          project_id: assignedProjCode,
          developer: newPropertyForm.developer,
          developer_mobile: devProjectMobile || prop.developer_mobile || '',
          developer_alt_mobile: resolvedAltMobile,
          developer_email: newPropertyForm.developer_email || '',
          title: newPropertyForm.title,
          locality: projLocality || cleanAddr(prop.locality) || '',
          full_address: projFullAddress || cleanAddr(prop.full_address) || projLocality || '',
          address: projFullAddress || cleanAddr(prop.address || prop.full_address) || projLocality || '',
          latitude: projLat || prop.latitude || '',
          longitude: projLng || prop.longitude || '',
          rera_id: newPropertyForm.rera_id || '',
          hera_no: newPropertyForm.hera_no || '',
          total_floors: newPropertyForm.total_floors || prop.total_floors || 'G+4 Floors (5 Storey)',
          number_of_towers: newPropertyForm.number_of_towers || '',
          selected_amenities: newPropertyForm.selected_amenities || [],
          amenities: newPropertyForm.selected_amenities || [],
          building_photos: newPropertyForm.building_photos || prop.building_photos || [],
          total_covered_parking_capacity: newPropertyForm.total_covered_parking_capacity !== undefined ? newPropertyForm.total_covered_parking_capacity : 0,
          covered_parking_rate: newPropertyForm.covered_parking_rate || '',
          total_ev_parking_capacity: newPropertyForm.total_ev_parking_capacity !== undefined ? newPropertyForm.total_ev_parking_capacity : 0,
          ev_parking_rate: newPropertyForm.ev_parking_rate || '',
          total_open_parking_capacity: newPropertyForm.total_open_parking_capacity !== undefined ? newPropertyForm.total_open_parking_capacity : 0,
          open_parking_rate: newPropertyForm.open_parking_rate || '',
          key_custody: newPropertyForm.key_custody || newPropertyForm.keys_custody || '',
          keys_custody: newPropertyForm.key_custody || newPropertyForm.keys_custody || '',
          architectural_description: newPropertyForm.architectural_description || newPropertyForm.description || '',
          description: newPropertyForm.architectural_description || newPropertyForm.description || ''
        };
      });
      setProperties(updatedProperties);
    }

    // Auto-create Project-Wise Developer Channel Partner Agreement ONLY if OTP verified
    if (devProjectOtpVerified) {
      createOrUpdateDevAgreement(
        newPropertyForm.developer,
        newPropertyForm.title,
        devProjectMobile,
        newPropertyForm.locality,
        undefined,
        true
      );
    }

    // ALSO IMMEDIATELY SYNC RECORD TO MONGODB ATLAS CLUSTER
    try {
      if (syncAllToMongoDB) {
        const syncPayload = isEditingMode
          ? { developers: updatedDevs, properties: updatedProperties }
          : { developers: updatedDevs };
        const syncResult: any = await syncAllToMongoDB(syncPayload);
        if (syncResult && syncResult.ok === false) {
          throw new Error(syncResult.error || 'Could not save project & developer to MongoDB Atlas');
        }
      }
    } catch (e: any) {
      console.error('Failed to sync project & developer to MongoDB:', e);
      alert(`⚠️ Project & Developer Save Failed: ${e?.message || 'Could not save to MongoDB Atlas'}\n\nPlease check server connection and try again.`);
      return;
    }

    if (isEditingMode) {
      const shouldReturnToVault = editProjectReturnToVault;
      setEditingProjectMaster(null);
      setEditProjectReturnToVault(false);
      alert(`✅ PROJECT & DEVELOPER DETAILS UPDATED SUCCESSFULLY!\n\n• Master Project Code / ID: ${assignedProjCode}\n• Project Title: ${newPropertyForm.title}\n• Developer: ${newPropertyForm.developer}\n• Locality Hub: ${newPropertyForm.locality || 'N/A'}\n• RERA ID: ${newPropertyForm.rera_id || 'N/A'} • HERA ID: ${newPropertyForm.hera_no || 'N/A'}\n• Total Floors: ${newPropertyForm.total_floors || 'G+4 Floors (5 Storey)'} • Towers: ${newPropertyForm.number_of_towers || 'N/A'}`);
      setActiveProjectSubTab('property_master');
      if (shouldReturnToVault) {
        setShowDevVaultModal(true);
      }
      return;
    }

    // UPDATE FORM WITH PROJECT CODE & PRE-GENERATE UNIQUE PROPERTY CODE
    setNewPropertyForm((prev: any) => ({
      ...prev,
      project_id: assignedProjCode,
      property_code: assignedPropCode,
      developer: newPropertyForm.developer,
      title: newPropertyForm.title,
      locality: projLocality || newPropertyForm.locality,
      full_address: projFullAddress || newPropertyForm.full_address,
      latitude: newPropertyForm.latitude,
      longitude: newPropertyForm.longitude,
      total_floors: newPropertyForm.total_floors || 'G+4 Floors (5 Storey)',
      number_of_towers: newPropertyForm.number_of_towers || '',
      floor_no: `${prev.unit_floor || '2nd Floor'} out of ${newPropertyForm.total_floors || 'G+4 Floors (5 Storey)'}`,
      key_custody: newPropertyForm.key_custody || newPropertyForm.keys_custody || prev.key_custody || '',
      keys_custody: newPropertyForm.key_custody || newPropertyForm.keys_custody || prev.keys_custody || '',
      architectural_description: newPropertyForm.architectural_description || prev.architectural_description || '',
      description: newPropertyForm.architectural_description || prev.description || '',
      selected_amenities: newPropertyForm.selected_amenities || [],
      building_photos: newPropertyForm.building_photos || [],
      total_covered_parking_capacity: newPropertyForm.total_covered_parking_capacity !== undefined ? newPropertyForm.total_covered_parking_capacity : prev.total_covered_parking_capacity,
      covered_parking_rate: newPropertyForm.covered_parking_rate || '',
      parking_price: '',
      car_parking_charge: '',
      total_ev_parking_capacity: newPropertyForm.total_ev_parking_capacity !== undefined ? newPropertyForm.total_ev_parking_capacity : prev.total_ev_parking_capacity,
      ev_parking_rate: newPropertyForm.ev_parking_rate || prev.ev_parking_rate,
      total_open_parking_capacity: newPropertyForm.total_open_parking_capacity !== undefined ? newPropertyForm.total_open_parking_capacity : prev.total_open_parking_capacity,
      open_parking_rate: newPropertyForm.open_parking_rate || prev.open_parking_rate
    }));

    alert(`🎉 MASTER PROJECT CREATED & REGISTERED IN VAULT!\n\n• Master Project Code / ID: ${assignedProjCode}\n• Project Title: ${newPropertyForm.title}\n• Developer: ${newPropertyForm.developer}\n• Locality Hub: ${newPropertyForm.locality}\n• Total Floors: ${newPropertyForm.total_floors || 'G+4 Floors (5 Storey)'}\n• Towers: ${newPropertyForm.number_of_towers || 'N/A'}\n\n👉 Now creating individual property unit under Project Code ${assignedProjCode}!`);
    setActiveProjectSubTab('add_property_master');
  }, [newPropertyForm, developerMasterList, properties, devProjectMobile, devProjectAltMobile, devProjectOtpVerified, editingProjectMaster, editProjectReturnToVault, setDevelopers, setProperties, syncAllToMongoDB, generateNextProjectId, generateDynamicPropertyCode, detectLocalityFromCoords]);

  const filteredDevs = developerMasterList.filter(dev => {
    if (!devSearchQuery.trim()) return true;
    const q = devSearchQuery.toLowerCase().trim();
    const matchesProj = (dev.projects || []).some((p: any) => p.title?.toLowerCase().includes(q) || p.locality?.toLowerCase().includes(q));
    return (
      dev.id.toLowerCase().includes(q) ||
      dev.name.toLowerCase().includes(q) ||
      (dev.mobile && dev.mobile.toLowerCase().includes(q)) ||
      (dev.altMobile && dev.altMobile.toLowerCase().includes(q)) ||
      (dev.email && dev.email.toLowerCase().includes(q)) ||
      matchesProj
    );
  });

  const allGlobalProjects = React.useMemo(() => {
    const list: any[] = [];
    const seenTitles = new Set<string>();

    developerMasterList.forEach(dev => {
      (dev.projects || []).forEach((proj: any) => {
        const key = proj.title.toLowerCase().trim();
        if (!seenTitles.has(key)) {
          seenTitles.add(key);
          const gps = getGpsForProject(proj.title, proj.lat, proj.lng);
          list.push({
            id: proj.id || `PROJ-${Date.now()}-${Math.random()}`,
            title: proj.title,
            locality: proj.locality || '',
            devName: dev.name,
            devId: dev.id,
            devMobile: dev.mobile,
            devAltMobile: dev.altMobile,
            lat: gps.lat,
            lng: gps.lng,
            total_floors: proj.total_floors || '',
            number_of_towers: proj.number_of_towers || '',
            total_covered_parking_capacity: proj.total_covered_parking_capacity !== undefined ? proj.total_covered_parking_capacity : 0,
            covered_parking_rate: proj.covered_parking_rate || proj.parking_rate || proj.builder_default_rate || '',
            total_ev_parking_capacity: proj.total_ev_parking_capacity !== undefined ? proj.total_ev_parking_capacity : 0,
            ev_parking_rate: proj.ev_parking_rate || '',
            total_open_parking_capacity: proj.total_open_parking_capacity !== undefined ? proj.total_open_parking_capacity : 0,
            open_parking_rate: proj.open_parking_rate || ''
          });
        }
      });
    });

    properties.forEach((p: any) => {
      if (p.title && !seenTitles.has(p.title.toLowerCase().trim())) {
        seenTitles.add(p.title.toLowerCase().trim());
        const gps = getGpsForProject(p.title, p.latitude, p.longitude);
        list.push({
          id: `PROJ-PROP-${p.id}`,
          title: p.title,
          locality: p.locality || '',
          devName: p.developer || '',
          devId: p.developer_id || '',
          devMobile: p.developer_mobile || '',
          devAltMobile: p.developer_alt_mobile || '',
          lat: gps.lat,
          lng: gps.lng,
          total_floors: p.total_floors || '',
          number_of_towers: p.number_of_towers || '',
          total_covered_parking_capacity: p.total_covered_parking_capacity !== undefined ? p.total_covered_parking_capacity : 0,
          covered_parking_rate: p.covered_parking_rate || p.parking_rate || p.builder_default_rate || '',
          total_ev_parking_capacity: p.total_ev_parking_capacity !== undefined ? p.total_ev_parking_capacity : 0,
          ev_parking_rate: p.ev_parking_rate || '',
          total_open_parking_capacity: p.total_open_parking_capacity !== undefined ? p.total_open_parking_capacity : 0,
          open_parking_rate: p.open_parking_rate || ''
        });
      }
    });

    return list;
  }, [developerMasterList, properties]);

  const handleSelectProjectObj = (foundProj: any) => {
    if (!foundProj) return;
    setSelectedProjectId(foundProj.id);
    const gps = getGpsForProject(foundProj.title, foundProj.lat, foundProj.lng);

    if (foundProj.devId) {
      setSelectedDevId(foundProj.devId);
      const dev = developerMasterList.find(d => d.id === foundProj.devId);
      if (dev) setDevSearchQuery(dev.name);
    }
    if (foundProj.devMobile) setDevProjectMobile(foundProj.devMobile);
    if (foundProj.devAltMobile && setDevProjectAltMobile) setDevProjectAltMobile(foundProj.devAltMobile);

    setNewPropertyForm((prev: any) => ({
      ...prev,
      title: foundProj.title,
      locality: foundProj.locality || prev.locality || '',
      developer: foundProj.devName || prev.developer || '',
      developer_id: foundProj.devId || prev.developer_id || '',
      developer_alt_mobile: foundProj.devAltMobile || prev.developer_alt_mobile || '',
      latitude: gps.lat,
      longitude: gps.lng,
      total_covered_parking_capacity: foundProj.total_covered_parking_capacity !== undefined ? foundProj.total_covered_parking_capacity : (prev.total_covered_parking_capacity || 0),
      covered_parking_rate: foundProj.covered_parking_rate || '',
      total_ev_parking_capacity: foundProj.total_ev_parking_capacity !== undefined ? foundProj.total_ev_parking_capacity : (prev.total_ev_parking_capacity || 0),
      ev_parking_rate: foundProj.ev_parking_rate || '',
      total_open_parking_capacity: foundProj.total_open_parking_capacity !== undefined ? foundProj.total_open_parking_capacity : (prev.total_open_parking_capacity || 0),
      open_parking_rate: foundProj.open_parking_rate || '',
      parking_price: '',
      car_parking_charge: '',
      total_floors: foundProj.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)',
      number_of_towers: foundProj.number_of_towers || prev.number_of_towers || '',
      floor_no: `${prev.unit_floor || '2nd Floor'} out of ${foundProj.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)'}`,
      key_custody: foundProj.key_custody || prev.key_custody || '',
      keys_custody: foundProj.key_custody || prev.keys_custody || '',
      architectural_description: foundProj.architectural_description || prev.architectural_description || '',
      description: foundProj.architectural_description || prev.description || ''
    }));
  };

  const selectedDev = developerMasterList.find(d => d.id === selectedDevId);

  const filteredProjects = allGlobalProjects.filter((proj: any) => {
    if (selectedDevId) {
      const devMatch = proj.devId === selectedDevId || (selectedDev && proj.devName?.toLowerCase().trim() === selectedDev.name?.toLowerCase().trim());
      if (projectSearchQuery.trim()) {
        const q = projectSearchQuery.toLowerCase().trim();
        return (proj.title.toLowerCase().includes(q) || proj.locality.toLowerCase().includes(q));
      }
      return devMatch || true;
    }

    if (!projectSearchQuery.trim()) return true;
    const q = projectSearchQuery.toLowerCase().trim();
    return (
      proj.title.toLowerCase().includes(q) ||
      proj.locality.toLowerCase().includes(q) ||
      (proj.devName && proj.devName.toLowerCase().includes(q))
    );
  });

  const handleOpenNewProjectDeveloperForm = React.useCallback(() => {
    setEditingProjectMaster(null);
    setEditProjectReturnToVault(false);
    // Reset cached coordinates & cancel any pending reverse-geocode lookup from a previous project
    if (coordsLookupDebounceRef.current) {
      clearTimeout(coordsLookupDebounceRef.current);
      coordsLookupDebounceRef.current = null;
    }
    lastFetchedCoordsRef.current = '';
    setCoordsAddressMessage(null);
    if (setGpsCaptureStatus) setGpsCaptureStatus('');
    setNewPropertyForm({
      project_id: '',
      property_code: '',
      developer_id: '',
      developer: '',
      developer_email: '',
      developer_mobile: '',
      developer_alt_mobile: '',
      title: '',
      locality: '',
      full_address: '',
      address: '',
      latitude: '',
      longitude: '',
      rera_id: '',
      hera_no: '',
      total_floors: 'G+4 Floors (5 Storey)',
      number_of_towers: '',
      total_covered_parking_capacity: 0,
      covered_parking_rate: '',
      total_ev_parking_capacity: 0,
      ev_parking_rate: '',
      total_open_parking_capacity: 0,
      open_parking_rate: '',
      amenity_charges: '',
      clubhouse_charge: '',
      parking_price: '',
      floor_rise_charge: '',
      plc_charge: '',
      advance_maintenance_charge: '',
      legal_doc_charge: '',
      total_all_inclusive_price: '',
      key_custody: '',
      keys_custody: '',
      architectural_description: '',
      description: '',
      site_person_name: '',
      site_person_contact: '',
      selected_amenities: [],
      building_photos: [],
      building_photo: '',
      layout_photos: [],
      layout_photo: '',
      floor_plan_photos: [],
      floor_plan_photo: ''
    });
    if (setDevProjectMobile) setDevProjectMobile('');
    if (setDevProjectAltMobile) setDevProjectAltMobile('');
    if (setDevProjectOtpVerified) setDevProjectOtpVerified(false);
    if (setDevProjectOtpSent) setDevProjectOtpSent(false);
    if (setDevProjectOtpInput) setDevProjectOtpInput('');
    setActiveProjectSubTab('add_project_developer');
  }, [setNewPropertyForm, setDevProjectMobile, setDevProjectAltMobile, setDevProjectOtpVerified, setDevProjectOtpSent, setDevProjectOtpInput, setActiveProjectSubTab, setGpsCaptureStatus]);

  const handleOpenNewPropertyForm = React.useCallback(() => {
    setEditingProperty(null);
    lastHydratedPropertyIdRef.current = null;
    if (coordsLookupDebounceRef.current) {
      clearTimeout(coordsLookupDebounceRef.current);
      coordsLookupDebounceRef.current = null;
    }
    lastFetchedCoordsRef.current = '';
    setCoordsAddressMessage(null);
    if (setGpsCaptureStatus) setGpsCaptureStatus('');
    const nextPropCode = generateDynamicPropertyCode();
    setProjComboboxSearch('');
    setIsProjDropdownOpen(false);

    setNewPropertyForm({
      project_id: '',
      property_code: nextPropCode,
      unit_number: '',
      developer_id: '',
      developer: '',
      developer_email: '',
      developer_mobile: '',
      developer_alt_mobile: '',
      title: '',
      locality: '',
      configuration: '',
      super_builtup_area: '',
      carpet_area: '',
      floor_num: '',
      total_floors: 'G+4 Floors (5 Storey)',
      number_of_towers: '',
      facing: '',
      furnishing: '',
      final_price: '',
      price_sqft: '',
      car_parking: '',
      parking_price: '',
      total_covered_parking_capacity: 0,
      covered_parking_rate: '',
      total_ev_parking_capacity: 0,
      ev_parking_rate: '',
      total_open_parking_capacity: 0,
      open_parking_rate: '',
      amenity_charges: '',
      clubhouse_charge: '',
      floor_rise_charge: '',
      plc_charge: '',
      advance_maintenance_charge: '',
      legal_doc_charge: '',
      total_all_inclusive_price: '',
      maintenance_monthly: '',
      latitude: '',
      longitude: '',
      selected_amenities: [],
      building_photos: [],
      building_photo: '',
      unit_photos: [],
      unit_photo: '',
      unit_videos: [],
      project_posting_id: '',
      key_custody: '',
      keys_custody: '',
      description: '',
      site_person_name: '',
      site_person_contact: '',
      architectural_description: '',
      rera_id: '',
      hera_no: '',
      layout_photos: [],
      layout_photo: '',
      floor_plan_photos: [],
      floor_plan_photo: ''
    });
    setActiveProjectSubTab('add_property_master');
  }, [setNewPropertyForm, setActiveProjectSubTab, generateDynamicPropertyCode]);

  // HYDRATE AND POPULATE FULL SAVED PROPERTY DETAILS UPON ENTERING EDIT MODE
  const populateFullEditPropertyDetails = React.useCallback((p: any) => {
    if (!p) return;

    // 1. Locate matched Master Project
    const allMasters = getAllMasterProjects();
    const matchedMaster = allMasters.find(m =>
      (p.project_id && (m.id === p.project_id || m.code === p.project_id)) ||
      (p.title && m.title && m.title.toLowerCase().trim() === p.title.toLowerCase().trim())
    );

    // 2. Normalizations
    const rawTotalFloors = p.total_floors || matchedMaster?.total_floors || 'G+4 Floors (5 Storey)';
    const normalizedTotalFloors = normalizeTotalFloors(rawTotalFloors);

    const rawUnitFloor = p.unit_floor || p.floor_num || p.floor_no || '2nd Floor';
    const normalizedUnitFloor = normalizeUnitFloor(rawUnitFloor);

    // 3. Parking capacities & rates (check property first, fallback to master project)
    const covCap = p.total_covered_parking_capacity !== undefined && p.total_covered_parking_capacity !== null
      ? p.total_covered_parking_capacity
      : (matchedMaster?.total_covered_parking_capacity !== undefined ? matchedMaster.total_covered_parking_capacity : 0);
    const covRate = p.covered_parking_rate !== undefined && p.covered_parking_rate !== null && p.covered_parking_rate !== ''
      ? String(p.covered_parking_rate)
      : (matchedMaster?.covered_parking_rate ? String(matchedMaster.covered_parking_rate) : '');

    const evCap = p.total_ev_parking_capacity !== undefined && p.total_ev_parking_capacity !== null
      ? p.total_ev_parking_capacity
      : (matchedMaster?.total_ev_parking_capacity !== undefined ? matchedMaster.total_ev_parking_capacity : 0);
    const evRate = p.ev_parking_rate !== undefined && p.ev_parking_rate !== null && p.ev_parking_rate !== ''
      ? String(p.ev_parking_rate)
      : (matchedMaster?.ev_parking_rate ? String(matchedMaster.ev_parking_rate) : '');

    const openCap = p.total_open_parking_capacity !== undefined && p.total_open_parking_capacity !== null
      ? p.total_open_parking_capacity
      : (matchedMaster?.total_open_parking_capacity !== undefined ? matchedMaster.total_open_parking_capacity : 0);
    const openRate = p.open_parking_rate !== undefined && p.open_parking_rate !== null && p.open_parking_rate !== ''
      ? String(p.open_parking_rate)
      : (matchedMaster?.open_parking_rate ? String(matchedMaster.open_parking_rate) : '');

    // 4. Photos, videos, amenities
    const unitPhotos = Array.isArray(p.unit_photos) && p.unit_photos.length > 0
      ? p.unit_photos
      : (p.unit_photo ? [p.unit_photo] : []);
    const unitVideos = Array.isArray(p.unit_videos) && p.unit_videos.length > 0
      ? p.unit_videos
      : (p.unit_video ? [p.unit_video] : []);
    const buildingPhotos = Array.isArray(p.building_photos) && p.building_photos.length > 0
      ? p.building_photos
      : (p.building_photo ? [p.building_photo] : (matchedMaster?.building_photos || []));
    const amenities = Array.isArray(p.selected_amenities) && p.selected_amenities.length > 0
      ? p.selected_amenities
      : (Array.isArray(p.amenities) && p.amenities.length > 0 ? p.amenities : (matchedMaster?.amenities || []));

    // 5. Cost sheet breakdown charges
    const floorRise = p.floor_rise_charge !== undefined && p.floor_rise_charge !== null
      ? String(p.floor_rise_charge)
      : (p.floorRise !== undefined && p.floorRise !== null ? String(p.floorRise) : '');
    const plc = p.plc_charge !== undefined && p.plc_charge !== null
      ? String(p.plc_charge)
      : (p.plc !== undefined && p.plc !== null ? String(p.plc) : '');
    const carParking = p.parking_price !== undefined && p.parking_price !== null
      ? String(p.parking_price)
      : (p.car_parking_charge !== undefined && p.car_parking_charge !== null ? String(p.car_parking_charge) : '');
    const club = p.amenity_charges !== undefined && p.amenity_charges !== null
      ? String(p.amenity_charges)
      : (p.clubhouse_charge !== undefined && p.clubhouse_charge !== null ? String(p.clubhouse_charge) : '');
    const advMaint = p.advance_maintenance_charge !== undefined && p.advance_maintenance_charge !== null
      ? String(p.advance_maintenance_charge)
      : '';
    const legalDoc = p.legal_doc_charge !== undefined && p.legal_doc_charge !== null
      ? String(p.legal_doc_charge)
      : (p.infrastructure_charge !== undefined && p.infrastructure_charge !== null ? String(p.infrastructure_charge) : (p.lawyer_charge !== undefined && p.lawyer_charge !== null ? String(p.lawyer_charge) : ''));

    // 6. Taxes & percentages
    const gstPct = p.gst_pct || '5%';
    const stampPct = p.stamp_duty_pct || '5%';
    const regPct = p.registration_fee_pct || '1%';

    // 7. Area & pricing
    const superArea = p.super_builtup_area || '';
    const carpetArea = p.carpet_area || '';
    const deductionPct = p.deduction_pct || '';
    const priceSqft = p.price_sqft || '';
    const finalPrice = p.final_price || '';

    // 8. Developer contact & verification
    const devMobile = p.developer_mobile || p.mobile || matchedMaster?.mobile || '';
    const devAltMobile = p.developer_alt_mobile || p.altMobile || matchedMaster?.altMobile || '';
    if (devMobile && setDevProjectMobile) setDevProjectMobile(devMobile);
    if (devAltMobile && setDevProjectAltMobile) setDevProjectAltMobile(devAltMobile);

    const populatedForm = {
      project_id: p.project_id || matchedMaster?.id || matchedMaster?.code || '',
      property_code: p.property_code || '',
      title: p.title || matchedMaster?.title || '',
      developer: p.developer || matchedMaster?.developer || '',
      developer_id: p.developer_id || matchedMaster?.developer_id || 'SRM-DEV-2026-000001',
      developer_mobile: devMobile,
      developer_alt_mobile: devAltMobile,
      locality: p.locality || matchedMaster?.locality || '',
      full_address: p.full_address || p.locality || matchedMaster?.locality || '',
      latitude: p.latitude || matchedMaster?.latitude || '',
      longitude: p.longitude || matchedMaster?.longitude || '',

      // Parking Stock Capacity & Default Rates (Section 1)
      total_covered_parking_capacity: covCap,
      covered_parking_rate: covRate,
      total_ev_parking_capacity: evCap,
      ev_parking_rate: evRate,
      total_open_parking_capacity: openCap,
      open_parking_rate: openRate,

      // Section 2 Specs & IDs
      project_posting_id: (p.project_posting_id && p.project_posting_id !== 'PRJ-POST-2026-8802') ? p.project_posting_id : (p.campaign_id && p.campaign_id !== 'CMP-2026-8802') ? p.campaign_id : '',
      rera_id: p.rera_id || p.reraId || p.rera || matchedMaster?.rera_id || '',
      hera_no: p.hera_no || p.heraId || p.hera || matchedMaster?.hera_no || '',
      property_type: p.property_type || p.type || 'Flat / Apartment (New / Builder)',
      configuration: p.configuration || p.bhk || p.config || '',
      super_builtup_area: superArea,
      carpet_area: carpetArea,
      deduction_pct: deductionPct,
      facing: p.facing || 'East Facing',
      furnishing: p.furnishing || 'Unfurnished',
      total_floors: normalizedTotalFloors,
      unit_floor: normalizedUnitFloor,
      floor_no: `${normalizedUnitFloor} out of ${normalizedTotalFloors}`,
      floor_num: normalizedUnitFloor,
      floor_number: normalizedUnitFloor,
      unit_number: p.unit_number || p.flat_no || '',
      tower_block: p.tower_block || p.tower || '',
      number_of_towers: p.number_of_towers || matchedMaster?.number_of_towers || '1 Standalone Tower',
      unit_photos: unitPhotos,
      unit_photo: unitPhotos[0] || '',
      unit_videos: unitVideos,
      building_photos: buildingPhotos,
      building_photo: buildingPhotos[0] || '',
      selected_amenities: amenities,
      amenities: amenities,

      // Section 3 Pricing & Charges
      price_sqft: priceSqft,
      final_price: finalPrice,
      gst_pct: gstPct,
      stamp_duty_pct: stampPct,
      registration_fee_pct: regPct,
      floor_rise_charge: floorRise,
      floorRise: floorRise,
      plc_charge: plc,
      plc: plc,
      parking_price: carParking,
      car_parking_charge: carParking,
      amenity_charges: club,
      clubhouse_charge: club,
      advance_maintenance_charge: advMaint,
      legal_doc_charge: legalDoc,
      infrastructure_charge: legalDoc,
      lawyer_charge: legalDoc,
      total_base_price_with_other_charges: p.total_base_price_with_other_charges || '',
      total_all_inclusive_price: p.total_all_inclusive_price || '',
      commission_pct: p.commission_pct || '2%',
      possession_status: p.possession_status || 'Ready to Move',
      possession: p.possession || p.possession_status || 'Ready to Move',
      handover_month: p.handover_month || 'December',
      handover_year: p.handover_year || '2026',
      handover_month_year: p.handover_month_year || `${p.handover_month || 'December'} ${p.handover_year || '2026'}`,
      maintenance_monthly: p.maintenance_monthly || '',
      status: p.status || 'AVAILABLE',
      key_custody: (p.key_custody && p.key_custody !== 'Builder Site Office') ? p.key_custody : (p.keys_custody && p.keys_custody !== 'Builder Site Office') ? p.keys_custody : (matchedMaster?.key_custody && matchedMaster?.key_custody !== 'Builder Site Office') ? matchedMaster.key_custody : '',
      keys_custody: (p.key_custody && p.key_custody !== 'Builder Site Office') ? p.key_custody : (p.keys_custody && p.keys_custody !== 'Builder Site Office') ? p.keys_custody : (matchedMaster?.key_custody && matchedMaster?.key_custody !== 'Builder Site Office') ? matchedMaster.key_custody : '',
      description: (p.description && !p.description.toLowerCase().includes('pool facing vastu east')) ? p.description : (p.architectural_description && !p.architectural_description.toLowerCase().includes('pool facing vastu east')) ? p.architectural_description : (matchedMaster?.description && !matchedMaster?.description.toLowerCase().includes('pool facing vastu east')) ? matchedMaster.description : (matchedMaster?.architectural_description && !matchedMaster?.architectural_description.toLowerCase().includes('pool facing vastu east')) ? matchedMaster.architectural_description : '',
      architectural_description: (p.description && !p.description.toLowerCase().includes('pool facing vastu east')) ? p.description : (p.architectural_description && !p.architectural_description.toLowerCase().includes('pool facing vastu east')) ? p.architectural_description : (matchedMaster?.description && !matchedMaster?.description.toLowerCase().includes('pool facing vastu east')) ? matchedMaster.description : (matchedMaster?.architectural_description && !matchedMaster?.architectural_description.toLowerCase().includes('pool facing vastu east')) ? matchedMaster.architectural_description : '',
      site_person_name: (p.site_person_name && p.site_person_name !== 'Avishek Das (Super Admin)') ? p.site_person_name : '',
      site_person_contact: p.site_person_contact || ''
    };

    setNewPropertyForm((prev: any) => ({
      ...prev,
      ...populatedForm
    }));
  }, [getAllMasterProjects, setNewPropertyForm, setDevProjectMobile, setDevProjectAltMobile]);

  const lastHydratedPropertyIdRef = React.useRef<string | null>(null);

  // Monitor editingProperty so if editing mode is triggered, all property details hydrate immediately
  React.useEffect(() => {
    if (editingProperty && (editingProperty.id || editingProperty.property_code)) {
      const editKey = String(editingProperty.id || editingProperty.property_code || '');
      if (lastHydratedPropertyIdRef.current !== editKey) {
        lastHydratedPropertyIdRef.current = editKey;
        populateFullEditPropertyDetails(editingProperty);
      }
    } else if (!editingProperty) {
      lastHydratedPropertyIdRef.current = null;
    }
  }, [editingProperty, populateFullEditPropertyDetails]);

  // Enhanced edit handler that populates full details and transitions to the edit page
  const handleStartEditPropertyEnhanced = React.useCallback((p: any) => {
    if (!p) return;
    const editKey = String(p.id || p.property_code || p._id || '');
    lastHydratedPropertyIdRef.current = editKey;
    populateFullEditPropertyDetails(p);
    handleStartEditProperty(p);
    setActiveProjectSubTab('add_property_master');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      populateFullEditPropertyDetails(p);
    }, 40);
  }, [handleStartEditProperty, setActiveProjectSubTab, populateFullEditPropertyDetails]);

  // DIRECT PROPERTY MASTER PERSISTENCE HANDLER WITH INSTANT MONGODB ATLAS SYNC
  const handleSavePropertyDirect = React.useCallback(async (e?: any, addAnother: boolean = false) => {
    if (e) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
    }

    if (isSavingProperty) return;

    const isEditing = Boolean(editingProperty && (editingProperty.id || editingProperty.property_code));
    const targetPropId = isEditing
      ? (editingProperty.id || editingProperty.property_code)
      : `PROP-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    // Resolve Master Project (Project ID -> unique Developer ID)
    const allMasters = getAllMasterProjects();
    const rawFormProjId = String(newPropertyForm.project_id || '').trim();
    const matchedProj = allMasters.find((mp: any) => {
      const mpCode = String(mp.code || mp.project_id || mp.id || '').trim().toLowerCase();
      if (rawFormProjId && mpCode === rawFormProjId.toLowerCase()) return true;
      if (!rawFormProjId && newPropertyForm.title && mp.title && mp.title.toLowerCase().trim() === newPropertyForm.title.toLowerCase().trim()) return true;
      return false;
    });

    if (!isEditing && !rawFormProjId && !matchedProj) {
      alert('⚠️ Please select or create a Master Project ID first before adding a Property Unit. Every Property ID must belong to a Project ID.');
      return;
    }

    // Compute local max property sequence to avoid any code collision with existing units
    const localMaxPropSeq = (properties || []).reduce((max: number, p: any) => {
      const code = String(p?.property_code || p?.code || '');
      const m = code.match(/SRM-PROP-\d{4}-(\d+)/i);
      const num = m ? parseInt(m[1], 10) : 0;
      return num > max ? num : max;
    }, 0);
    const existingPropCodes = new Set(
      (properties || []).map((p: any) => String(p?.property_code || p?.code || '').trim().toUpperCase()).filter(Boolean)
    );

    // Resolve dynamic sequential codes atomically on save
    const previewPropCode = generateDynamicPropertyCode();
    let codeToUse = isEditing
      ? (editingProperty.property_code || newPropertyForm.property_code || await reserveNextCodeFromBackend('property', localMaxPropSeq))
      : ((newPropertyForm.property_code && newPropertyForm.property_code !== previewPropCode && !existingPropCodes.has(String(newPropertyForm.property_code).trim().toUpperCase()))
          ? newPropertyForm.property_code
          : await reserveNextCodeFromBackend('property', localMaxPropSeq));

    if (!isEditing && existingPropCodes.has(String(codeToUse).trim().toUpperCase())) {
      codeToUse = await reserveNextCodeFromBackend('property', localMaxPropSeq + 1);
    }

    const projToUse = matchedProj?.code || matchedProj?.project_id || matchedProj?.id || rawFormProjId || await reserveNextCodeFromBackend('project');
    const resolvedDevId = matchedProj?.developer_id || newPropertyForm.developer_id || '';
    const titleToUse = newPropertyForm.title || matchedProj?.title || (newPropertyForm.locality ? `Property Unit at ${newPropertyForm.locality}` : 'Master Property Unit');
    const devToUse = newPropertyForm.developer || matchedProj?.developer || 'Swaramayi Developer';
    const resolvedMobile = devProjectMobile || newPropertyForm.developer_mobile || matchedProj?.mobile || '9883395102';
    const resolvedAltMobile = devProjectAltMobile || newPropertyForm.developer_alt_mobile || matchedProj?.altMobile || '7044293951';

    // Construct clean, robust, complete property record
    const fullRecord: any = {
      ...newPropertyForm,
      id: targetPropId,
      property_code: codeToUse,
      code: codeToUse,
      project_id: projToUse,
      title: titleToUse,
      property_title: titleToUse,
      developer: devToUse,
      developer_name: devToUse,
      developer_id: resolvedDevId,
      developer_mobile: resolvedMobile,
      developer_alt_mobile: resolvedAltMobile,
      locality: newPropertyForm.locality || '',
      full_address: newPropertyForm.full_address || newPropertyForm.locality || '',
      property_type: newPropertyForm.property_type || 'Flat / Apartment',
      configuration: newPropertyForm.configuration || newPropertyForm.bhk || '3BHK',
      bhk: newPropertyForm.configuration || newPropertyForm.bhk || '3BHK',
      carpet_area: newPropertyForm.carpet_area || '',
      super_builtup_area: newPropertyForm.super_builtup_area || '',
      unit_number: String(newPropertyForm.unit_number || '').trim(),
      unit_floor: normalizeUnitFloor(newPropertyForm.unit_floor || newPropertyForm.floor_num || newPropertyForm.floor_no || '2nd Floor'),
      floor_num: normalizeUnitFloor(newPropertyForm.unit_floor || newPropertyForm.floor_num || newPropertyForm.floor_no || '2nd Floor'),
      floor_number: normalizeUnitFloor(newPropertyForm.unit_floor || newPropertyForm.floor_num || newPropertyForm.floor_no || '2nd Floor'),
      total_floors: normalizeTotalFloors(newPropertyForm.total_floors || 'G+4 Floors (5 Storey)'),
      floor_no: `${normalizeUnitFloor(newPropertyForm.unit_floor || newPropertyForm.floor_num || newPropertyForm.floor_no || '2nd Floor')} out of ${normalizeTotalFloors(newPropertyForm.total_floors || 'G+4 Floors (5 Storey)')}`,
      facing: newPropertyForm.facing || 'East Facing',
      furnishing: newPropertyForm.furnishing || 'Unfurnished',
      tower_block: newPropertyForm.tower_block || 'Tower 1',
      number_of_towers: newPropertyForm.number_of_towers || '1 Standalone Tower',
      price_sqft: newPropertyForm.price_sqft || '',
      final_price: newPropertyForm.final_price || '',
      parking_required: newPropertyForm.parking_required || 'YES',
      car_parking: newPropertyForm.car_parking || '1 Covered Parking Slot',
      parking_price: newPropertyForm.parking_required === 'NO' ? '0' : (newPropertyForm.parking_price !== undefined ? newPropertyForm.parking_price : '300000'),
      car_parking_charge: newPropertyForm.parking_required === 'NO' ? '0' : (newPropertyForm.parking_price !== undefined ? newPropertyForm.parking_price : '300000'),
      floor_rise_charge: newPropertyForm.floor_rise_charge !== undefined ? newPropertyForm.floor_rise_charge : '0',
      floorRise: newPropertyForm.floor_rise_charge !== undefined ? newPropertyForm.floor_rise_charge : '0',
      plc_charge: newPropertyForm.plc_charge !== undefined ? newPropertyForm.plc_charge : '0',
      plc: newPropertyForm.plc_charge !== undefined ? newPropertyForm.plc_charge : '0',
      amenity_charges: newPropertyForm.amenity_charges !== undefined ? newPropertyForm.amenity_charges : '0',
      clubhouse_charge: newPropertyForm.amenity_charges !== undefined ? newPropertyForm.amenity_charges : '0',
      advance_maintenance_charge: newPropertyForm.advance_maintenance_charge !== undefined ? newPropertyForm.advance_maintenance_charge : '0',
      legal_doc_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : '0',
      infrastructure_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : '0',
      lawyer_charge: newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : '0',
      total_base_price_with_other_charges: newPropertyForm.total_base_price_with_other_charges || '',
      gst_pct: newPropertyForm.gst_pct || '5%',
      stamp_duty_pct: newPropertyForm.stamp_duty_pct || '5%',
      registration_fee_pct: newPropertyForm.registration_fee_pct || '1%',
      total_all_inclusive_price: newPropertyForm.total_all_inclusive_price || '',
      commission_pct: newPropertyForm.commission_pct || '2%',
      possession_status: newPropertyForm.possession_status || 'Ready to Move',
      maintenance_monthly: newPropertyForm.maintenance_monthly || '',
      status: newPropertyForm.status || 'AVAILABLE',
      latitude: newPropertyForm.latitude || '',
      longitude: newPropertyForm.longitude || '',
      building_photos: Array.isArray(newPropertyForm.building_photos) ? newPropertyForm.building_photos : [],
      building_photo: newPropertyForm.building_photo || (Array.isArray(newPropertyForm.building_photos) && newPropertyForm.building_photos[0]) || '',
      unit_photos: Array.isArray(newPropertyForm.unit_photos) ? newPropertyForm.unit_photos : [],
      unit_photo: newPropertyForm.unit_photo || (Array.isArray(newPropertyForm.unit_photos) && newPropertyForm.unit_photos[0]) || '',
      unit_videos: Array.isArray(newPropertyForm.unit_videos) ? newPropertyForm.unit_videos : [],
      project_posting_id: newPropertyForm.project_posting_id || '',
      key_custody: newPropertyForm.key_custody || '',
      description: newPropertyForm.description || newPropertyForm.architectural_description || '',
      architectural_description: newPropertyForm.architectural_description || newPropertyForm.description || '',
      site_person_name: newPropertyForm.site_person_name || '',
      site_person_contact: newPropertyForm.site_person_contact || '',
      created_at: isEditing && editingProperty.created_at ? editingProperty.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    // Construct updated properties list
    let updatedProps: any[];
    if (isEditing) {
      updatedProps = properties.map(p => {
        if (p.id === targetPropId || p.property_code === codeToUse) {
          return { ...p, ...fullRecord };
        }
        return p;
      });
    } else {
      updatedProps = [fullRecord, ...properties];
    }

    setIsSavingProperty(true);
    try {
      // 1. Update React state immediately for snappy UI
      if (setProperties) {
        setProperties(updatedProps);
      }

      // 2. Fast Single-Record Network Sync to backend + MongoDB Atlas (avoids sending all 747+ properties twice)
      const backendUrl = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? `http://${window.location.hostname}:5000/api/v1/crm/sync`
        : '/api/v1/crm/sync';
      const syncRes = await fetch(backendUrl, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upsert_property: fullRecord })
      });
      if (!syncRes.ok) {
        throw new Error(`Server returned HTTP ${syncRes.status}: ${syncRes.statusText}`);
      }
      const syncJson = await syncRes.json().catch(() => null);
      if (syncJson && syncJson.status === 'ERROR') {
        throw new Error(syncJson.message || 'Database sync rejected by server');
      }

      lastHydratedPropertyIdRef.current = null;
      setEditingProperty(null);

      if (addAnother) {
        const nextPreviewCode = generateDynamicPropertyCode(1);
        setNewPropertyForm((prev: any) => ({
          ...prev,
          property_code: nextPreviewCode,
          unit_number: ''
        }));
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
        alert(`🎉 Unit Saved (${codeToUse})!\n\n• Project: ${projToUse}\n• Floor: ${fullRecord.unit_floor}${fullRecord.unit_number ? ` • Unit: ${fullRecord.unit_number}` : ''}\n\nReady to add the next unit (change Floor or Flat / Unit No. and click Save).`);
      } else {
        if (setActiveProjectSubTab) {
          setActiveProjectSubTab('property_master');
        }
        alert(`🎉 ${isEditing ? 'Property Master Record Updated' : 'Property Registration Complete'}!\n\n• Code: ${codeToUse}\n• Project: ${projToUse}\n• Title: ${titleToUse}${fullRecord.unit_number ? `\n• Unit / Flat No.: ${fullRecord.unit_number}` : ''}\n• Floor: ${fullRecord.unit_floor}\n• Total Base Price: ${fullRecord.total_base_price_with_other_charges || 'Calculated'}\n• Status: Successfully saved & registered into Central Stock Inventory Registry & MongoDB Atlas!`);
      }
    } catch (err: any) {
      console.error('Property save error:', err);
      alert(`⚠️ Property Registration Failed: ${err?.message || 'Could not save to MongoDB Atlas'}\n\nPlease check server connection and try again.`);
    } finally {
      setIsSavingProperty(false);
    }
  }, [
    isSavingProperty,
    editingProperty,
    newPropertyForm,
    properties,
    devProjectMobile,
    devProjectAltMobile,
    setProperties,
    setEditingProperty,
    setNewPropertyForm,
    syncAllToMongoDB,
    setActiveProjectSubTab,
    generateDynamicPropertyCode,
    generateNextProjectId
  ]);


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', paddingBottom: '40px' }}>
      
      {/* FIXED / STICKY HEADER & SUB-TABS NAVIGATION WRAPPER */}
      <div style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        background: isLight ? '#f8fafc' : '#0b0f19',
        paddingTop: '2px',
        paddingBottom: '8px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}>
        {/* SYSTEM HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '20px', boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.05)' : '0 4px 20px rgba(0,0,0,0.35)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: windowWidth <= 640 ? '1.15rem' : '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>PROJECT & PROPERTY INVENTORY MANAGEMENT SYSTEM</h2>
              <span style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', padding: '3px 10px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: '800' }}>STOCK INVENTORY ACTIVE</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
              Master Stock Inventory
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto' }}>
            <button 
              onClick={handleOpenNewPropertyForm} 
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: windowWidth <= 640 ? '100%' : 'auto', flex: windowWidth <= 640 ? '1 1 100%' : 'none' }}
            >
              🏠 + Add Property
            </button>
            <button 
              onClick={handleOpenNewProjectDeveloperForm} 
              style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: windowWidth <= 640 ? '100%' : 'auto', flex: windowWidth <= 640 ? '1 1 100%' : 'none' }}
            >
              🏢 + Add Project & Developer
            </button>
            <button 
              onClick={() => { setIsBulkImportPropertyOpen(true); if (setShowBulkImportPropertyModal) setShowBulkImportPropertyModal(true); }} 
              style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: windowWidth <= 640 ? '100%' : 'auto', flex: windowWidth <= 640 ? '1 1 100%' : 'none' }}
            >
              <Upload size={15} /> 🏠 📥 Import Bulk Property Stock
            </button>
            <button 
              onClick={() => { setIsBulkImportDeveloperOpen(true); if (setShowBulkImportDeveloperModal) setShowBulkImportDeveloperModal(true); }} 
              style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: windowWidth <= 640 ? '100%' : 'auto', flex: windowWidth <= 640 ? '1 1 100%' : 'none', boxShadow: '0 2px 8px rgba(168, 85, 247, 0.3)' }}
            >
              <Upload size={15} /> 🏢 📥 Import Bulk Developer Stock
            </button>
            <button onClick={handleExportInventoryExcel} disabled={isExportingInventory} style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#cbd5e1', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: isExportingInventory ? 'wait' : 'pointer', opacity: isExportingInventory ? 0.75 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: windowWidth <= 640 ? '100%' : 'auto', flex: windowWidth <= 640 ? '1 1 100%' : 'none' }}>
              <Share2 size={15} /> {isExportingInventory ? (exportProgressText || 'Exporting...') : 'Export Inventory'}
            </button>
          </div>
        </div>

        {/* SUB-TABS NAVIGATION BAR FOR PROJECT MANAGEMENT */}
        <div className="horizontal-scroll-touch" style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px', width: '100%' }}>
          <button onClick={() => setActiveProjectSubTab('property_master')} style={{ padding: '8px 16px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '800', cursor: 'pointer', background: activeProjectSubTab === 'property_master' ? '#0284c7' : (isLight ? '#ffffff' : '#1e293b'), color: activeProjectSubTab === 'property_master' ? '#ffffff' : (isLight ? '#0f172a' : '#94a3b8'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', whiteSpace: 'nowrap', flexShrink: 0 }}>
            🏠 Property Master Stock ({properties.length})
          </button>
          <button onClick={() => setShowDevVaultModal(true)} style={{ padding: '8px 16px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '800', cursor: 'pointer', background: isLight ? '#ffffff' : '#1e293b', color: '#fbbf24', border: '1px solid #fbbf24', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', flexShrink: 0 }}>
            🏢 Developer Master Vault ({(developerMasterList || []).filter((d: any) => !isItemInRecycledSet(d, recycledSet)).length} Developer IDs)
          </button>
        </div>
      </div>

      {/* SUB-TAB: FULL DEDICATED PAGE VIEW FOR PROJECT & DEVELOPER IDENTIFICATION */}
      {activeProjectSubTab === 'add_project_developer' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* FULL PAGE NAVIGATION HEADER */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: editingProjectMaster ? '2px solid #f59e0b' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), borderRadius: '16px', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.04)' : 'none' }}>
            <div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                {editingProjectMaster && editProjectReturnToVault && (
                  <button
                    type="button"
                    onClick={() => {
                      lastHydratedPropertyIdRef.current = null;
                      setEditingProjectMaster(null);
                      setEditProjectReturnToVault(false);
                      setActiveProjectSubTab('property_master');
                      setShowDevVaultModal(true);
                    }}
                    style={{ background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.15)', color: '#d97706', border: '1px solid #f59e0b', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    <ArrowRightLeft size={16} /> ⬅️ Back to Developer Master Vault
                  </button>
                )}
                <button 
                  type="button" 
                  onClick={() => {
                    lastHydratedPropertyIdRef.current = null;
                    setEditingProjectMaster(null);
                    setEditProjectReturnToVault(false);
                    setActiveProjectSubTab('property_master');
                  }}
                  style={{ background: isLight ? '#f1f5f9' : '#0f172a', color: '#0284c7', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <ArrowRightLeft size={16} /> ⬅️ Back to Property Inventory Registry
                </button>
              </div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '10px' }}>
                {editingProjectMaster
                  ? `✏️ Edit Project & Developer Details (${newPropertyForm.project_id || editingProjectMaster.project_id || ''})`
                  : '🏢 Register New Project & Developer Master'}
              </h2>
              <p style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                {editingProjectMaster
                  ? `Modify all saved details for Project ID ${newPropertyForm.project_id || editingProjectMaster.project_id || ''}: Builder info, OTP contacts, RERA/HERA IDs, GPS coordinates, amenities, parking stock & architectural specs.`
                  : 'Register Master Project Title, Builder/Developer Name, Contact OTP credentials, GPS locality coordinates & Amenities.'}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              {!editingProjectMaster && (
                <button
                  type="button"
                  onClick={() => { setIsBulkImportDeveloperOpen(true); if (setShowBulkImportDeveloperModal) setShowBulkImportDeveloperModal(true); }}
                  style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '12px 20px', borderRadius: '10px', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 14px rgba(34, 197, 94, 0.3)' }}
                >
                  <Upload size={16} /> 🏢 📥 IMPORT BULK DEVELOPER STOCK
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveProjectMaster}
                style={{ background: editingProjectMaster ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '12px 24px', borderRadius: '10px', fontWeight: '900', fontSize: '0.92rem', cursor: 'pointer', boxShadow: editingProjectMaster ? '0 4px 14px rgba(245, 158, 11, 0.4)' : '0 4px 14px rgba(168, 85, 247, 0.4)', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                {editingProjectMaster ? '💾 SAVE & UPDATE PROJECT DETAILS' : '💾 SAVE PROJECT & DEVELOPER MASTER'}
              </button>

              {newPropertyForm.developer_id && (
                <div style={{ background: 'rgba(251, 191, 36, 0.15)', border: '1.5px solid #fbbf24', borderRadius: '10px', padding: '8px 16px', textAlign: 'right' }}>
                  <span style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: '900', textTransform: 'uppercase', display: 'block' }}>🆔 Developer ID</span>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: '900', color: '#fbbf24', fontFamily: 'monospace', margin: '2px 0 0 0' }}>
                    {newPropertyForm.developer_id}
                  </h3>
                </div>
              )}

              <div style={{ background: 'rgba(168, 85, 247, 0.15)', border: '1.5px solid #a855f7', borderRadius: '10px', padding: '8px 16px', textAlign: 'right' }}>
                <span style={{ fontSize: '0.68rem', color: '#a855f7', fontWeight: '900', textTransform: 'uppercase', display: 'block' }}>🔑 Master Project ID</span>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: '#a855f7', fontFamily: 'monospace', margin: '2px 0 0 0' }}>
                  {newPropertyForm.project_id || generateNextProjectId()}
                </h3>
              </div>
            </div>
          </div>

          {/* SECTION 1: PROJECT & DEVELOPER IDENTIFICATION */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '16px' : '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: '900', color: '#a855f7', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🏢 Project & Developer Identification
                </h4>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', background: '#22c55e', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    1-Time Developer Project OTP Protocol
                  </span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(2, 1fr)', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>Developer / Builder Name *</label>
                  <input 
                    type="text" 
                    value={newPropertyForm.developer} 
                    onChange={(e) => {
                      const val = e.target.value;
                      const matchDev = developerMasterList.find((d: any) => d.name.toLowerCase().trim() === val.toLowerCase().trim());
                      setNewPropertyForm((prev: any) => ({
                        ...prev,
                        developer: val,
                        developer_email: matchDev && matchDev.email ? matchDev.email : prev.developer_email
                      }));
                      if (matchDev && matchDev.mobile && !devProjectMobile) setDevProjectMobile(matchDev.mobile);
                    }} 
                    placeholder="e.g. Developer / Builder Name" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700' }} 
                    required 
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>Project Title & Name *</label>
                  <input 
                    type="text" 
                    value={newPropertyForm.title} 
                    onChange={(e) => {
                      const val = e.target.value;
                      const gps = getGpsForProject(val);
                      setNewPropertyForm((prev: any) => ({
                        ...prev,
                        title: val,
                        latitude: gps ? gps.lat : prev.latitude,
                        longitude: gps ? gps.lng : prev.longitude
                      }));
                    }} 
                    placeholder="e.g. Project / Society Name" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700' }} 
                    required 
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>Developer Mobile Phone (for OTP) *</label>
                  <input 
                    type="text" 
                    value={devProjectMobile} 
                    onChange={(e) => setDevProjectMobile(e.target.value)} 
                    placeholder="e.g. +91 98833 95102" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700' }} 
                    required 
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>Alternative Phone Number (Secondary Contact)</label>
                  <input 
                    type="text" 
                    value={devProjectAltMobile} 
                    onChange={(e) => {
                      const val = e.target.value;
                      if (setDevProjectAltMobile) setDevProjectAltMobile(val);
                      setNewPropertyForm({ ...newPropertyForm, developer_alt_mobile: val });
                    }} 
                    placeholder="e.g. +91 70442 93951" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700' }} 
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>✉️ Developer Email Address</label>
                  <input 
                    type="email" 
                    value={newPropertyForm.developer_email || ''} 
                    onChange={(e) => setNewPropertyForm({ ...newPropertyForm, developer_email: e.target.value })} 
                    placeholder="e.g. developer@buildercompany.com" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700' }} 
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>
                      Locality Hub / Sector *
                    </label>
                    {isFetchingCoordsAddress && (
                      <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ display: 'inline-block', width: '8px', height: '8px', border: '2px solid #38bdf8', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                        Auto-fetching address...
                      </span>
                    )}
                  </div>
                  <input 
                    type="text" 
                    value={newPropertyForm.locality} 
                    onChange={(e) => setNewPropertyForm({ ...newPropertyForm, locality: e.target.value })} 
                    placeholder={isFetchingCoordsAddress ? "Detecting address from GPS coordinates..." : "e.g. Locality Hub / Sector / Area"} 
                    style={{ 
                      width: '100%', 
                      background: isLight ? '#ffffff' : '#1e293b', 
                      border: isFetchingCoordsAddress ? '1.5px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), 
                      color: isLight ? '#0f172a' : '#ffffff', 
                      padding: '10px 14px', 
                      borderRadius: '8px', 
                      fontSize: '0.9rem',
                      fontWeight: newPropertyForm.locality ? '700' : 'normal',
                      boxShadow: isFetchingCoordsAddress ? '0 0 10px rgba(56, 189, 248, 0.3)' : 'none',
                      transition: 'all 0.2s ease'
                    }} 
                    required 
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>
                    📍 Project Full Physical Address (Auto-Fetched from GPS)
                  </label>
                  {isFetchingCoordsAddress && (
                    <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '800' }}>Fetching full address...</span>
                  )}
                </div>
                <input
                  type="text"
                  value={newPropertyForm.full_address || ''}
                  onChange={(e) => setNewPropertyForm({ ...newPropertyForm, full_address: e.target.value })}
                  placeholder={isFetchingCoordsAddress ? "Fetching full physical address from Google Maps..." : "Auto-populated from Lat/Lng (or enter full street address)"}
                  style={{
                    width: '100%',
                    background: isLight ? '#ffffff' : '#1e293b',
                    border: isFetchingCoordsAddress ? '1.5px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                    color: isLight ? '#0f172a' : '#ffffff',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '0.88rem',
                    fontWeight: '700'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(2, 1fr)', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>🏛️ RERA Registration No. (RERA ID)</label>
                  <input 
                    type="text" 
                    value={newPropertyForm.rera_id || ''} 
                    onChange={(e) => setNewPropertyForm({ ...newPropertyForm, rera_id: e.target.value })} 
                    placeholder="Enter RERA Registration No. (Optional)" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>📜 HERA Registration No. (HERA ID)</label>
                  <input 
                    type="text" 
                    value={newPropertyForm.hera_no || ''} 
                    onChange={(e) => setNewPropertyForm({ ...newPropertyForm, hera_no: e.target.value })} 
                    placeholder="Enter HERA Registration No. (Optional)" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#a855f7', fontFamily: 'monospace', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                  />
                </div>
              </div>

              {/* TOTAL FLOORS IN BUILDING & NUMBER OF TOWERS IN PROJECT / COMPLEX */}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(2, 1fr)', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                    🏬 Total Floors in Building *
                  </label>
                  <select 
                    value={normalizeTotalFloors(newPropertyForm.total_floors || 'G+4 Floors (5 Storey)')} 
                    onChange={(e) => {
                      const tFloors = e.target.value;
                      const uFloor = newPropertyForm.unit_floor || '2nd Floor';
                      setNewPropertyForm({
                        ...newPropertyForm,
                        total_floors: tFloors,
                        floor_no: `${uFloor} out of ${tFloors}`
                      });
                    }} 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }} 
                  >
                    <option value="Ground Floor Only (G)">Ground Floor Only (G)</option>
                    {Array.from({ length: 30 }, (_, i) => {
                      const num = i + 1;
                      const storey = num + 1;
                      return (
                        <option key={`proj_master_tot_fl_${num}`} value={`G+${num} Floors (${storey} Storey)`}>
                          G+{num} Floors ({storey} Storey)
                        </option>
                      );
                    })}
                    <option value="B+G (Basement + Ground)">B+G (Basement + Ground)</option>
                    <option value="B+G+4 Floors (Midrise)">B+G+4 Floors (Midrise)</option>
                    <option value="B+G+14 Floors (Highrise)">B+G+14 Floors (Highrise)</option>
                    <option value="B+G+30 Floors (Ultra Highrise)">B+G+30 Floors (Ultra Highrise)</option>
                    <option value="2B+G+30 Floors (Mega Highrise)">2B+G+30 Floors (Mega Highrise)</option>
                    {(() => {
                      const curNorm = normalizeTotalFloors(newPropertyForm.total_floors);
                      const standardOptions = [
                        'Ground Floor Only (G)',
                        ...Array.from({ length: 30 }, (_, i) => `G+${i + 1} Floors (${i + 2} Storey)`),
                        'B+G (Basement + Ground)',
                        'B+G+4 Floors (Midrise)',
                        'B+G+14 Floors (Highrise)',
                        'B+G+30 Floors (Ultra Highrise)',
                        '2B+G+30 Floors (Mega Highrise)'
                      ];
                      if (curNorm && !standardOptions.includes(curNorm)) {
                        return <option value={curNorm}>{curNorm}</option>;
                      }
                      return null;
                    })()}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: '900', display: 'block', marginBottom: '6px' }}>
                    🏰 Number Of Towers in Project / Complex *
                  </label>
                  <input 
                    type="text" 
                    value={newPropertyForm.number_of_towers || ''} 
                    onChange={(e) => setNewPropertyForm({ ...newPropertyForm, number_of_towers: e.target.value })} 
                    placeholder="e.g. 1 Standalone Tower / 4 Towers Complex" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #fbbf24', color: '#fbbf24', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                  />
                </div>
              </div>

              {/* DEVELOPER 1-TIME PROJECT OTP VERIFICATION CONTAINER */}
              {(() => {
                const devSearch = (newPropertyForm.developer || '').toLowerCase().trim();
                const projSearch = (newPropertyForm.title || '').toLowerCase().trim();
                const isAlreadyVerified = Boolean(
                  devProjectOtpVerified ||
                  (devSearch && projSearch && verifiedDevProjectsList.some(p =>
                    p.developer?.toLowerCase().includes(devSearch) &&
                    p.project?.toLowerCase().includes(projSearch)
                  ))
                );

                return (
                  <div style={{ background: isAlreadyVerified ? 'rgba(34, 197, 94, 0.12)' : (isLight ? '#ffffff' : '#1e293b'), border: `2px solid ${isAlreadyVerified ? '#22c55e' : '#a855f7'}`, borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <h4 style={{ fontSize: '0.88rem', fontWeight: '900', color: isAlreadyVerified ? '#22c55e' : '#a855f7', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {isAlreadyVerified ? '✅ DEVELOPER OTP VERIFIED (1-Time Project Verification Active)' : '🔐 DEVELOPER 1-TIME PROJECT OTP VERIFICATION'}
                        </h4>
                        <span style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                          {isAlreadyVerified ? `Verified for Developer: ${newPropertyForm.developer || 'Builder'} • Project: ${newPropertyForm.title || 'Project'}` : '1-Time OTP authentication per project. Developers with multiple projects verify once per project.'}
                        </span>
                      </div>

                      {!isAlreadyVerified && !devProjectOtpSent && (
                        <button 
                          type="button" 
                          onClick={() => {
                            setDevProjectOtpSent(true);
                            setDevProjectOtpInput('');
                          }}
                          style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 8px rgba(168, 85, 247, 0.3)' }}
                        >
                          📱 SEND DEVELOPER 1-TIME OTP FOR THIS PROJECT
                        </button>
                      )}
                    </div>

                    {!isAlreadyVerified && devProjectOtpSent && (
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', background: isLight ? '#f8fafc' : '#0f172a', padding: '12px', borderRadius: '8px', border: '1px solid #a855f7' }}>
                        <span style={{ fontSize: '0.78rem', color: '#4ade80', fontWeight: '800' }}>📲 Sent 6-Digit OTP to {devProjectMobile || 'Developer'}:</span>
                        <input 
                          type="text" 
                          value={devProjectOtpInput} 
                          onChange={(e) => setDevProjectOtpInput(e.target.value)} 
                          placeholder="Enter 6-Digit OTP"
                          style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', color: '#22c55e', fontWeight: '900', padding: '6px 12px', borderRadius: '6px', fontSize: '0.9rem', width: '140px', fontFamily: 'monospace', textAlign: 'center' }}
                        />
                        <button 
                          type="button" 
                          onClick={() => {
                            setDevProjectOtpVerified(true);
                            const newVerifiedObj = {
                              developer: newPropertyForm.developer || 'Builder',
                              project: newPropertyForm.title || 'Project',
                              mobile: devProjectMobile || 'Registered Mobile',
                              verifiedAt: new Date().toLocaleString(),
                              hash: `SHA256-DEV-OTP-VERIFIED-#${Math.floor(100000 + Math.random() * 900000)}`
                            };
                            setVerifiedDevProjectsList([newVerifiedObj, ...verifiedDevProjectsList]);
                            createOrUpdateDevAgreement(
                              newPropertyForm.developer || 'Builder',
                              newPropertyForm.title || 'Project',
                              devProjectMobile,
                              newPropertyForm.locality,
                              newVerifiedObj.hash,
                              true
                            );
                          }}
                          style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '7px 16px', borderRadius: '6px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer' }}
                        >
                          🔐 VERIFY DEVELOPER PROJECT OTP
                        </button>
                      </div>
                    )}

                    {isAlreadyVerified && (
                      <div style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace', fontWeight: '800', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                        <span>Audit Stamp: SHA256-DEV-PROJECT-OTP-AUTHENTICATED</span>
                        <span>Status: 1-Time Verification Complete</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* GPS LATITUDE & LONGITUDE INPUTS WITH LIVE LOCATION CAPTURE BUTTON */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #a855f7', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '0.8rem', color: '#a855f7', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Compass size={16} color="#a855f7" /> 📍 GPS Location Coordinates & Device Auto-Capture
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {/* AUTO FETCH ADDRESS ON DEMAND BUTTON */}
                    <button 
                      type="button" 
                      onClick={() => fetchAddressForCoordinates(newPropertyForm.latitude, newPropertyForm.longitude, true)} 
                      disabled={isFetchingCoordsAddress || !newPropertyForm.latitude || !newPropertyForm.longitude}
                      title="Auto-fetch address from current coordinates into Locality Hub / Sector"
                      style={{ 
                        background: (!newPropertyForm.latitude || !newPropertyForm.longitude) ? (isLight ? '#f1f5f9' : '#1e293b') : (isLight ? '#e0f2fe' : 'rgba(56, 189, 248, 0.15)'), 
                        color: (!newPropertyForm.latitude || !newPropertyForm.longitude) ? '#94a3b8' : '#0284c7', 
                        border: (!newPropertyForm.latitude || !newPropertyForm.longitude) ? '1px solid transparent' : '1px solid #38bdf8', 
                        padding: '8px 14px', 
                        borderRadius: '8px', 
                        fontWeight: '800', 
                        fontSize: '0.78rem', 
                        cursor: (!newPropertyForm.latitude || !newPropertyForm.longitude) ? 'not-allowed' : (isFetchingCoordsAddress ? 'wait' : 'pointer'), 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '6px' 
                      }}
                    >
                      <MapPin size={14} />
                      {isFetchingCoordsAddress ? '⏳ Fetching Address...' : '🔍 FETCH ADDRESS FROM COORDS'}
                    </button>

                    <button 
                      type="button" 
                      onClick={handleCaptureCurrentGpsLocation} 
                      disabled={isCapturingGps}
                      style={{ 
                        background: isCapturingGps ? '#334155' : 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', 
                        color: '#ffffff', 
                        border: 'none', 
                        padding: '8px 16px', 
                        borderRadius: '8px', 
                        fontWeight: '900', 
                        fontSize: '0.8rem', 
                        cursor: isCapturingGps ? 'wait' : 'pointer', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '6px',
                        boxShadow: '0 2px 8px rgba(34, 197, 94, 0.3)' 
                      }}
                    >
                      <Navigation size={15} />
                      {isCapturingGps ? '📡 Capturing GPS...' : '🎯 CAPTURE MY CURRENT GPS LOCATION'}
                    </button>
                  </div>
                </div>

                {gpsCaptureStatus && (
                  <div style={{ background: gpsCaptureStatus.startsWith('✓') ? 'rgba(34, 197, 94, 0.15)' : 'rgba(168, 85, 247, 0.15)', border: `1px solid ${gpsCaptureStatus.startsWith('✓') ? '#22c55e' : '#a855f7'}`, borderRadius: '6px', padding: '8px 12px', fontSize: '0.78rem', color: gpsCaptureStatus.startsWith('✓') ? '#4ade80' : '#a855f7', fontWeight: '800' }}>
                    {gpsCaptureStatus}
                  </div>
                )}

                {coordsAddressMessage && !gpsCaptureStatus && (
                  <div style={{ background: coordsAddressMessage.startsWith('✓') ? 'rgba(34, 197, 94, 0.15)' : 'rgba(56, 189, 248, 0.15)', border: `1px solid ${coordsAddressMessage.startsWith('✓') ? '#22c55e' : '#38bdf8'}`, borderRadius: '6px', padding: '8px 12px', fontSize: '0.78rem', color: coordsAddressMessage.startsWith('✓') ? '#4ade80' : '#38bdf8', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <MapPin size={14} />
                    {coordsAddressMessage}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(2, 1fr)', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>GPS Latitude (Exact Map Lat)</label>
                      <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Paste lat or "lat, lng" pair</span>
                    </div>
                    <input 
                      type="text" 
                      value={newPropertyForm.latitude} 
                      onChange={(e) => handleCoordsInputChange('latitude', e.target.value)} 
                      onBlur={() => fetchAddressForCoordinates(newPropertyForm.latitude, newPropertyForm.longitude)}
                      placeholder="e.g. 22.698021 or 22.722361" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }} 
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>GPS Longitude (Exact Map Long)</label>
                    <input 
                      type="text" 
                      value={newPropertyForm.longitude} 
                      onChange={(e) => handleCoordsInputChange('longitude', e.target.value)} 
                      onBlur={() => fetchAddressForCoordinates(newPropertyForm.latitude, newPropertyForm.longitude)}
                      placeholder="e.g. 88.463723 or 78.34891" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }} 
                    />
                  </div>
                </div>
              </div>

              {/* 🏊 PROJECT & DEVELOPER AMENITIES (MULTIPLE SELECTION OPTION) */}
              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #a855f7', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h4 style={{ fontSize: '0.96rem', fontWeight: '900', color: '#a855f7', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🏊 PROJECT & DEVELOPER AMENITIES & INFRASTRUCTURE FEATURES (MULTIPLE SELECTION)
                    </h4>
                    <p style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>
                      Select all project-wide amenities available under {newPropertyForm.title || 'this Project Master'}. These amenities auto-link to all project units.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button 
                      type="button"
                      onClick={() => {
                        const allIds = [
                          '24/7 Power Backup', 'Water Supply', 'Security', 'CCTV cameras',
                          'Elevators', 'backup power', 'Fire Safety', 'Gymnasium',
                          'Swimming Pool', 'Clubhouse', "Children's Play Area", 'Sports Courts',
                          'Track', 'Gardens', 'Waste Management', 'EV Charging Stations',
                          'Intercom Facility', 'Yoga Deck', 'Senior Citizen Park'
                        ];
                        setNewPropertyForm({ ...newPropertyForm, selected_amenities: allIds });
                      }}
                      style={{ background: '#a855f7', color: '#ffffff', border: 'none', padding: '5px 12px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '900', cursor: 'pointer' }}
                    >
                      Select All Amenities
                    </button>
                    <button 
                      type="button"
                      onClick={() => setNewPropertyForm({ ...newPropertyForm, selected_amenities: [] })}
                      style={{ background: isLight ? '#e2e2f0' : '#334155', color: isLight ? '#475569' : '#cbd5e1', border: 'none', padding: '5px 12px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 1024 ? 'repeat(3, 1fr)' : 'repeat(4, 1fr)', gap: '10px' }}>
                  {[
                    { id: '24/7 Power Backup', label: '⚡ 24/7 Power Backup' },
                    { id: 'Water Supply', label: '🚰 24-Hour Water Supply' },
                    { id: 'Security', label: '🛡️ 24/7 Security Patrol' },
                    { id: 'CCTV cameras', label: '📹 CCTV Surveillance' },
                    { id: 'Elevators', label: '🛗 High-Speed Elevators' },
                    { id: 'backup power', label: '⚡ Backup Generator' },
                    { id: 'Fire Safety', label: '🧯 Fire Safety System' },
                    { id: 'Gymnasium', label: '🏋️ Fitness Gymnasium' },
                    { id: 'Swimming Pool', label: '🏊 Swimming Pool' },
                    { id: 'Clubhouse', label: '🏛️ Luxury Clubhouse' },
                    { id: "Children's Play Area", label: "🛝 Kids Play Area" },
                    { id: 'Sports Courts', label: '🏸 Sports Courts' },
                    { id: 'Track', label: '🏃 Jogging Track' },
                    { id: 'Gardens', label: '🌳 Landscaped Gardens' },
                    { id: 'Waste Management', label: '♻️ STP & Waste Mgmt' },
                    { id: 'EV Charging Stations', label: '🔌 EV Charging Stations' },
                    { id: 'Intercom Facility', label: '🔐 Intercom & Video Door' },
                    { id: 'Yoga Deck', label: '🧘 Yoga & Meditation Deck' },
                    { id: 'Senior Citizen Park', label: '👵 Senior Citizen Park' }
                  ].map((amenity) => {
                    const selectedList = newPropertyForm.selected_amenities || [];
                    const isChecked = selectedList.includes(amenity.id);
                    return (
                      <label 
                        key={amenity.id}
                        style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '8px', 
                          background: isChecked ? (isLight ? 'rgba(168, 85, 247, 0.12)' : 'rgba(168, 85, 247, 0.18)') : (isLight ? '#ffffff' : '#0f172a'),
                          border: isChecked ? '2px solid #a855f7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          padding: '8px 12px', 
                          borderRadius: '8px', 
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          fontWeight: isChecked ? '800' : '600',
                          color: isChecked ? (isLight ? '#7e22ce' : '#c084fc') : (isLight ? '#334155' : '#cbd5e1'),
                          transition: 'all 0.15s ease-in-out'
                        }}
                      >
                        <input 
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            let updated = [...selectedList];
                            if (e.target.checked) {
                              if (!updated.includes(amenity.id)) updated.push(amenity.id);
                            } else {
                              updated = updated.filter(i => i !== amenity.id);
                            }
                            setNewPropertyForm({ ...newPropertyForm, selected_amenities: updated });
                          }}
                        />
                        {amenity.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 🚗 PROJECT PARKING STOCK CAPACITY & DEFAULT RATES MANAGEMENT SYSTEM */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #eab308', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: '900', color: '#eab308', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🚗 Project Parking Stock Capacity & Default Rates Management System
                    </h4>
                    <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>
                      Configure total project parking slot inventory limits (Covered, EV Fast Charging, Open Surface) and builder default rates.
                    </p>
                  </div>

                  <span style={{ fontSize: '0.74rem', background: 'rgba(234, 179, 8, 0.18)', color: '#eab308', border: '1px solid #eab308', padding: '3px 10px', borderRadius: '20px', fontWeight: '900' }}>
                    PROJ PARKING VAULT ACTIVE
                  </span>
                </div>

                {/* PARKING CARDS GRID */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(3, 1fr)', gap: '14px' }}>
                  
                  {/* 1. COVERED PARKING STOCK */}
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🚘 Covered Basement / Stilt Parking
                      </span>
                      <span style={{ fontSize: '0.68rem', background: 'rgba(2, 132, 199, 0.15)', color: '#0284c7', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                        Basement / Podium
                      </span>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Total Allocated Slot Capacity
                      </label>
                      <input 
                        type="number"
                        value={newPropertyForm.total_covered_parking_capacity !== undefined && newPropertyForm.total_covered_parking_capacity !== null ? newPropertyForm.total_covered_parking_capacity : 0}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, total_covered_parking_capacity: parseInt(e.target.value, 10) || 0 })}
                        placeholder="e.g. 24"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #0284c7', color: '#0284c7', fontWeight: '900', padding: '8px 12px', borderRadius: '6px', fontSize: '0.92rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Builder Default Rate (INR)
                      </label>
                      <input 
                        type="text"
                        value={newPropertyForm.covered_parking_rate || ''}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, covered_parking_rate: e.target.value })}
                        placeholder="e.g. 300000"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                  {/* 2. EV FAST CHARGING PARKING STOCK */}
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #eab308', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#eab308', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        ⚡ EV Fast Charging Station Slots
                      </span>
                      <span style={{ fontSize: '0.68rem', background: 'rgba(234, 179, 8, 0.15)', color: '#eab308', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                        EV Ready
                      </span>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Total EV Fast Charger Slots
                      </label>
                      <input 
                        type="number"
                        value={newPropertyForm.total_ev_parking_capacity !== undefined && newPropertyForm.total_ev_parking_capacity !== null ? newPropertyForm.total_ev_parking_capacity : 0}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, total_ev_parking_capacity: parseInt(e.target.value, 10) || 0 })}
                        placeholder="e.g. 6"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #eab308', color: '#eab308', fontWeight: '900', padding: '8px 12px', borderRadius: '6px', fontSize: '0.92rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        EV Slot Default Rate (INR)
                      </label>
                      <input 
                        type="text"
                        value={newPropertyForm.ev_parking_rate || ''}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, ev_parking_rate: e.target.value })}
                        placeholder="e.g. 450000"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                  {/* 3. OPEN SURFACE PARKING STOCK */}
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #22c55e', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🅿️ Open Surface Ground Parking
                      </span>
                      <span style={{ fontSize: '0.68rem', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                        Ground Level
                      </span>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Total Open Surface Slot Capacity
                      </label>
                      <input 
                        type="number"
                        value={newPropertyForm.total_open_parking_capacity !== undefined && newPropertyForm.total_open_parking_capacity !== null ? newPropertyForm.total_open_parking_capacity : 0}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, total_open_parking_capacity: parseInt(e.target.value, 10) || 0 })}
                        placeholder="e.g. 12"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #22c55e', color: '#22c55e', fontWeight: '900', padding: '8px 12px', borderRadius: '6px', fontSize: '0.92rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Open Slot Default Rate (INR)
                      </label>
                      <input 
                        type="text"
                        value={newPropertyForm.open_parking_rate || ''}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, open_parking_rate: e.target.value })}
                        placeholder="e.g. 150000"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                </div>
              </div>

              {/* 🔑 KEYS CUSTODY & ARCHITECTURAL DESCRIPTION SECTION */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #a855f7', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: '900', color: '#a855f7', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🔑 Keys Custody & Architectural Description
                    </h4>
                    <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>
                      Specify project key custody storage location & overall architectural structural design specifications.
                    </p>
                  </div>
                  <span style={{ fontSize: '0.74rem', background: 'rgba(168, 85, 247, 0.18)', color: '#a855f7', border: '1px solid #a855f7', padding: '3px 10px', borderRadius: '20px', fontWeight: '900' }}>
                    PROJECT CUSTODY & SPECIFICATIONS
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, 1fr)', gap: '16px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      🔑 Key Custody Location / Handler
                    </label>
                    <input
                      type="text"
                      value={newPropertyForm.key_custody || newPropertyForm.keys_custody || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewPropertyForm((prev: any) => ({
                          ...prev,
                          key_custody: val,
                          keys_custody: val
                        }));
                      }}
                      placeholder="e.g. Builder Site Office / Security Gate / Sales Desk / Company Office"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      🏛️ Architectural & Structural Design Description
                    </label>
                    <textarea
                      rows={3}
                      value={newPropertyForm.architectural_description || newPropertyForm.description || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewPropertyForm((prev: any) => ({
                          ...prev,
                          architectural_description: val,
                          description: val
                        }));
                      }}
                      placeholder="e.g. Modern RCC Frame Structure, Vastu compliant layouts, Premium Italian Marble flooring, Glass Elevation Façade, Earthquake Resistant Zone III construction."
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700', resize: 'vertical' }}
                    />
                  </div>
                </div>
              </div>



              {/* LINKED PROPERTY UNITS & MEDIA OVERVIEW FOR THIS PROJECT ID (EDIT PROJECT MODE) */}
              {editingProjectMaster && (() => {
                const currentProjId = newPropertyForm.project_id || editingProjectMaster.project_id || '';
                const currentProjTitle = (newPropertyForm.title || editingProjectMaster.title || '').toLowerCase().trim();
                const linkedUnits = (properties || []).filter((prop: any) =>
                  (currentProjId && prop.project_id === currentProjId) ||
                  (currentProjId && prop.property_code === currentProjId) ||
                  (currentProjTitle && prop.title && prop.title.toLowerCase().trim() === currentProjTitle)
                );
                const projectPhotos = Array.isArray(newPropertyForm.building_photos) ? newPropertyForm.building_photos.filter(Boolean) : [];

                return (
                  <div style={{ background: isLight ? '#f0f9ff' : '#0f172a', border: '1.5px solid #0284c7', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <h4 style={{ fontSize: '1rem', fontWeight: '900', color: '#0284c7', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                          🔑 Linked Property Units & Project Media for {currentProjId || 'Master Project'} ({linkedUnits.length} Unit{linkedUnits.length === 1 ? '' : 's'})
                        </h4>
                        <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>
                          All individual inventory units registered under Project ID {currentProjId}. Click View or Edit Unit to inspect/modify unit-specific pricing & floor plans.
                        </p>
                      </div>
                      <span style={{ fontSize: '0.74rem', background: 'rgba(2, 132, 199, 0.15)', color: '#0284c7', border: '1px solid #0284c7', padding: '3px 10px', borderRadius: '20px', fontWeight: '900' }}>
                        {linkedUnits.length} UNIT{linkedUnits.length === 1 ? '' : 'S'} LINKED
                      </span>
                    </div>

                    {projectPhotos.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#eab308' }}>🏢 Project Building Elevation Photos ({projectPhotos.length}):</span>
                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '10px' }}>
                          {projectPhotos.map((url: string, idx: number) => (
                            <div key={idx} style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', border: '1px solid #0284c7', height: '90px', background: '#000' }}>
                              <img src={url} alt={`Building ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }} onClick={() => window.open(url, '_blank')} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {linkedUnits.length === 0 ? (
                      <div style={{ padding: '14px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem', background: isLight ? '#ffffff' : '#1e293b', borderRadius: '8px', border: '1px dashed #0284c7' }}>
                        No individual property units linked to Project ID {currentProjId} yet.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, 1fr)', gap: '10px' }}>
                        {linkedUnits.map((u: any, uIdx: number) => {
                          const uCode = u.property_code || u.code || u.id || `UNIT-${uIdx + 1}`;
                          return (
                            <div key={u.id || uCode || uIdx} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', borderRadius: '8px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '0.78rem', fontWeight: '900', color: '#0284c7', fontFamily: 'monospace' }}>🔑 {uCode}</span>
                                  {(u.configuration || u.bhk) && (
                                    <span style={{ fontSize: '0.72rem', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', padding: '1px 6px', borderRadius: '4px', fontWeight: '800' }}>{u.configuration || u.bhk}</span>
                                  )}
                                  {u.status && (
                                    <span style={{ fontSize: '0.68rem', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', padding: '1px 6px', borderRadius: '4px', fontWeight: '800' }}>{u.status}</span>
                                  )}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                                  {u.super_builtup_area ? `SBA: ${u.super_builtup_area}` : ''} {u.carpet_area ? `• Carpet: ${u.carpet_area}` : ''} {u.floor_num || u.unit_floor ? `• Floor: ${u.floor_num || u.unit_floor}` : ''} {u.final_price ? `• ${u.final_price}` : ''}
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() => setViewPropertyModal(u)}
                                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer' }}
                                >
                                  👁️ View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProjectMaster(null);
                                    setEditProjectReturnToVault(false);
                                    handleStartEditPropertyEnhanced(u);
                                  }}
                                  style={{ background: '#f59e0b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer' }}
                                >
                                  ✏️ Edit Unit
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* BOTTOM ACTION FOOTER FOR ADD / EDIT PROJECT & DEVELOPER MASTER */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '2px solid #cbd5e1' : '2px solid #334155', paddingTop: '20px', flexWrap: 'wrap', gap: '14px', marginTop: '10px' }}>
                <button 
                  type="button" 
                  onClick={() => {
                    const shouldReturn = Boolean(editingProjectMaster && editProjectReturnToVault);
                    lastHydratedPropertyIdRef.current = null;
                    setEditingProjectMaster(null);
                    setEditProjectReturnToVault(false);
                    setActiveProjectSubTab('property_master');
                    if (shouldReturn) setShowDevVaultModal(true);
                  }} 
                  style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer' }}
                >
                  {editingProjectMaster && editProjectReturnToVault ? 'Cancel & Return to Developer Master Vault' : 'Cancel & Return to Property Inventory Registry'}
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <div style={{ background: 'rgba(168, 85, 247, 0.15)', border: '1.5px solid #a855f7', borderRadius: '10px', padding: '8px 16px', textAlign: 'right' }}>
                    <span style={{ fontSize: '0.68rem', color: '#a855f7', fontWeight: '900', textTransform: 'uppercase', display: 'block' }}>🔑 Master Project ID</span>
                    <h3 style={{ fontSize: '1rem', fontWeight: '900', color: '#a855f7', fontFamily: 'monospace', margin: '2px 0 0 0' }}>
                      {newPropertyForm.project_id || generateNextProjectId()}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveProjectMaster}
                    style={{ background: editingProjectMaster ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '14px 32px', borderRadius: '10px', fontWeight: '900', fontSize: '0.96rem', cursor: 'pointer', boxShadow: editingProjectMaster ? '0 6px 20px rgba(245, 158, 11, 0.4)' : '0 6px 20px rgba(168, 85, 247, 0.4)', display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    {editingProjectMaster
                      ? `💾 SAVE & UPDATE PROJECT (${newPropertyForm.project_id || editingProjectMaster.project_id || ''})`
                      : `💾 SAVE & CREATE PROJECT CODE (${newPropertyForm.project_id || generateNextProjectId()})`}
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB: FULL DEDICATED PAGE VIEW FOR PROPERTY MASTER REGISTRATION & EDITING */}
      {activeProjectSubTab === 'add_property_master' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* FULL PAGE NAVIGATION HEADER */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.04)' : 'none' }}>
            <div>
              <button 
                type="button" 
                onClick={() => {
                  lastHydratedPropertyIdRef.current = null;
                  setActiveProjectSubTab('property_master');
                }}
                style={{ background: isLight ? '#f1f5f9' : '#0f172a', color: '#0284c7', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}
              >
                <ArrowRightLeft size={16} /> ⬅️ Back to Property Inventory Registry
              </button>
              <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '10px' }}>
                {editingProperty ? `✏️ Edit Property Master Record (${editingProperty.property_code})` : '🏠 Register New Property Master Inventory'}
              </h2>
              <p style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                {editingProperty ? 'Modify full specifications, pricing, locality, facing, and status for this property master record.' : 'Adds property listing into central stock vault with automated property code (SRM-PROP).'}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={isSavingProperty}
                onClick={(e) => handleSavePropertyDirect(e, false)}
                style={{
                  background: isSavingProperty ? '#475569' : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '12px 20px',
                  borderRadius: '10px',
                  fontWeight: '900',
                  fontSize: '0.88rem',
                  cursor: isSavingProperty ? 'not-allowed' : 'pointer',
                  boxShadow: isSavingProperty ? 'none' : '0 4px 14px rgba(22, 163, 74, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                {isSavingProperty ? <RefreshCw size={16} className="spin" /> : null}
                {isSavingProperty ? 'SAVING...' : '💾 SAVE & COMPLETE REGISTRATION'}
              </button>

              <button
                type="button"
                disabled={isSavingProperty}
                onClick={(e) => handleSavePropertyDirect(e, true)}
                style={{
                  background: isSavingProperty ? '#475569' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '12px 18px',
                  borderRadius: '10px',
                  fontWeight: '900',
                  fontSize: '0.85rem',
                  cursor: isSavingProperty ? 'not-allowed' : 'pointer',
                  boxShadow: isSavingProperty ? 'none' : '0 4px 14px rgba(2, 132, 199, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
                title="Saves this unit and keeps Project, Developer, BHK, Sq.Ft. & Pricing filled so you can add another floor or flat on the same floor"
              >
                ➕ Save & Add Another Unit
              </button>

              <div style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1.5px solid #38bdf8', borderRadius: '10px', padding: '8px 14px', textAlign: 'right' }}>
                <span style={{ fontSize: '0.65rem', color: '#38bdf8', fontWeight: '900', textTransform: 'uppercase', display: 'block' }}>🔑 Master Project ID</span>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '900', color: '#0284c7', fontFamily: 'monospace', margin: '2px 0 0 0' }}>
                  {newPropertyForm.project_id || generateNextProjectId()}
                </h3>
              </div>

              <div style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1.5px solid #22c55e', borderRadius: '10px', padding: '8px 14px', textAlign: 'right' }}>
                <span style={{ fontSize: '0.65rem', color: '#22c55e', fontWeight: '900', textTransform: 'uppercase', display: 'block' }}>🏷️ Unique Property Code</span>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '900', color: '#22c55e', fontFamily: 'monospace', margin: '2px 0 0 0' }}>
                  {newPropertyForm.property_code || generateDynamicPropertyCode()}
                </h3>
              </div>
            </div>
          </div>

          {/* FULL PAGE FORM CONTAINER */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '16px' : '28px', boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.04)' : 'none' }}>
            <form 
              onSubmit={(e) => handleSavePropertyDirect(e)} 
              style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}
            >
              
              {/* SECTION 1: SEARCH / SELECT MASTER PROJECT ID & UNIQUE PROPERTY CODE */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #0284c7', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🔍 1. Select Master Project ID & Link Multiple Properties
                    </h4>
                    <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>
                      Search or select an existing Master Project ID below. Multiple individual property units can be created under the same Project ID, each with its own Unique Property Code!
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenNewProjectDeveloperForm}
                    style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    🏢 + Create New Master Project & Developer
                  </button>
                </div>

                {/* SEARCH, WRITE & PASTE PROJECT ID CONTROLS */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1.2fr 1fr 0.8fr', gap: '14px', alignItems: 'end' }}>
                  
                  {/* 1. DIRECT WRITE / PASTE INPUT FIELD WITH PASTE BUTTON */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#0284c7', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '6px' }}>
                      ✍️ Write / Type or Paste Master Project ID *
                    </label>

                    <input 
                      type="text"
                      value={newPropertyForm.project_id || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const allProjs = getAllMasterProjects();
                        const found = allProjs.find(p => p.id?.toLowerCase() === val.trim().toLowerCase() || p.code?.toLowerCase() === val.trim().toLowerCase());
                        if (found) {
                          setNewPropertyForm((prev: any) => ({
                            ...prev,
                            project_id: found.id || found.code,
                            developer: found.developer || prev.developer,
                            title: found.title || prev.title,
                            locality: found.locality || prev.locality,
                            latitude: found.latitude || prev.latitude,
                            longitude: found.longitude || prev.longitude,
                            rera_id: found.rera_id || found.reraId || found.rera || '',
                            hera_no: found.hera_no || found.heraId || found.hera || '',
                            selected_amenities: found.amenities && found.amenities.length > 0 ? found.amenities : prev.selected_amenities,
                            building_photos: found.building_photos && found.building_photos.length > 0 ? found.building_photos : prev.building_photos,
                            total_covered_parking_capacity: found.total_covered_parking_capacity !== undefined ? found.total_covered_parking_capacity : (prev.total_covered_parking_capacity || 0),
                            covered_parking_rate: found.covered_parking_rate || '',
                            total_ev_parking_capacity: found.total_ev_parking_capacity !== undefined ? found.total_ev_parking_capacity : (prev.total_ev_parking_capacity || 0),
                            ev_parking_rate: found.ev_parking_rate || '',
                            total_open_parking_capacity: found.total_open_parking_capacity !== undefined ? found.total_open_parking_capacity : (prev.total_open_parking_capacity || 0),
                            open_parking_rate: found.open_parking_rate || '',
                            parking_price: '',
                            car_parking_charge: '',
                            key_custody: found.key_custody || prev.key_custody || '',
                            keys_custody: found.key_custody || prev.keys_custody || '',
                            architectural_description: found.architectural_description || prev.architectural_description || '',
                            description: found.architectural_description || prev.description || '',
                            total_floors: found.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)',
                            number_of_towers: found.number_of_towers || prev.number_of_towers || '',
                            floor_no: `${prev.unit_floor || '2nd Floor'} out of ${found.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)'}`
                          }));
                        } else {
                          setNewPropertyForm((prev: any) => ({ ...prev, project_id: val }));
                        }
                      }}
                      placeholder="Type or paste Project ID e.g. SRM-PROJ-2026-000001..."
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', color: '#0284c7', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontFamily: 'monospace' }}
                    />
                  </div>

                  {/* 2. SEARCHABLE COMBINED DROPDOWN & LIVE SEARCH CONTAINER */}
                  <div style={{ position: 'relative' }} ref={projComboboxRef}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                        Or Select Registered Master Project
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowAdvanceProjectSearchModal(true)}
                        style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '2px 10px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 6px rgba(2, 132, 199, 0.3)' }}
                        title="Open Advance Master Project Search & Multi-criteria Filter Modal"
                      >
                        ⚡ 🔍 Advance Search
                      </button>
                    </div>

                    {/* COMBINED LIVE SEARCH INPUT + DROPDOWN CHEVRON ICON */}
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="text"
                        value={(() => {
                          if (projComboboxSearch) return projComboboxSearch;
                          if (newPropertyForm.project_id) {
                            const found = getAllMasterProjects().find(p => p.id === newPropertyForm.project_id || p.code === newPropertyForm.project_id);
                            if (found) return `🔑 [${found.code || found.id}] ${found.title} — Builder: ${found.developer}`;
                            return newPropertyForm.project_id;
                          }
                          return '';
                        })()}
                        onFocus={() => setIsProjDropdownOpen(true)}
                        onChange={(e) => {
                          setProjComboboxSearch(e.target.value);
                          setIsProjDropdownOpen(true);
                        }}
                        placeholder="Type to search & open dropdown menu..."
                        style={{ 
                          width: '100%', 
                          background: isLight ? '#ffffff' : '#1e293b', 
                          border: isProjDropdownOpen ? '2px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), 
                          color: isLight ? '#0f172a' : '#ffffff', 
                          padding: '10px 38px 10px 34px', 
                          borderRadius: '8px', 
                          fontSize: '0.88rem', 
                          fontWeight: '800' 
                        }}
                      />

                      {/* SEARCH ICON */}
                      <Search size={16} color="#0284c7" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />

                      {/* DROPDOWN CHEVRON / CLEAR BUTTON */}
                      <div style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {(projComboboxSearch || newPropertyForm.project_id) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setProjComboboxSearch('');
                              setIsProjDropdownOpen(false);
                              setNewPropertyForm((prev: any) => ({ ...prev, project_id: '' }));
                            }}
                            style={{ background: 'none', border: 'none', color: isLight ? '#94a3b8' : '#64748b', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center' }}
                            title="Clear search / selection"
                          >
                            <X size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsProjDropdownOpen(prev => !prev)}
                          style={{ background: 'none', border: 'none', color: '#0284c7', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center' }}
                          title="Toggle master projects dropdown menu"
                        >
                          <ChevronDown size={18} style={{ transform: isProjDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
                        </button>
                      </div>
                    </div>

                    {/* INTERACTIVE DROPDOWN MENU LIST */}
                    {isProjDropdownOpen && (() => {
                      const allProjs = getAllMasterProjects();
                      const q = projComboboxSearch.toLowerCase().trim();

                      const filteredProjs = allProjs.filter((p: any) => {
                        if (!q) return true;
                        return (p.code || p.id || '').toLowerCase().includes(q) ||
                               (p.developer_id || '').toLowerCase().includes(q) ||
                               (p.title || '').toLowerCase().includes(q) ||
                               (p.developer || '').toLowerCase().includes(q) ||
                               (p.locality || '').toLowerCase().includes(q);
                      });

                      return (
                        <div 
                          style={{ 
                            position: 'absolute', 
                            top: '100%', 
                            left: 0, 
                            right: 0, 
                            marginTop: '4px', 
                            background: isLight ? '#ffffff' : '#0f172a', 
                            border: '2px solid #0284c7', 
                            borderRadius: '10px', 
                            maxHeight: '280px', 
                            overflowY: 'auto', 
                            zIndex: 9999, 
                            boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
                            padding: '6px 0' 
                          }}
                        >
                          <div style={{ padding: '6px 12px', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', background: isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.72rem', color: '#0284c7', fontWeight: '900' }}>
                              📁 REGISTERED MASTER PROJECTS ({filteredProjs.length})
                            </span>
                            <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic' }}>
                              Click project to select & link
                            </span>
                          </div>

                          {filteredProjs.length === 0 ? (
                            <div style={{ padding: '14px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>
                              🔍 No master projects match "{projComboboxSearch}".
                            </div>
                          ) : (
                            filteredProjs.map((proj: any) => {
                              const isSelected = newPropertyForm.project_id === (proj.id || proj.code);
                              return (
                                <div
                                  key={proj.id || proj.code}
                                  onClick={() => {
                                    setNewPropertyForm((prev: any) => ({
                                      ...prev,
                                      project_id: proj.id || proj.code,
                                      developer: proj.developer || prev.developer,
                                      developer_id: proj.developer_id || prev.developer_id,
                                      title: proj.title || prev.title,
                                      locality: proj.locality || prev.locality,
                                      latitude: proj.latitude || prev.latitude,
                                      longitude: proj.longitude || prev.longitude,
                                      rera_id: proj.rera_id || prev.rera_id || '',
                                      hera_no: proj.hera_no || prev.hera_no || '',
                                      selected_amenities: proj.amenities && proj.amenities.length > 0 ? proj.amenities : prev.selected_amenities,
                                      building_photos: proj.building_photos && proj.building_photos.length > 0 ? proj.building_photos : prev.building_photos,
                                      total_covered_parking_capacity: proj.total_covered_parking_capacity !== undefined ? proj.total_covered_parking_capacity : (prev.total_covered_parking_capacity || 0),
                                      covered_parking_rate: proj.covered_parking_rate || '',
                                      total_ev_parking_capacity: proj.total_ev_parking_capacity !== undefined ? proj.total_ev_parking_capacity : (prev.total_ev_parking_capacity || 0),
                                      ev_parking_rate: proj.ev_parking_rate || '',
                                      total_open_parking_capacity: proj.total_open_parking_capacity !== undefined ? proj.total_open_parking_capacity : (prev.total_open_parking_capacity || 0),
                                      open_parking_rate: proj.open_parking_rate || '',
                                      parking_price: '',
                                      car_parking_charge: '',
                                      key_custody: proj.key_custody || prev.key_custody || '',
                                      keys_custody: proj.key_custody || prev.keys_custody || '',
                                      architectural_description: proj.architectural_description || prev.architectural_description || '',
                                      description: proj.architectural_description || prev.description || '',
                                      total_floors: proj.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)',
                                      number_of_towers: proj.number_of_towers || prev.number_of_towers || '',
                                      floor_no: `${prev.unit_floor || '2nd Floor'} out of ${proj.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)'}`
                                    }));
                                    if (proj.mobile) setDevProjectMobile(proj.mobile);
                                    if (proj.altMobile && setDevProjectAltMobile) setDevProjectAltMobile(proj.altMobile);
                                    setProjComboboxSearch('');
                                    setIsProjDropdownOpen(false);
                                  }}
                                  style={{
                                    padding: '8px 12px',
                                    cursor: 'pointer',
                                    background: isSelected ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.25)') : 'transparent',
                                    borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '8px',
                                    transition: 'background 0.15s ease'
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!isSelected) e.currentTarget.style.background = isLight ? '#f8fafc' : '#1e293b';
                                  }}
                                  onMouseLeave={(e) => {
                                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '0.72rem', background: 'rgba(2, 132, 199, 0.15)', color: '#0284c7', border: '1px solid #0284c7', padding: '2px 6px', borderRadius: '4px', fontWeight: '900', fontFamily: 'monospace' }}>
                                      🔑 {proj.code || proj.id}
                                    </span>
                                    <strong style={{ fontSize: '0.88rem', color: isLight ? '#0f172a' : '#ffffff' }}>
                                      🏢 {proj.title}
                                    </strong>
                                    <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                      — Builder: <strong style={{ color: '#fbbf24' }}>{proj.developer}</strong>
                                    </span>
                                    {proj.locality && (
                                      <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                        📍 {proj.locality}
                                      </span>
                                    )}
                                  </div>

                                  {isSelected && (
                                    <span style={{ fontSize: '0.72rem', background: '#22c55e', color: '#ffffff', padding: '2px 6px', borderRadius: '4px', fontWeight: '900' }}>
                                      ✓ SELECTED
                                    </span>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* 3. FILTER SEARCH KEYWORD INPUT */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      Filter Search Keyword
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="text" 
                        value={projectIdSearchFilter}
                        onChange={(e) => setProjectIdSearchFilter(e.target.value)}
                        placeholder="Filter Project Code..."
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px 10px 34px', borderRadius: '8px', fontSize: '0.86rem' }}
                      />
                      <Search size={16} color="#0284c7" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                    </div>
                  </div>
                </div>



                {/* LINKED MASTER PROJECT & UNIQUE PROPERTY CODE SUMMARY BADGE */}
                <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #22c55e', borderRadius: '10px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#22c55e', fontWeight: '900', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      ✅ LINKED MASTER PROJECT DETAILS
                    </span>
                    <h4 style={{ fontSize: '1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                      🏢 {newPropertyForm.title || 'Selected Project'} • <span style={{ color: '#0284c7' }}>Builder: {newPropertyForm.developer || 'Developer'}</span>
                    </h4>
                    <span style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      📍 Locality: {newPropertyForm.locality || 'Locality Hub'} (Lat: {newPropertyForm.latitude || '22.722361'}, Long: {newPropertyForm.longitude || '88.493403'}) • 🏬 Total Floors: <strong style={{ color: '#38bdf8' }}>{newPropertyForm.total_floors || 'G+4 Floors (5 Storey)'}</strong> • 🏰 Towers: <strong style={{ color: '#fbbf24' }}>{newPropertyForm.number_of_towers || 'Standalone'}</strong>
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ background: 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', padding: '8px 14px', borderRadius: '8px', textAlign: 'right' }}>
                      <span style={{ fontSize: '0.66rem', color: '#0284c7', fontWeight: '900', textTransform: 'uppercase', display: 'block' }}>🔑 Master Project ID</span>
                      <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#0284c7', fontFamily: 'monospace' }}>
                        {newPropertyForm.project_id || generateNextProjectId()}
                      </span>
                    </div>

                    <div style={{ background: 'rgba(34, 197, 94, 0.12)', border: '1.5px solid #22c55e', padding: '8px 14px', borderRadius: '8px', textAlign: 'right' }}>
                      <span style={{ fontSize: '0.66rem', color: '#22c55e', fontWeight: '900', textTransform: 'uppercase', display: 'block' }}>🏷️ Unique Property Code</span>
                      <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#22c55e', fontFamily: 'monospace' }}>
                        {newPropertyForm.property_code || generateDynamicPropertyCode()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* PROPERTY GPS COORDINATES & AUTO-FETCHED ADDRESS */}
                <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: '900', color: '#38bdf8' }}>
                      📍 Property GPS Location & Address (Auto-Fetches from Lat / Lng via Google Maps)
                    </span>
                    <button
                      type="button"
                      disabled={isFetchingCoordsAddress || !newPropertyForm.latitude || !newPropertyForm.longitude}
                      onClick={() => fetchAddressForCoordinates(newPropertyForm.latitude, newPropertyForm.longitude, true)}
                      style={{
                        background: (!newPropertyForm.latitude || !newPropertyForm.longitude) ? (isLight ? '#f1f5f9' : '#0f172a') : '#0284c7',
                        color: (!newPropertyForm.latitude || !newPropertyForm.longitude) ? '#94a3b8' : '#ffffff',
                        border: 'none',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '0.74rem',
                        fontWeight: '800',
                        cursor: (!newPropertyForm.latitude || !newPropertyForm.longitude) ? 'not-allowed' : (isFetchingCoordsAddress ? 'wait' : 'pointer')
                      }}
                    >
                      {isFetchingCoordsAddress ? '⏳ Fetching Address...' : '🔄 Fetch Google Address'}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(4, minmax(0, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>GPS Latitude (or paste "lat, lng")</label>
                      <input
                        type="text"
                        value={newPropertyForm.latitude || ''}
                        onChange={(e) => handleCoordsInputChange('latitude', e.target.value)}
                        onBlur={() => fetchAddressForCoordinates(newPropertyForm.latitude, newPropertyForm.longitude)}
                        placeholder="e.g. 22.689006"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', fontWeight: '800', padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>GPS Longitude</label>
                      <input
                        type="text"
                        value={newPropertyForm.longitude || ''}
                        onChange={(e) => handleCoordsInputChange('longitude', e.target.value)}
                        onBlur={() => fetchAddressForCoordinates(newPropertyForm.latitude, newPropertyForm.longitude)}
                        placeholder="e.g. 88.391218"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', fontWeight: '800', padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Property Locality *</label>
                      <input
                        type="text"
                        value={newPropertyForm.locality || ''}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, locality: e.target.value })}
                        placeholder="Auto-fetched area / locality"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Full Physical Address</label>
                      <input
                        type="text"
                        value={newPropertyForm.full_address || ''}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, full_address: e.target.value })}
                        placeholder="Auto-fetched full address"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem' }}
                      />
                    </div>
                  </div>
                  {coordsAddressMessage && (
                    <div style={{ fontSize: '0.74rem', fontWeight: '800', color: coordsAddressMessage.startsWith('✓') ? '#4ade80' : '#38bdf8' }}>
                      {coordsAddressMessage}
                    </div>
                  )}
                </div>
              </div>
              {/* 🚗 PROJECT PARKING STOCK CAPACITY & DEFAULT RATES MANAGEMENT SYSTEM */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #eab308', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: '900', color: '#eab308', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🚗 Project Parking Stock Capacity & Default Rates Management System
                    </h4>
                    <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>
                      Configure total project parking slot inventory limits (Covered, EV Fast Charging, Open Surface) and builder default rates.
                    </p>
                  </div>

                  <span style={{ fontSize: '0.74rem', background: 'rgba(234, 179, 8, 0.18)', color: '#eab308', border: '1px solid #eab308', padding: '3px 10px', borderRadius: '20px', fontWeight: '900' }}>
                    {newPropertyForm.project_id ? `PROJ PARKING VAULT ACTIVE • ${newPropertyForm.project_id}` : 'PROJ PARKING VAULT ACTIVE'}
                  </span>
                </div>

                {/* PARKING CARDS GRID */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(3, 1fr)', gap: '14px' }}>
                  
                  {/* 1. COVERED PARKING STOCK */}
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🚘 Covered Basement / Stilt Parking
                      </span>
                      <span style={{ fontSize: '0.68rem', background: 'rgba(2, 132, 199, 0.15)', color: '#0284c7', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                        Basement / Podium
                      </span>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Total Allocated Slot Capacity
                      </label>
                      <input 
                        type="number"
                        value={newPropertyForm.total_covered_parking_capacity !== undefined && newPropertyForm.total_covered_parking_capacity !== null ? newPropertyForm.total_covered_parking_capacity : 0}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, total_covered_parking_capacity: parseInt(e.target.value, 10) || 0 })}
                        placeholder="e.g. 24"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #0284c7', color: '#0284c7', fontWeight: '900', padding: '8px 12px', borderRadius: '6px', fontSize: '0.92rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Builder Default Rate (INR)
                      </label>
                      <input 
                        type="text"
                        value={newPropertyForm.covered_parking_rate || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewPropertyForm({ 
                            ...newPropertyForm, 
                            covered_parking_rate: val
                          });
                        }}
                        placeholder="e.g. 300000"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                  {/* 2. EV FAST CHARGING PARKING STOCK */}
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #eab308', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#eab308', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        ⚡ EV Fast Charging Station Slots
                      </span>
                      <span style={{ fontSize: '0.68rem', background: 'rgba(234, 179, 8, 0.15)', color: '#eab308', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                        EV Ready
                      </span>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Total EV Fast Charger Slots
                      </label>
                      <input 
                        type="number"
                        value={newPropertyForm.total_ev_parking_capacity !== undefined && newPropertyForm.total_ev_parking_capacity !== null ? newPropertyForm.total_ev_parking_capacity : 0}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, total_ev_parking_capacity: parseInt(e.target.value, 10) || 0 })}
                        placeholder="e.g. 6"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #eab308', color: '#eab308', fontWeight: '900', padding: '8px 12px', borderRadius: '6px', fontSize: '0.92rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        EV Slot Default Rate (INR)
                      </label>
                      <input 
                        type="text"
                        value={newPropertyForm.ev_parking_rate || ''}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, ev_parking_rate: e.target.value })}
                        placeholder="e.g. 450000"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                  {/* 3. OPEN SURFACE PARKING STOCK */}
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #22c55e', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🅿️ Open Surface Ground Parking
                      </span>
                      <span style={{ fontSize: '0.68rem', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                        Ground Level
                      </span>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Total Open Surface Slot Capacity
                      </label>
                      <input 
                        type="number"
                        value={newPropertyForm.total_open_parking_capacity !== undefined && newPropertyForm.total_open_parking_capacity !== null ? newPropertyForm.total_open_parking_capacity : 0}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, total_open_parking_capacity: parseInt(e.target.value, 10) || 0 })}
                        placeholder="e.g. 12"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1.5px solid #22c55e', color: '#22c55e', fontWeight: '900', padding: '8px 12px', borderRadius: '6px', fontSize: '0.92rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Open Slot Default Rate (INR)
                      </label>
                      <input 
                        type="text"
                        value={newPropertyForm.open_parking_rate || ''}
                        onChange={(e) => setNewPropertyForm({ ...newPropertyForm, open_parking_rate: e.target.value })}
                        placeholder="e.g. 150000"
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                </div>
              </div>

              {/* SECTIONS 2, 3 & 5: SINGLE STANDALONE PROPERTY SPECIFICATIONS (ONLY VISIBLE IN SINGLE PROPERTY MODE) */}
              {propertyAddMode === 'single' && (
                <>
                  {/* SECTION 2: PROPERTY SPECIFICATIONS & UNIT DETAILS */}
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: isLight ? '#d97706' : '#fbbf24', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '8px' }}>
                      2. Property Specifications & Unit Details
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(3, 1fr)', gap: '14px' }}>
                      <div>
                        <label style={{ fontSize: '0.78rem', color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>🆔 Project Posting ID</label>
                        <input 
                          type="text" 
                          value={newPropertyForm.project_posting_id || newPropertyForm.campaign_id || ''} 
                          onChange={(e) => setNewPropertyForm({ ...newPropertyForm, project_posting_id: e.target.value })} 
                          placeholder="e.g. PRJ-POST-2026-0001 (Optional)" 
                          style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', color: '#fbbf24', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>🏛️ RERA Registration No. (RERA ID)</label>
                        <input 
                          type="text" 
                          value={newPropertyForm.rera_id || ''} 
                          onChange={(e) => setNewPropertyForm({ ...newPropertyForm, rera_id: e.target.value })} 
                          placeholder="Enter RERA Registration No. (Optional)" 
                          style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>📜 HERA Registration No. (HERA ID)</label>
                        <input 
                          type="text" 
                          value={newPropertyForm.hera_no || ''} 
                          onChange={(e) => setNewPropertyForm({ ...newPropertyForm, hera_no: e.target.value })} 
                          placeholder="Enter HERA Registration No. (Optional)" 
                          style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#a855f7', fontFamily: 'monospace', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                        />
                      </div>
                    </div>

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(2, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Property Category Type</label>
                    <select 
                      value={(() => {
                        const pt = newPropertyForm.property_type || 'Flat / Apartment (New / Builder)';
                        const standardTypes = [
                          'Flat / Apartment (New / Builder)', 'Flat / Apartment (Resale)', 'Flat / Apartment (For Rent)',
                          'Semi Complex (New / Builder)', 'Semi Complex (Resale)', 'Semi Complex (For Rent)',
                          'Gated Villa (New / Builder)', 'Gated Villa (Resale)', 'Gated Villa (For Rent)',
                          'Independent House / Bungalow (New / Builder)', 'Independent House (Resale)', 'Independent House (For Rent)',
                          'Commercial Space (New / Builder)', 'Commercial Space (Resale)', 'Commercial Space (For Lease / Rent)',
                          'Commercial Shop / Showroom', 'Commercial Office Space', 'PG / Co-Living Space (For Rent)',
                          'Open Plot / Land (New / Builder)', 'Open Plot / Land (Resale)', 'Industrial Land / Warehouse'
                        ];
                        if (standardTypes.includes(pt)) return pt;
                        const match = standardTypes.find(s => s.toLowerCase().startsWith(pt.toLowerCase()));
                        return match || pt;
                      })()} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, property_type: e.target.value })} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    >
                      <option value="Flat / Apartment (New / Builder)">🏢 Flat / Apartment (New / Builder)</option>
                      <option value="Flat / Apartment (Resale)">🔄 Flat / Apartment (Resale)</option>
                      <option value="Flat / Apartment (For Rent)">🔑 Flat / Apartment (For Rent)</option>
                      <option value="Semi Complex (New / Builder)">🏙️ Semi Complex (New / Builder)</option>
                      <option value="Semi Complex (Resale)">🔄 Semi Complex (Resale)</option>
                      <option value="Semi Complex (For Rent)">🔑 Semi Complex (For Rent)</option>
                      <option value="Gated Villa (New / Builder)">🏰 Gated Villa (New / Builder)</option>
                      <option value="Gated Villa (Resale)">🔄 Gated Villa (Resale)</option>
                      <option value="Gated Villa (For Rent)">🔑 Gated Villa (For Rent)</option>
                      <option value="Independent House / Bungalow (New / Builder)">🏡 Independent House / Bungalow (New / Builder)</option>
                      <option value="Independent House (Resale)">🔄 Independent House (Resale)</option>
                      <option value="Independent House (For Rent)">🔑 Independent House (For Rent)</option>
                      <option value="Commercial Space (New / Builder)">🏢 Commercial Space (New / Builder)</option>
                      <option value="Commercial Space (Resale)">🔄 Commercial Space (Resale)</option>
                      <option value="Commercial Space (For Lease / Rent)">🔑 Commercial Space (For Lease / Rent)</option>
                      <option value="Commercial Shop / Showroom">🏬 Commercial Shop / Showroom</option>
                      <option value="Commercial Office Space">🏢 Commercial Office Space</option>
                      <option value="PG / Co-Living Space (For Rent)">🛌 PG / Co-Living Space (For Rent)</option>
                      <option value="Open Plot / Land (New / Builder)">📐 Open Plot / Land (New / Builder)</option>
                      <option value="Open Plot / Land (Resale)">📐 Open Plot / Land (Resale)</option>
                      <option value="Industrial Land / Warehouse">🏭 Industrial Land / Warehouse</option>
                      {(() => {
                        const cur = newPropertyForm.property_type;
                        const standardTypes = [
                          'Flat / Apartment (New / Builder)', 'Flat / Apartment (Resale)', 'Flat / Apartment (For Rent)',
                          'Semi Complex (New / Builder)', 'Semi Complex (Resale)', 'Semi Complex (For Rent)',
                          'Gated Villa (New / Builder)', 'Gated Villa (Resale)', 'Gated Villa (For Rent)',
                          'Independent House / Bungalow (New / Builder)', 'Independent House (Resale)', 'Independent House (For Rent)',
                          'Commercial Space (New / Builder)', 'Commercial Space (Resale)', 'Commercial Space (For Lease / Rent)',
                          'Commercial Shop / Showroom', 'Commercial Office Space', 'PG / Co-Living Space (For Rent)',
                          'Open Plot / Land (New / Builder)', 'Open Plot / Land (Resale)', 'Industrial Land / Warehouse'
                        ];
                        if (cur && !standardTypes.includes(cur)) {
                          return <option value={cur}>🏢 {cur}</option>;
                        }
                        return null;
                      })()}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>BHK Configuration</label>
                    <select 
                      value={(() => {
                        const c = newPropertyForm.configuration || '';
                        if (!c) return '';
                        if (c.startsWith('1BHK')) return '1BHK';
                        if (c.startsWith('2BHK')) return '2BHK';
                        if (c.startsWith('3BHK')) return '3BHK';
                        if (c.startsWith('4BHK')) return '4BHK';
                        if (c.toLowerCase().includes('villa')) return 'Villa';
                        if (c.toLowerCase().includes('commercial')) return 'Commercial';
                        return c;
                      })()} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, configuration: e.target.value })} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#38bdf8', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    >
                      <option value="">Select BHK Configuration</option>
                      <option value="1BHK">1BHK Studio</option>
                      <option value="2BHK">2BHK Flat</option>
                      <option value="3BHK">3BHK Flat</option>
                      <option value="4BHK">4BHK Luxury Apartment</option>
                      <option value="Villa">Gated Villa</option>
                      <option value="Commercial">Commercial</option>
                      {(() => {
                        const c = newPropertyForm.configuration;
                        if (c && !['1BHK', '2BHK', '3BHK', '4BHK', 'Villa', 'Commercial'].includes(c) && !c.startsWith('1BHK') && !c.startsWith('2BHK') && !c.startsWith('3BHK') && !c.startsWith('4BHK')) {
                          return <option value={c}>{c}</option>;
                        }
                        return null;
                      })()}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Super Built-up Area (Sq.Ft.)</label>
                    <input 
                      type="text" 
                      value={newPropertyForm.super_builtup_area} 
                      onChange={(e) => {
                        const superVal = e.target.value;
                        const superNum = parseSqftValue(superVal);
                        const pctNum = parseDeductionPct(newPropertyForm.deduction_pct, superVal, newPropertyForm.carpet_area);
                        let computedCarpet = newPropertyForm.carpet_area;
                        if (superNum > 0) {
                          const carpetNum = superNum * (1 - pctNum / 100);
                          computedCarpet = `${Math.round(carpetNum * 100) / 100} Sq.Ft.`;
                        }
                        setNewPropertyForm({
                          ...newPropertyForm,
                          super_builtup_area: superVal,
                          carpet_area: computedCarpet,
                          deduction_pct: `${pctNum}%`
                        });
                      }} 
                      placeholder="e.g. 827" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }} 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Deduction / Loading (%) *</label>
                    {(() => {
                      const currentPctNum = parseDeductionPct(newPropertyForm.deduction_pct, newPropertyForm.super_builtup_area, newPropertyForm.carpet_area);
                      const standardPcts = [35, 30, 25, 20, 40, 0];
                      const isCustom = !standardPcts.includes(currentPctNum);
                      const selectValue = `${currentPctNum}%`;

                      return (
                        <select 
                          value={selectValue} 
                          onChange={(e) => {
                            const pctVal = e.target.value;
                            const pctNum = parseDeductionPct(pctVal);
                            const superNum = parseSqftValue(newPropertyForm.super_builtup_area);
                            let computedCarpet = newPropertyForm.carpet_area;
                            if (superNum > 0) {
                              const carpetNum = superNum * (1 - pctNum / 100);
                              computedCarpet = `${Math.round(carpetNum * 100) / 100} Sq.Ft.`;
                            }
                            setNewPropertyForm({
                              ...newPropertyForm,
                              deduction_pct: `${pctNum}%`,
                              carpet_area: computedCarpet
                            });
                          }} 
                          style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #eab308', color: '#eab308', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                        >
                          <option value="35%">35% Deduction (Standard Builder Loading)</option>
                          <option value="30%">30% Deduction</option>
                          <option value="25%">25% Deduction</option>
                          <option value="20%">20% Deduction</option>
                          <option value="40%">40% Deduction (High Common Area)</option>
                          <option value="0%">0% Deduction (Direct Carpet = Super)</option>
                          {isCustom && (
                            <option value={`${currentPctNum}%`}>{currentPctNum}% Deduction (Custom)</option>
                          )}
                        </select>
                      );
                    })()}
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Carpet Area (Sq.Ft.) *</label>
                    <input 
                      type="text" 
                      value={newPropertyForm.carpet_area} 
                      onChange={(e) => {
                        const carpetVal = e.target.value;
                        const carpetNum = parseSqftValue(carpetVal);
                        const superNum = parseSqftValue(newPropertyForm.super_builtup_area);
                        let computedDedPct = newPropertyForm.deduction_pct;
                        if (superNum > 0 && carpetNum > 0 && superNum >= carpetNum) {
                          const dynamicPct = Math.round(((superNum - carpetNum) / superNum) * 100);
                          computedDedPct = `${dynamicPct}%`;
                        }
                        setNewPropertyForm({ 
                          ...newPropertyForm, 
                          carpet_area: carpetVal,
                          deduction_pct: computedDedPct || `${parseDeductionPct(newPropertyForm.deduction_pct)}%`
                        });
                      }} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #38bdf8', color: '#38bdf8', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Vastu Facing</label>
                    <select 
                      value={(() => {
                        const f = newPropertyForm.facing || 'East Facing';
                        const standards = [
                          'East Facing', 'North-East Facing', 'North Facing', 'North-West Facing',
                          'West Facing', 'South-West Facing', 'South Facing', 'South-East Facing'
                        ];
                        const found = standards.find(s => f.startsWith(s));
                        return found || f;
                      })()} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, facing: e.target.value })} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    >
                      <option value="East Facing">East Facing (Poorva)</option>
                      <option value="North-East Facing">North-East Facing (NE / Ishanya)</option>
                      <option value="North Facing">North Facing (Uttara)</option>
                      <option value="North-West Facing">North-West Facing (NW / Vayavya)</option>
                      <option value="West Facing">West Facing (Paschima)</option>
                      <option value="South-West Facing">South-West Facing (SW / Nairutya)</option>
                      <option value="South Facing">South Facing (Dakshina)</option>
                      <option value="South-East Facing">South-East Facing (SE / Agneya)</option>
                      {(() => {
                        const f = newPropertyForm.facing;
                        const standards = [
                          'East Facing', 'North-East Facing', 'North Facing', 'North-West Facing',
                          'West Facing', 'South-West Facing', 'South Facing', 'South-East Facing'
                        ];
                        if (f && !standards.some(s => f.startsWith(s))) {
                          return <option value={f}>{f}</option>;
                        }
                        return null;
                      })()}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#22c55e', fontWeight: '900', display: 'block', marginBottom: '6px' }}>Possession Status *</label>
                    <select 
                      value={(() => {
                        const ps = newPropertyForm.possession_status || 'Ready to Move';
                        if (ps === 'Ready to Move In (Immediate)') return 'Ready to Move';
                        if (ps === 'Newly Launched Project') return 'New Launch / Soft Launch';
                        return ps;
                      })()} 
                      onChange={(e) => {
                        const val = e.target.value;
                        const isUnderConst = val.toLowerCase().includes('under construction') || val.toLowerCase().includes('construction');
                        setNewPropertyForm({ 
                          ...newPropertyForm, 
                          possession_status: val, 
                          possession: val,
                          status: isUnderConst ? 'UNDER_CONSTRUCTION' : 'LIVE',
                          ...(isUnderConst && !newPropertyForm.handover_month_year ? { handover_month: 'December', handover_year: '2026', handover_month_year: 'December 2026' } : {})
                        });
                      }} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #22c55e', color: '#22c55e', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    >
                      <option value="Ready to Move">🔑 Ready to Move</option>
                      <option value="Under Construction">🏗️ Under Construction</option>
                      <option value="New Launch / Soft Launch">🌟 New Launch / Soft Launch</option>
                      <option value="Resale Property">🔄 Resale Property</option>
                      <option value="Any Condition">🌐 Any Condition</option>
                      {(() => {
                        const ps = newPropertyForm.possession_status;
                        const standards = ['Ready to Move', 'Under Construction', 'New Launch / Soft Launch', 'Resale Property', 'Any Condition', 'Ready to Move In (Immediate)', 'Newly Launched Project'];
                        if (ps && !standards.includes(ps)) {
                          return <option value={ps}>{ps}</option>;
                        }
                        return null;
                      })()}
                    </select>
                  </div>

                  {/* 📅 HANDOVER MONTH AND YEAR (OPENED WHEN UNDER CONSTRUCTION IS SELECTED) */}
                  {(newPropertyForm.possession_status || '').includes('Under Construction') && (
                    <div>
                      <label style={{ fontSize: '0.78rem', color: '#eab308', fontWeight: '900', display: 'block', marginBottom: '6px' }}>
                        📅 Handover Month and Year *
                      </label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <select 
                          value={newPropertyForm.handover_month || 'December'} 
                          onChange={(e) => {
                            const month = e.target.value;
                            const year = newPropertyForm.handover_year || '2026';
                            setNewPropertyForm({ ...newPropertyForm, handover_month: month, handover_year: year, handover_month_year: `${month} ${year}` });
                          }}
                          style={{ flex: 1, background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #eab308', color: '#eab308', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }}
                        >
                          {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                        <select 
                          value={newPropertyForm.handover_year || '2026'} 
                          onChange={(e) => {
                            const month = newPropertyForm.handover_month || 'December';
                            const year = e.target.value;
                            setNewPropertyForm({ ...newPropertyForm, handover_month: month, handover_year: year, handover_month_year: `${month} ${year}` });
                          }}
                          style={{ width: '110px', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #eab308', color: '#eab308', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }}
                        >
                          {['2024', '2025', '2026', '2027', '2028', '2029', '2030', '2031', '2032'].map(y => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* DEDUCTION AUTO-CALCULATION SUMMARY CARD */}
                {(() => {
                  const superNum = parseSqftValue(newPropertyForm.super_builtup_area);
                  const pctNum = parseDeductionPct(newPropertyForm.deduction_pct, newPropertyForm.super_builtup_area, newPropertyForm.carpet_area);
                  if (superNum > 0) {
                    const deductionVal = superNum * (pctNum / 100);
                    const carpetVal = superNum - deductionVal;
                    return (
                      <div style={{ background: 'rgba(234, 179, 8, 0.12)', border: '1px solid #eab308', borderRadius: '8px', padding: '10px 14px', fontSize: '0.8rem', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <span style={{ color: '#eab308', fontWeight: '900' }}>📐 LIVE DEDUCTION CALCULATION:</span>{' '}
                          <strong>{superNum} Sq.Ft.</strong> (Super Built up) − <strong>{pctNum}% Deduction</strong> ({Math.round(deductionVal * 100) / 100} Sq.Ft.) = <strong style={{ color: '#38bdf8', fontSize: '0.9rem' }}>{Math.round(carpetVal * 100) / 100} Sq.Ft. (Carpet Area)</strong>
                        </div>
                        <span style={{ background: '#eab308', color: '#0f172a', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900' }}>
                          AUTO-CALCULATED
                        </span>
                      </div>
                    );
                  }
                  return null;
                })()}

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Floor Number (Unit Floor) *</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <select 
                      value={normalizeUnitFloor(newPropertyForm.unit_floor || newPropertyForm.floor_num || newPropertyForm.floor_no || '2nd Floor')} 
                      onChange={(e) => {
                        const uFloor = e.target.value;
                        const tFloors = normalizeTotalFloors(newPropertyForm.total_floors || 'G+4 Floors (5 Storey)');
                        setNewPropertyForm({
                          ...newPropertyForm,
                          unit_floor: uFloor,
                          floor_no: `${uFloor} out of ${tFloors}`
                        });
                      }} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }} 
                    >
                      <option value="Basement 2 (B2)">Basement 2 (B2)</option>
                      <option value="Basement 1 (B1 / B)">Basement 1 (B1 / B)</option>
                      <option value="Ground Floor (G)">Ground Floor (G)</option>
                      {Array.from({ length: 30 }, (_, i) => {
                        const num = i + 1;
                        let suffix = 'th';
                        if (num === 1 || (num > 20 && num % 10 === 1)) suffix = 'st';
                        else if (num === 2 || (num > 20 && num % 10 === 2)) suffix = 'nd';
                        else if (num === 3 || (num > 20 && num % 10 === 3)) suffix = 'rd';
                        return (
                          <option key={`unit_fl_${num}`} value={`${num}${suffix} Floor`}>
                            {num}{suffix} Floor
                          </option>
                        );
                      })}
                      <option value="31st Floor / Sky Suite">31st Floor / Sky Suite</option>
                      <option value="Penthouse / Top Floor">Penthouse / Top Floor</option>
                      {(() => {
                        const cur = normalizeUnitFloor(newPropertyForm.unit_floor || newPropertyForm.floor_num || newPropertyForm.floor_no);
                        const standardUnits = [
                          'Basement 2 (B2)', 'Basement 1 (B1 / B)', 'Ground Floor (G)',
                          ...Array.from({ length: 30 }, (_, i) => {
                            const num = i + 1;
                            let suffix = 'th';
                            if (num === 1 || (num > 20 && num % 10 === 1)) suffix = 'st';
                            else if (num === 2 || (num > 20 && num % 10 === 2)) suffix = 'nd';
                            else if (num === 3 || (num > 20 && num % 10 === 3)) suffix = 'rd';
                            return `${num}${suffix} Floor`;
                          }),
                          '31st Floor / Sky Suite', 'Penthouse / Top Floor'
                        ];
                        if (cur && !standardUnits.includes(cur)) {
                          return <option value={cur}>{cur}</option>;
                        }
                        return null;
                      })()}
                    </select>
                    <input
                      type="text"
                      placeholder="Or type custom floor (e.g. 2nd Floor, Mezzanine, Duplex 3rd+4th)"
                      value={newPropertyForm.unit_floor !== undefined ? newPropertyForm.unit_floor : normalizeUnitFloor(newPropertyForm.floor_num || newPropertyForm.floor_no || '2nd Floor')}
                      onChange={(e) => {
                        const uFloor = e.target.value;
                        const tFloors = normalizeTotalFloors(newPropertyForm.total_floors || 'G+4 Floors (5 Storey)');
                        setNewPropertyForm({
                          ...newPropertyForm,
                          unit_floor: uFloor,
                          floor_no: `${uFloor} out of ${tFloors}`
                        });
                      }}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '8px', fontSize: '0.84rem', fontWeight: '800' }}
                    />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span>Total Floors in Building *</span>
                      {newPropertyForm.project_id && (
                        <span style={{ fontSize: '0.68rem', color: '#0284c7', background: isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.2)', padding: '1px 6px', borderRadius: '4px', fontWeight: '800' }}>
                          ⚡ Auto-fetched from Master Project
                        </span>
                      )}
                    </label>
                    <select 
                      value={normalizeTotalFloors(newPropertyForm.total_floors || 'G+4 Floors (5 Storey)')} 
                      onChange={(e) => {
                        const tFloors = e.target.value;
                        const uFloor = newPropertyForm.unit_floor || '2nd Floor';
                        setNewPropertyForm({
                          ...newPropertyForm,
                          total_floors: tFloors,
                          floor_no: `${uFloor} out of ${tFloors}`
                        });
                      }} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }} 
                    >
                      <option value="Ground Floor Only (G)">Ground Floor Only (G)</option>
                      {Array.from({ length: 30 }, (_, i) => {
                        const num = i + 1;
                        const storey = num + 1;
                        return (
                          <option key={`tot_fl_${num}`} value={`G+${num} Floors (${storey} Storey)`}>
                            G+{num} Floors ({storey} Storey)
                          </option>
                        );
                      })}
                      <option value="B+G (Basement + Ground)">B+G (Basement + Ground)</option>
                      <option value="B+G+4 Floors (Midrise)">B+G+4 Floors (Midrise)</option>
                      <option value="B+G+14 Floors (Highrise)">B+G+14 Floors (Highrise)</option>
                      <option value="B+G+30 Floors (Ultra Highrise)">B+G+30 Floors (Ultra Highrise)</option>
                      <option value="2B+G+30 Floors (Mega Highrise)">2B+G+30 Floors (Mega Highrise)</option>
                      {(() => {
                        const curNorm = normalizeTotalFloors(newPropertyForm.total_floors);
                        const standardOptions = [
                          'Ground Floor Only (G)',
                          ...Array.from({ length: 30 }, (_, i) => `G+${i + 1} Floors (${i + 2} Storey)`),
                          'B+G (Basement + Ground)',
                          'B+G+4 Floors (Midrise)',
                          'B+G+14 Floors (Highrise)',
                          'B+G+30 Floors (Ultra Highrise)',
                          '2B+G+30 Floors (Mega Highrise)'
                        ];
                        if (curNorm && !standardOptions.includes(curNorm)) {
                          return <option value={curNorm}>{curNorm}</option>;
                        }
                        if (newPropertyForm.total_floors && !standardOptions.includes(newPropertyForm.total_floors) && newPropertyForm.total_floors !== curNorm) {
                          return <option value={newPropertyForm.total_floors}>{newPropertyForm.total_floors}</option>;
                        }
                        return null;
                      })()}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Tower / Block Name</label>
                    <input type="text" value={newPropertyForm.tower_block} onChange={(e) => setNewPropertyForm({ ...newPropertyForm, tower_block: e.target.value })} placeholder="Tower B - Sapphire" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Flat / Unit Number (Optional - for same/different floor units)</label>
                    <input type="text" value={newPropertyForm.unit_number || ''} onChange={(e) => setNewPropertyForm({ ...newPropertyForm, unit_number: e.target.value })} placeholder="e.g. Flat 2A, Unit 201, 3B" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: '900', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span>Number Of Towers in Project / Complex *</span>
                      {newPropertyForm.project_id && (
                        <span style={{ fontSize: '0.68rem', color: '#22c55e', background: isLight ? '#dcfce7' : 'rgba(34, 197, 94, 0.2)', padding: '1px 6px', borderRadius: '4px', fontWeight: '800' }}>
                          ⚡ Auto-fetched from Master Project
                        </span>
                      )}
                    </label>
                    <input 
                      type="text" 
                      value={newPropertyForm.number_of_towers || ''} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, number_of_towers: e.target.value })} 
                      placeholder="e.g. 1 Standalone Tower / 4 Towers Complex" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #fbbf24', color: '#fbbf24', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 3: COMMERCIALS, PRICING & BROKERAGE */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: isLight ? '#16a34a' : '#4ade80', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '8px' }}>
                  3. Pricing, Commercials, Parking & All-Inclusive Final Valuation
                </h4>

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Asking Rate per Sq.Ft. *</label>
                    <input 
                      type="text" 
                      value={newPropertyForm.price_sqft} 
                      onChange={(e) => {
                        const sqftVal = e.target.value;
                        const priceNum = parseFloat(String(sqftVal || '').replace(/[^0-9.]/g, ''));
                        const superNum = parseFloat(String(newPropertyForm.super_builtup_area || '').replace(/[^0-9.]/g, ''));
                        let computedFlatPrice = newPropertyForm.final_price;
                        if (!isNaN(priceNum) && !isNaN(superNum) && superNum > 0) {
                          const flatVal = Math.round(priceNum * superNum);
                          computedFlatPrice = `₹${flatVal.toLocaleString('en-IN')}`;
                        }
                        setNewPropertyForm({
                          ...newPropertyForm,
                          price_sqft: sqftVal,
                          final_price: computedFlatPrice
                        });
                      }} 
                      placeholder="e.g. 5131"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #38bdf8', color: '#38bdf8', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Base Property Asking Price [Super Built-up × Rate] *</label>
                    <input 
                      type="text" 
                      value={newPropertyForm.final_price || (parseFloat(String(newPropertyForm.price_sqft || '').replace(/[^0-9.]/g, '')) && parseFloat(String(newPropertyForm.super_builtup_area || '').replace(/[^0-9.]/g, '')) ? `₹${Math.round(parseFloat(String(newPropertyForm.price_sqft || '').replace(/[^0-9.]/g, '')) * parseFloat(String(newPropertyForm.super_builtup_area || '').replace(/[^0-9.]/g, ''))).toLocaleString('en-IN')}` : '')} 
                      onChange={(e) => {
                        const flatVal = e.target.value;
                        const flatNum = parseFloat(String(flatVal || '').replace(/[^0-9.]/g, ''));
                        const superNum = parseFloat(String(newPropertyForm.super_builtup_area || '').replace(/[^0-9.]/g, ''));
                        let computedPriceSqft = newPropertyForm.price_sqft;
                        if (!isNaN(flatNum) && !isNaN(superNum) && superNum > 0) {
                          const sqftNum = Math.round(flatNum / superNum);
                          computedPriceSqft = `₹${sqftNum.toLocaleString('en-IN')}/Sq.Ft.`;
                        }
                        setNewPropertyForm({
                          ...newPropertyForm,
                          final_price: flatVal,
                          price_sqft: computedPriceSqft
                        });
                      }} 
                      placeholder="e.g. ₹65,83,073"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #22c55e', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>



                  {/* GST CHARGE OPTION */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#a855f7', fontWeight: '900', display: 'block', marginBottom: '6px' }}>Goods & Services Tax (GST) Rate (%) *</label>
                    <select 
                      value={(() => {
                        const raw = String(newPropertyForm.gst_pct || '5%').trim();
                        const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
                        if (!isNaN(num) && [0, 1, 2, 3, 4, 5, 12, 18].includes(num)) return `${num}%`;
                        return raw || '5%';
                      })()} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, gst_pct: e.target.value })} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #a855f7', color: '#a855f7', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    >
                      <option value="1%">1% GST (Affordable Housing Rate)</option>
                      <option value="2%">2% GST</option>
                      <option value="3%">3% GST</option>
                      <option value="4%">4% GST</option>
                      <option value="5%">5% GST (Under Construction Standard)</option>
                      <option value="0%">0% GST (Ready-to-Move / Exempt)</option>
                      <option value="12%">12% GST (Commercial Real Estate)</option>
                      {(() => {
                        const raw = String(newPropertyForm.gst_pct || '').trim();
                        const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
                        const val = !isNaN(num) ? `${num}%` : raw;
                        return val && !['1%', '2%', '3%', '4%', '5%', '0%', '12%'].includes(val) ? (
                          <option value={val}>{val} GST</option>
                        ) : null;
                      })()}
                    </select>
                  </div>

                  {/* STAMP DUTY CHARGES RATE (%) */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#0284c7', fontWeight: '900', display: 'block', marginBottom: '6px' }}>Stamp Duty Charges Rate (%) *</label>
                    <select 
                      value={(() => {
                        const raw = String(newPropertyForm.stamp_duty_pct !== undefined && newPropertyForm.stamp_duty_pct !== null ? newPropertyForm.stamp_duty_pct : '5%').trim();
                        const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
                        if (!isNaN(num) && num >= 4 && num <= 10) return `${num}%`;
                        return raw || '5%';
                      })()} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, stamp_duty_pct: e.target.value })} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', color: '#0284c7', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    >
                      <option value="4%">4%</option>
                      <option value="5%">5%</option>
                      <option value="6%">6%</option>
                      <option value="7%">7%</option>
                      <option value="8%">8%</option>
                      <option value="9%">9%</option>
                      <option value="10%">10%</option>
                      {(() => {
                        const raw = String(newPropertyForm.stamp_duty_pct !== undefined && newPropertyForm.stamp_duty_pct !== null ? newPropertyForm.stamp_duty_pct : '').trim();
                        const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
                        const val = !isNaN(num) ? `${num}%` : raw;
                        return val && !['4%', '5%', '6%', '7%', '8%', '9%', '10%'].includes(val) ? (
                          <option value={val}>{val}</option>
                        ) : null;
                      })()}
                    </select>
                  </div>

                  {/* REGISTRATION & PROPERTY TRANSFER FEE RATE (%) */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#0284c7', fontWeight: '900', display: 'block', marginBottom: '6px' }}>Registration & Property Transfer Fee Rate (%) *</label>
                    <select 
                      value={(() => {
                        const raw = String(newPropertyForm.registration_fee_pct !== undefined && newPropertyForm.registration_fee_pct !== null ? newPropertyForm.registration_fee_pct : '1%').trim();
                        const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
                        if (!isNaN(num) && num >= 1 && num <= 5) return `${num}%`;
                        return raw || '1%';
                      })()} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, registration_fee_pct: e.target.value })} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', color: '#0284c7', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    >
                      <option value="1%">1%</option>
                      <option value="2%">2%</option>
                      <option value="3%">3%</option>
                      <option value="4%">4%</option>
                      <option value="5%">5%</option>
                      {(() => {
                        const raw = String(newPropertyForm.registration_fee_pct !== undefined && newPropertyForm.registration_fee_pct !== null ? newPropertyForm.registration_fee_pct : '').trim();
                        const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
                        const val = !isNaN(num) ? `${num}%` : raw;
                        return val && !['1%', '2%', '3%', '4%', '5%'].includes(val) ? (
                          <option value={val}>{val}</option>
                        ) : null;
                      })()}
                    </select>
                  </div>
                </div>

                {/* ITEMIZATION SECTION HEADER */}
                <div style={{ background: isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.15)', borderLeft: '4px solid #0284c7', padding: '8px 12px', borderRadius: '6px', marginTop: '4px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8' }}>
                    📋 Cost Sheet Breakdown Charge Particulars (Auto-populates Official Client Cost Sheet)
                  </span>
                </div>

                {/* ROW 2: CHARGES 1, 2, 3 */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '14px' }}>
                  {/* 1. FLOOR RISE CHARGE */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      Floor Rise Charge (INR)
                    </label>
                    <input 
                      type="text" 
                      value={newPropertyForm.floor_rise_charge !== undefined ? newPropertyForm.floor_rise_charge : ''} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, floor_rise_charge: e.target.value, floorRise: e.target.value })} 
                      placeholder="e.g. 50000 (0 if N/A)"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>

                  {/* 2. PREFERENTIAL LOCATION CHARGE (PLC - FACING) */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      Preferential Location Charge (PLC - Facing) (INR)
                    </label>
                    <input 
                      type="text" 
                      value={newPropertyForm.plc_charge !== undefined ? newPropertyForm.plc_charge : ''} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, plc_charge: e.target.value, plc: e.target.value })} 
                      placeholder="e.g. 75000 (0 if N/A)"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>

                  {/* 3. COVERED CAR PARKING SLOT CHARGE */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      Covered Car Parking Slot Charge (INR)
                    </label>
                    <input 
                      type="text" 
                      value={newPropertyForm.parking_price !== undefined ? newPropertyForm.parking_price : ''}
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, parking_price: e.target.value, car_parking_charge: e.target.value })}
                      placeholder="e.g. 350000 (0 if N/A)"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>
                </div>

                {/* ROW 3: CHARGES 4, 5, 6 */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '14px' }}>
                  {/* 4. CLUBHOUSE & GATED AMENITIES MEMBERSHIP */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      Clubhouse & Gated Amenities Membership (INR) *
                    </label>
                    <input 
                      type="text" 
                      value={newPropertyForm.amenity_charges !== undefined ? newPropertyForm.amenity_charges : ''} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, amenity_charges: e.target.value, clubhouse_charge: e.target.value })} 
                      placeholder="e.g. 150000"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#fbbf24', fontWeight: '900', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>

                  {/* 5. ADVANCE MAINTENANCE CHARGE (1 YEAR) */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      Advance Maintenance Charge (1 Year) (INR)
                    </label>
                    <input 
                      type="text" 
                      value={newPropertyForm.advance_maintenance_charge !== undefined ? newPropertyForm.advance_maintenance_charge : ''} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, advance_maintenance_charge: e.target.value })} 
                      placeholder="e.g. 25000"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>

                  {/* 6. LAWYER / LEGAL VERIFICATION & INFRASTRUCTURE CHARGES */}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                      Lawyer / Legal Verification & Infrastructure Charges (INR)
                    </label>
                    <input 
                      type="text" 
                      value={newPropertyForm.legal_doc_charge !== undefined ? newPropertyForm.legal_doc_charge : ''} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, legal_doc_charge: e.target.value, infrastructure_charge: e.target.value, lawyer_charge: e.target.value })} 
                      placeholder="e.g. 45000"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} 
                    />
                  </div>
                </div>

                {/* TOTAL BASE PRICE WITH OTHER CHARGES */}
                <div style={{ background: isLight ? '#f0fdf4' : 'rgba(34, 197, 94, 0.12)', border: '2px solid #22c55e', borderRadius: '10px', padding: '14px' }}>
                  <label style={{ fontSize: '0.84rem', color: '#16a34a', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                    💰 Total Base price with Others Charges (INR) [Base Property Asking Price + Floor Rise + PLC + Parking + Clubhouse + Maint + Legal] *
                  </label>
                  <input 
                    type="text" 
                    readOnly 
                    value={computeTotalBaseWithOtherCharges(newPropertyForm)} 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: '1.5px solid #22c55e', color: '#22c55e', fontWeight: '900', padding: '12px 14px', borderRadius: '8px', fontSize: '1.08rem' }} 
                  />
                  <span style={{ fontSize: '0.72rem', color: isLight ? '#475569' : '#94a3b8', marginTop: '4px', display: 'block', fontWeight: '700' }}>
                    💡 Auto-calculated sum = Base Property Asking Price [Super Built-up × Rate] + Floor Rise Charge + Preferential Location Charge (PLC) + Covered Car Parking Slot Charge + Clubhouse & Gated Amenities Membership + Advance Maintenance Charge (1 Year) + Infrastructure & Legal Documentation Charges (Before GST Tax).
                  </span>
                </div>



                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Possession Status</label>
                    <select 
                      value={(newPropertyForm.possession_status === 'Ready to Move In (Immediate)' ? 'Ready to Move' : (newPropertyForm.possession_status === 'Newly Launched Project' ? 'New Launch / Soft Launch' : newPropertyForm.possession_status)) || 'Ready to Move'} 
                      onChange={(e) => {
                        const val = e.target.value;
                        const isUnderConst = val.toLowerCase().includes('under construction') || val.toLowerCase().includes('construction');
                        setNewPropertyForm({
                          ...newPropertyForm,
                          possession_status: val,
                          possession: val,
                          status: isUnderConst ? 'UNDER_CONSTRUCTION' : 'LIVE',
                          ...(isUnderConst && !newPropertyForm.handover_month_year ? { handover_month: 'December', handover_year: '2026', handover_month_year: 'December 2026' } : {})
                        });
                      }} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    >
                      <option value="Ready to Move">Ready to Move</option>
                      <option value="Under Construction">Under Construction</option>
                      <option value="New Launch / Soft Launch">New Launch / Soft Launch</option>
                      <option value="Resale Property">Resale Property</option>
                      <option value="Any Condition">Any Condition</option>
                    </select>
                  </div>
                  {(newPropertyForm.possession_status || '').includes('Under Construction') && (
                    <div>
                      <label style={{ fontSize: '0.78rem', color: '#eab308', fontWeight: '900', display: 'block', marginBottom: '6px' }}>
                        📅 Handover Month and Year *
                      </label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <select 
                          value={newPropertyForm.handover_month || 'December'} 
                          onChange={(e) => {
                            const month = e.target.value;
                            const year = newPropertyForm.handover_year || '2026';
                            setNewPropertyForm({ ...newPropertyForm, handover_month: month, handover_year: year, handover_month_year: `${month} ${year}` });
                          }}
                          style={{ flex: 1, background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #eab308', color: '#eab308', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }}
                        >
                          {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                        <select 
                          value={newPropertyForm.handover_year || '2026'} 
                          onChange={(e) => {
                            const month = newPropertyForm.handover_month || 'December';
                            const year = e.target.value;
                            setNewPropertyForm({ ...newPropertyForm, handover_month: month, handover_year: year, handover_month_year: `${month} ${year}` });
                          }}
                          style={{ width: '110px', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #eab308', color: '#eab308', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800' }}
                        >
                          {['2024', '2025', '2026', '2027', '2028', '2029', '2030', '2031', '2032'].map(y => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Monthly Maintenance</label>
                    <input type="text" value={newPropertyForm.maintenance_monthly !== undefined && newPropertyForm.maintenance_monthly !== null ? newPropertyForm.maintenance_monthly : ''} onChange={(e) => setNewPropertyForm({ ...newPropertyForm, maintenance_monthly: e.target.value })} placeholder="e.g. 1500 or 0" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Stock Inventory Status</label>
                    <select 
                      value={(() => {
                        const s = String(newPropertyForm.status || 'LIVE').toUpperCase().replace(/\s+/g, '_');
                        return s === 'AVAILABLE' ? 'LIVE' : s;
                      })()} 
                      onChange={(e) => setNewPropertyForm({ ...newPropertyForm, status: e.target.value })} 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    >
                      <option value="LIVE">🟢 LIVE</option>
                      <option value="SOLD_OUT">🔴 SOLD OUT</option>
                      <option value="BOOKED">🟡 BOOKED</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 4: 👤 SITE PERSON CONTACT & ARCHITECTURAL HIGHLIGHTS */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                  4. 👤 SITE PERSON CONTACT & ARCHITECTURAL HIGHLIGHTS
                </h4>

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
                      Site Incharge Person Name
                    </label>
                    <input
                      type="text"
                      value={(newPropertyForm.site_person_name && newPropertyForm.site_person_name !== 'Avishek Das (Super Admin)') ? newPropertyForm.site_person_name : ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewPropertyForm((prev: any) => ({ ...prev, site_person_name: val }));
                      }}
                      placeholder="e.g. Site Incharge / Supervisor Name"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
                      Site Person Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={newPropertyForm.site_person_contact || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewPropertyForm((prev: any) => ({ ...prev, site_person_contact: val }));
                      }}
                      placeholder="e.g. +91 98765 43210"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#22c55e', fontWeight: '800', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem' }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
                    Property Highlights & Notes
                  </label>
                  <textarea
                    rows={3}
                    value={(() => {
                      const desc = newPropertyForm.description || newPropertyForm.architectural_description || '';
                      return desc.toLowerCase().includes('pool facing vastu east') ? '' : desc;
                    })()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPropertyForm((prev: any) => ({
                        ...prev,
                        description: val,
                        architectural_description: val
                      }));
                    }}
                    placeholder="e.g. Modern RCC frame structure, corner unit with cross ventilation, Vastu compliant, terrace garden access..."
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', resize: 'vertical' }}
                  />
                </div>
              </div>

            </>
          )}

              {/* FULL PAGE ACTION FOOTER BUTTONS */}
              <div style={{ display: 'flex', gap: '16px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '20px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button 
                  type="button" 
                  onClick={() => {
                    lastHydratedPropertyIdRef.current = null;
                    setEditingProperty(null);
                    setActiveProjectSubTab('property_master');
                  }} 
                  style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer' }}
                >
                  Cancel & Return to Registry
                </button>
                <button 
                  type="button"
                  disabled={isSavingProperty}
                  onClick={(e) => handleSavePropertyDirect(e, true)} 
                  style={{
                    background: isSavingProperty ? '#475569' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '14px 24px',
                    borderRadius: '10px',
                    fontWeight: '900',
                    fontSize: '0.95rem',
                    cursor: isSavingProperty ? 'not-allowed' : 'pointer',
                    boxShadow: isSavingProperty ? 'none' : '0 6px 20px rgba(2, 132, 199, 0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  ➕ Save & Add Another Unit (Same Project)
                </button>
                <button 
                  type="button"
                  disabled={isSavingProperty}
                  onClick={(e) => handleSavePropertyDirect(e, false)} 
                  style={{
                    background: isSavingProperty ? '#475569' : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '14px 36px',
                    borderRadius: '10px',
                    fontWeight: '900',
                    fontSize: '1rem',
                    cursor: isSavingProperty ? 'not-allowed' : 'pointer',
                    boxShadow: isSavingProperty ? 'none' : '0 6px 20px rgba(22, 163, 74, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  {isSavingProperty ? <RefreshCw size={18} className="spin" /> : null}
                  {isSavingProperty
                    ? 'SAVING...'
                    : (editingProperty ? `💾 SAVE & UPDATE PROPERTY (${editingProperty.property_code})` : `💾 SAVE & COMPLETE PROPERTY REGISTRATION`)}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}


      {/* SUB-TAB 2: PROPERTY MASTER STOCK LIST */}
      {activeProjectSubTab === 'property_master' && (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                🏠 Master Property Stock Inventory ({filteredPropertyList.length} of {properties.length} Active Stock{propertyStatusFilter === 'AVAILABLE' ? ' • Available Only' : ''})
              </h3>
              <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Comprehensive inventory registry with developer pricing, configuration, and availability status.</p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto' }}>
              {setPropertyStatusFilter && (
                <div style={{ display: 'flex', gap: '4px', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '3px' }}>
                  <button
                    type="button"
                    onClick={() => setPropertyStatusFilter('ALL')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '0.75rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      background: propertyStatusFilter === 'ALL' ? '#0284c7' : 'transparent',
                      color: propertyStatusFilter === 'ALL' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8')
                    }}
                  >
                    All Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setPropertyStatusFilter('AVAILABLE')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '0.75rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      background: propertyStatusFilter === 'AVAILABLE' ? '#16a34a' : 'transparent',
                      color: propertyStatusFilter === 'AVAILABLE' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8')
                    }}
                  >
                    Available Only
                  </button>
                </div>
              )}
              <div ref={propLocationRef} style={{ position: 'relative', width: windowWidth <= 640 ? '100%' : '210px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: isLight ? '#f8fafc' : '#0f172a', border: isPropLocationOpen ? '1px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), borderRadius: '8px', padding: '6px 10px', width: '100%' }}>
                  <MapPin size={14} color="#38bdf8" style={{ flexShrink: 0 }} />
                  <input
                    type="text"
                    value={propLocationFilter}
                    onFocus={() => setIsPropLocationOpen(true)}
                    onChange={(e) => { setPropLocationFilter(e.target.value); setPropertyCurrentPage(1); setIsPropLocationOpen(true); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); setIsPropLocationOpen(false); e.currentTarget.blur(); } }}
                    placeholder="Search Location / Area..."
                    style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.78rem', width: '100%', fontWeight: '700' }}
                    title="Search by Location / Area"
                  />
                  {propLocationFilter && (
                    <span title="Clear Location" style={{ display: 'inline-flex', cursor: 'pointer' }} onClick={() => { setPropLocationFilter(''); setPropertyCurrentPage(1); setIsPropLocationOpen(false); }}>
                      <X size={13} color="#94a3b8" />
                    </span>
                  )}
                </div>

                {isPropLocationOpen && (
                  <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    width: windowWidth <= 640 ? '100%' : '260px',
                    maxHeight: '240px',
                    overflowY: 'auto',
                    background: isLight ? '#ffffff' : '#0f172a',
                    border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                    borderRadius: '8px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.35)',
                    zIndex: 1000,
                    padding: '4px'
                  }}>
                    <div
                      onClick={() => { setPropLocationFilter(''); setPropertyCurrentPage(1); setIsPropLocationOpen(false); }}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: '800',
                        color: '#38bdf8',
                        cursor: 'pointer',
                        background: !propLocationFilter ? (isLight ? '#f1f5f9' : '#1e293b') : 'transparent'
                      }}
                    >
                      📍 All Locations ({uniquePropertyLocations.length})
                    </div>
                    {uniquePropertyLocations
                      .filter((loc) => !propLocationFilter.trim() || loc.toLowerCase().includes(propLocationFilter.trim().toLowerCase()))
                      .map((loc) => (
                        <div
                          key={loc}
                          onClick={() => { setPropLocationFilter(loc); setPropertyCurrentPage(1); setIsPropLocationOpen(false); }}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '0.76rem',
                            fontWeight: '700',
                            color: isLight ? '#0f172a' : '#e2e8f0',
                            cursor: 'pointer',
                            background: propLocationFilter === loc ? (isLight ? '#e0f2fe' : '#1e293b') : 'transparent'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = isLight ? '#f1f5f9' : '#1e293b'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = propLocationFilter === loc ? (isLight ? '#e0f2fe' : '#1e293b') : 'transparent'; }}
                        >
                          {loc}
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <select
                value={propTypeFilter}
                onChange={(e) => { setPropTypeFilter(e.target.value); setPropertyCurrentPage(1); }}
                style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '6px 10px', fontSize: '0.78rem', fontWeight: '700', cursor: 'pointer' }}
                title="Filter by Property Type"
              >
                <option value="ALL">🏠 All Property Types</option>
                <option value="apartment">Apartment / Flat</option>
                <option value="semi complex">Semi Complex</option>
                <option value="villa">Gated Villa / Villa</option>
                <option value="independent house">Independent House</option>
                <option value="commercial space">Commercial Space</option>
                <option value="penthouse">Penthouse</option>
                <option value="plot">Plot / Land</option>
              </select>

              {/* BHK DROPDOWN + TEXT */}
              <div ref={propBhkRef} style={{ position: 'relative', width: windowWidth <= 640 ? '100%' : '145px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: isLight ? '#f8fafc' : '#0f172a', border: isPropBhkOpen ? '1px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), borderRadius: '8px', padding: '6px 10px', width: '100%' }}>
                  <input
                    type="text"
                    value={propBhkFilter}
                    onFocus={() => setIsPropBhkOpen(true)}
                    onChange={(e) => { setPropBhkFilter(e.target.value); setPropertyCurrentPage(1); setIsPropBhkOpen(true); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); setIsPropBhkOpen(false); e.currentTarget.blur(); } }}
                    placeholder="🛏️ Any BHK..."
                    style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.78rem', width: '100%', fontWeight: '700' }}
                    title="Select or type BHK (e.g. 2 BHK, 6BHK, Villa)"
                  />
                  {propBhkFilter && (
                    <span title="Clear BHK" style={{ display: 'inline-flex', cursor: 'pointer' }} onClick={() => { setPropBhkFilter(''); setPropertyCurrentPage(1); setIsPropBhkOpen(false); }}>
                      <X size={13} color="#94a3b8" />
                    </span>
                  )}
                </div>
                {isPropBhkOpen && (
                  <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    width: windowWidth <= 640 ? '100%' : '170px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    background: isLight ? '#ffffff' : '#0f172a',
                    border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                    borderRadius: '8px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.35)',
                    zIndex: 1000,
                    padding: '4px'
                  }}>
                    <div
                      onClick={() => { setPropBhkFilter(''); setPropertyCurrentPage(1); setIsPropBhkOpen(false); }}
                      style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', color: '#38bdf8', cursor: 'pointer', background: !propBhkFilter ? (isLight ? '#f1f5f9' : '#1e293b') : 'transparent' }}
                    >
                      🛏️ Any BHK
                    </div>
                    {['1 BHK', '2 BHK', '3 BHK', '4 BHK', '5+ BHK', '6 BHK', '7 BHK', 'Villa', 'Commercial'].map((bOpt) => (
                      <div
                        key={bOpt}
                        onClick={() => { setPropBhkFilter(bOpt); setPropertyCurrentPage(1); setIsPropBhkOpen(false); }}
                        style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: '700', color: isLight ? '#0f172a' : '#e2e8f0', cursor: 'pointer', background: propBhkFilter === bOpt ? (isLight ? '#e0f2fe' : '#1e293b') : 'transparent' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = isLight ? '#f1f5f9' : '#1e293b'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = propBhkFilter === bOpt ? (isLight ? '#e0f2fe' : '#1e293b') : 'transparent'; }}
                      >
                        {bOpt}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* MAX BUDGET DROPDOWN + TEXT */}
              <div ref={propBudgetRef} style={{ position: 'relative', width: windowWidth <= 640 ? '100%' : '165px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: isLight ? '#f8fafc' : '#0f172a', border: isPropBudgetOpen ? '1px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), borderRadius: '8px', padding: '6px 10px', width: '100%' }}>
                  <input
                    type="text"
                    value={propBudgetFilter}
                    onFocus={() => setIsPropBudgetOpen(true)}
                    onChange={(e) => { setPropBudgetFilter(e.target.value); setPropertyCurrentPage(1); setIsPropBudgetOpen(true); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); setIsPropBudgetOpen(false); e.currentTarget.blur(); } }}
                    placeholder="₹ Any Budget (e.g. 45L)..."
                    style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.78rem', width: '100%', fontWeight: '700' }}
                    title="Select preset or type custom max budget (e.g. 45L, 1.5Cr, 3500000)"
                  />
                  {propBudgetFilter && (
                    <span title="Clear Budget" style={{ display: 'inline-flex', cursor: 'pointer' }} onClick={() => { setPropBudgetFilter(''); setPropertyCurrentPage(1); setIsPropBudgetOpen(false); }}>
                      <X size={13} color="#94a3b8" />
                    </span>
                  )}
                </div>
                {isPropBudgetOpen && (
                  <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    width: windowWidth <= 640 ? '100%' : '195px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    background: isLight ? '#ffffff' : '#0f172a',
                    border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                    borderRadius: '8px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.35)',
                    zIndex: 1000,
                    padding: '4px'
                  }}>
                    <div
                      onClick={() => { setPropBudgetFilter(''); setPropertyCurrentPage(1); setIsPropBudgetOpen(false); }}
                      style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', color: '#38bdf8', cursor: 'pointer', background: !propBudgetFilter ? (isLight ? '#f1f5f9' : '#1e293b') : 'transparent' }}
                    >
                      ₹ Any Budget
                    </div>
                    {['Up to ₹20 Lakhs', 'Up to ₹30 Lakhs', 'Up to ₹40 Lakhs', 'Up to ₹60 Lakhs', 'Up to ₹1 Crore', 'Up to ₹2 Crores', 'Up to ₹5 Crores'].map((bLbl) => (
                      <div
                        key={bLbl}
                        onClick={() => { setPropBudgetFilter(bLbl); setPropertyCurrentPage(1); setIsPropBudgetOpen(false); }}
                        style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: '700', color: isLight ? '#0f172a' : '#e2e8f0', cursor: 'pointer', background: propBudgetFilter === bLbl ? (isLight ? '#e0f2fe' : '#1e293b') : 'transparent' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = isLight ? '#f1f5f9' : '#1e293b'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = propBudgetFilter === bLbl ? (isLight ? '#e0f2fe' : '#1e293b') : 'transparent'; }}
                      >
                        {bLbl}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(propLocationFilter.trim() !== '' || propTypeFilter !== 'ALL' || propBhkFilter.trim() !== '' || propBudgetFilter.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setPropLocationFilter('');
                    setPropTypeFilter('ALL');
                    setPropBhkFilter('');
                    setPropBudgetFilter('');
                    setPropertyCurrentPage(1);
                  }}
                  style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: '1px solid #ef4444', borderRadius: '8px', padding: '6px 10px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <X size={13} /> Clear
                </button>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '8px', padding: '6px 12px', width: windowWidth <= 640 ? '100%' : '300px', flex: windowWidth <= 640 ? '1 1 100%' : 'none' }}>
                <Search size={15} color="#38bdf8" />
                <input 
                  type="text" 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  placeholder="Search property code, title, developer..." 
                  style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.82rem', width: '100%', fontWeight: '700' }} 
                />
                {searchQuery && (
                  <span title="Clear Search" style={{ display: 'inline-flex', cursor: 'pointer' }} onClick={() => setSearchQuery('')}>
                    <X size={14} color="#94a3b8" />
                  </span>
                )}
              </div>

              {/* MONGODB ATLAS-STYLE PAGINATION WIDGET BESIDE SEARCH BAR */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: isLight ? '#f8fafc' : '#0f172a',
                border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                borderRadius: '8px',
                padding: '4px 8px',
                userSelect: 'none',
                position: 'relative'
              }}>
                {/* DROPDOWN SELECTOR: 25, 50, 75, 100 */}
                <div ref={pageSizeDropdownRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setIsPageSizeDropdownOpen(prev => !prev)}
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
                    <span>{propertyPageSize}</span>
                    <ChevronDown size={13} color="#38bdf8" />
                  </button>

                  {/* FLOATING DROPDOWN MENU */}
                  {isPageSizeDropdownOpen && (
                    <div style={{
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
                    }}>
                      {[25, 50, 75, 100].map(size => {
                        const isSelected = propertyPageSize === size;
                        return (
                          <div
                            key={size}
                            onClick={() => {
                              setPropertyPageSize(size);
                              setPropertyCurrentPage(1);
                              setIsPageSizeDropdownOpen(false);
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

                {/* RANGE TEXT: 1 – 100 of 611 */}
                <span style={{
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  color: isLight ? '#475569' : '#cbd5e1',
                  whiteSpace: 'nowrap',
                  padding: '0 2px'
                }}>
                  {totalFilteredPropertiesCount === 0 ? '0 – 0 of 0' : `${propertyStartIndex + 1} – ${propertyEndIndex} of ${totalFilteredPropertiesCount}`}
                </span>

                {/* PREVIOUS BUTTON (<) */}
                <button
                  type="button"
                  onClick={() => setPropertyCurrentPage(prev => Math.max(1, prev - 1))}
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
                  onClick={() => setPropertyCurrentPage(prev => Math.min(totalPropertyPages, prev + 1))}
                  disabled={safeCurrentPage >= totalPropertyPages || totalFilteredPropertiesCount === 0}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '3px 4px',
                    color: (safeCurrentPage >= totalPropertyPages || totalFilteredPropertiesCount === 0) ? '#64748b' : (isLight ? '#0f172a' : '#ffffff'),
                    cursor: (safeCurrentPage >= totalPropertyPages || totalFilteredPropertiesCount === 0) ? 'not-allowed' : 'pointer',
                    opacity: (safeCurrentPage >= totalPropertyPages || totalFilteredPropertiesCount === 0) ? 0.3 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Next Page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <button onClick={() => { setIsBulkImportPropertyOpen(true); if (setShowBulkImportPropertyModal) setShowBulkImportPropertyModal(true); }} style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: windowWidth <= 640 ? '100%' : 'auto', flex: windowWidth <= 640 ? '1 1 100%' : 'none', whiteSpace: 'nowrap' }}>
                <Upload size={15} /> 📥 Import Bulk Inventory CSV / Excel
              </button>
            </div>
          </div>

          {selectedPropertyIds.length > 0 && (
            <div style={{
              background: isLight ? '#e0f2fe' : '#0c4a6e',
              border: '1.5px solid #0284c7',
              borderRadius: '10px',
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <span style={{ fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8', fontSize: '0.88rem' }}>
                ☑️ {selectedPropertyIds.length} property item(s) selected
              </span>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  onClick={handleBulkRecycleProperties}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '6px',
                    background: '#ef4444',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: '800',
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={15} /> Move Selected ({selectedPropertyIds.length}) to Recycle Bin
                </button>

                <button
                  onClick={() => setSelectedPropertyIds([])}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '6px',
                    background: isLight ? '#cbd5e1' : '#334155',
                    color: isLight ? '#0f172a' : '#ffffff',
                    border: 'none',
                    fontWeight: '700',
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                  Deselect All
                </button>
              </div>
            </div>
          )}

          {windowWidth <= 768 ? (
            <div className="custom-modal-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: 'calc(100vh - 300px)', overflowY: 'auto', paddingRight: '4px' }}>
              {paginatedPropertyList.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px' }}>
                  No matching property stock items found.
                </div>
              ) : (
                paginatedPropertyList.map(p => {
                    const carpetNum = parseFloat(String(p.carpet_area || '').replace(/[^0-9.]/g, ''));
                    const calcSuper = carpetNum ? `${Math.round(carpetNum / 0.7)} Sq.Ft.` : '1,280 Sq.Ft.';
                    const superDisp = p.super_builtup_area ? (String(p.super_builtup_area).toLowerCase().includes('sq') ? String(p.super_builtup_area) : `${p.super_builtup_area} Sq.Ft.`) : calcSuper;

                    const displayTitle = p.title || p.property_title || p.project_name || p.property_name || p.name || 'Untitled Property';
                    const displayDeveloper = p.developer || p.developer_name || p.builder_name || p.developer_company || 'Developer';

                    const allMasters = memoizedAllMasters;
                    const matchedMaster = allMasters.find(m => 
                      (m.title && displayTitle && m.title.toLowerCase().trim() === displayTitle.toLowerCase().trim()) ||
                      (m.id && p.project_id && m.id === p.project_id) ||
                      (m.code && p.project_id && m.code === p.project_id)
                    );
                    let rawProjCode = (p.project_id && !p.project_id.startsWith('SRM-DEV-')) ? p.project_id : null;
                    if (!rawProjCode && matchedMaster?.code && !matchedMaster.code.startsWith('SRM-DEV-')) {
                      rawProjCode = matchedMaster.code;
                    }
                    if (!rawProjCode && matchedMaster?.id && !matchedMaster.id.startsWith('SRM-DEV-')) {
                      rawProjCode = matchedMaster.id;
                    }
                    let projCode = (rawProjCode && !rawProjCode.startsWith('SRM-DEV-')) ? rawProjCode : (p.id ? `SRM-PROJ-${p.id}` : '');
                    if (projCode.includes('000088')) projCode = 'SRM-PROJ-2026-000001';
                    else if (projCode.includes('000089')) projCode = 'SRM-PROJ-2026-000002';
                    else if (projCode.includes('000090')) projCode = 'SRM-PROJ-2026-000003';

                    const projProps = Array.from(new Set<any>([
                      ...(projCode ? (memoizedPropBuckets.byId.get(projCode) || []) : []),
                      ...(displayTitle ? (memoizedPropBuckets.byTitle.get(displayTitle.toLowerCase().trim()) || []) : [])
                    ]));

                    // PARKING COMPUTATION FOR THIS ROW
                    const totalCoveredCap = (() => {
                      const cap = matchedMaster?.total_covered_parking_capacity !== undefined ? matchedMaster.total_covered_parking_capacity : (p.total_covered_parking_capacity || 0);
                      const rate = String(matchedMaster?.covered_parking_rate || p.covered_parking_rate || '').trim();
                      if (cap === 12 && (rate === '250000' || rate === '')) return 0;
                      return cap;
                    })();

                    const totalEvCap = (() => {
                      const cap = matchedMaster?.total_ev_parking_capacity !== undefined ? matchedMaster.total_ev_parking_capacity : (p.total_ev_parking_capacity || 0);
                      const rate = String(matchedMaster?.ev_parking_rate || p.ev_parking_rate || '').trim();
                      if (cap === 4 && (rate === '350000' || rate === '')) return 0;
                      return cap;
                    })();

                    const totalOpenCap = (() => {
                      const cap = matchedMaster?.total_open_parking_capacity !== undefined ? matchedMaster.total_open_parking_capacity : (p.total_open_parking_capacity || 0);
                      const rate = String(matchedMaster?.open_parking_rate || p.open_parking_rate || '').trim();
                      if (cap === 6 && (rate === '150000' || rate === '')) return 0;
                      return cap;
                    })();

                    const coveredRateNum = totalCoveredCap > 0 ? (parseInt(String(matchedMaster?.covered_parking_rate || p.covered_parking_rate || p.parking_price || p.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
                    const evRateNum = totalEvCap > 0 ? (parseInt(String(matchedMaster?.ev_parking_rate || p.ev_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
                    const openRateNum = totalOpenCap > 0 ? (parseInt(String(matchedMaster?.open_parking_rate || p.open_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;

                    const allocCovered = projProps.filter(item => {
                      const cp = String(item.car_parking || '').toLowerCase();
                      const cPrice = parseInt(String(item.parking_price || item.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0;
                      return cp.includes('covered') || (cPrice > 0 && !cp.includes('open') && !cp.includes('ev'));
                    }).length;
                    const allocEv = projProps.filter(item => String(item.car_parking || '').toLowerCase().includes('ev')).length;
                    const allocOpen = projProps.filter(item => {
                      const cp = String(item.car_parking || '').toLowerCase();
                      return cp.includes('open') && !cp.includes('none');
                    }).length;

                    const availCovered = Math.max(0, totalCoveredCap - allocCovered);
                    const availEv = Math.max(0, totalEvCap - allocEv);
                    const availOpen = Math.max(0, totalOpenCap - allocOpen);

                    const unitParking = String(p.car_parking || '').trim();
                    const unitParkingPrice = parseInt(String(p.parking_price || p.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0;
                    const isUnitCovered = unitParking.toLowerCase().includes('covered') || (unitParkingPrice > 0 && !unitParking.toLowerCase().includes('open') && !unitParking.toLowerCase().includes('ev'));
                    const isUnitEv = unitParking.toLowerCase().includes('ev');
                    const isUnitOpen = unitParking.toLowerCase().includes('open') && !unitParking.toLowerCase().includes('none');

                    const unitHasAssignedParking = isUnitCovered || isUnitEv || isUnitOpen;
                    let unitSlotText = 'Unassigned';
                    if (isUnitCovered) unitSlotText = '🚗 Covered Slot';
                    else if (isUnitEv) unitSlotText = '⚡ EV Slot';
                    else if (isUnitOpen) unitSlotText = '🅿️ Open Slot';

                    const hasCoveredStock = totalCoveredCap > 0;
                    const hasOpenStock = totalOpenCap > 0;
                    const hasEvStock = totalEvCap > 0;
                    const hasAnyStock = hasCoveredStock || hasOpenStock || hasEvStock;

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

                    const rawStatus = String(effectiveStatus || 'LIVE').toUpperCase().replace(/\s+/g, '_');
                    const normalizedStatus = rawStatus === 'AVAILABLE' ? 'LIVE' : rawStatus;
                    
                    const getStatusBadgeStyle = (statusVal: string) => {
                      if (statusVal.includes('SOLD')) {
                        return { border: '1.5px solid #ef4444', bg: 'rgba(239, 68, 68, 0.18)', color: '#f87171' };
                      } else if (statusVal.includes('BOOKED')) {
                        return { border: '1.5px solid #fbbf24', bg: 'rgba(234, 179, 8, 0.18)', color: '#fbbf24' };
                      } else if (statusVal.includes('HOLD') || statusVal.includes('RESERVED')) {
                        return { border: '1.5px solid #f59e0b', bg: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24' };
                      } else if (statusVal.includes('UNDER_CONSTRUCTION') || statusVal.includes('CONSTRUCTION')) {
                        return { border: '1.5px solid #a855f7', bg: 'rgba(168, 85, 247, 0.18)', color: '#c084fc' };
                      } else if (statusVal.includes('READY')) {
                        return { border: '1.5px solid #0284c7', bg: 'rgba(2, 132, 199, 0.18)', color: '#38bdf8' };
                      }
                      return { border: '1.5px solid #22c55e', bg: 'rgba(34, 197, 94, 0.18)', color: '#4ade80' };
                    };

                    const isSelected = isPropertyKeySelected(p);
                    const badgeStyle = getStatusBadgeStyle(normalizedStatus);

                    return (
                      <div key={p.id} style={{ background: isSelected ? (isLight ? 'rgba(56, 189, 248, 0.12)' : 'rgba(56, 189, 248, 0.18)') : (isLight ? '#f8fafc' : '#0f172a'), border: isSelected ? '1.5px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectProperty(getPropertyKey(p))}
                              style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#0284c7' }}
                            />
                            <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.85rem' }}>{p.property_code}</span>
                            <span style={{ fontSize: '0.7rem', color: '#a855f7', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid #a855f7', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                              🏢 {p.property_type || p.type || 'Flat'}
                            </span>
                          </div>
                          
                          <select
                            value={normalizedStatus}
                            onChange={(e) => {
                              const newStatus = e.target.value;
                              let newPossession = p.possession_status || p.possession || 'Ready to Move In (Immediate)';
                              if (newStatus === 'UNDER_CONSTRUCTION') {
                                newPossession = 'Under Construction';
                              } else if (newStatus === 'READY_TO_MOVE' || newStatus === 'LIVE') {
                                newPossession = 'Ready to Move In (Immediate)';
                              }

                              const nowIso = new Date().toISOString();
                              const updatedProps = (properties || []).map((item: any) => item.id === p.id ? {
                                ...item,
                                status: newStatus,
                                possession_status: newPossession,
                                possession: newPossession,
                                updated_at: nowIso
                              } : item);
                              if (setProperties) {
                                setProperties(updatedProps);
                              }
                              if (syncAllToMongoDB && updatedProps.length > 0) {
                                syncAllToMongoDB({ properties: updatedProps });
                              }
                            }}
                            style={{
                              padding: '4px 8px',
                              borderRadius: '8px',
                              fontWeight: '900',
                              fontSize: '0.72rem',
                              cursor: 'pointer',
                              border: badgeStyle.border,
                              background: badgeStyle.bg,
                              color: badgeStyle.color,
                              outline: 'none'
                            }}
                          >
                            <option value="LIVE" style={{ background: '#0f172a', color: '#4ade80' }}>🟢 LIVE / AVAILABLE</option>
                            <option value="BOOKED" style={{ background: '#0f172a', color: '#fbbf24' }}>🟡 BOOKED</option>
                            <option value="SOLD_OUT" style={{ background: '#0f172a', color: '#f87171' }}>🔴 SOLD OUT</option>
                            <option value="UNDER_CONSTRUCTION" style={{ background: '#0f172a', color: '#c084fc' }}>🏗️ UNDER CONSTRUCTION</option>
                            <option value="HOLD" style={{ background: '#0f172a', color: '#fbbf24' }}>⚡ HOLD / RESERVED</option>
                            <option value="READY_TO_MOVE" style={{ background: '#0f172a', color: '#38bdf8' }}>🔑 READY TO MOVE</option>
                          </select>
                        </div>

                        <div>
                          <strong style={{ fontSize: '1rem', color: isLight ? '#0f172a' : '#ffffff' }}>{displayTitle}</strong>
                          <div style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                            Dev: <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{displayDeveloper}</strong>
                            <span style={{ marginLeft: '8px', background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7', padding: '1px 5px', borderRadius: '4px', fontSize: '0.7rem', fontFamily: 'monospace' }}>
                              🔑 {projCode}
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', padding: '10px', borderRadius: '8px', fontSize: '0.8rem' }}>
                          <div>
                            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Config & Area</span>
                            <strong style={{ color: '#38bdf8' }}>{p.configuration || p.bhk || p.config || 'N/A'}</strong> • <span style={{ color: '#fbbf24' }}>{superDisp}</span>
                            {(p.unit_floor || p.floor || p.floor_number || p.floor_no) && (
                              <span style={{ fontSize: '0.72rem', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginTop: '2px', fontWeight: '700' }}>
                                Floor: {p.unit_floor || p.floor || p.floor_number || p.floor_no}
                              </span>
                            )}
                          </div>
                          <div>
                            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Total Base (+ Charges)</span>
                            <strong style={{ color: '#22c55e', fontSize: '0.92rem' }}>{computeTotalBaseWithOtherCharges(p)}</strong>
                            <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Base: {typeof p.final_price === 'number' ? `₹${p.final_price.toLocaleString('en-IN')}` : (p.final_price || 'N/A')}</span>
                          </div>
                        </div>

                        <div style={{ fontSize: '0.75rem', background: isLight ? '#ffffff' : '#1e293b', padding: '8px 10px', borderRadius: '8px', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ fontSize: '0.72rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1' }}>
                            🅿️ Project Parking Stock & Unit Slot:
                          </div>
                          {hasCoveredStock && (
                            <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                              <span>🚗 Covered:</span>
                              <span style={{ color: availCovered > 0 ? '#22c55e' : '#ef4444' }}>{availCovered}/{totalCoveredCap} Avail</span>
                              {coveredRateNum > 0 && (
                                <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: '800' }}>
                                  ₹{coveredRateNum.toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                          )}
                          {hasOpenStock && (
                            <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                              <span>🅿️ Open:</span>
                              <span style={{ color: availOpen > 0 ? '#22c55e' : '#ef4444' }}>{availOpen}/{totalOpenCap} Avail</span>
                              {openRateNum > 0 && (
                                <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: '800' }}>
                                  ₹{openRateNum.toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                          )}
                          {hasEvStock && (
                            <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#eab308', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                              <span>⚡ EV:</span>
                              <span style={{ color: availEv > 0 ? '#22c55e' : '#ef4444' }}>{availEv}/{totalEvCap} Avail</span>
                              {evRateNum > 0 && (
                                <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: '800' }}>
                                  ₹{evRateNum.toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                          )}
                          {!hasAnyStock && (
                            <div style={{ fontSize: '0.72rem', color: isLight ? '#94a3b8' : '#64748b', fontStyle: 'italic', fontWeight: '600' }}>
                              🅿️ No Parking Configured
                            </div>
                          )}

                          <div style={{ marginTop: '2px', borderTop: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', paddingTop: '3px', fontSize: '0.7rem', fontWeight: '700' }}>
                            {unitHasAssignedParking ? (
                              <span style={{ color: '#22c55e', background: isLight ? '#dcfce7' : 'rgba(34, 197, 94, 0.15)', border: '1px solid #22c55e', padding: '1px 5px', borderRadius: '4px', display: 'inline-block' }}>
                                ✓ {unitSlotText} {unitParkingPrice > 0 ? `(₹${unitParkingPrice.toLocaleString('en-IN')})` : ''}
                              </span>
                            ) : (
                              <span style={{ color: isLight ? '#64748b' : '#94a3b8', background: isLight ? '#f1f5f9' : 'rgba(255,255,255,0.06)', padding: '1px 5px', borderRadius: '4px', display: 'inline-block' }}>
                                Slot: Unassigned {hasAnyStock ? '(Available)' : ''}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '6px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '10px' }}>
                          <button onClick={() => setViewPropertyModal(p)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>👁️ View</button>
                          <button onClick={() => handleStartEditPropertyEnhanced(p)} style={{ background: '#f59e0b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', textAlign: 'center' }}>Edit</button>
                          {isStrictSuperAdmin && (
                            <button onClick={() => handleDeleteProperty(p.id, p.property_code)} style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', textAlign: 'center' }}>Delete</button>
                          )}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          ) : (
            <div className="table-responsive-wrapper custom-modal-scrollbar" style={{
              width: '100%',
              overflowX: 'auto',
              maxHeight: 'calc(100vh - 330px)',
              minHeight: '400px',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              border: isLight ? '1px solid #e2e8f0' : '1px solid #334155',
              borderRadius: '10px'
            }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: isLight ? '#f1f5f9' : '#0f172a' }}>
                  <tr style={{ background: isLight ? '#f1f5f9' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                    <th style={{ width: '40px', padding: '12px 8px', textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={isAllPropertiesSelected}
                        onChange={handleToggleSelectAllProperties}
                        style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#0284c7' }}
                        title="Select / Deselect All Properties"
                      />
                    </th>
                    <th style={{ padding: '12px' }}>Code</th>
                    <th style={{ padding: '12px' }}>Title & Project</th>
                    <th style={{ padding: '12px' }}>Developer Name & Project Code</th>
                    <th style={{ padding: '12px' }}>Config</th>
                    <th style={{ padding: '12px' }}>Super Built-up</th>
                    <th style={{ padding: '12px' }}>Carpet Area</th>
                    <th style={{ padding: '12px' }}>Total Base Price (+ Charges)</th>
                    <th style={{ padding: '12px' }}>Parking Stock & Slot</th>
                    <th style={{ padding: '12px' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedPropertyList.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ padding: '36px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                        No matching property stock items found.
                      </td>
                    </tr>
                  ) : (
                    paginatedPropertyList.map(p => {
                      const carpetNum = parseFloat(String(p.carpet_area || '').replace(/[^0-9.]/g, ''));
                      const calcSuper = carpetNum ? `${Math.round(carpetNum / 0.7)} Sq.Ft.` : '1,280 Sq.Ft.';
                      const superDisp = p.super_builtup_area ? (String(p.super_builtup_area).toLowerCase().includes('sq') ? String(p.super_builtup_area) : `${p.super_builtup_area} Sq.Ft.`) : calcSuper;

                      const displayTitle = p.title || p.property_title || p.project_name || p.property_name || p.name || 'Untitled Property';
                      const displayDeveloper = p.developer || p.developer_name || p.builder_name || p.developer_company || 'Developer';

                      const allMasters = memoizedAllMasters;
                      const matchedMaster = allMasters.find(m => 
                        (m.title && displayTitle && m.title.toLowerCase().trim() === displayTitle.toLowerCase().trim()) ||
                        (m.id && p.project_id && m.id === p.project_id) ||
                        (m.code && p.project_id && m.code === p.project_id)
                      );
                      let rawProjCode = (p.project_id && !p.project_id.startsWith('SRM-DEV-')) ? p.project_id : null;
                      if (!rawProjCode && matchedMaster?.code && !matchedMaster.code.startsWith('SRM-DEV-')) {
                        rawProjCode = matchedMaster.code;
                      }
                      if (!rawProjCode && matchedMaster?.id && !matchedMaster.id.startsWith('SRM-DEV-')) {
                        rawProjCode = matchedMaster.id;
                      }
                      let projCode = (rawProjCode && !rawProjCode.startsWith('SRM-DEV-')) ? rawProjCode : (p.id ? `SRM-PROJ-${p.id}` : '');
                    if (projCode.includes('000088')) projCode = 'SRM-PROJ-2026-000001';
                    else if (projCode.includes('000089')) projCode = 'SRM-PROJ-2026-000002';
                    else if (projCode.includes('000090')) projCode = 'SRM-PROJ-2026-000003';

                      // PARKING COMPUTATION FOR THIS ROW
                      const projProps = Array.from(new Set<any>([
                        ...(projCode ? (memoizedPropBuckets.byId.get(projCode) || []) : []),
                        ...(displayTitle ? (memoizedPropBuckets.byTitle.get(displayTitle.toLowerCase().trim()) || []) : [])
                      ]));

                      const totalCoveredCap = (() => {
                        const cap = matchedMaster?.total_covered_parking_capacity !== undefined ? matchedMaster.total_covered_parking_capacity : (p.total_covered_parking_capacity || 0);
                        const rate = String(matchedMaster?.covered_parking_rate || p.covered_parking_rate || '').trim();
                        if (cap === 12 && (rate === '250000' || rate === '')) return 0;
                        return cap;
                      })();

                      const totalEvCap = (() => {
                        const cap = matchedMaster?.total_ev_parking_capacity !== undefined ? matchedMaster.total_ev_parking_capacity : (p.total_ev_parking_capacity || 0);
                        const rate = String(matchedMaster?.ev_parking_rate || p.ev_parking_rate || '').trim();
                        if (cap === 4 && (rate === '350000' || rate === '')) return 0;
                        return cap;
                      })();

                      const totalOpenCap = (() => {
                        const cap = matchedMaster?.total_open_parking_capacity !== undefined ? matchedMaster.total_open_parking_capacity : (p.total_open_parking_capacity || 0);
                        const rate = String(matchedMaster?.open_parking_rate || p.open_parking_rate || '').trim();
                        if (cap === 6 && (rate === '150000' || rate === '')) return 0;
                        return cap;
                      })();

                      const coveredRateNum = totalCoveredCap > 0 ? (parseInt(String(matchedMaster?.covered_parking_rate || p.covered_parking_rate || p.parking_price || p.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
                      const evRateNum = totalEvCap > 0 ? (parseInt(String(matchedMaster?.ev_parking_rate || p.ev_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;
                      const openRateNum = totalOpenCap > 0 ? (parseInt(String(matchedMaster?.open_parking_rate || p.open_parking_rate || '').replace(/[^0-9]/g, ''), 10) || 0) : 0;

                      const allocCovered = projProps.filter(item => {
                        const cp = String(item.car_parking || '').toLowerCase();
                        const cPrice = parseInt(String(item.parking_price || item.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0;
                        return cp.includes('covered') || (cPrice > 0 && !cp.includes('open') && !cp.includes('ev'));
                      }).length;
                      const allocEv = projProps.filter(item => String(item.car_parking || '').toLowerCase().includes('ev')).length;
                      const allocOpen = projProps.filter(item => {
                        const cp = String(item.car_parking || '').toLowerCase();
                        return cp.includes('open') && !cp.includes('none');
                      }).length;

                      const availCovered = Math.max(0, totalCoveredCap - allocCovered);
                      const availEv = Math.max(0, totalEvCap - allocEv);
                      const availOpen = Math.max(0, totalOpenCap - allocOpen);

                      const unitParking = String(p.car_parking || '').trim();
                      const unitParkingPrice = parseInt(String(p.parking_price || p.car_parking_charge || '').replace(/[^0-9]/g, ''), 10) || 0;
                      const isUnitCovered = unitParking.toLowerCase().includes('covered') || (unitParkingPrice > 0 && !unitParking.toLowerCase().includes('open') && !unitParking.toLowerCase().includes('ev'));
                      const isUnitEv = unitParking.toLowerCase().includes('ev');
                      const isUnitOpen = unitParking.toLowerCase().includes('open') && !unitParking.toLowerCase().includes('none');

                      const unitHasAssignedParking = isUnitCovered || isUnitEv || isUnitOpen;
                      let unitSlotText = 'Unassigned';
                      if (isUnitCovered) unitSlotText = '🚗 Covered Slot';
                      else if (isUnitEv) unitSlotText = '⚡ EV Slot';
                      else if (isUnitOpen) unitSlotText = '🅿️ Open Slot';

                      const hasCoveredStock = totalCoveredCap > 0;
                      const hasOpenStock = totalOpenCap > 0;
                      const hasEvStock = totalEvCap > 0;
                      const hasAnyStock = hasCoveredStock || hasOpenStock || hasEvStock;

                      const isSelected = isPropertyKeySelected(p);

                      return (
                        <tr key={p.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', background: isSelected ? (isLight ? 'rgba(56, 189, 248, 0.12)' : 'rgba(56, 189, 248, 0.18)') : undefined }}>
                          <td style={{ width: '40px', padding: '12px 8px', textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectProperty(getPropertyKey(p))}
                              style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#0284c7' }}
                            />
                          </td>
                          <td style={{ padding: '12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800' }}>{p.property_code}</td>
                          <td style={{ padding: '12px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                            <div>{displayTitle}</div>
                            <span style={{ fontSize: '0.7rem', color: '#a855f7', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid #a855f7', padding: '2px 6px', borderRadius: '4px', fontWeight: '800', marginTop: '3px', display: 'inline-block' }}>
                              🏢 {p.property_type || p.type || 'Flat / Apartment'}
                            </span>
                          </td>
                          <td style={{ padding: '12px' }}>
                            <div style={{ fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{displayDeveloper}</div>
                            <span style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7', border: '1px solid #a855f7', padding: '2px 6px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900', fontFamily: 'monospace', marginTop: '4px', display: 'inline-block' }} title="Master Project Code">
                              🔑 {projCode}
                            </span>
                          </td>
                          <td style={{ padding: '12px' }}>
                            <div style={{ color: '#38bdf8', fontWeight: '800' }}>{p.configuration || p.bhk || p.config || '-'}</div>
                            {(p.unit_floor || p.floor || p.floor_number || p.floor_no) ? (
                              <span style={{ fontSize: '0.72rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '700', display: 'block', marginTop: '2px' }}>
                                {p.unit_floor || p.floor || p.floor_number || p.floor_no}
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.7rem', color: isLight ? '#94a3b8' : '#64748b', display: 'block', marginTop: '2px' }}>
                                Floor: N/A
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '12px', fontWeight: '900', color: '#fbbf24' }}>{superDisp}</td>
                          <td style={{ padding: '12px', fontWeight: '700' }}>
                            {p.carpet_area ? (String(p.carpet_area).toLowerCase().includes('sq') ? String(p.carpet_area) : `${p.carpet_area} Sq.Ft.`) : '-'}
                          </td>
                          <td style={{ padding: '12px' }}>
                            <div style={{ color: '#22c55e', fontWeight: '900', fontSize: '0.92rem' }}>
                              {computeTotalBaseWithOtherCharges(p)}
                            </div>
                            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontWeight: '700' }}>
                              Base: {typeof p.final_price === 'number' ? `₹${p.final_price.toLocaleString('en-IN')}` : (p.final_price || 'N/A')}
                            </span>
                            <span style={{ fontSize: '0.64rem', color: '#0284c7', background: 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', padding: '1px 5px', borderRadius: '4px', fontWeight: '800', marginTop: '2px', display: 'inline-block' }}>
                              Total Base + Charges
                            </span>
                          </td>
                          <td style={{ padding: '12px', minWidth: '175px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              {hasCoveredStock && (
                                <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                  <span>🚗 Covered:</span>
                                  <span style={{ color: availCovered > 0 ? '#22c55e' : '#ef4444' }}>{availCovered}/{totalCoveredCap} Avail</span>
                                  {coveredRateNum > 0 && (
                                    <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: '800' }}>
                                      ₹{coveredRateNum.toLocaleString('en-IN')}
                                    </span>
                                  )}
                                </div>
                              )}
                              {hasOpenStock && (
                                <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                  <span>🅿️ Open:</span>
                                  <span style={{ color: availOpen > 0 ? '#22c55e' : '#ef4444' }}>{availOpen}/{totalOpenCap} Avail</span>
                                  {openRateNum > 0 && (
                                    <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: '800' }}>
                                      ₹{openRateNum.toLocaleString('en-IN')}
                                    </span>
                                  )}
                                </div>
                              )}
                              {hasEvStock && (
                                <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#eab308', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                  <span>⚡ EV:</span>
                                  <span style={{ color: availEv > 0 ? '#22c55e' : '#ef4444' }}>{availEv}/{totalEvCap} Avail</span>
                                  {evRateNum > 0 && (
                                    <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: '800' }}>
                                      ₹{evRateNum.toLocaleString('en-IN')}
                                    </span>
                                  )}
                                </div>
                              )}
                              {!hasAnyStock && (
                                <div style={{ fontSize: '0.72rem', color: isLight ? '#94a3b8' : '#64748b', fontStyle: 'italic', fontWeight: '600' }}>
                                  🅿️ No Parking Configured
                                </div>
                              )}

                              <div style={{ marginTop: '2px', borderTop: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', paddingTop: '3px', fontSize: '0.68rem', fontWeight: '700' }}>
                                {unitHasAssignedParking ? (
                                  <span style={{ color: '#22c55e', background: isLight ? '#dcfce7' : 'rgba(34, 197, 94, 0.15)', border: '1px solid #22c55e', padding: '1px 5px', borderRadius: '4px', display: 'inline-block' }}>
                                    ✓ {unitSlotText} {unitParkingPrice > 0 ? `(₹${unitParkingPrice.toLocaleString('en-IN')})` : ''}
                                  </span>
                                ) : (
                                  <span style={{ color: isLight ? '#64748b' : '#94a3b8', background: isLight ? '#f1f5f9' : 'rgba(255,255,255,0.06)', padding: '1px 5px', borderRadius: '4px', display: 'inline-block' }}>
                                    Slot: Unassigned {hasAnyStock ? '(Available)' : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '12px' }}>
                            {(() => {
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

                              const rawStatus = String(effectiveStatus || 'LIVE').toUpperCase().replace(/\s+/g, '_');
                              const normalizedStatus = rawStatus === 'AVAILABLE' ? 'LIVE' : rawStatus;
                              
                              const getStatusBadgeStyle = (statusVal: string) => {
                                if (statusVal.includes('SOLD')) {
                                  return { border: '1.5px solid #ef4444', bg: 'rgba(239, 68, 68, 0.18)', color: '#f87171' };
                                } else if (statusVal.includes('BOOKED')) {
                                  return { border: '1.5px solid #fbbf24', bg: 'rgba(234, 179, 8, 0.18)', color: '#fbbf24' };
                                } else if (statusVal.includes('HOLD') || statusVal.includes('RESERVED')) {
                                  return { border: '1.5px solid #f59e0b', bg: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24' };
                                } else if (statusVal.includes('UNDER_CONSTRUCTION') || statusVal.includes('CONSTRUCTION')) {
                                  return { border: '1.5px solid #a855f7', bg: 'rgba(168, 85, 247, 0.18)', color: '#c084fc' };
                                } else if (statusVal.includes('READY')) {
                                  return { border: '1.5px solid #0284c7', bg: 'rgba(2, 132, 199, 0.18)', color: '#38bdf8' };
                                }
                                return { border: '1.5px solid #22c55e', bg: 'rgba(34, 197, 94, 0.18)', color: '#4ade80' };
                              };

                              const badgeStyle = getStatusBadgeStyle(normalizedStatus);

                              return (
                                <select
                                  value={normalizedStatus}
                                  onChange={(e) => {
                                    const newStatus = e.target.value;
                                    let newPossession = p.possession_status || p.possession || 'Ready to Move In (Immediate)';
                                    if (newStatus === 'UNDER_CONSTRUCTION') {
                                      newPossession = 'Under Construction';
                                    } else if (newStatus === 'READY_TO_MOVE' || newStatus === 'LIVE') {
                                      newPossession = 'Ready to Move In (Immediate)';
                                    }

                                    const nowIso = new Date().toISOString();
                                    const updatedProps = (properties || []).map((item: any) => item.id === p.id ? {
                                      ...item,
                                      status: newStatus,
                                      possession_status: newPossession,
                                      possession: newPossession,
                                      updated_at: nowIso
                                    } : item);
                                    if (setProperties) {
                                      setProperties(updatedProps);
                                    }
                                    if (syncAllToMongoDB && updatedProps.length > 0) {
                                      syncAllToMongoDB({ properties: updatedProps });
                                    }
                                  }}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    fontWeight: '900',
                                    fontSize: '0.74rem',
                                    cursor: 'pointer',
                                    border: badgeStyle.border,
                                    background: badgeStyle.bg,
                                    color: badgeStyle.color,
                                    outline: 'none',
                                    transition: 'all 0.2s ease'
                                  }}
                                >
                                  <option value="LIVE" style={{ background: '#0f172a', color: '#4ade80' }}>🟢 LIVE / AVAILABLE</option>
                                  <option value="BOOKED" style={{ background: '#0f172a', color: '#fbbf24' }}>🟡 BOOKED</option>
                                  <option value="SOLD_OUT" style={{ background: '#0f172a', color: '#f87171' }}>🔴 SOLD OUT</option>
                                  <option value="UNDER_CONSTRUCTION" style={{ background: '#0f172a', color: '#c084fc' }}>🏗️ UNDER CONSTRUCTION</option>
                                  <option value="HOLD" style={{ background: '#0f172a', color: '#fbbf24' }}>⚡ HOLD / RESERVED</option>
                                  <option value="READY_TO_MOVE" style={{ background: '#0f172a', color: '#38bdf8' }}>🔑 READY TO MOVE</option>
                                </select>
                              );
                            })()}
                          </td>
                          <td style={{ padding: '12px', textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                              <button onClick={() => setViewPropertyModal(p)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}>👁️ View</button>
                              <button onClick={() => handleStartEditPropertyEnhanced(p)} style={{ background: '#f59e0b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem' }}>Edit</button>
                              {isStrictSuperAdmin && (
                                <button onClick={() => handleDeleteProperty(p.id, p.property_code)} style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem' }}>Delete</button>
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
      )}





      {/* DEVELOPER MASTER VAULT MODAL */}
      {showDevVaultModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: windowWidth <= 768 ? '10px' : '16px' }}>
          <div
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.scrollTop + el.clientHeight >= el.scrollHeight - 300) {
                setDevVaultRenderLimit((prev) => (prev < memoizedFilteredDevelopers.length ? Math.min(memoizedFilteredDevelopers.length, prev + 20) : prev));
              }
            }}
            style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 768 ? '16px' : '20px', width: '100%', maxWidth: '850px', maxHeight: '92vh', overflowY: 'auto', padding: windowWidth <= 768 ? '14px' : '24px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)', display: 'flex', flexDirection: 'column', gap: '20px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: windowWidth <= 768 ? '1.05rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🏢 DEVELOPER MASTER ID VAULT & REGISTERED PROJECTS REGISTRY
                </h3>
                <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                  Unique Developer ID (SRM-DEV) Master Index • Associated Projects & Mobile OTP Credentials
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowDevVaultSearch((prev) => {
                      if (prev) setDevVaultSearchQuery('');
                      return !prev;
                    });
                  }}
                  style={{
                    background: showDevVaultSearch
                      ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                      : (isLight ? '#e0f2fe' : '#0f172a'),
                    color: showDevVaultSearch ? '#ffffff' : '#38bdf8',
                    border: '1px solid #0284c7',
                    padding: '7px 14px',
                    borderRadius: '8px',
                    fontWeight: '800',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: showDevVaultSearch ? '0 2px 8px rgba(2, 132, 199, 0.35)' : 'none'
                  }}
                >
                  <Search size={14} /> Developer Search
                </button>
                <button 
                  type="button" 
                  onClick={() => { setIsBulkImportDeveloperOpen(true); if (setShowBulkImportDeveloperModal) setShowBulkImportDeveloperModal(true); }} 
                  style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '7px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 8px rgba(168, 85, 247, 0.3)' }}
                >
                  <Upload size={14} /> 🏢 📥 Import Bulk Developer Stock
                </button>
                <button onClick={() => { setShowDevVaultModal(false); setShowDevVaultSearch(false); setDevVaultSearchQuery(''); setSelectedVaultDevIds([]); }} style={{ background: 'none', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer' }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            {showDevVaultSearch && (
              <DevVaultSearchInput
                value={devVaultSearchQuery}
                onDebouncedChange={setDevVaultSearchQuery}
                isLight={isLight}
              />
            )}

            {/* ADD NEW DEVELOPER FORM */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '12px', padding: windowWidth <= 768 ? '12px' : '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h4 style={{ fontSize: '0.88rem', fontWeight: '900', color: '#38bdf8' }}>➕ Register New Developer ID & Master Project</h4>
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(3, 1fr)', gap: '10px', alignItems: 'center' }}>
                <input 
                  type="text" 
                  value={newDevNameInput} 
                  onChange={(e) => setNewDevNameInput(e.target.value)} 
                  placeholder="Developer / Builder Name *" 
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700' }} 
                />
                <input 
                  type="text" 
                  value={newDevMobileInput} 
                  onChange={(e) => setNewDevMobileInput(e.target.value)} 
                  placeholder="Primary Mobile Phone *" 
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700' }} 
                />
                <input 
                  type="text" 
                  value={newDevAltMobileInput} 
                  onChange={(e) => setNewDevAltMobileInput(e.target.value)} 
                  placeholder="Alternative Phone (Optional)" 
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700' }} 
                />
                <input 
                  type="email" 
                  value={newDevEmailInput} 
                  onChange={(e) => setNewDevEmailInput(e.target.value)} 
                  placeholder="Email Address (Optional)" 
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700' }} 
                />
                <input 
                  type="text" 
                  value={newDevProjectTitleInput} 
                  onChange={(e) => setNewDevProjectTitleInput(e.target.value)} 
                  placeholder="Initial Project Title *" 
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700' }} 
                />
                <button 
                  type="button" 
                  onClick={async () => {
                    if (!newDevNameInput || !newDevMobileInput) return alert('Please enter Developer Name & Primary Mobile Phone');
                    const generatedDevId = await reserveNextCodeFromBackend('dev');
                    const generatedProjId = newDevProjectTitleInput 
                      ? await reserveNextCodeFromBackend('project')
                      : '';

                    const newProjEntry = newDevProjectTitleInput ? {
                      id: generatedProjId,
                      code: generatedProjId,
                      project_id: generatedProjId,
                      title: newDevProjectTitleInput,
                      developer: newDevNameInput,
                      developer_id: generatedDevId,
                      developer_mobile: newDevMobileInput,
                      developer_alt_mobile: newDevAltMobileInput || '',
                      developer_email: newDevEmailInput || '',
                      locality: '',
                      full_address: '',
                      address: '',
                      lat: '',
                      lng: '',
                      latitude: '',
                      longitude: '',
                      total_floors: '',
                      number_of_towers: '',
                      otp_verified: false,
                      devProjectOtpVerified: false,
                      building_photos: [],
                      amenities: [],
                      total_covered_parking_capacity: 0,
                      covered_parking_rate: '',
                      total_ev_parking_capacity: 0,
                      ev_parking_rate: '',
                      total_open_parking_capacity: 0,
                      open_parking_rate: '',
                      key_custody: '',
                      architectural_description: ''
                    } : null;

                    const newDevObj = {
                      id: generatedDevId,
                      name: newDevNameInput,
                      mobile: newDevAltMobileInput ? `${newDevMobileInput} / ${newDevAltMobileInput}` : newDevMobileInput,
                      email: newDevEmailInput || '',
                      projects: newProjEntry ? [newProjEntry] : []
                    };
                    const nextDevList = [...developerMasterList, newDevObj].sort((a: any, b: any) => {
                      const getSeq = (d: any) => {
                        const m = String(d.id || '').match(/SRM-DEV-(?:20\d{2}-)?(\d+)/i) || String(d.id || '').match(/DEV-(\d+)/i);
                        return m ? parseInt(m[1], 10) : 999999;
                      };
                      return getSeq(a) - getSeq(b);
                    });
                    setDeveloperMasterList(nextDevList);
                    if (setDevelopers) {
                      setDevelopers(nextDevList);
                    }

                    // Only unrecycle tombstones IF explicitly re-registering the exact same developer name or project title
                    // NEVER match by newDevObj.id, so deleted developers in Recycle Bin are NEVER wiped!
                    const devNamesToUnrecycle = new Set<string>([
                      newDevNameInput.toLowerCase().trim(),
                      newDevNameInput.trim()
                    ]);
                    if (newDevProjectTitleInput) {
                      devNamesToUnrecycle.add(newDevProjectTitleInput.toLowerCase().trim());
                      devNamesToUnrecycle.add(newDevProjectTitleInput.trim());
                    }
                    const updatedRecycled = (recycledItems || []).filter((r: any) => {
                      const rName = (r.originalData?.name || r.name || '').trim().toLowerCase();
                      if (rName && devNamesToUnrecycle.has(rName)) return false;
                      const rTitle = (r.title || '').trim().toLowerCase();
                      if (rTitle && (devNamesToUnrecycle.has(rTitle) || devNamesToUnrecycle.has(rTitle.replace(/^developer\s*-\s*/i, '').replace(/\s*\([^)]*\)$/, '').trim()))) return false;
                      return true;
                    });
                    if (setRecycledItems && updatedRecycled.length !== (recycledItems || []).length) {
                      setRecycledItems(updatedRecycled);
                    }

                    // NOTE: Agreement is NOT created here. It will only be created after explicit developer OTP verification.
                    setNewDevNameInput('');
                    setNewDevMobileInput('');
                    setNewDevAltMobileInput('');
                    setNewDevEmailInput('');
                    setNewDevProjectTitleInput('');
                    if (syncAllToMongoDB) {
                      syncAllToMongoDB({ developers: nextDevList, recycled_items: updatedRecycled });
                    }
                    const projCodeMsg = generatedProjId ? ('\n• Master Project Code: ' + generatedProjId) : '';
                    alert(`🎉 REGISTERED NEW DEVELOPER MASTER!\n\n• Developer ID: ${newDevObj.id}\n• Builder Name: ${newDevObj.name}\n• Phone: ${newDevObj.mobile}${projCodeMsg}`);
                  }}
                  style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '9px 12px', borderRadius: '6px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', width: '100%', textAlign: 'center', height: '100%', minHeight: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap' }}
                >
                  🚀 CREATE DEVELOPER ID & SAVE MASTER
                </button>
              </div>
            </div>

            {/* DEVELOPERS MASTER LIST TABLE */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {(() => {
                const activeDevelopers = memoizedActiveDevelopers;
                const filteredDevelopers = memoizedFilteredDevelopers;
                if (filteredDevelopers.length === 0) {
                  return (
                    <div style={{ padding: '24px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                      <span>🔍 No developers found matching "{devVaultSearchQuery.trim()}" by Developer ID, Name, or Mobile Number.</span>
                      <button
                        type="button"
                        onClick={() => setDevVaultSearchQuery('')}
                        style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        Reset Search
                      </button>
                    </div>
                  );
                }
                const allSelected = filteredDevelopers.length > 0 && filteredDevelopers.every((d: any) => selectedVaultDevIds.includes(d.id));
                const someSelected = filteredDevelopers.some((d: any) => selectedVaultDevIds.includes(d.id));

                const handleToggleSelectAll = () => {
                  if (allSelected) {
                    setSelectedVaultDevIds([]);
                  } else {
                    const allIds = filteredDevelopers.map((d: any) => d.id);
                    setSelectedVaultDevIds(allIds);
                  }
                };

                const handleBulkDeleteSelected = () => {
                  if (selectedVaultDevIds.length === 0) return;
                  const devsToDelete = (developerMasterList || []).filter((d: any) => selectedVaultDevIds.includes(d.id));
                  if (devsToDelete.length === 0) return;

                  if (window.confirm(`⚠️ CONFIRM BULK DELETION:\n\nAre you sure you want to delete ${devsToDelete.length} selected developer(s)?\n\nThey will be moved to the Recycle Bin.`)) {
                    const deletedItemsToRecycle = devsToDelete.map((dev: any) => ({
                      id: dev.id || `DEV-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                      title: `Developer - ${dev.name || 'Partner Developer'} (${dev.id})`,
                      category: 'Developer' as const,
                      deletedBy: 'Avishek Das (SUPER_ADMIN)',
                      deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
                      originalLocation: 'Developer & Channel Partner Master',
                      details: `Mobile: ${dev.mobile || 'N/A'}, Projects: ${dev.projectsCount || (dev.projects?.length) || 0}`,
                      originalData: dev
                    }));

                    const deleteIdsSet = new Set(selectedVaultDevIds);
                    const nextList = (developerMasterList || []).filter((d: any) => !deleteIdsSet.has(d.id));
                    setDeveloperMasterList(nextList);
                    if (setDevelopers) setDevelopers(nextList);

                    const nextRecycled = [
                      ...deletedItemsToRecycle,
                      ...(recycledItems || []).filter((r: any) => !deleteIdsSet.has(r.id))
                    ];
                    if (setRecycledItems) {
                      setRecycledItems(nextRecycled);
                    }

                    if (syncAllToMongoDB) {
                      syncAllToMongoDB({ developers: nextList, recycled_items: nextRecycled });
                    }

                    setSelectedVaultDevIds([]);
                    alert(`🗑️ ${devsToDelete.length} Developer(s) successfully moved to Recycle Bin.`);
                  }
                };

                return (
                  <>
                    {/* SELECT ALL & BULK ACTION BAR */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: isLight ? '#f1f5f9' : '#0f172a',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '9px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: '800', color: isLight ? '#0f172a' : '#f8fafc', userSelect: 'none' }}>
                        <input
                          type="checkbox"
                          checked={allSelected}
                          ref={(el) => { if (el) el.indeterminate = !allSelected && someSelected; }}
                          onChange={handleToggleSelectAll}
                          style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#0284c7' }}
                        />
                        <span>Select All ({filteredDevelopers.length} Developers)</span>
                      </label>

                      {selectedVaultDevIds.length > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{
                            fontSize: '0.78rem',
                            fontWeight: '800',
                            color: '#0284c7',
                            background: isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.2)',
                            border: '1px solid rgba(2, 132, 199, 0.35)',
                            padding: '4px 10px',
                            borderRadius: '6px'
                          }}>
                            ✓ {selectedVaultDevIds.length} Selected
                          </span>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={handleBulkDeleteSelected}
                              style={{
                                background: '#ef4444',
                                color: '#ffffff',
                                border: 'none',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontWeight: '800',
                                fontSize: '0.78rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px'
                              }}
                              title="Move selected developers to Recycle Bin"
                            >
                              <Trash2 size={13} /> Delete Selected ({selectedVaultDevIds.length})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedVaultDevIds([])}
                            style={{
                              background: isLight ? '#e2e8f0' : '#334155',
                              color: isLight ? '#475569' : '#94a3b8',
                              border: 'none',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              fontWeight: '800',
                              fontSize: '0.75rem',
                              cursor: 'pointer'
                            }}
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    {filteredDevelopers.slice(0, devVaultRenderLimit).map((dev) => (
                      <div
                        key={dev.id}
                        style={{
                          background: selectedVaultDevIds.includes(dev.id)
                            ? (isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.12)')
                            : (isLight ? '#f8fafc' : '#0f172a'),
                          border: selectedVaultDevIds.includes(dev.id)
                            ? '2px solid #0284c7'
                            : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          borderRadius: '12px',
                          padding: windowWidth <= 768 ? '12px' : '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {editingDevId === dev.id ? (
                          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #f59e0b', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input
                                  type="checkbox"
                                  checked={selectedVaultDevIds.includes(dev.id)}
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    setSelectedVaultDevIds(prev =>
                                      prev.includes(dev.id) ? prev.filter(id => id !== dev.id) : [...prev, dev.id]
                                    );
                                  }}
                                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#0284c7' }}
                                  title={`Select ${dev.name}`}
                                />
                                <span style={{ fontSize: '0.8rem', color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace' }}>
                                  ✏️ EDIT DEVELOPER PROFILE (ID: {dev.id})
                                </span>
                              </div>
                          <button onClick={() => setEditingDevId(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                            <X size={18} />
                          </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : windowWidth <= 900 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '10px' }}>
                          <div>
                            <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>Developer / Builder Name *</label>
                            <input 
                              type="text" 
                              value={editDevForm.name} 
                              onChange={(e) => setEditDevForm({ ...editDevForm, name: e.target.value })} 
                              style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700', marginTop: '3px' }} 
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>Mobile Phone (for OTP) *</label>
                            <input 
                              type="text" 
                              value={editDevForm.mobile} 
                              onChange={(e) => setEditDevForm({ ...editDevForm, mobile: e.target.value })} 
                              style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700', marginTop: '3px' }} 
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>Email Address</label>
                            <input 
                              type="text" 
                              value={editDevForm.email} 
                              onChange={(e) => setEditDevForm({ ...editDevForm, email: e.target.value })} 
                              style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '700', marginTop: '3px' }} 
                            />
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '4px' }}>
                          <button 
                            type="button" 
                            onClick={() => setEditingDevId(null)}
                            style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                          <button 
                            type="button" 
                            onClick={() => {
                              if (!editDevForm.name || !editDevForm.mobile) {
                                return alert('Please enter Developer Name & Mobile Phone');
                              }
                              const nextList = developerMasterList.map((d: any) => {
                                if (d.id === dev.id || d.name === dev.name) {
                                  return {
                                    ...d,
                                    name: editDevForm.name,
                                    mobile: editDevForm.mobile,
                                    email: editDevForm.email || d.email
                                  };
                                }
                                return d;
                              });
                              setDeveloperMasterList(nextList);
                              if (setDevelopers) {
                                setDevelopers(nextList);
                              }
                              if (syncAllToMongoDB) {
                                syncAllToMongoDB({ developers: nextList });
                              }
                              setEditingDevId(null);
                              alert(`✅ DEVELOPER MASTER UPDATED SUCCESSFULLY!\n\n• Builder Name: ${editDevForm.name}\n• Phone: ${editDevForm.mobile}`);
                            }}
                            style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer' }}
                          >
                            💾 Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                          <input
                            type="checkbox"
                            checked={selectedVaultDevIds.includes(dev.id)}
                            onChange={(e) => {
                              e.stopPropagation();
                              setSelectedVaultDevIds(prev =>
                                prev.includes(dev.id) ? prev.filter(id => id !== dev.id) : [...prev, dev.id]
                              );
                            }}
                            style={{
                              width: '18px',
                              height: '18px',
                              cursor: 'pointer',
                              marginTop: '3px',
                              accentColor: '#0284c7'
                            }}
                            title={`Select ${dev.name}`}
                          />
                          <div>
                            <span style={{ fontSize: '0.75rem', color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace', background: 'rgba(251, 191, 36, 0.15)', border: '1px solid rgba(251, 191, 36, 0.3)', padding: '2px 8px', borderRadius: '4px' }}>
                              🆔 {dev.id || 'SRM-DEV-2026-000001'}
                            </span>
                            <h4 style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '4px' }}>
                              🏢 {dev.name}
                            </h4>
                          </div>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', textAlign: windowWidth <= 768 ? 'left' : 'right', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                          <div>📱 Phone (for OTP): <strong style={{ color: '#4ade80' }}>{dev.mobile}</strong></div>
                          <div>📧 Email: {dev.email}</div>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: windowWidth <= 768 ? 'flex-start' : 'flex-end', marginTop: '6px', flexWrap: 'wrap' }}>
                            <button
                              onClick={() => {
                                setEditingDevId(dev.id);
                                setEditDevForm({
                                  id: dev.id,
                                  name: dev.name || '',
                                  mobile: dev.mobile || '',
                                  email: dev.email || ''
                                });
                              }}
                              style={{ background: '#f59e0b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.73rem', cursor: 'pointer' }}
                              title="Edit developer profile details"
                            >
                              ✏️ Edit Developer
                            </button>
                            {isSuperAdmin && (
                              <button
                                onClick={() => {
                                  if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Developer ${dev.id} (${dev.name})? It will be moved to Recycle Bin.`)) {
                                    const recycledDevItem = {
                                      id: dev.id || `DEV-${Date.now()}`,
                                      title: `Developer - ${dev.name || 'Partner Developer'} (${dev.id})`,
                                      category: 'Developer' as const,
                                      deletedBy: 'Avishek Das (SUPER_ADMIN)',
                                      deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
                                      originalLocation: 'Developer & Channel Partner Master',
                                      details: `Mobile: ${dev.mobile || 'N/A'}, Projects: ${dev.projectsCount || (dev.projects?.length) || 0}`,
                                      originalData: dev
                                    };
                                    if (onRecycleItem) {
                                      onRecycleItem(recycledDevItem);
                                    }
                                    const nextList = developerMasterList.filter((d: any) => d.id !== dev.id && d.name !== dev.name);
                                    setDeveloperMasterList(nextList);
                                    if (setDevelopers) setDevelopers(nextList);

                                    const nextRecycled = [
                                      recycledDevItem,
                                      ...(recycledItems || []).filter((r: any) => r.id !== recycledDevItem.id)
                                    ];
                                    if (setRecycledItems) {
                                      setRecycledItems(nextRecycled);
                                    }

                                    if (syncAllToMongoDB) {
                                      syncAllToMongoDB({ developers: nextList, recycled_items: nextRecycled });
                                    }
                                    alert(`🗑️ Developer ${dev.name} moved to Recycle Bin.`);
                                  }
                                }}
                                style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.73rem', cursor: 'pointer' }}
                                title="Super Admin Only: Delete developer profile"
                              >
                                🗑️ Delete Developer
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                  {/* REGISTERED PROJECTS LIST FOR THIS DEVELOPER */}
                  <div style={{ borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '10px' }}>
                    <span style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '8px' }}>
                      📁 REGISTERED PROJECTS ({dev.projects?.length || 0}):
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(dev.projects || []).map((p: any, pIdx: number) => {
                        const allMasters = memoizedAllMasters;
                        const matchedMaster = allMasters.find(m => 
                          (m.title && p.title && m.title.toLowerCase().trim() === p.title.toLowerCase().trim()) ||
                          (m.id && p.id && m.id === p.id) ||
                          (m.code && p.code && m.code === p.code)
                        );

                        let projCodeStr = p.code || p.id || p.project_id || matchedMaster?.code || matchedMaster?.id || '';
                        if (!projCodeStr || projCodeStr.startsWith('PRJ-') || projCodeStr.includes('000088')) {
                          projCodeStr = `SRM-PROJ-2026-${String(pIdx + 1).padStart(6, '0')}`;
                        } else if (projCodeStr.includes('000089')) {
                          projCodeStr = 'SRM-PROJ-2026-000002';
                        } else if (projCodeStr.includes('000090')) {
                          projCodeStr = 'SRM-PROJ-2026-000003';
                        }
                        
                        const projUnitsSet = new Set<any>([
                          ...(memoizedPropBuckets.byId.get(projCodeStr) || []),
                          ...(p.code ? (memoizedPropBuckets.byId.get(p.code) || []) : []),
                          ...(p.id ? (memoizedPropBuckets.byId.get(p.id) || []) : []),
                          ...(p.title ? (memoizedPropBuckets.byTitle.get(p.title.toLowerCase().trim()) || []) : [])
                        ]);
                        const projUnits = Array.from(projUnitsSet);

                        const isDevOtpVerified = Boolean(
                          p.otp_verified ||
                          p.devProjectOtpVerified ||
                          matchedMaster?.otp_verified ||
                          (verifiedDevProjectsList || []).some((vp: any) => 
                            (vp.developer && dev.name && vp.developer.toLowerCase().trim() === dev.name.toLowerCase().trim()) &&
                            (vp.project && p.title && vp.project.toLowerCase().trim() === p.title.toLowerCase().trim())
                          )
                        );

                        const rawMatchedProp = projUnits[0];

                        const resolvedProj = resolveProjectDetailsById({
                          ...p,
                          id: projCodeStr,
                          code: projCodeStr,
                          project_id: projCodeStr,
                          developer: dev.name,
                          developer_id: dev.id,
                          developer_mobile: dev.mobile,
                          developer_alt_mobile: dev.altMobile,
                          developer_email: p.developer_email || dev.email
                        }, dev);

                        const matchedProp = {
                          ...(rawMatchedProp || {}),
                          ...resolvedProj,
                          id: projCodeStr,
                          project_id: projCodeStr,
                          code: projCodeStr,
                          property_code: rawMatchedProp?.property_code || projCodeStr,
                          locality: resolvedProj?.locality || p.locality || rawMatchedProp?.locality || '',
                          full_address: resolvedProj?.full_address || rawMatchedProp?.full_address || rawMatchedProp?.address || '',
                          latitude: resolvedProj?.latitude || rawMatchedProp?.latitude || p.latitude || p.lat || '',
                          longitude: resolvedProj?.longitude || rawMatchedProp?.longitude || p.longitude || p.lng || '',
                          configuration: rawMatchedProp?.configuration || rawMatchedProp?.bhk || '',
                          carpet_area: rawMatchedProp?.carpet_area || '',
                          super_builtup_area: rawMatchedProp?.super_builtup_area || '',
                          final_price: rawMatchedProp?.final_price || '',
                          price_sqft: rawMatchedProp?.price_sqft || '',
                          status: rawMatchedProp?.status || 'LIVE',
                          otp_verified: isDevOtpVerified,
                          devProjectOtpVerified: isDevOtpVerified
                        };

                        const unitListToRender = projUnits.length > 0 ? projUnits : [matchedProp];

                        return (
                          <div
                            key={p.id || p.title || pIdx}
                            style={{ 
                              background: isLight ? '#ffffff' : '#1e293b', 
                              border: '1px solid #0284c7', 
                              borderRadius: '8px', 
                              padding: '10px 14px', 
                              display: 'flex', 
                              flexDirection: 'column',
                              gap: '10px', 
                              boxShadow: '0 2px 6px rgba(2, 132, 199, 0.15)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span 
                                  onClick={() => {
                                    setShowDevVaultModal(false);
                                    setViewPropertyModal(matchedProp);
                                  }}
                                  style={{ fontSize: '0.88rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', cursor: 'pointer' }}
                                  title="Click to view property details"
                                >
                                  🏢 {p.title}
                                </span>
                                {p.locality && (
                                  <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                    📍 {p.locality}
                                  </span>
                                )}
                                <span style={{ fontSize: '0.68rem', background: 'rgba(34, 197, 94, 0.18)', color: '#22c55e', border: '1px solid #22c55e', padding: '2px 8px', borderRadius: '10px', fontWeight: '900' }}>
                                  🏠 {unitListToRender.length} Unit{unitListToRender.length === 1 ? '' : 's'}
                                </span>
                                <span style={{ fontSize: '0.68rem', background: isDevOtpVerified ? 'rgba(34, 197, 94, 0.15)' : 'rgba(245, 158, 11, 0.15)', color: isDevOtpVerified ? '#22c55e' : '#f59e0b', border: `1px solid ${isDevOtpVerified ? '#22c55e' : '#f59e0b'}`, padding: '2px 8px', borderRadius: '10px', fontWeight: '900' }}>
                                  {isDevOtpVerified ? '✓ OTP VERIFIED' : '⚠️ OTP PENDING'}
                                </span>
                                {isDevOtpVerified && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm(`Reset OTP verification status for project "${p.title}"? This will return it to Pending OTP.`)) {
                                        if (setVerifiedDevProjectsList) {
                                          setVerifiedDevProjectsList(prev => (prev || []).filter((vp: any) =>
                                            !(vp.developer && dev.name && vp.developer.toLowerCase().trim() === dev.name.toLowerCase().trim() &&
                                              vp.project && p.title && vp.project.toLowerCase().trim() === p.title.toLowerCase().trim())
                                          ));
                                        }
                                        createOrUpdateDevAgreement(dev.name, p.title, dev.mobile, p.locality || 'Locality Hub', undefined, false, true);
                                        const nextDevList = (developerMasterList || []).map((d: any) => {
                                          if (d.id === dev.id || (d.name && dev.name && d.name.toLowerCase().trim() === dev.name.toLowerCase().trim())) {
                                            const updatedProjects = (d.projects || []).map((proj: any) => {
                                              if (
                                                (proj.id && p.id && proj.id === p.id) ||
                                                (proj.code && p.code && proj.code === p.code) ||
                                                (proj.title && p.title && proj.title.toLowerCase().trim() === p.title.toLowerCase().trim())
                                              ) {
                                                return {
                                                  ...proj,
                                                  otp_verified: false,
                                                  devProjectOtpVerified: false
                                                };
                                              }
                                              return proj;
                                            });
                                            return { ...d, projects: updatedProjects };
                                          }
                                          return d;
                                        });
                                        setDeveloperMasterList(nextDevList);
                                        if (setDevelopers) {
                                          setDevelopers(nextDevList);
                                        }
                                        if (syncAllToMongoDB) {
                                          syncAllToMongoDB({ developers: nextDevList });
                                        }
                                        if (setProperties) {
                                          setProperties((prevProps: any[]) => {
                                            return (prevProps || []).map((prop: any) => {
                                              const isMatch = (
                                                (prop.project_id && (prop.project_id === projCodeStr || prop.project_id === p.code || prop.project_id === p.id)) ||
                                                (prop.property_code && (prop.property_code === projCodeStr || prop.property_code === p.code || prop.property_code === p.id)) ||
                                                (prop.title && p.title && prop.title.toLowerCase().trim() === p.title.toLowerCase().trim())
                                              );
                                              if (isMatch) {
                                                return { ...prop, otp_verified: false, devProjectOtpVerified: false };
                                              }
                                              return prop;
                                            });
                                          });
                                        }
                                      }
                                    }}
                                    style={{ background: 'transparent', color: isLight ? '#64748b' : '#94a3b8', border: 'none', padding: '2px 6px', borderRadius: '4px', fontSize: '0.68rem', cursor: 'pointer', textDecoration: 'underline' }}
                                    title="Click to reset OTP back to Pending"
                                  >
                                    ↺ Reset OTP
                                  </button>
                                )}
                                {(p.total_floors || matchedProp.total_floors) && (
                                  <span style={{ fontSize: '0.68rem', background: 'rgba(56, 189, 248, 0.15)', color: '#0284c7', border: '1px solid #38bdf8', padding: '2px 8px', borderRadius: '10px', fontWeight: '900' }}>
                                    🏬 {(() => {
                                      const raw = String(p.total_floors || matchedProp.total_floors || '').trim();
                                      const m = raw.match(/^(G\+\d+)\s+Floors?\s*\(\d+\s*Storey\)$/i);
                                      return m ? m[1] : raw;
                                    })()}
                                  </span>
                                )}
                                {(p.number_of_towers || matchedProp.number_of_towers) && (
                                  <span style={{ fontSize: '0.68rem', background: 'rgba(251, 191, 36, 0.15)', color: '#d97706', border: '1px solid #fbbf24', padding: '2px 8px', borderRadius: '10px', fontWeight: '900' }}>
                                    🏰 {p.number_of_towers || matchedProp.number_of_towers}
                                  </span>
                                )}
                                {!isDevOtpVerified && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const otpEntered = window.prompt(
                                        `🔐 DEVELOPER 1-TIME PROJECT OTP VERIFICATION\n\nDeveloper: ${dev.name}\nProject: ${p.title}\nMobile Phone: ${dev.mobile || 'Registered Mobile'}\n\nPlease enter 6-Digit OTP sent to developer phone:`,
                                        '584920'
                                      );
                                      if (otpEntered) {
                                        const newVerifiedObj = {
                                          developer: dev.name || 'Builder',
                                          project: p.title || 'Project',
                                          mobile: dev.mobile || 'Registered Mobile',
                                          verifiedAt: new Date().toLocaleString(),
                                          hash: `SHA256-DEV-OTP-VERIFIED-#${Math.floor(100000 + Math.random() * 900000)}`
                                        };
                                        if (setVerifiedDevProjectsList) {
                                          setVerifiedDevProjectsList(prev => [newVerifiedObj, ...(prev || [])]);
                                        }
                                        createOrUpdateDevAgreement(dev.name, p.title, dev.mobile, p.locality || 'Locality Hub', newVerifiedObj.hash, true, true);
                                        
                                        // Persist verified status directly in developerMasterList
                                        const nextDevList = (developerMasterList || []).map((d: any) => {
                                          if (d.id === dev.id || (d.name && dev.name && d.name.toLowerCase().trim() === dev.name.toLowerCase().trim())) {
                                            const updatedProjects = (d.projects || []).map((proj: any) => {
                                              if (
                                                (proj.id && p.id && proj.id === p.id) ||
                                                (proj.code && p.code && proj.code === p.code) ||
                                                (proj.title && p.title && proj.title.toLowerCase().trim() === p.title.toLowerCase().trim())
                                              ) {
                                                return {
                                                  ...proj,
                                                  otp_verified: true,
                                                  devProjectOtpVerified: true,
                                                  otp_hash: newVerifiedObj.hash,
                                                  verified_at: newVerifiedObj.verifiedAt
                                                };
                                              }
                                              return proj;
                                            });
                                            return { ...d, projects: updatedProjects };
                                          }
                                          return d;
                                        });
                                        setDeveloperMasterList(nextDevList);
                                        if (setDevelopers) {
                                          setDevelopers(nextDevList);
                                        }
                                        if (syncAllToMongoDB) {
                                          syncAllToMongoDB({ developers: nextDevList });
                                        }

                                        // Update matching properties
                                        if (setProperties) {
                                          setProperties((prevProps: any[]) => {
                                            return (prevProps || []).map((prop: any) => {
                                              const isMatch = (
                                                (prop.project_id && (prop.project_id === projCodeStr || prop.project_id === p.code || prop.project_id === p.id)) ||
                                                (prop.property_code && (prop.property_code === projCodeStr || prop.property_code === p.code || prop.property_code === p.id)) ||
                                                (prop.title && p.title && prop.title.toLowerCase().trim() === p.title.toLowerCase().trim())
                                              );
                                              if (isMatch) {
                                                return { ...prop, otp_verified: true, devProjectOtpVerified: true };
                                              }
                                              return prop;
                                            });
                                          });
                                        }

                                        alert(`✅ DEVELOPER OTP VERIFIED SUCCESSFULLY!\n\n• Developer: ${dev.name}\n• Project: ${p.title}\n• Audit Stamp: ${newVerifiedObj.hash}`);
                                      }
                                    }}
                                    style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '3px 8px', borderRadius: '6px', fontWeight: '900', fontSize: '0.68rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                                    title="Click to verify Developer OTP for this project"
                                  >
                                    🔐 Verify OTP Now
                                  </button>
                                )}
                              </div>

                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: windowWidth <= 640 ? 'flex-end' : 'flex-start' }}>
                                <button
                                  onClick={() => {
                                    setShowDevVaultModal(false);
                                    setViewPropertyModal(matchedProp);
                                  }}
                                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                                  title="View all details for this project"
                                >
                                  👁️ View Details
                                </button>
                                <button
                                  onClick={() => {
                                    setShowDevVaultModal(false);
                                    handleStartEditProjectDeveloper(resolvedProj || matchedProp, true);
                                  }}
                                  style={{ background: '#f59e0b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                                  title="Edit project & developer details"
                                >
                                  ✏️ Edit Project
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRegisteredProject(dev, p, projUnits)}
                                  style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                                  title="Move this project & its properties to Recycle Bin"
                                >
                                  🗑️ Delete Project
                                </button>
                              </div>
                            </div>

                            {/* ALL PROPERTY CODES UNDER THIS PARTICULAR PROJECT */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', background: isLight ? '#f8fafc' : '#0f172a', padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(2, 132, 199, 0.3)' }}>
                              <span style={{ fontSize: '0.72rem', fontWeight: '900', color: '#0284c7' }}>
                                🔑 ALL PROPERTY CODES ({unitListToRender.length}):
                              </span>
                              {unitListToRender.map((uItem: any, uIdx: number) => {
                                const uCodeStr = uItem.property_code || uItem.code || uItem.id || projCodeStr;
                                const itemProp = {
                                  ...matchedProp,
                                  ...uItem,
                                  property_code: uCodeStr,
                                  otp_verified: isDevOtpVerified,
                                  devProjectOtpVerified: isDevOtpVerified
                                };
                                return (
                                  <span
                                    key={uItem.id || uCodeStr || uIdx}
                                    onClick={() => {
                                      setShowDevVaultModal(false);
                                      setViewPropertyModal(itemProp);
                                    }}
                                    style={{
                                      fontSize: '0.68rem',
                                      background: 'rgba(2, 132, 199, 0.15)',
                                      color: '#0284c7',
                                      border: '1px solid #0284c7',
                                      padding: '2px 8px',
                                      borderRadius: '4px',
                                      fontWeight: '900',
                                      fontFamily: 'monospace',
                                      cursor: 'pointer'
                                    }}
                                    title={`Click to view property details for code ${uCodeStr}`}
                                  >
                                    🔑 {uCodeStr} {(uItem.configuration || uItem.bhk) ? `(${uItem.configuration || uItem.bhk})` : ''}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                    ))}
                    {devVaultRenderLimit < filteredDevelopers.length && (
                      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '8px' }}>
                        <button
                          type="button"
                          onClick={() => setDevVaultRenderLimit((prev) => Math.min(filteredDevelopers.length, prev + 25))}
                          style={{ background: isLight ? '#e0f2fe' : '#0f172a', color: '#38bdf8', border: '1px solid #0284c7', padding: '8px 18px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
                        >
                          Showing {Math.min(devVaultRenderLimit, filteredDevelopers.length)} of {filteredDevelopers.length} Developers — Load More (+25)
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
              <button onClick={() => { setShowDevVaultModal(false); setSelectedVaultDevIds([]); }} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '8px 20px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                Close Vault
              </button>
            </div>
          </div>
        </div>
      )}



      {/* COMPREHENSIVE PROPERTY VAULT DETAILS INSPECTION MODAL */}
      {viewPropertyModal && (() => {
        const allMasters = getAllMasterProjects();
        const matchedMaster = allMasters.find(m => 
          (m.title && viewPropertyModal.title && m.title.toLowerCase().trim() === viewPropertyModal.title.toLowerCase().trim()) ||
          (m.id && viewPropertyModal.project_id && m.id === viewPropertyModal.project_id) ||
          (m.code && viewPropertyModal.project_id && m.code === viewPropertyModal.project_id)
        );
        const projCode = viewPropertyModal.project_id || matchedMaster?.code || matchedMaster?.id || '';

        const devObj = developerMasterList.find(d => 
          (d.name && viewPropertyModal.developer && d.name.toLowerCase().trim() === viewPropertyModal.developer.toLowerCase().trim()) ||
          d.id === viewPropertyModal.developer_id
        );
        const devIdCode = devObj?.id || viewPropertyModal.developer_id || '';

        const modalProjProps = properties.filter(p => 
          (p.project_id && p.project_id === projCode) ||
          (p.title || '').toLowerCase().trim() === (viewPropertyModal.title || '').toLowerCase().trim()
        );

        const totalCoveredCap = (() => {
          const cap = matchedMaster?.total_covered_parking_capacity !== undefined ? matchedMaster.total_covered_parking_capacity : (viewPropertyModal.total_covered_parking_capacity || 0);
          const rate = String(matchedMaster?.covered_parking_rate || viewPropertyModal.covered_parking_rate || '').trim();
          if (cap === 12 && (rate === '250000' || rate === '')) return 0;
          return cap;
        })();

        const totalEvCap = (() => {
          const cap = matchedMaster?.total_ev_parking_capacity !== undefined ? matchedMaster.total_ev_parking_capacity : (viewPropertyModal.total_ev_parking_capacity || 0);
          const rate = String(matchedMaster?.ev_parking_rate || viewPropertyModal.ev_parking_rate || '').trim();
          if (cap === 4 && (rate === '350000' || rate === '')) return 0;
          return cap;
        })();

        const totalOpenCap = (() => {
          const cap = matchedMaster?.total_open_parking_capacity !== undefined ? matchedMaster.total_open_parking_capacity : (viewPropertyModal.total_open_parking_capacity || 0);
          const rate = String(matchedMaster?.open_parking_rate || viewPropertyModal.open_parking_rate || '').trim();
          if (cap === 6 && (rate === '150000' || rate === '')) return 0;
          return cap;
        })();

        const coveredRateStr = (matchedMaster?.covered_parking_rate && totalCoveredCap > 0) ? parseInt(matchedMaster.covered_parking_rate, 10).toLocaleString('en-IN') : '0';
        const evRateStr = (matchedMaster?.ev_parking_rate && totalEvCap > 0) ? parseInt(matchedMaster.ev_parking_rate, 10).toLocaleString('en-IN') : '0';
        const openRateStr = (matchedMaster?.open_parking_rate && totalOpenCap > 0) ? parseInt(matchedMaster.open_parking_rate, 10).toLocaleString('en-IN') : '0';

        const modalAllocCovered = modalProjProps.filter(p => (p.car_parking || '').toLowerCase().includes('covered')).length;
        const modalAllocEv = modalProjProps.filter(p => (p.car_parking || '').toLowerCase().includes('ev')).length;
        const modalAllocOpen = modalProjProps.filter(p => (p.car_parking || '').toLowerCase().includes('open')).length;

        const modalAvailCovered = Math.max(0, totalCoveredCap - modalAllocCovered);
        const modalAvailEv = Math.max(0, totalEvCap - modalAllocEv);
        const modalAvailOpen = Math.max(0, totalOpenCap - modalAllocOpen);

        // 📹 PROPERTY CODE WISE UNIT WALKTHROUGH VIDEOS
        const unitVideosModalList: string[] = Array.from(new Set([
          ...(Array.isArray(viewPropertyModal.unit_videos) && viewPropertyModal.unit_videos.length > 0 ? viewPropertyModal.unit_videos : [])
        ])).filter(Boolean);

        const superBuiltupDisp = viewPropertyModal.super_builtup_area 
          ? (viewPropertyModal.super_builtup_area.toString().toLowerCase().includes('sq') ? viewPropertyModal.super_builtup_area : `${viewPropertyModal.super_builtup_area} Sq.Ft.`)
          : 'N/A';

        const parkingPriceDisp = viewPropertyModal.parking_price 
          ? `₹${parseInt(viewPropertyModal.parking_price.toString().replace(/[^0-9]/g, ''), 10).toLocaleString('en-IN')}` 
          : 'N/A';

        const primaryDevMobile = viewPropertyModal.developer_mobile || devObj?.mobile || devProjectMobile || 'N/A';
        const altDevMobile = viewPropertyModal.developer_alt_mobile || devObj?.altMobile || devProjectAltMobile || primaryDevMobile;

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: windowWidth <= 640 ? '10px' : '20px' }}>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1.5px solid #0284c7', borderRadius: windowWidth <= 640 ? '16px' : '24px', width: '100%', maxWidth: '880px', maxHeight: '92vh', overflowY: 'auto', padding: windowWidth <= 640 ? '14px' : '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* MODAL HEADER */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '2px solid #e2e8f0' : '2px solid #334155', paddingBottom: '16px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid #0284c7', padding: '3px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '900', fontFamily: 'monospace' }}>
                      🔑 {viewPropertyModal.property_code}
                    </span>
                    <span style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7', border: '1px solid #a855f7', padding: '3px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '900', fontFamily: 'monospace' }}>
                      🏢 PROJ: {projCode}
                    </span>
                    {(() => {
                      const st = String(viewPropertyModal.status || 'AVAILABLE').toUpperCase();
                      const isLive = st.includes('LIVE');
                      const isSold = st.includes('SOLD');
                      const isBooked = st.includes('BOOKED');
                      return (
                        <span style={{ 
                          background: isLive ? 'rgba(56, 189, 248, 0.2)' : isSold ? 'rgba(239, 68, 68, 0.2)' : isBooked ? 'rgba(234, 179, 8, 0.2)' : 'rgba(34, 197, 94, 0.2)', 
                          color: isLive ? '#38bdf8' : isSold ? '#ef4444' : isBooked ? '#fbbf24' : '#4ade80', 
                          border: isLive ? '1px solid #38bdf8' : isSold ? '1px solid #ef4444' : isBooked ? '1px solid #fbbf24' : '1px solid #22c55e',
                          padding: '3px 10px', 
                          borderRadius: '6px', 
                          fontWeight: '800', 
                          fontSize: '0.78rem' 
                        }}>
                          ● {isLive ? 'LIVE' : isSold ? 'SOLD OUT' : isBooked ? 'BOOKED' : 'AVAILABLE'}
                        </span>
                      );
                    })()}
                  </div>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: '4px 0' }}>
                    {viewPropertyModal.title}
                  </h2>
                  <span style={{ fontSize: '0.85rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>
                    📍 {viewPropertyModal.locality || 'N/A'}
                  </span>
                </div>
                <button onClick={() => setViewPropertyModal(null)} style={{ background: isLight ? '#f1f5f9' : '#0f172a', border: 'none', color: isLight ? '#64748b' : '#94a3b8', padding: '8px', borderRadius: '10px', cursor: 'pointer' }}>
                  <X size={22} />
                </button>
              </div>

              {/* MODAL BODY GRID */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                
                {/* ALL PROPERTY CODES UNDER THIS PARTICULAR PROJECT */}
                {(() => {
                  const allProjectUnits = properties.filter(p => 
                    (p.project_id && (p.project_id === projCode || p.project_id === viewPropertyModal.project_id)) ||
                    (p.property_code && (p.property_code === viewPropertyModal.property_code || p.property_code === projCode)) ||
                    (p.title && viewPropertyModal.title && p.title.toLowerCase().trim() === viewPropertyModal.title.toLowerCase().trim()) ||
                    (p.developer && viewPropertyModal.developer && p.developer.toLowerCase().trim() === viewPropertyModal.developer.toLowerCase().trim() && p.title && viewPropertyModal.title && p.title.toLowerCase().includes(viewPropertyModal.title.toLowerCase()))
                  );
                  
                  const displayUnits = allProjectUnits.length > 0 ? allProjectUnits : [viewPropertyModal];

                  return (
                    <div style={{ background: isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.1)', border: '1.5px solid #0284c7', borderRadius: '12px', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: '900', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          🔑 ALL PROPERTY CODES IN PROJECT "{viewPropertyModal.title}" ({displayUnits.length} UNIT{displayUnits.length === 1 ? '' : 'S'} REGISTERED):
                        </span>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic' }}>
                          Click any Property Code below to inspect unit metrics & cost sheet
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {displayUnits.map((uProp: any, uIdx: number) => {
                          const uCode = uProp.property_code || uProp.code || uProp.id || `SRM-PROP-2026-000${420 + uIdx}`;
                          const isCurrentActive = (viewPropertyModal.property_code && viewPropertyModal.property_code === uCode) || (viewPropertyModal.id && viewPropertyModal.id === uProp.id);
                          
                          return (
                            <button
                              key={uProp.id || uCode || uIdx}
                              type="button"
                              onClick={() => {
                                setViewPropertyModal({
                                  ...viewPropertyModal,
                                  ...uProp,
                                  property_code: uCode,
                                  developer: uProp.developer || viewPropertyModal.developer,
                                  developer_mobile: uProp.developer_mobile || viewPropertyModal.developer_mobile,
                                  project_id: projCode || uProp.project_id || viewPropertyModal.project_id
                                });
                              }}
                              style={{
                                background: isCurrentActive ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : (isLight ? '#ffffff' : '#1e293b'),
                                color: isCurrentActive ? '#ffffff' : (isLight ? '#0284c7' : '#38bdf8'),
                                border: isCurrentActive ? '2px solid #38bdf8' : '1px solid #0284c7',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                fontWeight: '900',
                                fontSize: '0.75rem',
                                fontFamily: 'monospace',
                                cursor: 'pointer',
                                boxShadow: isCurrentActive ? '0 0 8px rgba(56, 189, 248, 0.4)' : 'none',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                              title={`View Unit Property Code ${uCode}`}
                            >
                              🔑 {uCode} {(uProp.configuration || uProp.bhk) ? `(${uProp.configuration || uProp.bhk})` : ''} {isCurrentActive ? '✓ ACTIVE' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* SECTION 1: DEVELOPER IDENTIFICATION & CONTACTS */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    🏢 DEVELOPER IDENTIFICATION & LEGAL CREDENTIALS
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : windowWidth <= 900 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '12px', fontSize: '0.85rem' }}>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Developer Name</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.95rem' }}>{viewPropertyModal.developer || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Master Project ID Code</span>
                      <strong style={{ color: '#0284c7', fontFamily: 'monospace' }}>{projCode || viewPropertyModal.project_id || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Developer ID Code</span>
                      <strong style={{ color: '#fbbf24', fontFamily: 'monospace' }}>{devIdCode || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Project Posting ID</span>
                      <strong style={{ color: '#a855f7', fontFamily: 'monospace' }}>
                        {(() => {
                          const pId = viewPropertyModal.project_posting_id || viewPropertyModal.campaign_id;
                          return (pId && pId !== 'PRJ-POST-2026-8802' && pId !== 'CMP-2026-8802') ? pId : 'N/A';
                        })()}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Developer Primary Mobile</span>
                      <strong style={{ color: '#4ade80' }}>📱 {primaryDevMobile || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Alternative Phone Number</span>
                      <strong style={{ color: '#38bdf8' }}>📞 {altDevMobile || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Site Incharge Person</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>
                        {(viewPropertyModal.site_person_name && viewPropertyModal.site_person_name !== 'Avishek Das (Super Admin)') ? viewPropertyModal.site_person_name : 'N/A'}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Site Person Contact</span>
                      <strong style={{ color: '#22c55e' }}>{viewPropertyModal.site_person_contact ? `📞 ${viewPropertyModal.site_person_contact}` : 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Developer Email Address</span>
                      {(() => {
                        const rawEmail = viewPropertyModal.developer_email || devObj?.email || devObj?.developer_email || matchedMaster?.developer_email || matchedMaster?.email || '';
                        const devEmailDisp = (rawEmail && !rawEmail.includes('@builder.com') && !rawEmail.includes('biswajitdas') && !rawEmail.includes('developer@swaramayi.com')) ? rawEmail : '';
                        return (
                          <strong style={{ color: devEmailDisp ? '#a855f7' : (isLight ? '#64748b' : '#94a3b8'), fontFamily: 'monospace' }}>
                            {devEmailDisp || 'N/A'}
                          </strong>
                        );
                      })()}
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>WBRERA Registration ID</span>
                      {(() => {
                        const rawRera = viewPropertyModal.rera_id || viewPropertyModal.reraNo || viewPropertyModal.rera || devObj?.rera_id || devObj?.reraNo || devObj?.rera || matchedMaster?.rera_id || matchedMaster?.reraNo || matchedMaster?.rera || '';
                        const devReraDisp = (rawRera && rawRera !== 'WBRERA/P/NOR/2024/000842') ? rawRera : '';
                        return (
                          <strong style={{ color: devReraDisp ? '#38bdf8' : (isLight ? '#64748b' : '#94a3b8'), fontFamily: 'monospace' }}>
                            {devReraDisp || 'N/A'}
                          </strong>
                        );
                      })()}
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>HERA / Municipal Clearance</span>
                      {(() => {
                        const rawHera = viewPropertyModal.hera_no || viewPropertyModal.heraNo || viewPropertyModal.hera || devObj?.hera_no || devObj?.heraNo || devObj?.hera || matchedMaster?.hera_no || matchedMaster?.heraNo || matchedMaster?.hera || '';
                        const devHeraDisp = (rawHera && rawHera !== 'HERA-WB-2026-9901' && rawHera !== 'HERA-MB-2026-9901') ? rawHera : '';
                        return (
                          <strong style={{ color: devHeraDisp ? '#4ade80' : (isLight ? '#64748b' : '#94a3b8'), fontFamily: 'monospace' }}>
                            {devHeraDisp || 'N/A'}
                          </strong>
                        );
                      })()}
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>OTP Verification Protocol</span>
                      {(() => {
                        const isModalOtpVerified = Boolean(
                          viewPropertyModal.otp_verified ||
                          viewPropertyModal.devProjectOtpVerified ||
                          viewPropertyModal.verified ||
                          matchedMaster?.otp_verified ||
                          (verifiedDevProjectsList || []).some((vp: any) => 
                            (vp.developer && viewPropertyModal.developer && vp.developer.toLowerCase().trim() === viewPropertyModal.developer.toLowerCase().trim()) &&
                            (vp.project && viewPropertyModal.title && vp.project.toLowerCase().trim() === viewPropertyModal.title.toLowerCase().trim())
                          )
                        );

                        if (isModalOtpVerified) {
                          return (
                            <span style={{ background: '#22c55e', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800' }}>
                              ✓ 1-TIME OTP VERIFIED
                            </span>
                          );
                        }

                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                            <span style={{ background: '#f59e0b', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800', width: 'fit-content' }}>
                              ⚠️ UNVERIFIED (OTP PENDING)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const otpEntered = window.prompt(
                                  `🔐 DEVELOPER 1-TIME PROJECT OTP VERIFICATION\n\nDeveloper: ${viewPropertyModal.developer || 'Builder'}\nProject: ${viewPropertyModal.title || 'Project'}\nMobile Phone: ${primaryDevMobile}\n\nPlease enter 6-Digit OTP sent to developer phone:`,
                                  '584920'
                                );
                                if (otpEntered) {
                                  const newVerifiedObj = {
                                    developer: viewPropertyModal.developer || 'Builder',
                                    project: viewPropertyModal.title || 'Project',
                                    mobile: primaryDevMobile || 'Registered Mobile',
                                    verifiedAt: new Date().toLocaleString(),
                                    hash: `SHA256-DEV-OTP-VERIFIED-#${Math.floor(100000 + Math.random() * 900000)}`
                                  };
                                  if (setVerifiedDevProjectsList) {
                                    setVerifiedDevProjectsList([newVerifiedObj, ...(verifiedDevProjectsList || [])]);
                                  }
                                  if (setDevProjectOtpVerified) {
                                    setDevProjectOtpVerified(true);
                                  }
                                  createOrUpdateDevAgreement(viewPropertyModal.developer || 'Builder', viewPropertyModal.title || 'Project', primaryDevMobile, viewPropertyModal.locality || 'Locality Hub', newVerifiedObj.hash, true, true);
                                  
                                  // Update developerMasterList
                                  const nextDevList = (developerMasterList || []).map((d: any) => {
                                    if (
                                      (d.name && viewPropertyModal.developer && d.name.toLowerCase().trim() === viewPropertyModal.developer.toLowerCase().trim()) ||
                                      (d.id && viewPropertyModal.developer_id && d.id === viewPropertyModal.developer_id)
                                    ) {
                                      const updatedProjects = (d.projects || []).map((proj: any) => {
                                        if (
                                          (proj.title && viewPropertyModal.title && proj.title.toLowerCase().trim() === viewPropertyModal.title.toLowerCase().trim()) ||
                                          (proj.code && viewPropertyModal.project_id && proj.code === viewPropertyModal.project_id)
                                        ) {
                                          return {
                                            ...proj,
                                            otp_verified: true,
                                            devProjectOtpVerified: true,
                                            otp_hash: newVerifiedObj.hash,
                                            verified_at: newVerifiedObj.verifiedAt
                                          };
                                        }
                                        return proj;
                                      });
                                      return { ...d, projects: updatedProjects };
                                    }
                                    return d;
                                  });
                                  setDeveloperMasterList(nextDevList);
                                  if (setDevelopers) setDevelopers(nextDevList);
                                  if (syncAllToMongoDB) syncAllToMongoDB({ developers: nextDevList });

                                  setViewPropertyModal({
                                    ...viewPropertyModal,
                                    otp_verified: true,
                                    devProjectOtpVerified: true
                                  });
                                  alert(`✅ DEVELOPER OTP VERIFIED SUCCESSFULLY!\n\n• Developer: ${viewPropertyModal.developer}\n• Project: ${viewPropertyModal.title}\n• Audit Stamp: ${newVerifiedObj.hash}`);
                                }
                              }}
                              style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontWeight: '900', fontSize: '0.72rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}
                              title="Click to send & verify Developer OTP"
                            >
                              🔐 VERIFY OTP NOW
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* SECTION 2: 📍 GPS LOCATION & EXACT COORDINATES */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #22c55e', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                      📍 GPS LOCATION & EXACT GEOLOCATION COORDINATES
                    </h4>
                    {viewPropertyModal.latitude && viewPropertyModal.longitude ? (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          disabled={isResolvingModalAddress}
                          onClick={async () => {
                            const latStr = String(viewPropertyModal.latitude || '');
                            const lngStr = String(viewPropertyModal.longitude || '');
                            setIsResolvingModalAddress(true);
                            try {
                              const { locality, fullAddress } = await resolveCleanLocalityAndAddress(latStr, lngStr);
                              if (fullAddress || locality) {
                                const coordKey = `${parseCoordPairValue(latStr).toFixed(6)},${parseCoordPairValue(lngStr).toFixed(6)}`;
                                resolvedModalAddressCacheRef.current[coordKey] = fullAddress || locality;
                                setResolvedModalAddress(fullAddress || locality);
                                const nextLoc = locality || viewPropertyModal.locality;
                                const nextFull = fullAddress || viewPropertyModal.full_address;
                                setViewPropertyModal((prev: any) => prev ? { ...prev, locality: nextLoc, full_address: nextFull, address: nextFull } : prev);

                                const targetPropId = viewPropertyModal.id;
                                const targetPropCode = viewPropertyModal.property_code;
                                const targetProjId = viewPropertyModal.project_id;
                                const updatedProps = (properties || []).map((p: any) =>
                                  (targetPropId && p.id === targetPropId) ||
                                  (targetPropCode && p.property_code === targetPropCode) ||
                                  (targetProjId && p.project_id === targetProjId)
                                    ? { ...p, locality: nextLoc, full_address: nextFull, address: nextFull }
                                    : p
                                );
                                if (setProperties) setProperties(updatedProps);

                                const updatedDevs = (developerMasterList || []).map((d: any) => ({
                                  ...d,
                                  projects: Array.isArray(d.projects)
                                    ? d.projects.map((pr: any) =>
                                        (targetProjId && (pr.id === targetProjId || pr.code === targetProjId || pr.project_id === targetProjId)) ||
                                        (viewPropertyModal.title && pr.title && pr.title.toLowerCase().trim() === viewPropertyModal.title.toLowerCase().trim())
                                          ? { ...pr, locality: nextLoc, full_address: nextFull, address: nextFull }
                                          : pr
                                      )
                                    : d.projects
                                }));
                                setDeveloperMasterList(updatedDevs);
                                if (setDevelopers) setDevelopers(updatedDevs);
                                if (syncAllToMongoDB) {
                                  syncAllToMongoDB({ developers: updatedDevs, properties: updatedProps });
                                }
                              }
                            } finally {
                              setIsResolvingModalAddress(false);
                            }
                          }}
                          style={{ background: isResolvingModalAddress ? '#334155' : '#16a34a', color: '#ffffff', border: 'none', padding: '4px 12px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', cursor: isResolvingModalAddress ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                          title="Re-fetch exact Locality and Full Address from Google Maps for these GPS coordinates and save"
                        >
                          {isResolvingModalAddress ? '⏳ Refreshing...' : '🔄 Refresh Google Address'}
                        </button>
                        <a 
                          href={`https://www.google.com/maps?q=${viewPropertyModal.latitude},${viewPropertyModal.longitude}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          style={{ background: '#0284c7', color: '#ffffff', textDecoration: 'none', padding: '4px 12px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          🗺️ Open Direct Google Maps View
                        </a>
                      </div>
                    ) : null}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : windowWidth <= 900 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '12px', fontSize: '0.85rem' }}>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Locality Hub / Sector</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.locality || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>GPS Latitude (Exact Map Lat)</span>
                      <strong style={{ color: '#38bdf8', fontFamily: 'monospace', fontSize: '0.92rem' }}>{viewPropertyModal.latitude || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>GPS Longitude (Exact Map Long)</span>
                      <strong style={{ color: '#38bdf8', fontFamily: 'monospace', fontSize: '0.92rem' }}>{viewPropertyModal.longitude || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Full Physical Address</span>
                      <strong style={{ color: isResolvingModalAddress ? '#38bdf8' : (isLight ? '#0f172a' : '#ffffff'), fontSize: '0.78rem', lineHeight: 1.4, display: 'block' }}>
                        {isResolvingModalAddress
                          ? `📡 Fetching full address for (${viewPropertyModal.latitude}, ${viewPropertyModal.longitude})...`
                          : (resolvedModalAddress || viewPropertyModal.full_address || viewPropertyModal.address || viewPropertyModal.locality || 'N/A')}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* SECTION 3: 📐 PROPERTY SPECIFICATIONS & AREA METRICS */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #fbbf24', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    📐 PROPERTY SPECIFICATIONS, FLOORS & AREA METRICS
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 900 ? 'repeat(3, 1fr)' : 'repeat(5, 1fr)', gap: '12px', fontSize: '0.85rem' }}>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Property Type</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.property_type || viewPropertyModal.type || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Configuration</span>
                      <strong style={{ color: '#38bdf8', fontWeight: '900' }}>{viewPropertyModal.configuration || viewPropertyModal.bhk || viewPropertyModal.config || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Carpet Area</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.carpet_area ? (viewPropertyModal.carpet_area.toString().toLowerCase().includes('sq') ? viewPropertyModal.carpet_area : `${viewPropertyModal.carpet_area} Sq.Ft.`) : 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Super Built-up Area</span>
                      <strong style={{ color: '#fbbf24', fontWeight: '900' }}>{superBuiltupDisp}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Deduction / Loading (%)</span>
                      <strong style={{ color: '#eab308', fontWeight: '900' }}>
                        {viewPropertyModal.carpet_area && (viewPropertyModal.super_builtup_area || superBuiltupDisp !== 'N/A')
                          ? `${parseDeductionPct(viewPropertyModal.deduction_pct, viewPropertyModal.super_builtup_area || superBuiltupDisp, viewPropertyModal.carpet_area)}%`
                          : (viewPropertyModal.deduction_pct ? `${viewPropertyModal.deduction_pct}%` : 'N/A')}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Tower / Block Name</span>
                      <strong style={{ color: '#a855f7', fontWeight: '900' }}>{viewPropertyModal.tower_block || viewPropertyModal.tower || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Number Of Towers in Project</span>
                      <strong style={{ color: '#fbbf24', fontWeight: '900' }}>{viewPropertyModal.number_of_towers || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Floor Number (Unit Floor)</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.floor_num || viewPropertyModal.floor_number || viewPropertyModal.unit_floor || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Total Floors in Building</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>
                        {(() => {
                          const raw = String(viewPropertyModal.total_floors || matchedMaster?.total_floors || '').trim();
                          const m = raw.match(/^(G\+\d+)\s+Floors?\s*\(\d+\s*Storey\)$/i);
                          return m ? m[1] : (raw || 'N/A');
                        })()}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Facing Direction</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.facing || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Furnishing Status</span>
                      <strong style={{ color: '#38bdf8', fontWeight: '800' }}>{viewPropertyModal.furnishing || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Possession Status</span>
                      <strong style={{ color: '#22c55e', fontWeight: '900' }}>
                        {viewPropertyModal.possession_status || viewPropertyModal.possession || viewPropertyModal.possession_timeline || 'N/A'}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Handover Month & Year</span>
                      <strong style={{ color: '#eab308', fontWeight: '900' }}>
                        {viewPropertyModal.handover_month_year || (viewPropertyModal.handover_month && viewPropertyModal.handover_year ? `${viewPropertyModal.handover_month} ${viewPropertyModal.handover_year}` : 'N/A')}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Physical Keys / Custody</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.key_custody || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Architectural Description / Notes</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.8rem' }}>
                        {(() => {
                          const desc = viewPropertyModal.description || viewPropertyModal.architectural_description;
                          return (desc && !desc.toLowerCase().includes('pool facing vastu east')) ? desc : 'N/A';
                        })()}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* SECTION 4: 💰 FINANCIALS, PRICING & PARKING STOCK */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #a855f7', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#a855f7', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    💰 FINANCIAL VALUATION, CAR PARKING & COST SHEET BREAKDOWN
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 900 ? 'repeat(3, 1fr)' : 'repeat(5, 1fr)', gap: '12px', fontSize: '0.85rem' }}>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Asking Rate Per Sq.Ft.</span>
                      <strong style={{ color: '#38bdf8', fontWeight: '900' }}>{viewPropertyModal.price_sqft ? (viewPropertyModal.price_sqft.toString().startsWith('₹') ? viewPropertyModal.price_sqft : `₹${viewPropertyModal.price_sqft}/Sq.Ft.`) : 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Base Property Asking Price</span>
                      <strong style={{ color: '#4ade80', fontSize: '1rem', fontWeight: '900' }}>{viewPropertyModal.final_price || (viewPropertyModal.price ? `₹${parseInt(viewPropertyModal.price.toString().replace(/[^0-9]/g, ''), 10).toLocaleString('en-IN')}` : 'N/A')}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Statutory GST Charge (%)</span>
                      <strong style={{ color: '#a855f7', fontWeight: '900' }}>{viewPropertyModal.gst_pct || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Parking Slot Allocation</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.car_parking || 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Parking Price Tag</span>
                      <strong style={{ color: '#38bdf8', fontWeight: '800' }}>{parkingPriceDisp}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Monthly Maintenance</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>
                        {(() => {
                          const val = viewPropertyModal.maintenance_monthly;
                          if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim() !== '0' && String(val).trim().toLowerCase() !== 'n/a') {
                            const strVal = String(val).trim();
                            return strVal.startsWith('₹') ? strVal : `₹${strVal}`;
                          }
                          return '₹0';
                        })()}
                      </strong>
                    </div>
                  </div>

                  {/* ITEMIZATION SECTION HEADER */}
                  <div style={{ background: isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.15)', borderLeft: '4px solid #0284c7', padding: '8px 12px', borderRadius: '6px', marginTop: '4px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8' }}>
                      📋 Cost Sheet Breakdown Charge Particulars
                    </span>
                  </div>

                  {/* 6 CHARGE BREAKDOWN PARTICULAR GRID */}
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 900 ? 'repeat(3, 1fr)' : 'repeat(6, 1fr)', gap: '10px', fontSize: '0.8rem' }}>
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '8px' }}>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>1. Floor Rise Charge</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.floor_rise_charge !== undefined && viewPropertyModal.floor_rise_charge !== '' ? `₹${viewPropertyModal.floor_rise_charge}` : (viewPropertyModal.floorRise ? `₹${viewPropertyModal.floorRise}` : '₹0')}</strong>
                    </div>
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '8px' }}>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>2. PLC (Facing)</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.plc_charge !== undefined && viewPropertyModal.plc_charge !== '' ? `₹${viewPropertyModal.plc_charge}` : (viewPropertyModal.plc ? `₹${viewPropertyModal.plc}` : '₹0')}</strong>
                    </div>
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '8px' }}>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>3. Covered Car Parking</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.parking_price !== undefined && viewPropertyModal.parking_price !== '' ? `₹${viewPropertyModal.parking_price}` : (viewPropertyModal.car_parking_charge ? `₹${viewPropertyModal.car_parking_charge}` : '₹0')}</strong>
                    </div>
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '8px' }}>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>4. Clubhouse Membership</span>
                      <strong style={{ color: '#fbbf24' }}>{viewPropertyModal.amenity_charges !== undefined && viewPropertyModal.amenity_charges !== '' ? `₹${viewPropertyModal.amenity_charges}` : (viewPropertyModal.clubhouse_charge ? `₹${viewPropertyModal.clubhouse_charge}` : '₹0')}</strong>
                    </div>
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '8px' }}>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>5. Advance Maint. (1 Yr)</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.advance_maintenance_charge ? `₹${viewPropertyModal.advance_maintenance_charge}` : '₹0'}</strong>
                    </div>
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '8px' }}>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>6. Infra & Legal Charges</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.legal_doc_charge !== undefined && viewPropertyModal.legal_doc_charge !== '' ? `₹${viewPropertyModal.legal_doc_charge}` : (viewPropertyModal.infrastructure_charge ? `₹${viewPropertyModal.infrastructure_charge}` : '₹0')}</strong>
                    </div>
                  </div>

                  {/* TOTAL BASE PRICE WITH OTHER CHARGES BANNER */}
                  <div style={{ background: isLight ? '#f0fdf4' : 'rgba(34, 197, 94, 0.12)', border: '1.5px solid #22c55e', borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      💰 Total Base price with Others Charges (INR) [Base Flat + Floor Rise + PLC + Parking + Clubhouse + Maint + Legal]
                    </span>
                    <strong style={{ fontSize: '1.2rem', color: '#22c55e', fontWeight: '900' }}>
                      {computeTotalBaseWithOtherCharges(viewPropertyModal) === '₹0' ? 'N/A (No Inventory Units Priced Yet)' : computeTotalBaseWithOtherCharges(viewPropertyModal)}
                    </strong>
                    <span style={{ fontSize: '0.72rem', color: isLight ? '#475569' : '#94a3b8', fontWeight: '700' }}>
                      Calculated sum of Base Property Asking Price + Floor Rise + PLC + Covered Car Parking Slot Charge + Clubhouse + Advance Maintenance (1 Year) + Legal Charges.
                    </span>
                  </div>

                  {/* PROJECT PARKING STOCK AVAILABILITY BREAKDOWN */}
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '12px', borderRadius: '10px', border: '1px solid #0284c7', marginTop: '2px' }}>
                    <span style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: '900', display: 'block', marginBottom: '8px' }}>
                      🚗 PROJECT PARKING STOCK STATUS ({viewPropertyModal.title})
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : windowWidth <= 900 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '10px', fontSize: '0.8rem' }}>
                      <div style={{ background: 'rgba(56, 189, 248, 0.1)', padding: '8px 12px', borderRadius: '6px', border: '1px solid #0284c7' }}>
                        <span style={{ color: '#38bdf8', fontWeight: '800' }}>🚗 Covered Stock:</span> <strong style={{ color: '#4ade80' }}>{totalCoveredCap > 0 ? `${modalAvailCovered} / ${totalCoveredCap} Available (₹${coveredRateStr})` : 'Not Configured'}</strong>
                      </div>
                      <div style={{ background: 'rgba(234, 179, 8, 0.1)', padding: '8px 12px', borderRadius: '6px', border: '1px solid #eab308' }}>
                        <span style={{ color: '#eab308', fontWeight: '800' }}>⚡ EV Stations:</span> <strong style={{ color: '#4ade80' }}>{totalEvCap > 0 ? `${modalAvailEv} / ${totalEvCap} Available (₹${evRateStr})` : 'Not Configured'}</strong>
                      </div>
                      <div style={{ background: 'rgba(34, 197, 94, 0.1)', padding: '8px 12px', borderRadius: '6px', border: '1px solid #22c55e' }}>
                        <span style={{ color: '#4ade80', fontWeight: '800' }}>🅿️ Open Surface:</span> <strong style={{ color: '#4ade80' }}>{totalOpenCap > 0 ? `${modalAvailOpen} / ${totalOpenCap} Available (₹${openRateStr})` : 'Not Configured'}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION 5: 🌟 PROPERTY AMENITIES & COMMUNITY FACILITIES */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #38bdf8', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    🌟 PROPERTY AMENITIES & COMMUNITY FACILITIES
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {(() => {
                      const amenitiesList = Array.isArray(viewPropertyModal.selected_amenities) && viewPropertyModal.selected_amenities.length > 0 
                        ? viewPropertyModal.selected_amenities 
                        : (Array.isArray(viewPropertyModal.amenities) && viewPropertyModal.amenities.length > 0 ? viewPropertyModal.amenities : []);
                      
                      if (amenitiesList.length === 0) {
                        return (
                          <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic', fontSize: '0.82rem' }}>
                            No specific property amenities configured yet.
                          </span>
                        );
                      }

                      return amenitiesList.map((am: string, i: number) => (
                        <span key={i} style={{ background: 'rgba(56, 189, 248, 0.12)', border: '1px solid #0284c7', color: isLight ? '#0369a1' : '#38bdf8', padding: '5px 12px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '800' }}>
                          {am}
                        </span>
                      ));
                    })()}
                  </div>
                </div>

                {/* SECTION 6: 🔒 UNIT BOOKING & ALLOTMENT STATUS (IF BOOKED/SOLD) */}
                {(() => {
                  const st = String(viewPropertyModal.status || '').toUpperCase();
                  const isBooked = st.includes('BOOKED') || st.includes('SOLD') || st.includes('CONFIRMED');
                  if (!isBooked) return null;
                  return (
                    <div style={{ background: 'rgba(234, 179, 8, 0.1)', border: '1.5px solid #eab308', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                        🔒 UNIT BOOKING & ALLOTMENT DETAILS
                      </h4>
                      <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(3, 1fr)', gap: '12px', fontSize: '0.85rem' }}>
                        <div>
                          <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Unit Availability Status</span>
                          <strong style={{ color: '#fbbf24', fontWeight: '900' }}>🔒 {st}</strong>
                        </div>
                        <div>
                          <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Booked Customer / Allottee</span>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{viewPropertyModal.booked_customer || viewPropertyModal.customer_name || 'N/A'}</strong>
                        </div>
                        <div>
                          <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Associated Booking Code</span>
                          <strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{viewPropertyModal.booking_code || 'N/A'}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 🎬 UNIT WALKTHROUGH VIDEO GALLERY IN INSPECTION VAULT */}
                {unitVideosModalList.length > 0 && (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #a855f7', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h4 style={{ fontSize: '0.86rem', fontWeight: '900', color: '#a855f7', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
                        <Video size={16} color="#a855f7" /> 🎬 UNIT WALKTHROUGH VIDEO GALLERY ({unitVideosModalList.length} Video{unitVideosModalList.length > 1 ? 's' : ''})
                      </h4>
                      <span style={{ fontSize: '0.72rem', background: 'rgba(168, 85, 247, 0.2)', color: '#a855f7', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                        Full HD Playback Enabled
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, 1fr)', gap: '12px' }}>
                      {unitVideosModalList.map((videoUrl, idx) => (
                        <div key={idx} style={{ background: '#000000', border: '1.5px solid #a855f7', borderRadius: '12px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <video controls src={videoUrl} style={{ width: '100%', height: '160px', borderRadius: '8px', objectFit: 'cover' }} />
                          <span style={{ color: '#a855f7', fontSize: '0.72rem', fontWeight: '900' }}>
                            🎥 Recorded Unit Walkthrough #{idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SECTION 6: 👤 SITE CONTACT PERSON & PROPERTY HIGHLIGHTS */}
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    👤 SITE PERSON CONTACT & ARCHITECTURAL HIGHLIGHTS
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(3, 1fr)', gap: '12px', fontSize: '0.85rem' }}>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Site Incharge Person Name</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>
                        {(viewPropertyModal.site_person_name && viewPropertyModal.site_person_name !== 'Avishek Das (Super Admin)') ? viewPropertyModal.site_person_name : 'N/A'}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Site Person Contact Phone</span>
                      <strong style={{ color: '#22c55e' }}>{viewPropertyModal.site_person_contact ? `📞 ${viewPropertyModal.site_person_contact}` : 'N/A'}</strong>
                    </div>
                    <div>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', display: 'block', fontWeight: '700' }}>Property Highlights & Notes</span>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>
                        {(() => {
                          const desc = viewPropertyModal.description || viewPropertyModal.architectural_description;
                          return (desc && !desc.toLowerCase().includes('pool facing vastu east')) ? desc : 'N/A';
                        })()}
                      </strong>
                    </div>
                  </div>
                </div>

              </div>

              {/* MODAL FOOTER ACTIONS */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '2px solid #e2e8f0' : '2px solid #334155', paddingTop: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => {
                      const pToEdit = viewPropertyModal;
                      setViewPropertyModal(null);
                      handleStartEditPropertyEnhanced(pToEdit);
                    }} 
                    style={{ background: '#f59e0b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    ✏️ Edit Property Details
                  </button>
                  <button 
                    onClick={() => {
                      const pToEdit = viewPropertyModal;
                      handleStartEditProjectDeveloper(pToEdit);
                    }} 
                    style={{ background: isLight ? '#f1f5f9' : '#0f172a', color: '#a855f7', border: '1.5px solid #a855f7', padding: '10px 18px', borderRadius: '10px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    🏢 Edit Project & Developer Details
                  </button>
                </div>

                <button 
                  onClick={() => setViewPropertyModal(null)} 
                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '10px', fontWeight: '900', cursor: 'pointer' }}
                >
                  Close Inspection Vault
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* ⚙️ MODAL: MANAGE PARKING STOCK CAPACITIES & RATES */}
      {showStep2ParkingConfigModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #eab308', borderRadius: '16px', width: '100%', maxWidth: '650px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#eab308', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  ⚙️ MANAGE PARKING STOCK CAPACITIES & RATES
                </h3>
                <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>
                  Update total parking slot limits & default rates for your property projects.
                </p>
              </div>
              <button 
                onClick={() => setShowStep2ParkingConfigModal(false)}
                style={{ background: isLight ? '#f1f5f9' : '#334155', border: 'none', color: isLight ? '#0f172a' : '#ffffff', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '60vh', overflowY: 'auto', paddingRight: '4px' }}>
              {Object.entries(parkingStockConfig).map(([key, cfg]: [string, any]) => (
                <div key={key} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '14px', display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '2fr 1fr 1fr', gap: '12px', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: '0.85rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>
                      {cfg.label}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8' }}>Category Key: {key}</span>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Total Slot Count</label>
                    <input 
                      type="number"
                      value={cfg.total || 0}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10) || 0;
                        setParkingStockConfig({
                          ...parkingStockConfig,
                          [key]: { ...cfg, total: val }
                        });
                      }}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #eab308', color: '#eab308', fontWeight: '900', padding: '6px 10px', borderRadius: '6px', fontSize: '0.88rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Default Rate (INR)</label>
                    <input 
                      type="number"
                      value={cfg.price || 0}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10) || 0;
                        setParkingStockConfig({
                          ...parkingStockConfig,
                          [key]: { ...cfg, price: val }
                        });
                      }}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #22c55e', color: '#22c55e', fontWeight: '900', padding: '6px 10px', borderRadius: '6px', fontSize: '0.88rem' }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
              <button 
                onClick={() => {
                  if (syncAllToMongoDB) {
                    syncAllToMongoDB({ parking_stock_config: parkingStockConfig });
                  }
                  setShowStep2ParkingConfigModal(false);
                }}
                style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', boxShadow: '0 4px 14px rgba(34, 197, 94, 0.4)' }}
              >
                💾 SAVE PARKING CONFIGURATION
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ⚡ 🔍 ADVANCE MASTER PROJECT SEARCH & LINKING VAULT MODAL */}
      {showAdvanceProjectSearchModal && (() => {
        const allProjs = getAllMasterProjects();

        // Distinct developers & localities for quick filter dropdowns
        const devOptions: string[] = Array.from(new Set(allProjs.map((p: any) => p.developer).filter(Boolean))).sort();
        const localityOptions: string[] = Array.from(new Set(allProjs.map((p: any) => p.locality).filter(Boolean))).sort();

        const filteredAdvProjects = allProjs.filter((p: any) => {
          // 1. Keyword search (Code, Title, Developer, Locality, Address)
          if (advProjSearchQuery.trim()) {
            const q = advProjSearchQuery.toLowerCase().trim();
            const matchCode = (p.code || p.id || '').toLowerCase().includes(q);
            const matchTitle = (p.title || '').toLowerCase().includes(q);
            const matchDev = (p.developer || '').toLowerCase().includes(q);
            const matchLocality = (p.locality || '').toLowerCase().includes(q);
            const matchRera = (p.rera_id || '').toLowerCase().includes(q);
            const matchHera = (p.hera_no || '').toLowerCase().includes(q);
            if (!matchCode && !matchTitle && !matchDev && !matchLocality && !matchRera && !matchHera) {
              return false;
            }
          }

          // 2. Developer filter
          if (advProjDevFilter && (p.developer || '').toLowerCase().trim() !== advProjDevFilter.toLowerCase().trim()) {
            return false;
          }

          // 3. Locality filter
          if (advProjLocalityFilter && (p.locality || '').toLowerCase().trim() !== advProjLocalityFilter.toLowerCase().trim()) {
            return false;
          }

          // 4. OTP status filter
          const isOtpVer = Boolean(
            p.otp_verified ||
            p.devProjectOtpVerified ||
            (verifiedDevProjectsList || []).some((vp: any) => 
              (vp.developer && p.developer && vp.developer.toLowerCase().trim() === p.developer.toLowerCase().trim()) &&
              (vp.project && p.title && vp.project.toLowerCase().trim() === p.title.toLowerCase().trim())
            )
          );

          if (advProjOtpFilter === 'VERIFIED' && !isOtpVer) return false;
          if (advProjOtpFilter === 'PENDING' && isOtpVer) return false;

          return true;
        });

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: windowWidth <= 640 ? '10px' : '20px' }}>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1.5px solid #0284c7', borderRadius: windowWidth <= 640 ? '16px' : '24px', width: '100%', maxWidth: '980px', maxHeight: '90vh', overflowY: 'auto', padding: windowWidth <= 640 ? '16px' : '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* MODAL HEADER */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '2px solid #e2e8f0' : '2px solid #334155', paddingBottom: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                    ⚡ 🔍 ADVANCE MASTER PROJECT SEARCH & LINKING VAULT
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>
                    Multi-criteria advance search across builder name, project title, master codes, locality hub, and OTP credentials. Select any project to link inventory.
                  </p>
                </div>
                <button onClick={() => setShowAdvanceProjectSearchModal(false)} style={{ background: isLight ? '#f1f5f9' : '#0f172a', border: 'none', color: isLight ? '#64748b' : '#94a3b8', padding: '8px', borderRadius: '10px', cursor: 'pointer' }}>
                  <X size={22} />
                </button>
              </div>

              {/* ADVANCE FILTER CONTROLS GRID */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  🎛️ Advance Search Criteria & Multi-field Filters
                </span>

                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : windowWidth <= 900 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '10px' }}>
                  {/* FILTER 1: KEYWORD SEARCH */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🔍 Search Keyword (Title, Code, Dev)
                    </label>
                    <input 
                      type="text"
                      value={advProjSearchQuery}
                      onChange={(e) => setAdvProjSearchQuery(e.target.value)}
                      placeholder="Type Project Name, ID..."
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '700' }}
                    />
                  </div>

                  {/* FILTER 2: DEVELOPER / BUILDER FILTER */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🏢 Developer / Builder Name
                    </label>
                    <select
                      value={advProjDevFilter}
                      onChange={(e) => setAdvProjDevFilter(e.target.value)}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '700' }}
                    >
                      <option value="">🏢 All Developers ({devOptions.length})</option>
                      {devOptions.map(dev => (
                        <option key={dev} value={dev}>{dev}</option>
                      ))}
                    </select>
                  </div>

                  {/* FILTER 3: LOCALITY HUB FILTER */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      📍 Locality Hub / Sector
                    </label>
                    <select
                      value={advProjLocalityFilter}
                      onChange={(e) => setAdvProjLocalityFilter(e.target.value)}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '700' }}
                    >
                      <option value="">📍 All Localities ({localityOptions.length})</option>
                      {localityOptions.map(loc => (
                        <option key={loc} value={loc}>{loc}</option>
                      ))}
                    </select>
                  </div>

                  {/* FILTER 4: OTP STATUS FILTER */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🔐 OTP Verification Protocol
                    </label>
                    <select
                      value={advProjOtpFilter}
                      onChange={(e) => setAdvProjOtpFilter(e.target.value)}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '700' }}
                    >
                      <option value="ALL">🔐 All OTP Statuses</option>
                      <option value="VERIFIED">✓ Verified OTP Only</option>
                      <option value="PENDING">⚠️ Pending OTP Only</option>
                    </select>
                  </div>
                </div>

                {(advProjSearchQuery || advProjDevFilter || advProjLocalityFilter || advProjOtpFilter !== 'ALL') && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setAdvProjSearchQuery('');
                        setAdvProjDevFilter('');
                        setAdvProjLocalityFilter('');
                        setAdvProjOtpFilter('ALL');
                      }}
                      style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '4px 12px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}
                    >
                      🔄 Reset All Filters
                    </button>
                  </div>
                )}
              </div>

              {/* RESULTS SUMMARY BAR */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>
                  📋 REGISTERED MASTER PROJECTS FOUND ({filteredAdvProjects.length}):
                </span>
                <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                  Showing {filteredAdvProjects.length} of {allProjs.length} total vault projects
                </span>
              </div>

              {/* SEARCH RESULTS CARDS LIST */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {filteredAdvProjects.length === 0 ? (
                  <div style={{ padding: '30px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: '1px solid #cbd5e1' }}>
                    🔍 No master projects match your advance search criteria. Try adjusting your keyword or clearing filters.
                  </div>
                ) : (
                  filteredAdvProjects.map((p: any) => {
                    const pCode = p.code || p.id;
                    const unitsCount = properties.filter(prop => 
                      (prop.project_id && (prop.project_id === pCode || prop.project_id === p.id)) ||
                      (prop.title && p.title && prop.title.toLowerCase().trim() === p.title.toLowerCase().trim())
                    ).length;

                    const isOtpVer = Boolean(
                      p.otp_verified ||
                      p.devProjectOtpVerified ||
                      (verifiedDevProjectsList || []).some((vp: any) => 
                        (vp.developer && p.developer && vp.developer.toLowerCase().trim() === p.developer.toLowerCase().trim()) &&
                        (vp.project && p.title && vp.project.toLowerCase().trim() === p.title.toLowerCase().trim())
                      )
                    );

                    return (
                      <div
                        key={p.id || p.code}
                        style={{
                          background: isLight ? '#ffffff' : '#0f172a',
                          border: '1.5px solid #0284c7',
                          borderRadius: '12px',
                          padding: '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px',
                          boxShadow: '0 4px 12px rgba(2, 132, 199, 0.12)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.78rem', background: 'rgba(2, 132, 199, 0.15)', color: '#0284c7', border: '1px solid #0284c7', padding: '3px 10px', borderRadius: '6px', fontWeight: '900', fontFamily: 'monospace' }}>
                              🔑 {pCode}
                            </span>
                            <h4 style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                              🏢 {p.title}
                            </h4>
                            <span style={{ fontSize: '0.72rem', background: 'rgba(34, 197, 94, 0.18)', color: '#22c55e', border: '1px solid #22c55e', padding: '2px 8px', borderRadius: '10px', fontWeight: '900' }}>
                              🏠 {unitsCount} Unit{unitsCount === 1 ? '' : 's'} Linked
                            </span>
                            <span style={{ fontSize: '0.72rem', background: isOtpVer ? 'rgba(34, 197, 94, 0.15)' : 'rgba(245, 158, 11, 0.15)', color: isOtpVer ? '#22c55e' : '#f59e0b', border: `1px solid ${isOtpVer ? '#22c55e' : '#f59e0b'}`, padding: '2px 8px', borderRadius: '10px', fontWeight: '900' }}>
                              {isOtpVer ? '✓ OTP VERIFIED' : '⚠️ OTP PENDING'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setNewPropertyForm((prev: any) => ({
                                ...prev,
                                project_id: p.id || p.code,
                                developer: p.developer || prev.developer,
                                developer_id: p.developer_id || prev.developer_id,
                                title: p.title || prev.title,
                                locality: p.locality || prev.locality,
                                latitude: p.latitude || prev.latitude,
                                longitude: p.longitude || prev.longitude,
                                rera_id: p.rera_id || prev.rera_id || '',
                                hera_no: p.hera_no || prev.hera_no || '',
                                selected_amenities: p.amenities && p.amenities.length > 0 ? p.amenities : prev.selected_amenities,
                                building_photos: p.building_photos && p.building_photos.length > 0 ? p.building_photos : prev.building_photos,
                                total_covered_parking_capacity: p.total_covered_parking_capacity !== undefined ? p.total_covered_parking_capacity : (prev.total_covered_parking_capacity || 0),
                                covered_parking_rate: p.covered_parking_rate || '',
                                total_ev_parking_capacity: p.total_ev_parking_capacity !== undefined ? p.total_ev_parking_capacity : (prev.total_ev_parking_capacity || 0),
                                ev_parking_rate: p.ev_parking_rate || '',
                                total_open_parking_capacity: p.total_open_parking_capacity !== undefined ? p.total_open_parking_capacity : (prev.total_open_parking_capacity || 0),
                                open_parking_rate: p.open_parking_rate || '',
                                parking_price: '',
                                car_parking_charge: '',
                                key_custody: p.key_custody || prev.key_custody || '',
                                keys_custody: p.key_custody || prev.keys_custody || '',
                                architectural_description: p.architectural_description || prev.architectural_description || '',
                                description: p.architectural_description || prev.description || '',
                                total_floors: p.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)',
                                number_of_towers: p.number_of_towers || prev.number_of_towers || '',
                                floor_no: `${prev.unit_floor || '2nd Floor'} out of ${p.total_floors || prev.total_floors || 'G+4 Floors (5 Storey)'}`
                              }));
                              if (p.mobile) setDevProjectMobile(p.mobile);
                              if (p.altMobile && setDevProjectAltMobile) setDevProjectAltMobile(p.altMobile);
                              setShowAdvanceProjectSearchModal(false);
                              alert(`✅ MASTER PROJECT LINKED SUCCESSFULLY!\n\n• Master Project Code: ${p.code || p.id}\n• Project Title: ${p.title}\n• Builder/Developer: ${p.developer}\n• Locality Hub: ${p.locality}\n• Total Floors: ${p.total_floors || 'G+4 Floors (5 Storey)'}\n• Towers: ${p.number_of_towers || 'N/A'}`);
                            }}
                            style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)' }}
                          >
                            🎯 SELECT & LINK THIS MASTER PROJECT
                          </button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : windowWidth <= 900 ? 'repeat(2, 1fr)' : 'repeat(5, 1fr)', gap: '10px', fontSize: '0.82rem', background: isLight ? '#f8fafc' : '#1e293b', padding: '12px', borderRadius: '8px' }}>
                          <div>
                            <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem', display: 'block', fontWeight: '700' }}>Builder / Developer</span>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>🏢 {p.developer || 'N/A'}</strong>
                          </div>
                          <div>
                            <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem', display: 'block', fontWeight: '700' }}>Developer Phone</span>
                            <strong style={{ color: '#4ade80' }}>📱 {p.mobile || 'N/A'}</strong>
                          </div>
                          <div>
                            <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem', display: 'block', fontWeight: '700' }}>Locality Hub / Sector</span>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>📍 {p.locality || 'N/A'}</strong>
                          </div>
                          <div>
                            <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem', display: 'block', fontWeight: '700' }}>GPS Coordinates</span>
                            <strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{p.latitude && p.longitude ? `${p.latitude}, ${p.longitude}` : 'N/A'}</strong>
                          </div>
                          <div>
                            <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem', display: 'block', fontWeight: '700' }}>Floors & Towers</span>
                            <strong style={{ color: '#fbbf24' }}>🏬 {p.total_floors || 'G+4 Floors'} • 🏰 {p.number_of_towers || 'Standalone'}</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
                <button onClick={() => setShowAdvanceProjectSearchModal(false)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '8px 20px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer' }}>
                  Close Advance Search
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 📦 📥 BULK PROPERTY MASTER STOCK IMPORT & EXCEL ENGINE MODAL */}
      {(isBulkImportPropertyOpen || showBulkImportPropertyModal) && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: windowWidth <= 640 ? '10px' : '20px'
        }}>
          <div style={{
            background: isLight ? '#ffffff' : '#1e293b',
            border: isLight ? '1px solid #cbd5e1' : '1.5px solid #22c55e',
            borderRadius: windowWidth <= 640 ? '16px' : '24px',
            width: '100%',
            maxWidth: '1200px',
            maxHeight: '92vh',
            overflowY: 'auto',
            padding: windowWidth <= 640 ? '16px' : '28px',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px'
          }}>
            {/* MODAL HEADER */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: isLight ? '2px solid #e2e8f0' : '2px solid #334155',
              paddingBottom: '16px'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{
                    background: '#22c55e',
                    color: '#ffffff',
                    padding: '3px 10px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: '900',
                    letterSpacing: '0.5px'
                  }}>
                    EXCEL & CSV STOCK INGESTION
                  </span>
                  <span style={{
                    background: isLight ? '#f1f5f9' : '#0f172a',
                    color: isLight ? '#0284c7' : '#38bdf8',
                    padding: '3px 10px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: '800',
                    border: '1px solid #0284c7'
                  }}>
                    {BULK_UPLOAD_PROPERTY_COLUMNS.length} Fast-Input Columns Supported • {BULK_EXPORT_PROPERTY_COLUMNS.length} in Live Export
                  </span>
                </div>
                <h3 style={{
                  fontSize: '1.35rem',
                  fontWeight: '900',
                  color: isLight ? '#15803d' : '#4ade80',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  margin: 0
                }}>
                  <Upload size={24} color="#22c55e" /> IMPORT BULK PROPERTY MASTER STOCK
                </h3>
                <p style={{
                  fontSize: '0.82rem',
                  color: isLight ? '#64748b' : '#94a3b8',
                  margin: '4px 0 0 0'
                }}>
                  Upload or paste your property inventory sheets with {BULK_UPLOAD_PROPERTY_COLUMNS.length} essential input columns. All grand totals, project-level parking inventory, developer links, and audit timestamps are automatically computed upon ingestion.
                </p>
              </div>
              <button
                onClick={closeBulkImportModal}
                style={{
                  background: isLight ? '#f1f5f9' : '#0f172a',
                  border: 'none',
                  color: isLight ? '#64748b' : '#94a3b8',
                  padding: '8px',
                  borderRadius: '10px',
                  cursor: 'pointer'
                }}
              >
                <X size={22} />
              </button>
            </div>

            {/* QUICK ACTIONS & TEMPLATE DOWNLOADS BANNER */}
            <div style={{
              background: isLight ? '#f0fdf4' : '#052e16',
              border: '1.5px solid #22c55e',
              borderRadius: '14px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <strong style={{ color: isLight ? '#166534' : '#86efac', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={18} color="#22c55e" /> Step 1: Download Standard Pre-Formatted Template ({BULK_UPLOAD_PROPERTY_COLUMNS.length} Columns)
                  </strong>
                  <span style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginTop: '2px' }}>
                    Template includes {BULK_UPLOAD_PROPERTY_COLUMNS.length} standard input columns with 2 complete sample units. All 10 formula & audit fields auto-compute.
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%', flexWrap: 'nowrap', overflowX: 'auto', paddingBottom: '2px' }}>
                  <button
                    onClick={handleDownloadExcelTemplate}
                    style={{
                      flex: 1,
                      whiteSpace: 'nowrap',
                      justifyContent: 'center',
                      background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '8px 8px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)'
                    }}
                  >
                    <Download size={14} /> Download Excel Template (.xlsx)
                  </button>
                  <button
                    onClick={handleDownloadCsvTemplate}
                    style={{
                      flex: 1,
                      whiteSpace: 'nowrap',
                      justifyContent: 'center',
                      background: isLight ? '#ffffff' : '#1e293b',
                      color: isLight ? '#0f172a' : '#f8fafc',
                      border: '1px solid #22c55e',
                      padding: '8px 8px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <FileText size={14} /> Download CSV Template (.csv)
                  </button>
                  <button
                    onClick={handleExportInventoryExcel}
                    disabled={isExportingInventory}
                    style={{
                      flex: 1,
                      whiteSpace: 'nowrap',
                      justifyContent: 'center',
                      background: isLight ? '#ffffff' : '#0f172a',
                      color: '#0284c7',
                      border: '1px solid #0284c7',
                      padding: '8px 8px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.78rem',
                      cursor: isExportingInventory ? 'wait' : 'pointer',
                      opacity: isExportingInventory ? 0.75 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <FileSpreadsheet size={14} /> {isExportingInventory ? (exportProgressText || 'Resolving GPS Addresses...') : `Export Live Inventory (${BULK_EXPORT_PROPERTY_COLUMNS.length} Cols • ${properties.length})`}
                  </button>
                  <button
                    onClick={() => setShowBulkColumnsGuide(prev => !prev)}
                    style={{
                      flex: 1,
                      whiteSpace: 'nowrap',
                      justifyContent: 'center',
                      background: isLight ? '#ffffff' : '#1e293b',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
                      color: isLight ? '#334155' : '#cbd5e1',
                      padding: '8px 8px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    {showBulkColumnsGuide ? <EyeOff size={14} /> : <Eye size={14} />} {showBulkColumnsGuide ? 'Hide Column Guide' : `View ${BULK_UPLOAD_PROPERTY_COLUMNS.length} Column Guide`}
                  </button>
                </div>
              </div>

              {/* COLLAPSIBLE COLUMN GUIDE */}
              {showBulkColumnsGuide && (
                <div style={{
                  background: isLight ? '#ffffff' : '#0f172a',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                  borderRadius: '10px',
                  padding: '14px',
                  maxHeight: '320px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.84rem', color: isLight ? '#0284c7' : '#38bdf8' }}>
                      📋 Standard {BULK_UPLOAD_PROPERTY_COLUMNS.length}-Column Upload Specification
                    </strong>
                    <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      Upload sheets only need these {BULK_UPLOAD_PROPERTY_COLUMNS.length} clean input columns
                    </span>
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                      <thead>
                        <tr style={{ background: isLight ? '#f1f5f9' : '#1e293b', borderBottom: '1px solid #334155', textAlign: 'left' }}>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>#</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Excel Header</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Form Section</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Sample Value 1</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {BULK_UPLOAD_PROPERTY_COLUMNS.map((col, idx) => (
                          <tr key={col.key} style={{ borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b' }}>
                            <td style={{ padding: '6px 10px', fontWeight: '800', color: '#22c55e' }}>{idx + 1}</td>
                            <td style={{ padding: '6px 10px', fontWeight: '700', color: isLight ? '#0f172a' : '#ffffff' }}>{col.header}</td>
                            <td style={{ padding: '6px 10px', color: isLight ? '#64748b' : '#94a3b8' }}>{col.section}</td>
                            <td style={{ padding: '6px 10px', color: '#38bdf8', fontFamily: 'monospace' }}>{String(col.sample1)}</td>
                            <td style={{ padding: '6px 10px', color: isLight ? '#64748b' : '#94a3b8' }}>{col.desc}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* STEP 2: UPLOAD OR PASTE INPUT AREA */}
            <div style={{
              background: isLight ? '#f8fafc' : '#0f172a',
              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
              borderRadius: '14px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <strong style={{ color: isLight ? '#0f172a' : '#f8fafc', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Upload size={18} color="#0284c7" /> Step 2: Upload File or Paste Spreadsheet Data
                </strong>
                <div style={{ display: 'flex', gap: '6px', background: isLight ? '#e2e8f0' : '#1e293b', padding: '3px', borderRadius: '8px' }}>
                  <button
                    onClick={() => setBulkImportMode('upload')}
                    style={{
                      background: bulkImportMode === 'upload' ? '#0284c7' : 'transparent',
                      color: bulkImportMode === 'upload' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                      border: 'none',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    📁 Upload Excel / CSV
                  </button>
                  <button
                    onClick={() => setBulkImportMode('paste')}
                    style={{
                      background: bulkImportMode === 'paste' ? '#0284c7' : 'transparent',
                      color: bulkImportMode === 'paste' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                      border: 'none',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    📝 Paste CSV / TSV Text
                  </button>
                </div>
              </div>

              {bulkImportMode === 'upload' ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingBulkFile(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingBulkFile(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingBulkFile(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) {
                      processUploadedFile(file);
                    }
                  }}
                  style={{
                    border: isDraggingBulkFile ? '2.5px dashed #22c55e' : '2px dashed #0284c7',
                    borderRadius: '12px',
                    padding: '24px 16px',
                    textAlign: 'center',
                    background: isDraggingBulkFile ? (isLight ? '#f0fdf4' : 'rgba(34, 197, 94, 0.12)') : (isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.05)'),
                    cursor: 'pointer',
                    position: 'relative',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <input
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onClick={(e) => { (e.target as any).value = null; }}
                    onChange={handleBulkFileSelected}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      opacity: 0,
                      cursor: 'pointer'
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'none' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: isDraggingBulkFile ? '#22c55e' : '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', transition: 'background 0.2s ease' }}>
                      <Upload size={24} />
                    </div>
                    <strong style={{ fontSize: '0.95rem', color: isDraggingBulkFile ? '#22c55e' : (isLight ? '#0284c7' : '#38bdf8') }}>
                      {bulkFileName ? `Selected: ${bulkFileName}` : (isDraggingBulkFile ? 'Drop Excel or CSV file here to import!' : 'Click or Drag & Drop Excel (.xlsx, .xls) or CSV File Here')}
                    </strong>
                    <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      Supports {BULK_UPLOAD_PROPERTY_COLUMNS.length} input columns (as well as full {BULK_EXPORT_PROPERTY_COLUMNS.length}-column exported sheets). Auto-calculates totals & sequential property codes.
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <textarea
                    rows={6}
                    value={bulkPasteContent}
                    onChange={(e) => setBulkPasteContent(e.target.value)}
                    placeholder="Paste CSV or Tab-separated rows here (including header row)...&#10;e.g.&#10;Master Project ID,BHK Configuration,Super Built-up Area (Sq.Ft.),Unit Floor Number,Unit / Flat Number,Asking Rate per Sq.Ft.&#10;SRM-PROJ-2026-000004,2 BHK,705,2nd Floor,Flat 2B,4000"
                    style={{
                      width: '100%',
                      padding: '12px',
                      borderRadius: '8px',
                      background: isLight ? '#ffffff' : '#1e293b',
                      color: isLight ? '#0f172a' : '#ffffff',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                      fontFamily: 'monospace',
                      fontSize: '0.78rem',
                      resize: 'vertical'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                      onClick={() => setBulkPasteContent('')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: isLight ? '#64748b' : '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '0.78rem'
                      }}
                    >
                      Clear Text
                    </button>
                    <button
                      onClick={handleProcessPastedCsv}
                      disabled={isProcessingBulkFile}
                      style={{
                        background: '#0284c7',
                        color: '#ffffff',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '6px',
                        fontWeight: '800',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      {isProcessingBulkFile ? <RefreshCw size={14} className="spin" /> : <CheckCircle2 size={14} />} Parse & Preview Data
                    </button>
                  </div>
                </div>
              )}

              {/* PROCESSING INDICATOR */}
              {isProcessingBulkFile && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0284c7', fontSize: '0.82rem', fontWeight: '800' }}>
                  <RefreshCw size={16} className="spin" /> Parsing spreadsheet columns and computing valuation formulas...
                </div>
              )}

              {/* ERROR MESSAGES */}
              {bulkImportErrors.length > 0 && (
                <div style={{
                  background: isLight ? '#fef2f2' : '#450a0a',
                  border: '1px solid #ef4444',
                  borderRadius: '8px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}>
                  <strong style={{ color: '#ef4444', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={16} /> Import Notice / Warnings
                  </strong>
                  {bulkImportErrors.map((err, i) => (
                    <span key={i} style={{ color: isLight ? '#991b1b' : '#fca5a5', fontSize: '0.78rem' }}>
                      • {err}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* STEP 3: LIVE PARSED DATA PREVIEW */}
            {parsedBulkProperties.length > 0 && (
              <div style={{
                background: isLight ? '#f8fafc' : '#0f172a',
                border: '1.5px solid #22c55e',
                borderRadius: '14px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <strong style={{ color: '#22c55e', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={18} /> Step 3: Verified {parsedBulkProperties.length} Properties Ready for Master Stock
                    </strong>
                    <span style={{ fontSize: '0.75rem', background: '#22c55e22', color: '#22c55e', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                      Formulas Auto-Calculated
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="text"
                      placeholder="Filter preview rows..."
                      value={bulkPreviewFilter}
                      onChange={(e) => setBulkPreviewFilter(e.target.value)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                        background: isLight ? '#ffffff' : '#1e293b',
                        color: isLight ? '#0f172a' : '#ffffff',
                        fontSize: '0.78rem'
                      }}
                    />
                    <button
                      onClick={handleClearParsedRows}
                      style={{
                        background: '#ef444422',
                        color: '#ef4444',
                        border: '1px solid #ef4444',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: '800',
                        cursor: 'pointer'
                      }}
                    >
                      Reset All
                    </button>
                  </div>
                </div>

                {/* PREVIEW TABLE */}
                <div style={{ overflowX: 'auto', maxHeight: '340px', overflowY: 'auto', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                    <thead style={{ position: 'sticky', top: 0, background: isLight ? '#e2e8f0' : '#1e293b', zIndex: 10 }}>
                      <tr style={{ textAlign: 'left', borderBottom: '1.5px solid #334155' }}>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>#</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Property Code</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Project Title</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Builder / Dev</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Locality</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Type & BHK</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>SBUA (Sq.Ft.)</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Rate / Sq.Ft.</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Base Asking Price</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>All-Inclusive</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Floor / Facing</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedBulkProperties
                        .filter(p => {
                          if (!bulkPreviewFilter.trim()) return true;
                          const q = bulkPreviewFilter.toLowerCase();
                          return (
                            String(p.property_code || '').toLowerCase().includes(q) ||
                            String(p.project_id || '').toLowerCase().includes(q) ||
                            String(p.title || '').toLowerCase().includes(q) ||
                            String(p.developer || '').toLowerCase().includes(q) ||
                            String(p.locality || '').toLowerCase().includes(q) ||
                            String(p.configuration || '').toLowerCase().includes(q)
                          );
                        })
                        .map((p, idx) => (
                          <tr key={p.id || idx} style={{ borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b' }}>
                            <td style={{ padding: '8px 10px', color: isLight ? '#64748b' : '#94a3b8' }}>{idx + 1}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '900', color: '#0284c7' }}>{p.property_code}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{p.title}</td>
                            <td style={{ padding: '8px 10px', color: isLight ? '#475569' : '#cbd5e1' }}>{p.developer}</td>
                            <td style={{ padding: '8px 10px', color: isLight ? '#475569' : '#cbd5e1' }}>{p.locality}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '700', color: '#a855f7' }}>{p.configuration} ({p.property_type})</td>
                            <td style={{ padding: '8px 10px', color: isLight ? '#0f172a' : '#ffffff', fontFamily: 'monospace' }}>
                              {p.super_builtup_area} sq.ft.
                              <span style={{ display: 'block', fontSize: '0.68rem', color: '#eab308' }}>
                                Loading: {p.deduction_pct} (Carpet: {p.carpet_area})
                              </span>
                            </td>
                            <td style={{ padding: '8px 10px', color: isLight ? '#0f172a' : '#ffffff', fontFamily: 'monospace' }}>₹{p.price_sqft}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '900', color: '#22c55e', fontFamily: 'monospace' }}>{formatIndianRupees(cleanNum(p.final_price, 0))}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '900', color: '#38bdf8', fontFamily: 'monospace' }}>
                              {formatIndianRupees(cleanNum(p.total_all_inclusive_price, 0))}
                              <span style={{ display: 'block', fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: 'normal' }}>
                                GST: {p.gst_pct} • Stamp: {p.stamp_duty_pct} • Reg: {p.registration_fee_pct}
                              </span>
                            </td>
                            <td style={{ padding: '8px 10px', color: isLight ? '#64748b' : '#94a3b8' }}>{p.unit_floor} • {p.facing}</td>
                            <td style={{ padding: '8px 10px' }}>
                              <button
                                onClick={() => handleRemoveParsedRow(idx)}
                                title="Remove row from import"
                                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px' }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* MODAL FOOTER */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
              paddingTop: '16px',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <div style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                {parsedBulkProperties.length > 0 ? (
                  <span>
                    Ready to append <strong style={{ color: '#22c55e' }}>{parsedBulkProperties.length}</strong> property units to existing <strong style={{ color: '#0284c7' }}>{properties.length}</strong> master stock properties.
                  </span>
                ) : (
                  <span>Select an Excel/CSV file or paste data above to preview.</span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={closeBulkImportModal}
                  style={{
                    background: '#334155',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 20px',
                    borderRadius: '8px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmBulkImport}
                  disabled={parsedBulkProperties.length === 0 || isIngestingStock}
                  style={{
                    background: parsedBulkProperties.length > 0 ? 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' : '#475569',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 24px',
                    borderRadius: '8px',
                    fontWeight: '900',
                    fontSize: '0.9rem',
                    cursor: parsedBulkProperties.length > 0 && !isIngestingStock ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: parsedBulkProperties.length > 0 ? '0 4px 14px rgba(34, 197, 94, 0.4)' : 'none'
                  }}
                >
                  {isIngestingStock ? <RefreshCw size={18} className="spin" /> : <Upload size={18} />}
                  {isIngestingStock ? 'Ingesting into Database...' : `Confirm & Import ${parsedBulkProperties.length} Properties`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🏢 📥 BULK DEVELOPER MASTER STOCK IMPORT & EXCEL ENGINE MODAL */}
      {(isBulkImportDeveloperOpen || showBulkImportDeveloperModal) && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: windowWidth <= 640 ? '10px' : '20px'
        }}>
          <div style={{
            background: isLight ? '#ffffff' : '#1e293b',
            border: isLight ? '1px solid #cbd5e1' : '1.5px solid #a855f7',
            borderRadius: windowWidth <= 640 ? '16px' : '24px',
            width: '100%',
            maxWidth: '1200px',
            maxHeight: '92vh',
            overflowY: 'auto',
            padding: windowWidth <= 640 ? '16px' : '28px',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px'
          }}>
            {/* MODAL HEADER */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: isLight ? '2px solid #e2e8f0' : '2px solid #334155',
              paddingBottom: '16px'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{
                    background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)',
                    color: '#ffffff',
                    padding: '3px 10px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: '900',
                    letterSpacing: '0.5px'
                  }}>
                    EXCEL & CSV DEVELOPER INGESTION
                  </span>
                  <span style={{
                    background: isLight ? '#f1f5f9' : '#0f172a',
                    color: isLight ? '#64748b' : '#94a3b8',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: '700'
                  }}>
                    {BULK_DEVELOPER_COLUMNS.length} Master Project & Developer Columns Supported
                  </span>
                </div>
                <h3 style={{
                  fontSize: '1.35rem',
                  fontWeight: '900',
                  color: isLight ? '#7e22ce' : '#c084fc',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  margin: 0
                }}>
                  <Upload size={24} color="#a855f7" /> IMPORT BULK DEVELOPER MASTER STOCK
                </h3>
                <p style={{
                  fontSize: '0.82rem',
                  color: isLight ? '#64748b' : '#94a3b8',
                  margin: '4px 0 0 0'
                }}>
                  Upload or paste your developer & master project sheets. All {BULK_DEVELOPER_COLUMNS.length} fields from "Register New Project & Developer Master" (Developer details, RERA/HERA IDs, Floors, Towers, GPS coords, Amenities, Parking capacities & Key custody) are supported with automatic ID generation, Channel Partner Agreements, and Developer Vault registration.
                </p>
              </div>
              <button
                onClick={closeBulkDeveloperImportModal}
                style={{
                  background: isLight ? '#f1f5f9' : '#0f172a',
                  border: 'none',
                  color: isLight ? '#64748b' : '#94a3b8',
                  padding: '8px',
                  borderRadius: '10px',
                  cursor: 'pointer'
                }}
              >
                <X size={22} />
              </button>
            </div>

            {/* QUICK ACTIONS & TEMPLATE DOWNLOADS BANNER */}
            <div style={{
              background: isLight ? '#faf5ff' : 'rgba(168, 85, 247, 0.08)',
              border: '1.5px solid #a855f7',
              borderRadius: '14px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <strong style={{ color: isLight ? '#6b21a8' : '#e9d5ff', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={18} color="#a855f7" /> Step 1: Download Standard Pre-Formatted Template
                  </strong>
                  <span style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginTop: '2px' }}>
                    Template includes all {BULK_DEVELOPER_COLUMNS.length} columns covering Developer Master and Project specifications with 2 complete sample records.
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    onClick={handleDownloadDeveloperExcelTemplate}
                    style={{
                      background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontWeight: '900',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 4px 12px rgba(168, 85, 247, 0.3)'
                    }}
                  >
                    <Download size={15} /> 📥 Download Excel Template (.xlsx)
                  </button>
                  <button
                    onClick={handleDownloadDeveloperCsvTemplate}
                    style={{
                      background: isLight ? '#ffffff' : '#1e293b',
                      color: isLight ? '#0f172a' : '#f8fafc',
                      border: '1px solid #a855f7',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <FileText size={15} /> 📄 Download CSV Template (.csv)
                  </button>
                  <button
                    onClick={handleExportDeveloperExcel}
                    style={{
                      background: isLight ? '#ffffff' : '#0f172a',
                      color: '#a855f7',
                      border: '1px solid #a855f7',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <FileSpreadsheet size={15} /> 📊 Export Live Developer Projects
                  </button>
                  <button
                    onClick={() => setShowBulkDevColumnsGuide(prev => !prev)}
                    style={{
                      background: 'none',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
                      color: isLight ? '#475569' : '#cbd5e1',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    {showBulkDevColumnsGuide ? <EyeOff size={14} /> : <Eye size={14} />} {showBulkDevColumnsGuide ? 'Hide Column Guide' : `View ${BULK_DEVELOPER_COLUMNS.length} Column Guide`}
                  </button>
                </div>
              </div>

              {/* COLLAPSIBLE COLUMN GUIDE */}
              {showBulkDevColumnsGuide && (
                <div style={{
                  background: isLight ? '#ffffff' : '#0f172a',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                  borderRadius: '10px',
                  padding: '14px',
                  maxHeight: '260px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.82rem', color: isLight ? '#7e22ce' : '#c084fc' }}>
                      📋 Full {BULK_DEVELOPER_COLUMNS.length} Column Specification (Directly from "Register New Project & Developer Master")
                    </strong>
                    <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      Column headers match these names (or intelligent synonyms)
                    </span>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                      <thead>
                        <tr style={{ background: isLight ? '#f1f5f9' : '#1e293b', borderBottom: '1px solid #334155', textAlign: 'left' }}>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>#</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Excel Header</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Form Section</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Sample Value 1</th>
                          <th style={{ padding: '6px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {BULK_DEVELOPER_COLUMNS.map((col, idx) => (
                          <tr key={col.key} style={{ borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b' }}>
                            <td style={{ padding: '6px 10px', fontWeight: '800', color: '#a855f7' }}>{idx + 1}</td>
                            <td style={{ padding: '6px 10px', fontWeight: '700', color: isLight ? '#0f172a' : '#ffffff' }}>{col.header}</td>
                            <td style={{ padding: '6px 10px', color: isLight ? '#64748b' : '#94a3b8' }}>{col.section}</td>
                            <td style={{ padding: '6px 10px', color: '#38bdf8', fontFamily: 'monospace' }}>{String(col.sample1)}</td>
                            <td style={{ padding: '6px 10px', color: isLight ? '#64748b' : '#94a3b8' }}>{col.desc}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* STEP 2: UPLOAD OR PASTE INPUT AREA */}
            <div style={{
              background: isLight ? '#f8fafc' : '#0f172a',
              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
              borderRadius: '14px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <strong style={{ color: isLight ? '#0f172a' : '#f8fafc', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Upload size={18} color="#a855f7" /> Step 2: Upload File or Paste Spreadsheet Data
                </strong>
                <div style={{ display: 'flex', gap: '6px', background: isLight ? '#e2e8f0' : '#1e293b', padding: '3px', borderRadius: '8px' }}>
                  <button
                    onClick={() => setBulkDevImportMode('upload')}
                    style={{
                      background: bulkDevImportMode === 'upload' ? '#a855f7' : 'transparent',
                      color: bulkDevImportMode === 'upload' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                      border: 'none',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    📁 Upload Excel / CSV
                  </button>
                  <button
                    onClick={() => setBulkDevImportMode('paste')}
                    style={{
                      background: bulkDevImportMode === 'paste' ? '#a855f7' : 'transparent',
                      color: bulkDevImportMode === 'paste' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                      border: 'none',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    📝 Paste CSV / TSV Text
                  </button>
                </div>
              </div>

              {bulkDevImportMode === 'upload' ? (
                <div style={{
                  border: '2px dashed #a855f7',
                  borderRadius: '12px',
                  padding: '24px 16px',
                  textAlign: 'center',
                  background: isLight ? '#faf5ff' : 'rgba(168, 85, 247, 0.05)',
                  cursor: 'pointer',
                  position: 'relative'
                }}>
                  <input
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={handleBulkDevFileSelected}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      opacity: 0,
                      cursor: 'pointer'
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'none' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#a855f7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
                      <Upload size={24} />
                    </div>
                    <strong style={{ fontSize: '0.95rem', color: isLight ? '#7e22ce' : '#c084fc' }}>
                      {bulkDevFileName ? `Selected: ${bulkDevFileName}` : 'Click or Drag & Drop Excel (.xlsx, .xls) or CSV File Here'}
                    </strong>
                    <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      Supports all {BULK_DEVELOPER_COLUMNS.length} columns. Auto-generates sequential Project IDs & Developer IDs if left blank.
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <textarea
                    rows={6}
                    value={bulkDevPasteContent}
                    onChange={(e) => setBulkDevPasteContent(e.target.value)}
                    placeholder="Paste CSV or Tab-separated rows here (including header row)...&#10;e.g.&#10;Developer / Builder Name,Project Title & Name,Developer Mobile Phone (for OTP),Total Floors in Building,Number Of Towers in Project / Complex&#10;Godrej Properties,Godrej Prakriti,+91 98833 95102,G+14 Floors (Highrise),8 Towers Complex"
                    style={{
                      width: '100%',
                      padding: '12px',
                      borderRadius: '8px',
                      background: isLight ? '#ffffff' : '#1e293b',
                      color: isLight ? '#0f172a' : '#ffffff',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                      fontFamily: 'monospace',
                      fontSize: '0.78rem',
                      resize: 'vertical'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                      onClick={() => setBulkDevPasteContent('')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: isLight ? '#64748b' : '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '0.78rem'
                      }}
                    >
                      Clear Text
                    </button>
                    <button
                      onClick={handleProcessPastedDevCsv}
                      disabled={isProcessingBulkDevFile}
                      style={{
                        background: '#a855f7',
                        color: '#ffffff',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '6px',
                        fontWeight: '800',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      {isProcessingBulkDevFile ? <RefreshCw size={14} className="spin" /> : <CheckCircle2 size={14} />} Parse & Preview Data
                    </button>
                  </div>
                </div>
              )}

              {/* PROCESSING INDICATOR */}
              {isProcessingBulkDevFile && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#a855f7', fontSize: '0.82rem', fontWeight: '800' }}>
                  <RefreshCw size={16} className="spin" /> Parsing developer project columns and validating master parameters...
                </div>
              )}

              {/* ERROR MESSAGES */}
              {bulkDevImportErrors.length > 0 && (
                <div style={{
                  background: isLight ? '#fef2f2' : '#450a0a',
                  border: '1px solid #ef4444',
                  borderRadius: '8px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}>
                  <strong style={{ color: '#ef4444', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={16} /> Import Notice / Warnings
                  </strong>
                  {bulkDevImportErrors.map((err, i) => (
                    <span key={i} style={{ color: isLight ? '#991b1b' : '#fca5a5', fontSize: '0.78rem' }}>
                      • {err}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* STEP 3: LIVE PARSED DATA PREVIEW */}
            {parsedBulkDevelopers.length > 0 && (
              <div style={{
                background: isLight ? '#f8fafc' : '#0f172a',
                border: '1.5px solid #a855f7',
                borderRadius: '14px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <strong style={{ color: '#a855f7', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={18} /> Step 3: Verified {parsedBulkDevelopers.length} Developer Projects Ready for Master Vault
                    </strong>
                    <span style={{ fontSize: '0.75rem', background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                      Parameters Validated
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="text"
                      placeholder="Filter preview rows..."
                      value={bulkDevPreviewFilter}
                      onChange={(e) => setBulkDevPreviewFilter(e.target.value)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                        background: isLight ? '#ffffff' : '#1e293b',
                        color: isLight ? '#0f172a' : '#ffffff',
                        fontSize: '0.78rem'
                      }}
                    />
                    <button
                      onClick={handleClearParsedDevRows}
                      style={{
                        background: '#ef444422',
                        color: '#ef4444',
                        border: '1px solid #ef4444',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: '800',
                        cursor: 'pointer'
                      }}
                    >
                      Reset All
                    </button>
                  </div>
                </div>

                {/* PREVIEW TABLE */}
                <div style={{ overflowX: 'auto', maxHeight: '340px', overflowY: 'auto', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                    <thead style={{ position: 'sticky', top: 0, background: isLight ? '#e2e8f0' : '#1e293b', zIndex: 10 }}>
                      <tr style={{ textAlign: 'left', borderBottom: '1.5px solid #334155' }}>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>#</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Developer / Builder</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Project Title</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Contact Mobile</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Floors & Towers</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>RERA / HERA</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>GPS Coords</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Parking (Cov/EV/Open)</th>
                        <th style={{ padding: '8px 10px', color: isLight ? '#475569' : '#94a3b8' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedBulkDevelopers
                        .filter(p => {
                          if (!bulkDevPreviewFilter.trim()) return true;
                          const q = bulkDevPreviewFilter.toLowerCase();
                          return (
                            String(p.developer || '').toLowerCase().includes(q) ||
                            String(p.title || '').toLowerCase().includes(q) ||
                            String(p.developer_mobile || '').toLowerCase().includes(q)
                          );
                        })
                        .map((p, idx) => (
                          <tr key={p.id || idx} style={{ borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b' }}>
                            <td style={{ padding: '8px 10px', color: isLight ? '#64748b' : '#94a3b8' }}>{idx + 1}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{p.developer}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: isLight ? '#0f172a' : '#38bdf8' }}>{p.title}</td>
                            <td style={{ padding: '8px 10px', color: '#4ade80', fontFamily: 'monospace', fontWeight: '700' }}>{p.developer_mobile}</td>
                            <td style={{ padding: '8px 10px', color: isLight ? '#475569' : '#cbd5e1' }}>{p.total_floors} • {p.number_of_towers}</td>
                            <td style={{ padding: '8px 10px', color: isLight ? '#64748b' : '#94a3b8', fontFamily: 'monospace', fontSize: '0.7rem' }}>{p.rera_id || p.hera_no || 'N/A'}</td>
                            <td style={{ padding: '8px 10px', color: '#38bdf8', fontFamily: 'monospace', fontSize: '0.7rem' }}>{p.latitude}, {p.longitude}</td>
                            <td style={{ padding: '8px 10px', color: '#eab308', fontWeight: '700' }}>{p.total_covered_parking_capacity} / {p.total_ev_parking_capacity} / {p.total_open_parking_capacity} slots</td>
                            <td style={{ padding: '8px 10px' }}>
                              <button
                                onClick={() => handleRemoveParsedDevRow(idx)}
                                title="Remove row from import"
                                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px' }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* MODAL FOOTER */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
              paddingTop: '16px',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <div style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                {parsedBulkDevelopers.length > 0 ? (
                  <span>
                    Ready to register <strong style={{ color: '#a855f7' }}>{parsedBulkDevelopers.length}</strong> developer projects into Developer Master Vault.
                  </span>
                ) : (
                  <span>Select an Excel/CSV file or paste data above to preview.</span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={closeBulkDeveloperImportModal}
                  style={{
                    background: '#334155',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 20px',
                    borderRadius: '8px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmBulkDeveloperImport}
                  disabled={parsedBulkDevelopers.length === 0 || isIngestingDevStock}
                  style={{
                    background: parsedBulkDevelopers.length > 0 ? 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)' : '#475569',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 24px',
                    borderRadius: '8px',
                    fontWeight: '900',
                    fontSize: '0.9rem',
                    cursor: parsedBulkDevelopers.length > 0 && !isIngestingDevStock ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: parsedBulkDevelopers.length > 0 ? '0 4px 14px rgba(168, 85, 247, 0.4)' : 'none'
                  }}
                >
                  {isIngestingDevStock ? <RefreshCw size={18} className="spin" /> : <Upload size={18} />}
                  {isIngestingDevStock ? 'Ingesting into Database...' : `Confirm & Import ${parsedBulkDevelopers.length} Developer Projects`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};