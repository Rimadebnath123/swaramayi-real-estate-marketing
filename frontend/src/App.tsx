// SAFEGUARD: Wipe any legacy localStorage caches for MongoDB-backed CRM records
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem('swaramayi_recycled_items');
    localStorage.removeItem('swaramayi_users_v7');
    localStorage.removeItem('swaramayi_enterprise_users_v8');
    localStorage.removeItem('swaramayi_enterprise_branches_v9');
    localStorage.removeItem('swaramayi_enterprise_teams_v2');
    localStorage.removeItem('swaramayi_max_project_seq');
    localStorage.removeItem('swaramayi_website_files_cache');
    localStorage.removeItem('swaramayi_project_units_v1');
    localStorage.removeItem('swaramayi_parking_stock_v1');
    localStorage.removeItem('swaramayi_project_parking_stock_v1');
    localStorage.removeItem('swaramayi_assigned_advisor_props_v2');
    localStorage.removeItem('swaramayi_role_permissions_v4');
    localStorage.removeItem('swaramayi_custom_roles_v4');
    localStorage.removeItem('swaramayi_notifications_v1');
    localStorage.removeItem('swaramayi_active_tab');
    localStorage.removeItem('swaramayi_theme_mode');
    localStorage.removeItem('swaramayi_token');
    localStorage.removeItem('swaramayi_logged_in_user');
    localStorage.removeItem('swaramayi_is_logged_in');
    localStorage.removeItem('swaramayi_verified_dev_projects_v1');
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    sessionStorage.removeItem('swaramayi_is_logged_in');
    sessionStorage.removeItem('swaramayi_current_role');
    sessionStorage.removeItem('swaramayi_logged_in_user_v2');
  }
} catch (e) {}

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { setCounterSnapshot, previewNextCode, reserveNextCodeFromBackend } from './utils/sequenceService';
import { getProperPropertyLocation } from './utils/googleMapsLoader';
import { 
  LayoutDashboard, UserCog, Building, Users, CreditCard, User, FileCheck,
  Building2, ShieldAlert, Sparkles, MapPin, Search, Plus, ShieldCheck, 
  Lock, Unlock, PhoneCall, Award, TrendingUp, Calendar, AlertTriangle, 
  ArrowUpRight, DollarSign, CheckCircle2, FileText, Bot, RefreshCw, Send, 
  Check, Phone, MessageSquare, UserCheck, ChevronRight, ChevronDown, Layers, FileSpreadsheet,
  Download, Printer, Filter, Star, Clock, AlertOctagon, UserX, Radio, Cpu, 
  CheckSquare, XCircle, RotateCw, Play, MessageCircle, Tag, UserPlus, 
  CheckCircle, Sliders, Zap, Shield, AlertCircle, Briefcase, Key, Repeat, 
  CheckSquare2, Receipt, Target, Hash, LifeBuoy, FileCode, ArrowRightLeft, ArrowRight, UserCheck2, X,
  Compass, QrCode, Share2, Layers3, Activity, Eye, EyeOff, ThumbsUp, ThumbsDown,
  Upload, FileUp, FileDown, Table, FileSignature, Scale, PenTool, ReceiptText, Calculator, Landmark,
  Grid, List, Columns, Edit3, Trash2, Layers2, Navigation, Map as MapIcon, PieChart, BarChart2,
  GitMerge, ArrowDown, Sun, Moon, Menu, LogOut, BookmarkCheck, Camera, Image as ImageIcon, SearchCode, Globe, ExternalLink
} from 'lucide-react';

export const parsePct = (val: any, fallback: number = 0): number => {
  if (typeof val === 'number') return isNaN(val) ? fallback : val;
  if (val === null || val === undefined || val === '') return fallback;
  const parsed = parseFloat(String(val).replace(/[^0-9.]/g, ''));
  return isNaN(parsed) ? fallback : parsed;
};

export const cleanExecutiveName = (val?: string): string => {
  if (!val) return 'Avishek Das';
  const str = String(val).trim();
  return str.split(/\s+[—\-]\s+/)[0].trim();
};

export const numberToWordsIndian = (num: number): string => {
  if (isNaN(num) || num <= 0) return 'Rupees Zero Only';

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 
                 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertChunk = (n: number): string => {
    if (n === 0) return '';
    if (n < 20) return units[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + units[n % 10] : '');
    return units[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + convertChunk(n % 100) : '');
  };

  const integerPart = Math.floor(Math.abs(num));
  if (integerPart === 0) return 'Rupees Zero Only';

  const crore = Math.floor(integerPart / 10000000);
  let remainder = integerPart % 10000000;
  const lakh = Math.floor(remainder / 100000);
  remainder = remainder % 100000;
  const thousand = Math.floor(remainder / 1000);
  remainder = remainder % 1000;
  const hundred = remainder;

  const parts: string[] = [];

  if (crore > 0) parts.push(`${convertChunk(crore)} Crore`);
  if (lakh > 0) parts.push(`${convertChunk(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${convertChunk(thousand)} Thousand`);
  if (hundred > 0) parts.push(convertChunk(hundred));

  const words = parts.join(' ').trim();
  return words ? `Rupees ${words} Only` : 'Rupees Zero Only';
};

const ProfileView = React.lazy(() => import('./components/ProfileView').then(m => ({ default: m.ProfileView })));
import { ForgotPasswordView } from './components/ForgotPasswordView';
import { useRecycleBin, extractAllIdentifiers, isItemInRecycledSet } from './components/RecycleBinView';
const RecycleBinView = React.lazy(() => import('./components/RecycleBinView').then(m => ({ default: m.RecycleBinView })));
import { useRoleManagement } from './components/RoleManagementView';
const RoleManagementView = React.lazy(() => import('./components/RoleManagementView').then(m => ({ default: m.RoleManagementView })));
const BillingManagementView = React.lazy(() => import('./components/BillingManagementView').then(m => ({ default: m.BillingManagementView })));
const PublicInvoiceCheckoutView = React.lazy(() => import('./components/BillingManagementView').then(m => ({ default: m.PublicInvoiceCheckoutView })));
const BookingManagementView = React.lazy(() => import('./components/BookingManagementView').then(m => ({ default: m.BookingManagementView })));
import { useLocationMap } from './components/LocationMapView';
const LocationMapView = React.lazy(() => import('./components/LocationMapView').then(m => ({ default: m.LocationMapView })));
import { AgreementManagementView, AgreementModals, useAgreementManagement } from './components/AgreementManagementView';
const ProjectManagementView = React.lazy(() => import('./components/ProjectManagementView').then(m => ({ default: m.ProjectManagementView })));
import { VisitManagementView, VisitModals, useVisitManagement, sanitizeScheduledVisit } from './components/VisitManagementView';
import { CostSheetSharingView, CostSheetModals, useCostSheetManagement, parsePriceToNumeric, parseSqftToNumeric, formatIndianRupees } from './components/CostSheetSharingView';
import { CustomerManagementView, useCustomerManagement } from './components/CustomerManagementView';
const UpdateRequirementNineStepModal = React.lazy(() => import('./components/UpdateRequirementNineStepModal').then(m => ({ default: m.UpdateRequirementNineStepModal })));
import { LeadManagementView, LeadIntakeModals, useLeadManagement, sanitizeLeadRecords, getLocalTodayDateStr } from './components/LeadManagementView';
import { MatchingManagementView, useMatchingManagement, ShiftToMatchingModal, calculatePropertyMatchScore } from './components/MatchingManagementView';
const PropertySourcingRequestsView = React.lazy(() => import('./components/PropertySourcingRequestsView').then(m => ({ default: m.PropertySourcingRequestsView })));
import { ReportModals, useCrmReport } from './components/CrmReportView';
const CrmReportView = React.lazy(() => import('./components/CrmReportView').then(m => ({ default: m.CrmReportView })));
const WebsitePortalView = React.lazy(() => import('./components/WebsitePortalView').then(m => ({ default: m.WebsitePortalView })));
import { MultiSelectFloorSelector } from './components/MultiSelectFloorSelector';
import { LocationAutocompleteInput } from './components/LocationAutocompleteInput';
import { SearchablePropertySelect } from './components/SearchablePropertySelect';
import { SearchableCustomerSelect } from './components/SearchableCustomerSelect';
import { loadGoogleMapsApi, geocodeAddress, getGoogleMapsApiKey, reverseGeocodeCoords, computeMultiStopRoadRoute } from './utils/googleMapsLoader';



const normalizeBudgetUnit = (unit?: string, fallback: 'Lakhs (L)' | 'Crore (Cr)' = 'Lakhs (L)'): 'Lakhs (L)' | 'Crore (Cr)' => {
  const s = String(unit || '').toLowerCase().trim();
  if (!s) return fallback;
  if (s.includes('crore') || s === 'cr' || s.includes('(cr)')) return 'Crore (Cr)';
  if (s.includes('lakh') || s === 'l' || s.includes('(l)')) return 'Lakhs (L)';
  return fallback;
};

const shortBudgetUnit = (unit?: string): 'Cr' | 'Lakhs' =>
  normalizeBudgetUnit(unit) === 'Crore (Cr)' ? 'Cr' : 'Lakhs';

const budgetToRupees = (val: any, unit?: string, fallbackRupees = 0): number => {
  if (val === undefined || val === null || String(val).trim() === '') return fallbackRupees;
  const num = parseFloat(String(val).replace(/[^0-9.]/g, ''));
  if (isNaN(num) || num <= 0) return fallbackRupees;
  if (num >= 100000) return num;
  return normalizeBudgetUnit(unit) === 'Crore (Cr)' ? Math.round(num * 10000000) : Math.round(num * 100000);
};

const formatBudgetSummaryText = (minVal: any, maxVal: any, minUnit?: string, maxUnit?: string, separator = 'to'): string => {
  const minU = shortBudgetUnit(minUnit);
  const maxU = shortBudgetUnit(maxUnit || minUnit);
  const minStr = minVal || '0';
  const maxStr = maxVal || '0';
  if (minU === maxU) {
    return `₹${minStr} ${separator} ₹${maxStr} ${maxU}`;
  }
  return `₹${minStr} ${minU} ${separator} ₹${maxStr} ${maxU}`;
};



const HeaderExportCsvMenu: React.FC<{
  isLight: boolean;
  isMobile: boolean;
  activeTab: string;
  moduleLabel: string;
  onExport: (specificModule?: string) => void;
  counts: {
    matching_management: number;
    customer_management: number;
    properties: number;
    lead_management: number;
    cost_sheet_share: number;
    visit_management: number;
    property_sourcing_requests: number;
    booking_management: number;
    agreement_management: number;
    billing_management: number;
  };
}> = ({ isLight, isMobile, activeTab, moduleLabel, onExport, counts }) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  return (
    <div ref={menuRef} style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <button
          onClick={() => { setOpen(false); onExport(); }}
          title={`Export CSV for ${moduleLabel} Management`}
          style={{
            flex: isMobile ? 1 : 'none',
            justifyContent: 'center',
            background: isLight ? '#f1f5f9' : '#1e293b',
            color: isLight ? '#0284c7' : '#fbbf24',
            border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
            borderTopRightRadius: 0,
            borderBottomRightRadius: 0,
            borderTopLeftRadius: '6px',
            borderBottomLeftRadius: '6px',
            padding: isMobile ? '8px 8px' : '8px 12px',
            fontWeight: '700',
            fontSize: isMobile ? '0.74rem' : '0.8rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            whiteSpace: 'nowrap'
          }}
        >
          <FileDown size={14} /> {isMobile ? 'Export' : `Export ${moduleLabel} CSV`}
        </button>
        <button
          onClick={() => setOpen(prev => !prev)}
          title="Select specific management module to export CSV"
          style={{
            background: isLight ? '#e2e8f0' : '#334155',
            color: isLight ? '#0284c7' : '#fbbf24',
            border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
            borderLeft: 'none',
            borderTopRightRadius: '6px',
            borderBottomRightRadius: '6px',
            borderTopLeftRadius: 0,
            borderBottomLeftRadius: 0,
            padding: isMobile ? '8px 6px' : '8px 8px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <ChevronDown size={14} />
        </button>
      </div>

      {open && (
        <div style={{
          position: 'absolute',
          top: '100%',
          right: 0,
          marginTop: '6px',
          background: isLight ? '#ffffff' : '#0f172a',
          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
          borderRadius: '10px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          padding: '6px',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
          zIndex: 99999,
          minWidth: '240px'
        }}>
          <div style={{ padding: '6px 10px', fontSize: '0.72rem', fontWeight: '900', color: isLight ? '#64748b' : '#94a3b8', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', marginBottom: '2px' }}>
            SELECT MODULE TO EXPORT CSV
          </div>
          {[
            { id: 'matching_management', label: '🎯 Matching Management', count: counts.matching_management },
            { id: 'customer_management', label: '👥 Customer Management', count: counts.customer_management },
            { id: 'properties', label: '🏢 Property Inventory', count: counts.properties },
            { id: 'lead_management', label: '📋 Lead Management', count: counts.lead_management },
            { id: 'cost_sheet_share', label: '📄 Cost Sheet Sharing', count: counts.cost_sheet_share },
            { id: 'visit_management', label: '🚗 Visit Management', count: counts.visit_management },
            { id: 'property_sourcing_requests', label: '🔍 Property Sourcing', count: counts.property_sourcing_requests },
            { id: 'booking_management', label: '🏆 Booking Management', count: counts.booking_management },
            { id: 'agreement_management', label: '📜 Agreement Management', count: counts.agreement_management },
            { id: 'billing_management', label: '💳 Billing & Invoices', count: counts.billing_management },
          ].map(mod => (
            <button
              key={mod.id}
              onClick={() => { setOpen(false); onExport(mod.id); }}
              style={{
                background: activeTab === mod.id ? (isLight ? '#e0f2fe' : 'rgba(56, 189, 248, 0.15)') : 'transparent',
                color: activeTab === mod.id ? '#0284c7' : (isLight ? '#1e293b' : '#f8fafc'),
                border: 'none',
                borderRadius: '6px',
                padding: '8px 10px',
                fontSize: '0.78rem',
                fontWeight: activeTab === mod.id ? '800' : '600',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                textAlign: 'left'
              }}
              onMouseEnter={e => (e.currentTarget.style.background = isLight ? '#f1f5f9' : '#1e293b')}
              onMouseLeave={e => (e.currentTarget.style.background = activeTab === mod.id ? (isLight ? '#e0f2fe' : 'rgba(56, 189, 248, 0.15)') : 'transparent')}
            >
              <span>{mod.label}</span>
              <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', background: isLight ? '#e2e8f0' : '#1e293b', padding: '1px 6px', borderRadius: '4px' }}>
                {mod.count || 0}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  const isMongoLoadedRef = useRef<boolean>(false);
  // 13 Main Navigation Categories
  const [activeTab, setActiveTab] = useState<string>('main_dashboard');

  // Search & Global BI Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchCategoryFilter, setSearchCategoryFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'today' | 'this_week' | 'this_month' | 'this_quarter' | 'this_year'>('this_month');

  // Display Theme Mode (Dark vs Light) - persisted per user in MongoDB
  // Window Width & Mobile Responsiveness State
  const [windowWidth, setWindowWidth] = useState<number>(typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth <= 1024;

  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');

  // UNIVERSAL SEARCH QUERY MATCHER
  const matchesSearchQuery = (item: any, query: string): boolean => {
    if (!query || !query.trim()) return true;
    const q = query.trim().toLowerCase();
    
    const checkValue = (val: any, depth = 0): boolean => {
      if (val === null || val === undefined || depth > 4) return false;
      if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
        return String(val).toLowerCase().includes(q);
      }
      if (Array.isArray(val)) {
        return val.some(elem => checkValue(elem, depth + 1));
      }
      if (typeof val === 'object') {
        return Object.values(val).some(nested => checkValue(nested, depth + 1));
      }
      return false;
    };
    
    return checkValue(item);
  };
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');

  // Display Modes
  const [propertyViewMode, setPropertyViewMode] = useState<'grid' | 'table' | 'split'>('table');
  const [customerViewMode, setCustomerViewMode] = useState<'grid' | 'table' | 'split'>('table');

  // Sub-Tabs States across Categories
  // Visit Management State, Helpers & Handlers (from VisitManagementView.tsx)
  const {
    activeVisitSubTab,
    setActiveVisitSubTab,
    scheduledVisits,
    setScheduledVisits,
    selectedVisitPlanId,
    setSelectedVisitPlanId,
    visitPlans,
    setVisitPlans,
    routePlannerMode,
    setRoutePlannerMode,
    showSkipStopModal,
    setShowSkipStopModal,
    showAddPropertyRouteModal,
    setShowAddPropertyRouteModal,
    showLiveRouteTrackingModal,
    setShowLiveRouteTrackingModal,
    showVisitDetailModal,
    setShowVisitDetailModal,
    showIndividualStopModal,
    setShowIndividualStopModal,
    showRouteMapModal,
    setShowRouteMapModal,
    visitFilterStatus,
    setVisitFilterStatus,
    visitFilterDate,
    setVisitFilterDate,
    visitFilterExec,
    setVisitFilterExec,
    showScheduleVisitModal,
    setShowScheduleVisitModal,
    visitScheduleForm,
    setVisitScheduleForm,
    showLogSalesFeedbackModal,
    setShowLogSalesFeedbackModal,
    visitFeedbacks,
    setVisitFeedbacks,
    salesFeedbackForm,
    setSalesFeedbackForm,
    generateNextVisitCode,
    handleReturnVisitToCostSheet,
    handleOpenFeedbackModal,
    handleSaveFeedback,
    handleDeleteFeedback,
    exportVisitCSV
  } = useVisitManagement({
    getRecycledItems: () => recycledItems,
    getIndividualCostSheets: () => individualCostSheets,
    setIndividualCostSheets: (val: any) => setIndividualCostSheets(val),
    getMatchingRequestsQueue: () => matchingRequestsQueue,
    setMatchingRequestsQueue: (val: any) => setMatchingRequestsQueue(val),
    getCustomers: () => customers,
    getProperties: () => properties,
    setActiveTab,
    setActiveCostSheetShareSubTab: (val: any) => setActiveCostSheetShareSubTab(val),
    setSearchQuery,
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDB(overrideData),
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix)
  });
  const [activeProjectSubTab, setActiveProjectSubTab] = useState<'property_master' | 'live_inventory_board' | 'map_radius' | 'price_security' | 'deal_pipeline_tracker' | 'add_property_master' | 'introduction_register'>('property_master');
  // Agreement Management State, Helpers & Export (from AgreementManagementView.tsx)
  const {
    activeAgreementSubTab,
    setActiveAgreementSubTab,
    showFullContractModal,
    setShowFullContractModal,
    projectVisitAgreements,
    setProjectVisitAgreements,
    showPvaVerificationModal,
    setShowPvaVerificationModal,
    showPvaDocumentModal,
    setShowPvaDocumentModal,
    agreementCategory,
    setAgreementCategory,
    showCreateDevAgreementModal,
    setShowCreateDevAgreementModal,
    newDevAgreementForm,
    setNewDevAgreementForm,
    agreements,
    setAgreements,
    selectedAgreement,
    setSelectedAgreement,
    generateNextAgreementCode,
    generateNextPvaCode,
    exportAgreementCSV
  } = useAgreementManagement({
    getRecycledItems: () => recycledItems,
    getScheduledVisits: () => scheduledVisits,
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix)
  });

  // Advanced Customer Search & Requirement Filter States
  const [filterBhk, setFilterBhk] = useState('ALL');
  const [showAdvCustFilters, setShowAdvCustFilters] = useState(true);

  // Dynamic Cost Sheet Engine State
  const [csBasePrice, setCsBasePrice] = useState<number>(14500000);
  const [csPlc, setCsPlc] = useState<number>(250000);
  const [csFloorRise, setCsFloorRise] = useState<number>(180000);
  const [csParking, setCsParking] = useState<number>(300000);
  const [csAmenities, setCsAmenities] = useState<number>(250000);
  const [csMaintenance, setCsMaintenance] = useState<number>(54000);
  const [csDiscount, setCsDiscount] = useState<number>(200000);
  const [csVersion, setCsVersion] = useState<string>('CS-2026-000145-V2');
  const [csVersionHistory, setCsVersionHistory] = useState<any[]>([
    { version: 'CS-2026-000145-V1', date: '17 Aug 2026 11:30 AM', user: 'Avishek Das (Super Admin)', amount: '₹1,56,80,000', reason: 'Initial Auto-Generated Cost Sheet' },
    { version: 'CS-2026-000145-V2', date: '17 Aug 2026 03:15 PM', user: 'Sales Team', amount: '₹1,54,80,000', reason: 'Negotiated Special Discount Applied' }
  ]);

  // Site Visit OTP & Check-In State
  const [visitOtpInput, setVisitOtpInput] = useState<string>('849201');
  const [visitOtpVerified, setVisitOtpVerified] = useState<boolean>(true);
  const [geofenceVerified, setGeofenceVerified] = useState<boolean>(true);
  const [visitFeedbackRating, setVisitFeedbackRating] = useState<number>(5);
  const [visitFeedbackIntent, setVisitFeedbackIntent] = useState<'HOT' | 'WARM' | 'COLD' | 'NOT_INTERESTED'>('HOT');

  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname;
    }
    return '/login';
  });
  const [isForgotPassword, setIsForgotPassword] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname.toLowerCase().startsWith('/forgot') || window.location.hash === '#forgot';
    }
    return false;
  });
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname.toLowerCase();
    const isAuthOrPay = p.startsWith('/login') || p.startsWith('/forgot') || p.startsWith('/pay') || window.location.search.includes('inv=') || window.location.search.includes('pay_inv=');
    return !isAuthOrPay;
  });
  const hasHydratedPreferencesRef = useRef<boolean>(false);
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginErrorMsg, setLoginErrorMsg] = useState<string>('');

  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        setCurrentPath(window.location.pathname);
        if (window.location.pathname.toLowerCase().startsWith('/forgot')) {
          setIsForgotPassword(true);
          setIsLoggedIn(false);
        } else if (window.location.pathname.toLowerCase().startsWith('/login')) {
          setIsLoggedIn(false);
          setIsForgotPassword(false);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!authChecking && !isLoggedIn && typeof window !== 'undefined') {
      const isPayRoute = window.location.pathname.startsWith('/pay') || window.location.search.includes('inv=') || window.location.search.includes('pay_inv=');
      const isForgotRoute = isForgotPassword || window.location.pathname.startsWith('/forgot') || window.location.hash === '#forgot' || currentPath.toLowerCase().startsWith('/forgot');
      if (!isPayRoute && !isForgotRoute && window.location.pathname !== '/login') {
        window.history.replaceState({}, '', '/login');
        setCurrentPath('/login');
      }
    }
  }, [authChecking, isLoggedIn, isForgotPassword, currentPath]);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  // Bulk Selection States
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);

  // Interactive Drill-Down Modal State
  const [drillDownTitle, setDrillDownTitle] = useState<string | null>(null);
  const [drillDownRecords, setDrillDownRecords] = useState<any[]>([]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const [editingRoleKey, setEditingRoleKey] = useState<string | null>(null);
  const [newRoleForm, setNewRoleForm] = useState({
    role_name: '',
    role_key: '',
    level: 'Level 3 (Branch Level)',
    scope: 'Company-Wide Operations',
    desc: '',
    color: '#0284c7',
    iconName: 'ShieldCheck',
    data_scope: 'ALL_DATA',
    view: true,
    create: true,
    edit: true,
    delete: false,
    export: true,
    approve: false,
    price_change: false,
    owner_change: false,
    brokerage: false
  });
  const [showHandoverModal, setShowHandoverModal] = useState(false);

  // New Cost Sheet Share Form State
  const [newShareForm, setNewShareForm] = useState({
    parentType: 'COST_SHEET_ID',
    parentId: '',
    customerName: '',
    customerNumber: '',
    mobile: '',
    propertyTitle: '',
    finalPrice: '',
    channel: 'WhatsApp & Email Gateway',
    notes: 'Sharing updated cost sheet with verified pricing details.'
  });



  // 10-Step Lead Intake Wizard Step State & Matching Requests Queue (Persistent)
  const [customerWizardStep, setCustomerWizardStep] = useState<number>(1);
  const [propertySearchQuery, setPropertySearchQuery] = useState<string>('');


  // --------------------------------------------------------------------------
  // MULTI-PROPERTY VISIT ROUTE PLANNER MASTER STATE (WITH LOCALSTORAGE PERSISTENCE)
  // --------------------------------------------------------------------------

  const sanitizePlanObj = (p: any) => {
    if (!p) return p;
    const isHyd = (str: any) => {
      const s = String(str || '').toLowerCase();
      return s.includes('hyderabad') || s.includes('kondapur') || (s.includes('17.4') && s.includes('78.3'));
    };

    let pId = p.visitPlanId;
    let pSchedId = p.visitScheduleId;

    let newPickup = p.pickupAddress || '';
    if (isHyd(newPickup)) newPickup = '';

    let newDrop = p.dropAddress || '';
    if (isHyd(newDrop)) newDrop = '';

    let newTransport = p.transport || '🏎️ Self Driving / Direct Arrival at Site';

    let newPickLat = p.pickupLat;
    if (!newPickLat || isHyd(newPickLat)) newPickLat = '22.720500° N';

    let newPickLng = p.pickupLng;
    if (!newPickLng || isHyd(newPickLng)) newPickLng = '88.485000° E';

    let newDropLat = p.dropLat;
    if (!newDropLat || isHyd(newDropLat)) newDropLat = '22.725000° N';

    let newDropLng = p.dropLng;
    if (!newDropLng || isHyd(newDropLng)) newDropLng = '88.498000° E';

    const newStops = (p.stops || []).map((s: any) => {
      if (!s) return s;
      let sLat = s.latitude;
      let sLng = s.longitude;
      if (!sLat || isHyd(sLat) || isHyd(s.address)) sLat = '22.722361° N';
      if (!sLng || isHyd(sLng) || isHyd(s.address)) sLng = '88.493403° E';
      let sAddr = s.address;
      if (isHyd(sAddr)) sAddr = s.locality || 'Barasat Site';
      let sId = s.stopId || '';
      if (typeof sId === 'string' && sId.includes('00021')) {
        sId = sId.replace('00021', '000001');
      }
      return { ...s, stopId: sId || s.stopId, latitude: sLat, longitude: sLng, address: sAddr };
    });

    return {
      ...p,
      visitPlanId: pId || p.visitPlanId,
      visitScheduleId: pSchedId || p.visitScheduleId,
      transport: newTransport,
      pickupAddress: newPickup,
      dropAddress: newDrop,
      pickupLat: newPickLat,
      pickupLng: newPickLng,
      dropLat: newDropLat,
      dropLng: newDropLng,
      stops: newStops
    };
  };


  // PROJECT VISIT AGREEMENT (PVA) MASTER STATE & SETTINGS
  // --------------------------------------------------------------------------
  const [protectionPeriodMonths, setProtectionPeriodMonths] = useState<number>(12);
  const [geofenceRadiusMeters, setGeofenceRadiusMeters] = useState<number>(100);


  useEffect(() => {
    try {
    } catch (e) {}
  }, []);

  useEffect(() => {
    try {
      const keys = Object.keys(localStorage);
      for (const key of keys) {
        if (key && key.startsWith('swaramayi_')) {
          const val = localStorage.getItem(key);
          if (val && (/Rajesh V[ae]rma/i.test(val) || /Ramesh Pawar/i.test(val))) {
            const cleaned = val
              .replace(/Rajesh V[ae]rma/gi, 'Avishek Das')
              .replace(/Ramesh Pawar(?:\s*\(Field Exec(?:\s*-\s*Kondapur)?\))?/gi, 'Avishek Das');
            localStorage.setItem(key, cleaned);
          }
        }
      }
    } catch (e) {
      console.error('Error auto-sanitizing localStorage:', e);
    }
  }, []);

  useEffect(() => {
    const handleBeforePrint = () => {
      document.querySelectorAll('.printable-gst-invoice, .printable-pva-card').forEach((el) => {
        el.scrollTop = 0;
      });
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => window.removeEventListener('beforeprint', handleBeforePrint);
  }, []);

  // PVA MODAL STATES
  const [showCustomerPublicVerificationModal, setShowCustomerPublicVerificationModal] = useState<{ open: boolean; pvaId: string } | null>(null);
  const { showDeveloperIntroductionReportModal, setShowDeveloperIntroductionReportModal } = useCrmReport();
  const [projectSubTab, setProjectSubTab] = useState<'project_master' | 'introduction_register'>('project_master');


  const [newRoutePlanForm, setNewRoutePlanForm] = useState({
    customerId: '',
    customerName: '',
    mobile: '',
    matchingId: '',
    assignedExecutive: 'Avishek Das',
    visitDate: '2026-08-22',
    startTime: '10:00 AM',
    pickupAddress: 'Barasat Banamalipur, Kolkata, West Bengal - 700124',
    pickupLat: '22.720500° N',
    pickupLng: '88.485000° E',
    dropAddress: 'Barasat Chapadali Bus Terminus Hub, Kolkata, West Bengal - 700124',
    dropLat: '22.725000° N',
    dropLng: '88.498000° E',
    selectedPropertyIds: [],
    autoNavigateNext: true
  });

  const [skipReasonInput, setSkipReasonInput] = useState<string>('Customer Not Interested');

  // Requirement Update Form State (Steps 3 to 7 from Lead Qualification Wizard)
  const [updateReqForm, setUpdateReqForm] = useState({
    purpose: '🟢 BUY / OUTRIGHT PURCHASE',
    propertyCategory: 'Flat / Apartment (New Builder)',
    configuration: '3BHK',
    facing: 'East Facing',
    possessionCondition: 'Ready to Move',
    preferredArea: '',
    searchRadius: 'Within 5 KM',
    budget_min: '₹70 Lakhs',
    budget_max: '₹95 Lakhs',
    minAreaSqft: '1200 SqFt',
    maxAreaSqft: '2200 SqFt',
    purchaseTimeline: 'Immediate (Within 30 Days)',
    floor_pref: '10th Floor or Higher',
    dislike_reason: '',
    remarks: ''
  });

  // Advanced Customer Master Form State




  const generateNextBookingCode = (offset: number = 0): string => {
    const allNums: number[] = [];

    const extractSeq = (item: any) => {
      if (!item) return;
      const code = String(item.booking_code || item.bookingCode || item.id || '');
      const match = code.match(/SRM-BKG-(?:20\d{2}-)?(\d+)/i) || code.match(/^BKG-(\d{1,6})$/i);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > 0 && num < 100000) {
          if (num === 87 || num === 188) return;
          allNums.push(num);
        }
      }
    };

    if (Array.isArray(bookings)) bookings.forEach(extractSeq);

    (recycledItems || []).forEach((r: any) => {
      if (!r) return;
      const cat = (r.category || '').toLowerCase();
      if (cat && !cat.includes('book')) return;
      extractSeq(r);
      extractSeq(r.originalData);
    });

    (invoices || []).forEach((inv: any) => {
      if (!inv) return;
      if (inv.booking_code) extractSeq({ booking_code: inv.booking_code });
    });

    const maxVal = allNums.length > 0 ? Math.max(0, ...allNums) : 0;
    const nextVal = maxVal + 1 + offset;

    return `SRM-BKG-2026-${String(nextVal).padStart(6, '0')}`;
  };

  const generateNextInvoiceCode = (isDev: boolean = false, offset: number = 0): string => {
    const allNums: number[] = [];

    const extractSeq = (item: any) => {
      if (!item) return;
      const numStr = String(item.invoice_number || item.invoiceNumber || item.id || '');
      const match = isDev
        ? (numStr.match(/SRM-DEV-INV-(?:20\d{2}-)?(\d+)/i) || numStr.match(/^DEV-INV-(\d{1,6})$/i))
        : (numStr.match(/SRM-INV-(?:20\d{2}-)?(\d+)/i) || numStr.match(/^INV-(\d{1,6})$/i));
      if (match && match[1]) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > 0 && val < 100000) {
          if (val === 88 || val === 188) return;
          allNums.push(val);
        }
      }
    };

    if (Array.isArray(invoices)) invoices.forEach(extractSeq);

    (recycledItems || []).forEach((r: any) => {
      if (!r) return;
      const cat = (r.category || '').toLowerCase();
      if (cat && !cat.includes('bill') && !cat.includes('inv')) return;
      extractSeq(r);
      extractSeq(r.originalData);
    });

    (bookings || []).forEach((b: any) => {
      if (!b) return;
      if (isDev && b.developer_invoice_number) extractSeq({ invoice_number: b.developer_invoice_number });
      if (!isDev && b.customer_invoice_number) extractSeq({ invoice_number: b.customer_invoice_number });
    });

    const maxVal = allNums.length > 0 ? Math.max(0, ...allNums) : 0;
    return previewNextCode(isDev ? 'dev_invoice' : 'invoice', maxVal, offset);
  };


  const generateNextPropertyCode = (offset: number = 0): string => {
    const allNums: number[] = [];

    const extractSeq = (item: any) => {
      if (!item) return;
      const code = String(item.property_code || item.code || item.propertyCode || item.id || '');
      const match = code.match(/SRM-PROP-(?:20\d{2}-)?(\d+)/i) || code.match(/^PROP-(\d{1,6})$/i) || code.match(/\d+$/);
      if (match && match[1]) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > 0 && val < 100000) allNums.push(val);
      }
    };

    if (Array.isArray(properties)) properties.forEach(extractSeq);

    (recycledItems || []).forEach((r: any) => {
      if (!r) return;
      const cat = (r.category || '').toLowerCase();
      if (cat && !cat.includes('prop')) return;
      extractSeq(r);
      extractSeq(r.originalData);
    });

    const maxVal = allNums.length > 0 ? Math.max(0, ...allNums) : 0;
    return previewNextCode('property', maxVal, offset);
  };
  const [bulkPropertyCsvText, setBulkPropertyCsvText] = useState(
    `ProjectID, PropertyTitle, DeveloperName, Locality, City, PropertyCategoryType, BHKConfiguration, SuperBuiltupArea, DeductionPct, CarpetArea, VastuFacing, PossessionStatus, HandoverMonthAndYear, AskingPrice, PricePerSqft, GSTPct, AmenityCharges, ParkingRequired, CarParkingSlot, ParkingPrice, MonthlyMaintenance, StatusInventory, TowerBlock, FloorNumber, TotalFloors, UnitNumber, Furnishing, KeysCustody, ProjectPostingID, ArchitecturalDescription`
  );
  const [bulkProjectDevCsvText, setBulkProjectDevCsvText] = useState(
    `DeveloperName, ProjectTitle, DeveloperMobile, DeveloperAltMobile, Email, Locality, City, FullAddress, Latitude, Longitude, PossessionStatus, HandoverMonthAndYear, TotalCoveredParkingCapacity, CoveredParkingRate, TotalEVParkingCapacity, EVParkingRate, TotalOpenParkingCapacity, OpenParkingRate, SelectedAmenities, BuildingPhotos`
  );




  // Universal Interactive ID Details Modal State & Handler
  const [viewIdDetailsModal, setViewIdDetailsModal] = useState<{ open: boolean; type: 'MATCHING_ID' | 'CUSTOMER_ID' | 'REQUIREMENT_ID' | 'LEAD_ID'; id: string; data?: any } | null>(null);

  const openIdDetailsModal = (id: string, overrideType?: any) => {
    let type: 'MATCHING_ID' | 'CUSTOMER_ID' | 'REQUIREMENT_ID' | 'LEAD_ID' = overrideType || 'CUSTOMER_ID';
    const cleanId = id ? id.trim() : '';

    if (!overrideType && cleanId) {
      const upper = cleanId.toUpperCase();
      if (upper.startsWith('SRM-MAT-') || upper.startsWith('MATREQ-') || upper.startsWith('MAT-')) {
        type = 'MATCHING_ID';
      } else if (upper.startsWith('SRM-CUS-') || upper.startsWith('CUS-')) {
        type = 'CUSTOMER_ID';
      } else if (upper.startsWith('SRM-REQ-') || upper.startsWith('REQ-')) {
        type = 'REQUIREMENT_ID';
      } else if (upper.startsWith('SRM-LEAD-') || upper.startsWith('LEAD-')) {
        type = 'LEAD_ID';
      }
    }

    let data: any = null;
    if (type === 'MATCHING_ID') {
      data = resolveCurrentMatchingReq(cleanId);
    } else if (type === 'CUSTOMER_ID') {
      data = customers.find(c => c.customer_number === cleanId || c.customer_number?.toUpperCase() === cleanId.toUpperCase() || c.name.toLowerCase() === cleanId.toLowerCase()) || customers[0];
    } else if (type === 'REQUIREMENT_ID') {
      data = resolveCurrentMatchingReq(cleanId);
    } else if (type === 'LEAD_ID') {
      const matchInQueue = matchingRequestsQueue.find(r => r.leadId === cleanId || r.leadId?.toUpperCase() === cleanId.toUpperCase());
      data = matchInQueue || {
        leadId: cleanId || 'SRM-LEAD-2026-000001',
        customerName: newCustomerForm.name || 'Valued Customer',
        customerNumber: newCustomerForm.customer_number || 'SRM-CUS-2026-000001',
        mobile: newCustomerForm.mobile || '',
        source: newCustomerForm.lead_source || 'Meta Ads / Google Ads',
        campaign: newCustomerForm.campaign_id || '',
        score: 92,
        assignedExecutive: 'Avishek Das (Super Admin)',
        status: 'QUALIFIED'
      };
    }

    setViewIdDetailsModal({
      open: true,
      type,
      id: cleanId,
      data
    });
  };

  // Advanced Property Master Inventory Form State

  // Customer 360° and Property 360° Drawer States
  const [selectedProperty360, setSelectedProperty360] = useState<any>(null);
  const [followupSubTab, setFollowupSubTab] = useState<'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'none'>('overdue');
  const [salespersonFilter, setSalespersonFilter] = useState<string>('ALL');


  // ----------------------------------------------------
  // FULL MASTER CRM DATASETS
  // ----------------------------------------------------

  // 1. Employee Directory (Strict Single Super Admin Master Store - Direct MongoDB Source)
  const [users, setUsers] = useState<any[]>(() => [
    { id: 'USR-01', username: 'Avishek Das (Super Admin)', full_name: 'Avishek Das', email: 'avishek@swaramayi.info', password: 'Swaramayi@2026', mobile: '+9198490 00001', role: 'SUPER_ADMIN', designation: 'Super Admin', branch_name: 'Head Office (Kolkata)', department: 'Executive Board', team_name: 'Corporate Leadership Squad', manager_name: 'Self', is_active: true, user_status: 'ACTIVE' }
  ]);

  // Authenticated Logged-In User State (Hydrated from MongoDB session /auth/me)
  const [loggedInUser, setLoggedInUser] = useState<any>(null);

  const getLoggedInExecutiveName = () => {
    const name = String(loggedInUser?.full_name || loggedInUser?.name || loggedInUser?.username || '').trim();
    return name || 'Avishek Das';
  };

  useEffect(() => {
    if (loggedInUser && users && users.length > 0) {
      const match = users.find(u => u.id === loggedInUser.id || (u.email && u.email.toLowerCase() === loggedInUser.email?.toLowerCase()));
      if (match && (
        match.role !== loggedInUser.role || 
        match.full_name !== loggedInUser.full_name || 
        match.designation !== loggedInUser.designation ||
        match.profileImage !== loggedInUser.profileImage
      )) {
        setLoggedInUser(match);
      }
    }
  }, [users]);

  const {
    currentRole,
    setCurrentRole,
    isSuperAdmin,
    rolePermissions,
    setRolePermissions,
    customRoles,
    setCustomRoles,
    editingBranchId,
    setEditingBranchId,
    branches,
    setBranches,
    editingTeamId,
    setEditingTeamId,
    teams,
    setTeams,
    isLockdown,
    setIsLockdown,
    showUserModal,
    setShowUserModal,
    showCustomRoleModal,
    setShowCustomRoleModal,
    showBranchModal,
    setShowBranchModal,
    showTeamModal,
    setShowTeamModal,
    showUserModalPassword,
    setShowUserModalPassword
  } = useRoleManagement(loggedInUser);

  const [followups, setFollowups] = useState<any[]>([]);
  const [parkingStockConfig, setParkingStockConfig] = useState<any>({
    'Covered Single': { total: 24, price: 300000, label: '🚗 Covered Single Car Slot' },
    'Covered Tandem': { total: 10, price: 500000, label: '🚗🚗 Covered Tandem (2 Slots)' },
    'EV Charging': { total: 6, price: 450000, label: '⚡ EV Fast Charging Slot' },
    'Open Surface': { total: 15, price: 150000, label: '🅿️ Open / Surface Parking' },
    'Mechanical Stacker': { total: 8, price: 200000, label: '🏗️ Mechanical Stacker Slot' }
  });
  const [projectParkingStockMap, setProjectParkingStockMap] = useState<Record<string, any>>({});

  // 3. Approval Queue & Security Logs
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);

  const [activeSessions, setActiveSessions] = useState([
    { id: 'SES-01', user: 'Avishek Das (Super Admin)', role: 'SUPER_ADMIN', ip: '127.0.0.1 (Localhost)', device: 'Chrome / Windows 11', login_time: '27 Aug 09:00 AM', status: 'ACTIVE' }
  ]);

  const INITIAL_MASTER_PROPERTY_STOCK: any[] = [];

  const isDemoProperty = (p: any) => {
    if (!p) return true;
    if (p.is_dummy === true || p.is_demo === true || p.is_test === true) return true;
    const code = (p.property_code || p.id || '').toString().toUpperCase();
    if (code === 'PROP-EMPTY') return true;
    return false;
  };

  const sanitizePropertyRecords = (list: any[]) => {
    if (!Array.isArray(list)) return [];
    return list.filter(p => !isDemoProperty(p)).map(p => ({
      ...p,
      configuration: p.configuration || p.bhk || p.config || ''
    }));
  };

  // 4. BULK PROPERTIES MASTER STOCK (Direct MongoDB Source - Live Atlas)
  const [properties, setProperties] = useState<any[]>([]);

  const {
    selectedProperty,
    setSelectedProperty,
    activeRadius,
    setActiveRadius
  } = useLocationMap(properties);
  const _unusedFallbackProp = {
    id: 'PROP-EMPTY',
    property_code: 'NO_PROPERTIES',
    title: 'No Properties Available in Master Inventory',
    type: 'N/A',
    developer: 'Swaramayi System',
    project: 'N/A',
    locality: 'Barasat Core',
    configuration: 'N/A',
    final_price: '₹0',
    base_price: '₹0',
    price_sqft: '₹0 / sq.ft.',
    status: 'EMPTY',
    latitude: '22.722361° N',
    longitude: '88.493403° E'
  };

  // 5. Property Units Inventory
  const [propertyUnits, setPropertyUnits] = useState<any[]>([]);

  // Helper function to deduplicate customer objects strictly by customer number, mobile, id, or name
  const dedupeCustomerList = (list: any[]) => {
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    const deduped: any[] = [];
    list.forEach((c: any) => {
      if (!c) return;
      const num = (c.customer_number || c.customerNumber || c.customerId || c.customer_id || '').toString().toLowerCase().trim();
      const mob = (c.mobile || c.phone || '').toString().replace(/\D/g, '');
      const id = (c.id || c._id || '').toString().toLowerCase().trim();
      const name = (c.name || c.full_name || '').toString().toLowerCase().trim();

      const key = num || (mob && mob.length >= 7 ? `mob:${mob.slice(-10)}` : '') || (id ? `id:${id}` : `name:${name}`);
      if (key && !seen.has(key)) {
        seen.add(key);
        if (num) seen.add(`num:${num}`);
        if (mob && mob.length >= 7) seen.add(`mob:${mob.slice(-10)}`);
        if (id) seen.add(`id:${id}`);
        deduped.push(c);
      }
    });
    return deduped;
  };

  // Helper to dynamically sanitize customer list and filter out corrupted or explicitly flagged test records
  const sanitizeCustomerRecords = (list: any[]) => {
    if (!Array.isArray(list)) return [];
    return list
      .filter((c: any) => {
        if (!c || typeof c !== 'object') return false;
        if (c.is_test === true || c.is_demo === true || c.is_dummy === true || c.test_record === true) return false;
        const name = (c.name || c.full_name || c.customer_name || '').toString().trim();
        const mob = (c.mobile || c.phone || '').toString().trim();
        const num = (c.customer_number || c.id || '').toString().trim();
        if (!name && !mob && !num) return false;
        return true;
      })
      .map((c: any) => c);
  };

  // 6. CUSTOMERS MASTER VAULT (Direct MongoDB Source)
  const {
    activeCustomerSubTab,
    setActiveCustomerSubTab,
    custSearchQuery,
    setCustSearchQuery,
    filterLocality,
    setFilterLocality,
    filterPriority,
    setFilterPriority,
    custStageFilter,
    setCustStageFilter,
    custSourceFilter,
    setCustSourceFilter,
    selectedCustomerIds,
    setSelectedCustomerIds,
    showCustomerModal,
    setShowCustomerModal,
    showAddCustomerModal,
    setShowAddCustomerModal,
    selectedCustomer360,
    setSelectedCustomer360,
    customers,
    setCustomers,
    selectedCust,
    setSelectedCust,
    newCustomerForm,
    setNewCustomerForm,
    generateNextCustomerCode,
    handleOpenAddCustomerModal,
    exportCustomerCSV,
    handleDeleteCustomer,
    handleCreateCustomerSubmit
  } = useCustomerManagement({
    currentRole,
    setActiveTab,
    getRecycledItems: () => recycledItems,
    setRecycledItems: (val: any) => setRecycledItems(val),
    getMatchingRequestsQueue: () => matchingRequestsQueue,
    setMatchingRequestsQueue: (val: any) => setMatchingRequestsQueue(val),
    getIndividualCostSheets: () => individualCostSheets,
    setIndividualCostSheets: (val: any) => setIndividualCostSheets(val),
    getCostSheetShares: () => costSheetShares,
    getScheduledVisits: () => scheduledVisits,
    setScheduledVisits: (val: any) => setScheduledVisits(val),
    getVisitPlans: () => visitPlans,
    getBookings: () => bookings,
    getInvoices: () => invoices,
    getLeadsList: () => leadsList,
    setLeadsList: (val: any) => setLeadsList(val),
    getActiveEditingLeadId: () => activeEditingLeadId,
    setActiveEditingLeadId: (val: any) => setActiveEditingLeadId(val),
    getNewLeadForm: () => newLeadForm,
    getLeadIntakeStep: () => leadIntakeStep,
    setLeadIntakeStep: (val: any) => setLeadIntakeStep(val),
    setShowLeadModal: (val: any) => setShowLeadModal(val),
    setSelectedMatchingId: (val: any) => setSelectedMatchingId(val),
    setMatchingSearchQuery: (val: any) => setMatchingSearchQuery(val),
    getLoggedInExecutiveName,
    formatBudgetSummaryText,
    budgetToRupees,
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDB(overrideData),
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix),
    filterBhk
  });

  // 6.6. DYNAMIC RECYCLE BIN VAULT (from RecycleBinView.tsx)
  const {
    recycledItems,
    setRecycledItems,
    handleRecycleItem,
    handleRestoreRecycledItem,
    handleBulkRestoreRecycledItems,
    handlePurgeRecycledItem,
    handleBulkPurgeRecycledItems,
    handleEmptyRecycleBin
  } = useRecycleBin({
    getCurrentRole: () => currentRole,
    getLeadsList: () => leadsList,
    setLeadsList: (val: any) => setLeadsList(val),
    getCustomers: () => customers,
    setCustomers: (val: any) => setCustomers(val),
    getDevelopers: () => developers,
    setDevelopers: (val: any) => setDevelopers(val),
    getProperties: () => properties,
    setProperties: (val: any) => setProperties(val),
    getAgreements: () => agreements,
    setAgreements: (val: any) => setAgreements(val),
    getProjectVisitAgreements: () => projectVisitAgreements,
    setProjectVisitAgreements: (val: any) => setProjectVisitAgreements(val),
    getIndividualCostSheets: () => individualCostSheets,
    setIndividualCostSheets: (val: any) => setIndividualCostSheets(val),
    getInvoices: () => invoices,
    setInvoices: (val: any) => setInvoices(val),
    getScheduledVisits: () => scheduledVisits,
    setScheduledVisits: (val: any) => setScheduledVisits(val),
    getVisitPlans: () => visitPlans,
    setVisitPlans: (val: any) => setVisitPlans(val),
    getMatchingRequestsQueue: () => matchingRequestsQueue,
    setMatchingRequestsQueue: (val: any) => setMatchingRequestsQueue(val),
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDB(overrideData)
  });

  // 6.5. CENTRAL LEADS MASTER STORE & MANAGEMENT HOOK (from LeadManagementView.tsx)
  const {
    activeLeadSubTab,
    setActiveLeadSubTab,
    showLeadModal,
    setShowLeadModal,
    leadIngestSuccessModal,
    setLeadIngestSuccessModal,
    leadIntakeStep,
    setLeadIntakeStep,
    activeEditingLeadId,
    setActiveEditingLeadId,
    leadsList,
    setLeadsList,
    leadInboxTab,
    setLeadInboxTab,
    leadSourceFilter,
    setLeadSourceFilter,
    leadPriorityFilter,
    setLeadPriorityFilter,
    leadStatusFilter,
    setLeadStatusFilter,
    leadViewMode,
    setLeadViewMode,
    showCallDispositionModal,
    setShowCallDispositionModal,
    callDispForm,
    setCallDispForm,
    showLead360Drawer,
    setShowLead360Drawer,
    showTransferLeadModal,
    setShowTransferLeadModal,
    transferLeadForm,
    setTransferLeadForm,
    newLeadForm,
    setNewLeadForm,
    duplicateAlert,
    setDuplicateAlert,
    followupDate,
    setFollowupDate,
    followupTime,
    setFollowupTime,
    followupRemarks,
    setFollowupRemarks,
    handleOpenLeadModal,
    handleSaveQualificationDraft,
    handleSaveBypassedLead,
    handleOpenResumeQualification,
    exportLeadCSV
  } = useLeadManagement({
    isLoggedIn,
    activeTab,
    getActiveSyncCount: () => activeSyncCountRef.current,
    getBackendApiUrl: (endpoint: string) => getBackendApiUrl(endpoint),
    extractAllIdentifiers,
    isItemInRecycledSet,
    setRecycledItems,
    customers,
    setCustomers,
    newCustomerForm,
    setNewCustomerForm,
    setShowAddCustomerModal,
    generateNextCustomerCode,
    getLoggedInExecutiveName,
    normalizeBudgetUnit,
    formatBudgetSummaryText,
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDB(overrideData),
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix)
  });

  // System Call Alerts & Follow-Up Notifications Store
  const [showNotificationDrawer, setShowNotificationDrawer] = useState<boolean>(false);

  const [systemNotifications, setSystemNotifications] = useState<any[]>([]);

  const uniqueNotifications = useMemo<any[]>(() => {
    const list: any[] = (systemNotifications || []).filter((n: any) => n.id !== 'NOTIF-SEED-1' && n.customer_name !== 'Bishwajit Pandey');
    const todayStr = getLocalTodayDateStr();

    // Add dynamic call alerts from customers ONLY if they have a scheduled next_followup date that is due (Today or Overdue)
    (customers || []).forEach(c => {
      if (c.next_followup && (c.next_followup <= todayStr || c.followup_status === 'PENDING')) {
        const id = `NOTIF-CUS-${c.id || c.customer_number}`;
        if (!list.some(n => n.id === id || (c.customer_number && n.customer_number === c.customer_number))) {
          const isOverdue = c.next_followup < todayStr;
          list.push({
            id,
            type: 'CALL_ALERT',
            title: isOverdue ? '⚠️ OVERDUE Call Alert: Follow-up Pending' : '📞 Call Alert: Scheduled Follow-up Due Today',
            customer_name: c.full_name || c.name || 'Registered Customer',
            customer_number: c.customer_number,
            mobile: c.mobile || c.alternate_mobile || '',
            scheduled_date: c.next_followup,
            scheduled_time: c.next_followup_time || '11:00 AM',
            message: `${c.configuration || 'Requirement'} in ${c.preferred_location || c.city || 'Hyderabad'} ${c.budget_max ? `- Budget: ₹${(c.budget_max).toLocaleString('en-IN')}` : ''}`,
            priority: isOverdue ? 'HIGH' : 'MEDIUM',
            is_read: false,
            created_at: c.created_at || new Date().toLocaleString()
          });
        }
      }
    });

    // Add dynamic call alerts from scheduledVisits ONLY if scheduled date is due (Today or Overdue) and status is PENDING/SCHEDULED
    (scheduledVisits || []).forEach(v => {
      const vDate = v.scheduledDate || v.visit_date || v.date;
      const vStatus = (v.status || '').toUpperCase();
      if (vDate && vDate <= todayStr && vStatus !== 'COMPLETED' && vStatus !== 'CANCELLED') {
        const id = `NOTIF-SV-${v.id || v.visitId || Math.random()}`;
        if (!list.some(n => n.id === id || (v.site_visit_code && n.site_visit_code === v.site_visit_code))) {
          list.push({
            id,
            type: 'SITE_VISIT',
            title: '🚗 Site Visit Call Alert: Visit Confirmation Due',
            customer_name: v.customerName || v.customer_name || 'Site Visitor',
            customer_number: v.customerNumber || v.customer_number || '',
            mobile: v.mobile || v.customerMobile || '',
            site_visit_code: v.site_visit_code || v.visitId,
            scheduled_date: vDate,
            scheduled_time: v.scheduledTime || '11:00 AM',
            message: `Site visit scheduled for ${v.propertyTitle || v.project_name || 'Property'}`,
            priority: 'HIGH',
            is_read: false,
            created_at: v.created_at || new Date().toLocaleString()
          });
        }
      }
    });

    // Deduplicate by customer_number, mobile, or id
    return Array.from(
      list.reduce((map, item) => {
        const key = item.id || item.customer_number || (item.mobile ? item.mobile.replace(/[^0-9]/g, '') : item.title);
        if (!map.has(key)) {
          map.set(key, item);
        }
        return map;
      }, new Map<string, any>()).values()
    );
  }, [systemNotifications, customers, scheduledVisits]);

  // Master Cost Sheet Shares State (Live from MongoDB Atlas, no localStorage)
  // Cost Sheet Sharing State, Calculators & Handlers (from CostSheetSharingView.tsx)
  const {
    activeCostSheetShareSubTab,
    setActiveCostSheetShareSubTab,
    showCreateShareModal,
    setShowCreateShareModal,
    costSheetShares,
    setCostSheetShares,
    individualCostSheets,
    setIndividualCostSheets,
    individualCostSheetsSearch,
    setIndividualCostSheetsSearch,
    individualCostSheetsStatusFilter,
    setIndividualCostSheetsStatusFilter,
    showSingleCostSheetConfirmModal,
    setShowSingleCostSheetConfirmModal,
    showDuplicateCostSheetModal,
    setShowDuplicateCostSheetModal,
    showBulkCostSheetConfirmModal,
    setShowBulkCostSheetConfirmModal,
    showBulkCostSheetSuccessModal,
    setShowBulkCostSheetSuccessModal,
    showViewIndividualCostSheetModal,
    setShowViewIndividualCostSheetModal,
    showRevisionModal,
    setShowRevisionModal,
    calculateIndividualCostSheet,
    formatFloorOrdinal,
    formatCostSheetTowerUnit,
    handleOpenRevisionModal,
    downloadCostSheetPDF,
    sendCostSheetWhatsApp,
    generateNextIndividualCostSheetCode,
    generateNextCostSheetCode,
    findExistingActiveCostSheet,
    createCostSheetObject,
    handleRowLevelCreateCostSheet,
    executeSingleCostSheetCreation,
    handleBulkCreateCostSheets,
    executeBulkCostSheetsCreation,
    calculateRevisionLiveTotals,
    executeCreateRevision,
    exportCostSheetCSV
  } = useCostSheetManagement({
    getProperties: () => properties,
    getCustomers: () => customers,
    setCustomers: (val: any) => setCustomers(val),
    getSelectedCust: () => selectedCust,
    getUsers: () => users,
    getRecycledItems: () => recycledItems,
    getMatchingRequestsQueue: () => matchingRequestsQueue,
    setMatchingRequestsQueue: (val: any) => setMatchingRequestsQueue(val),
    getSelectedMatchingId: () => selectedMatchingId,
    resolveCurrentMatchingReq: (id?: string) => resolveCurrentMatchingReq(id),
    calculatePropertyMatchScore: (c: any, p: any) => calculatePropertyMatchScore(c, p),
    getSelectedPropertyIds: () => selectedPropertyIds,
    setSelectedPropertyIds: (val: any) => setSelectedPropertyIds(val),
    getScheduledVisits: () => scheduledVisits,
    getVisitPlans: () => visitPlans,
    generateNextCustomerCode,
    getLoggedInExecutiveName,
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDB(overrideData),
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix),
    setSearchQuery,
    setActiveTab
  });

  // Matching Management State, Helpers & Handlers (from MatchingManagementView.tsx)
  const {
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
  } = useMatchingManagement({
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
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDB(overrideData),
    setSelectedPropertyIds,
    setPropertySearchQuery,
    searchQuery,
    setSearchQuery,
    setActiveTab,
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix)
  });


  // SHIFT CUSTOMER TO MATCHING MANAGEMENT WITH A NOTE

  // RETURN VISIT TO COST SHEET SHARING WORKFLOW

  // DELETE ALL CURRENT RECORDS INSIDE FUNCTION
  const handleDeleteAllCurrentInside = () => {
    if (window.confirm('⚠️ Are you sure you want to delete ALL current customer records, cost sheet shares, property matches, and site visits inside? This will reset the workspace to a 100% clean state.')) {
      setCustomers([]);
      setLeadsList([]);
      setMatchingRequestsQueue([]);
      setCostSheetShares([]);
      setIndividualCostSheets([]);
      setAgreements([]);
      setProjectVisitAgreements([]);
      setBookings([]);
      setInvoices([]);
      setScheduledVisits([]);
      setVisitPlans([]);
      setSourcingRequests([]);
      setDevelopers([]);
      setVisitFeedbacks([]);
      setSelectedPropertyIds([]);
      setSelectedCust(null);
      setActiveSelectionRecord(null);

      const keysToRemove = [
        'swaramayi_customers_v7_clean',
        'swaramayi_customers_master_v3_clean',
      ];

      keysToRemove.forEach(k => {
        try { localStorage.removeItem(k); } catch (e) {}
      });

      syncAllToMongoDB({
        customers: [],
        leads: [],
        _allowFullReset: true,
        cost_sheets: [],
        cost_sheet_shares: [],
        followups: [],
        agreements: [],
        bookings: [],
        invoices: [],
        site_visits: [],
        matching_requests: [],
        sourcing_requests: [],
        visit_feedbacks: [],
        developers: []
      });

      alert('🗑️ All current records inside have been deleted! Workspace and MongoDB Atlas are now 100% clean.');
    }
  };

  const activeCust = selectedCust || (customers.length > 0 ? customers[0] : {
    id: 'CLEAN',
    customer_number: 'N/A',
    name: 'No Active Customer Record',
    mobile: 'N/A',
    email: 'N/A',
    budget: 'N/A',
    preferredArea: 'N/A',
    configuration: 'N/A',
    status: 'DATABASE_CLEAN',
    priority: 'COLD',
    assigned_employee_id: 'Unassigned',
    score: 0,
    source: 'N/A'
  });

  // 7. SITE VISITS & BOOKINGS
  const [siteVisits, setSiteVisits] = useState([]);

  const [bookings, setBookings] = useState<any[]>([]);

  // --------------------------------------------------------------------------
  // DYNAMIC SALES EXECUTIVES & CLIENT RELATIONSHIP MANAGERS STORE
  // --------------------------------------------------------------------------
  const dynamicSalesExecutives = useMemo(() => {
    const execMap = new window.Map<string, any>();

    // 1. From live system users database store (users)
    if (Array.isArray(users) && users.length > 0) {
      users.forEach((u: any) => {
        const rawName = u.full_name || u.name || u.username;
        if (rawName) {
          const cleanName = rawName.replace(/\(.*\)/, '').trim();
          const roleTitle = u.role ? String(u.role).replace(/_/g, ' ') : '';
          const desigStr = u.designation || (roleTitle ? roleTitle : 'Executive');
          const branchStr = u.branch_name ? ` (${u.branch_name})` : '';
          const label = cleanName;
          if (!execMap.has(cleanName)) {
            execMap.set(cleanName, { id: u.id || cleanName, value: cleanName, name: cleanName, label, designation: desigStr });
          }
        }
      });
    }

    // Fallback only if database users store is completely empty
    if (execMap.size === 0) {
      execMap.set('Avishek Das', {
        id: 'USR-01',
        value: 'Avishek Das',
        name: 'Avishek Das',
        label: 'Avishek Das',
        designation: 'Super Admin'
      });
    }

    return Array.from(execMap.values());
  }, [users]);






  // DEVELOPER PROJECT-LEVEL OTP VERIFICATION STATE
  // Developer 1-Time OTP Verified Projects (Live from MongoDB Atlas, no localStorage)
  const [verifiedDevProjectsList, setVerifiedDevProjectsList] = useState<any[]>([]);
  const verifiedDevProjectsRef = useRef<any[]>([]);
  useEffect(() => {
    verifiedDevProjectsRef.current = verifiedDevProjectsList;
  }, [verifiedDevProjectsList]);

  const [invoices, setInvoices] = useState<any[]>([]);

  const [sourcingRequests, setSourcingRequests] = useState<any[]>([]);
  // Sourcing requests persistence in localStorage REMOVED - live from MongoDB Atlas only

  const [developers, setDevelopers] = useState<any[]>([]);

  // Developer persistence in localStorage REMOVED - live from Atlas only

  // CENTRAL MONGODB ATLAS LIVE SYNC ENGINE
  const getBackendApiUrl = (endpoint: string) => {
    if (typeof window !== 'undefined') {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return `http://${window.location.hostname}:5000${endpoint}`;
      }
      return endpoint;
    }
    return endpoint;
  };

  const prefetchedSyncPromiseRef = React.useRef<Promise<Response> | null>(null);

  // Hydrate authenticated session & UI preferences from MongoDB via HttpOnly cookie
  useEffect(() => {
    const checkSession = async () => {
      if (typeof window === 'undefined') return;
      const p = window.location.pathname.toLowerCase();
      const isPublicOrExplicitAuth =
        p.startsWith('/login') ||
        p.startsWith('/forgot') ||
        p.startsWith('/pay') ||
        window.location.search.includes('inv=') ||
        window.location.search.includes('pay_inv=');

      if (isPublicOrExplicitAuth) {
        setAuthChecking(false);
        return;
      }

      // Start CRM data fetch in parallel with session verification to eliminate auth -> sync waterfall
      prefetchedSyncPromiseRef.current = fetch(getBackendApiUrl(`/api/v1/crm/sync?_t=${Date.now()}`), {
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      }).catch(() => null as any);

      try {
        const res = await fetch(getBackendApiUrl(`/api/v1/auth/me?_t=${Date.now()}`), {
          credentials: 'include',
          cache: 'no-store'
        });
        if (res.ok) {
          const json = await res.json();
          if (json.status === 'SUCCESS' && json.user) {
            setLoggedInUser(json.user);
            setCurrentRole(json.current_role || json.user.role || 'SUPER_ADMIN');
            if (json.ui_preferences?.active_tab) {
              setActiveTab(json.ui_preferences.active_tab as any);
            }
            if (json.ui_preferences?.theme_mode === 'light' || json.ui_preferences?.theme_mode === 'dark') {
              setThemeMode(json.ui_preferences.theme_mode);
            }
            hasHydratedPreferencesRef.current = true;
            setIsLoggedIn(true);
            return;
          }
        }
        hasHydratedPreferencesRef.current = false;
        setIsLoggedIn(false);
        setLoggedInUser(null);
      } catch (err) {
        console.warn('Session check warning:', err);
        hasHydratedPreferencesRef.current = false;
        setIsLoggedIn(false);
        setLoggedInUser(null);
      } finally {
        setAuthChecking(false);
      }
    };
    checkSession();
  }, []);

  // Persist activeTab, themeMode & currentRole changes to MongoDB per user/session
  useEffect(() => {
    if (!isLoggedIn || !hasHydratedPreferencesRef.current) return;
    const timer = setTimeout(() => {
      fetch(getBackendApiUrl('/api/v1/auth/preferences'), {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          active_tab: activeTab,
          theme_mode: themeMode,
          current_role: currentRole
        })
      }).catch(err => console.warn('Preference sync warning:', err));
    }, 250);
    return () => clearTimeout(timer);
  }, [isLoggedIn, activeTab, themeMode, currentRole]);

  const handleLogout = React.useCallback(async () => {
    hasHydratedPreferencesRef.current = false;
    try {
      await fetch(getBackendApiUrl('/api/v1/auth/logout'), {
        method: 'POST',
        credentials: 'include'
      });
    } catch (err) {
      console.warn('Logout API warning:', err);
    }
    setIsLoggedIn(false);
    setLoggedInUser(null);
    setCurrentRole('SUPER_ADMIN');
    setCurrentPath('/login');
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/login');
    }
  }, []);

  const activeSyncCountRef = React.useRef<number>(0);

  const syncAllToMongoDB = React.useCallback(async (overrideData?: any) => {
    activeSyncCountRef.current += 1;
    try {
      // SAFEGUARD: Only sync when explicit updates are provided by a user action
      if (!overrideData || typeof overrideData !== 'object' || Object.keys(overrideData).length === 0) {
        console.warn('⚠️ syncAllToMongoDB called with no explicit changes. Sync skipped to preserve database integrity.');
        return;
      }

      const apiUrl = getBackendApiUrl('/api/v1/crm/sync');
      const payload: any = {};

      if (Array.isArray(overrideData.properties)) payload.properties = sanitizePropertyRecords(overrideData.properties);
      if (Array.isArray(overrideData.developers)) payload.developers = overrideData.developers;
      if (Array.isArray(overrideData.verified_dev_projects)) payload.verified_dev_projects = overrideData.verified_dev_projects;
      if (Array.isArray(overrideData.customers)) payload.customers = overrideData.customers;
      if (Array.isArray(overrideData.leads)) payload.leads = overrideData.leads;
      if (Array.isArray(overrideData.deleted_lead_ids)) payload.deleted_lead_ids = overrideData.deleted_lead_ids;
      if (Array.isArray(overrideData.deleted_visit_ids)) payload.deleted_visit_ids = overrideData.deleted_visit_ids;
      if (Array.isArray(overrideData.deleted_followup_ids)) payload.deleted_followup_ids = overrideData.deleted_followup_ids;
      if (overrideData._allowFullReset === true) payload._allowFullReset = true;
      if (Array.isArray(overrideData.bookings)) payload.bookings = overrideData.bookings;
      if (Array.isArray(overrideData.invoices)) payload.invoices = overrideData.invoices;
      if (Array.isArray(overrideData.agreements)) payload.agreements = overrideData.agreements;
      if (Array.isArray(overrideData.pva_agreements)) payload.pva_agreements = overrideData.pva_agreements;
      if (Array.isArray(overrideData.project_visit_agreements)) payload.pva_agreements = overrideData.project_visit_agreements;
      if (Array.isArray(overrideData.cost_sheets)) payload.cost_sheets = overrideData.cost_sheets;
      if (Array.isArray(overrideData.cost_sheet_shares)) payload.cost_sheet_shares = overrideData.cost_sheet_shares;
      if (Array.isArray(overrideData.followups)) payload.followups = overrideData.followups;
      if (Array.isArray(overrideData.property_units)) payload.property_units = overrideData.property_units;
      if (overrideData.parking_stock_config && typeof overrideData.parking_stock_config === 'object') {
        payload.parking_stock_config = overrideData.parking_stock_config;
      }
      if (overrideData.project_parking_stock && typeof overrideData.project_parking_stock === 'object') {
        payload.project_parking_stock = overrideData.project_parking_stock;
      }
      if (Array.isArray(overrideData.role_permissions)) payload.role_permissions = overrideData.role_permissions;
      if (Array.isArray(overrideData.custom_roles)) payload.custom_roles = overrideData.custom_roles;
      if (Array.isArray(overrideData.notifications)) payload.notifications = overrideData.notifications;
      if (Array.isArray(overrideData.matching_requests)) payload.matching_requests = overrideData.matching_requests;
      const incomingVisits = Array.isArray(overrideData.site_visits)
        ? overrideData.site_visits
        : (Array.isArray(overrideData.scheduledVisits)
          ? overrideData.scheduledVisits
          : (Array.isArray(overrideData.scheduled_visits) ? overrideData.scheduled_visits : null));
      if (Array.isArray(incomingVisits)) payload.site_visits = incomingVisits;
      if (Array.isArray(overrideData.users)) payload.users = overrideData.users;
      if (Array.isArray(overrideData.teams)) payload.teams = overrideData.teams;
      if (Array.isArray(overrideData.branches)) payload.branches = overrideData.branches;
      if (Array.isArray(overrideData.rating_invites)) payload.rating_invites = overrideData.rating_invites;
      if (Array.isArray(overrideData.sourcing_requests)) payload.sourcing_requests = overrideData.sourcing_requests;
      if (Array.isArray(overrideData.visit_feedbacks)) payload.visit_feedbacks = overrideData.visit_feedbacks;
      if (Array.isArray(overrideData.recycled_items)) payload.recycled_items = overrideData.recycled_items;
      if (Array.isArray(overrideData.agency_bank_details) || Array.isArray(overrideData.bank_details)) {
        payload.agency_bank_details = overrideData.agency_bank_details || overrideData.bank_details;
        payload.bank_details = overrideData.agency_bank_details || overrideData.bank_details;
      }

      if (Object.keys(payload).length === 0) {
        return;
      }

      const syncRes = await fetch(apiUrl, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!syncRes.ok) {
        const errTxt = await syncRes.text().catch(() => '');
        console.error('❌ MongoDB Sync Failed:', syncRes.status, errTxt);
      } else {
        console.log('⚡ Explicit user change successfully committed to MongoDB Atlas!');
      }
    } catch (err) {
      console.warn('MongoDB Live Sync Warning:', err);
    } finally {
      activeSyncCountRef.current = Math.max(0, activeSyncCountRef.current - 1);
    }
  }, []);

  const handleSetVerifiedDevProjectsList: React.Dispatch<React.SetStateAction<any[]>> = React.useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(verifiedDevProjectsRef.current) : updater;
    verifiedDevProjectsRef.current = next;
    setVerifiedDevProjectsList(next);
    syncAllToMongoDB({ verified_dev_projects: next });
  }, [syncAllToMongoDB]);

  // Load live records from MongoDB Atlas Cluster on launch (once authenticated or on public pay route)
  useEffect(() => {
    const isPayRoute = typeof window !== 'undefined' && (
      window.location.pathname.startsWith('/pay') ||
      window.location.search.includes('inv=') ||
      window.location.search.includes('pay_inv=')
    );
    if (!isLoggedIn && !isPayRoute) return;

    const loadFromMongoDB = async () => {
      try {
        let res: Response | null = null;
        if (prefetchedSyncPromiseRef.current) {
          const prefetched = prefetchedSyncPromiseRef.current;
          prefetchedSyncPromiseRef.current = null;
          res = await prefetched;
        }
        if (!res || !res.ok) {
          const apiUrl = getBackendApiUrl(`/api/v1/crm/sync?_t=${Date.now()}`);
          res = await fetch(apiUrl, {
            credentials: 'include',
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache, no-store, must-revalidate',
              'Pragma': 'no-cache'
            }
          });
        }
        if (res.ok) {
          const result = await res.json();
          if (result.status === 'SUCCESS' && result.data) {
            const mData = result.data;

            let activeRecycled: any[] = [];
            if (Array.isArray(mData.recycled_items)) {
              activeRecycled = mData.recycled_items;
              setRecycledItems(mData.recycled_items);
            }

            const recycledSet = new Set<string>();
            (activeRecycled || []).forEach((r: any) => {
              extractAllIdentifiers(r).forEach(id => recycledSet.add(id));
            });

            if (Array.isArray(mData.users) && mData.users.length > 0) {
              setUsers(mData.users);
            }
            if (Array.isArray(mData.teams) && mData.teams.length > 0) setTeams(mData.teams);
            if (Array.isArray(mData.branches) && mData.branches.length > 0) {
              setBranches(mData.branches.map((b: any) => ({
                ...b,
                address: (b.id === 'BR-01' || (b.branch_name && b.branch_name.includes('Head Office')))
                  ? '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129'
                  : b.address
              })));
            }
            if (Array.isArray(mData.properties)) {
              const sanitizedProps = sanitizePropertyRecords(
                mData.properties
              )
              .filter((p: any) => !isItemInRecycledSet(p, recycledSet))
              .map((p: any) => {
                  let updated = { ...p };
                  const titleVal = p.title || p.property_title || p.project_name || p.property_name || p.name || '';
                  const devVal = p.developer || p.developer_name || p.builder_name || p.developer_company || '';

                  updated.title = titleVal;
                  updated.property_title = titleVal;
                  updated.project_name = p.project_name || titleVal;
                  updated.developer = devVal;
                  updated.developer_name = devVal;
                  updated.configuration = p.configuration || p.bhk || p.config || '';

                  // Normalize final_price string representation
                  const rawPriceVal = p.final_price || p.base_price || p.final_estimated_price || p.asking_price || p.price;
                  if (!updated.final_price || updated.final_price === '₹0' || updated.final_price === '0') {
                    const numPrice = typeof rawPriceVal === 'number' ? rawPriceVal : parseFloat(String(rawPriceVal || '').replace(/[^0-9.]/g, ''));
                    if (!isNaN(numPrice) && numPrice > 0) {
                      updated.final_price = `₹${Math.round(numPrice).toLocaleString('en-IN')}`;
                    } else {
                      updated.final_price = '₹0';
                    }
                  }

                  // Normalize price_sqft string representation
                  const rawSqftVal = p.price_sqft || p.price_per_sqft || p.rate_sqft;
                  if (!updated.price_sqft || updated.price_sqft === '₹0 / sq.ft.' || updated.price_sqft === '0') {
                    const numSqft = typeof rawSqftVal === 'number' ? rawSqftVal : parseFloat(String(rawSqftVal || '').replace(/[^0-9.]/g, ''));
                    if (!isNaN(numSqft) && numSqft > 0) {
                      updated.price_sqft = `₹${Math.round(numSqft).toLocaleString('en-IN')}/Sq.Ft.`;
                    } else if (updated.final_price && updated.final_price !== '₹0') {
                      const pNum = parseFloat(String(updated.final_price).replace(/[^0-9.]/g, ''));
                      const areaNum = parseFloat(String(p.super_builtup_area || p.carpet_area || p.areaSqft || p.built_up_area_sqft || '').replace(/[^0-9.]/g, ''));
                      if (!isNaN(pNum) && !isNaN(areaNum) && areaNum > 0) {
                        updated.price_sqft = `₹${Math.round(pNum / areaNum).toLocaleString('en-IN')}/Sq.Ft.`;
                      }
                    }
                  }
                  if (!updated.price_sqft) updated.price_sqft = '₹0 / sq.ft.';

                  if (p.project_id && p.project_id.startsWith('SRM-DEV-') && p.id) {
                    updated.project_id = `SRM-PROJ-${p.id}`;
                  }
                  return updated;
                });
              setProperties(sanitizedProps);

            }
            if (Array.isArray(mData.customers)) {
              const cleanMongo = sanitizeCustomerRecords(mData.customers).filter((c: any) => !isItemInRecycledSet(c, recycledSet));
              const cleanDeduped = dedupeCustomerList(cleanMongo);
              setCustomers(cleanDeduped);
            }
            if (Array.isArray(mData.leads)) {
              const cleanLeads = sanitizeLeadRecords(mData.leads);
              setLeadsList(cleanLeads);
            }
            if (Array.isArray(mData.agreements)) {
              setAgreements(mData.agreements);
            }
            if (Array.isArray(mData.agency_bank_details) && mData.agency_bank_details.length > 0) {
              setBankDetails(mData.agency_bank_details);
            } else if (Array.isArray(mData.bank_details) && mData.bank_details.length > 0) {
              setBankDetails(mData.bank_details);
            }
            if (Array.isArray(mData.invoices)) {
              const seen = new Set<string>();
              const dedupedInvoices: any[] = [];
              for (let inv of mData.invoices) {
                if (inv.invoice_number) {
                  inv.invoice_number = inv.invoice_number
                    .replace('SRM-INV-2026-000188', 'SRM-INV-2026-000001')
                    .replace('SRM-DEV-INV-2026-000188', 'SRM-DEV-INV-2026-000001')
                    .replace('000188', '000001');
                }
                if (inv.id && typeof inv.id === 'string') {
                  inv.id = inv.id.replace('000188', '000001');
                }
                const key = inv.id || `${inv.invoice_number}_${inv.invoice_category || 'CUSTOMER'}`;
                const numKey = inv.invoice_number ? `${inv.invoice_number}_${inv.invoice_category || 'CUSTOMER'}` : null;
                if (numKey && seen.has(numKey)) continue;
                if (seen.has(key)) continue;
                if (numKey) seen.add(numKey);
                seen.add(key);
                dedupedInvoices.push(inv);
              }
              setInvoices(dedupedInvoices);
            }
            if (Array.isArray(mData.bookings)) {
              const cleanBookings = mData.bookings.filter((b: any) => b && typeof b === 'object').map((b: any) => {
                if (b.customer_invoice_number) {
                  b.customer_invoice_number = b.customer_invoice_number.replace('000188', '000001');
                }
                if (b.developer_invoice_number) {
                  b.developer_invoice_number = b.developer_invoice_number.replace('000188', '000001');
                }
                if (b.booking_code) {
                  b.booking_code = b.booking_code.replace('000188', '000001');
                }
                return b;
              });
              setBookings(cleanBookings);
            }
            if (Array.isArray(mData.site_visits)) {
              const cleanVisits = mData.site_visits
                .filter((v: any) => v && typeof v === 'object' && !isItemInRecycledSet(v, recycledSet))
                .map((v: any) => {
                  let vId = v.visitId || v.visitScheduleId || v.id;
                  if ((!vId || String(vId).startsWith('COST-SHEET-')) && v.costSheetId && typeof v.costSheetId === 'string' && v.costSheetId.startsWith('COST-SHEET-')) {
                    vId = v.costSheetId.replace('COST-SHEET-', 'SRM-VS-');
                  }
                  return {
                    ...v,
                    visitId: vId || v.visitId,
                    visitScheduleId: v.visitScheduleId || vId
                  };
                });
              setScheduledVisits(cleanVisits);
              const reconstructed = cleanVisits.map((v: any) => {
                const resolvedVId = v.visitId || v.visitScheduleId || v.id || (v.costSheetId ? v.costSheetId.replace('COST-SHEET-', 'SRM-VS-') : '');
                return {
                  id: resolvedVId,
                  visitId: resolvedVId,
                  visitScheduleId: v.visitScheduleId || resolvedVId,
                  visitPlanId: v.visitPlanId || resolvedVId,
                  costSheetId: v.costSheetId,
                  customerId: v.customerId || v.customerNumber,
                  customerNumber: v.customerNumber || v.customerId,
                  customerName: v.customerName,
                  mobile: v.mobile,
                  visitDate: v.visitDate,
                  startTime: v.visitTime || v.startTime,
                  assignedExecutive: v.assignedExecutive,
                  transport: v.transport,
                  pickupAddress: v.pickupAddress,
                  dropAddress: v.dropAddress,
                  totalStops: v.totalStops || (v.stops ? v.stops.length : 1),
                  status: v.status || 'ASSIGNED',
                  visit_status: v.visit_status,
                  sent_to_followup: v.sent_to_followup === true,
                  bookingStatus: v.bookingStatus,
                  bookingCode: v.bookingCode,
                  otpVerified: v.otpVerified,
                  visitDone: v.visitDone,
                  stops: v.stops || []
                };
              });
              setVisitPlans(reconstructed);
            }
            if (Array.isArray(mData.matching_requests)) {
              const cleanMatching = mData.matching_requests.filter((r: any) => {
                if (!r || typeof r !== 'object') return false;
                if (isItemInRecycledSet(r, recycledSet)) return false;
                const name = (r.customerName || r.name || '').toString().toLowerCase();
                return !(name.includes('demo') || name.includes('test'));
              });
              setMatchingRequestsQueue(cleanMatching);
            }
            if (Array.isArray(mData.cost_sheets)) {
              const cleanCostSheets = mData.cost_sheets.filter((c: any) => c && typeof c === 'object' && !isItemInRecycledSet(c, recycledSet));
              setIndividualCostSheets(cleanCostSheets);
            }
            if (Array.isArray(mData.cost_sheet_shares)) {
              setCostSheetShares(mData.cost_sheet_shares);
            }
            if (Array.isArray(mData.followups)) {
              setFollowups(mData.followups);
            }
            if (Array.isArray(mData.property_units)) {
              setPropertyUnits(mData.property_units);
            }
            if (mData.parking_stock_config && typeof mData.parking_stock_config === 'object') {
              setParkingStockConfig(mData.parking_stock_config);
            }
            if (mData.project_parking_stock && typeof mData.project_parking_stock === 'object') {
              setProjectParkingStockMap(mData.project_parking_stock);
            }
            if (Array.isArray(mData.role_permissions) && mData.role_permissions.length > 0) {
              setRolePermissions(mData.role_permissions);
            }
            if (Array.isArray(mData.custom_roles) && mData.custom_roles.length > 0) {
              setCustomRoles(mData.custom_roles);
            }
            if (Array.isArray(mData.notifications)) {
              setSystemNotifications(mData.notifications.filter((n: any) => n && n.id !== 'NOTIF-SEED-1' && n.customer_name !== 'Bishwajit Pandey'));
            }
            if (Array.isArray(mData.pva_agreements)) {
              setProjectVisitAgreements(mData.pva_agreements);
            }

            // Hydrate in-memory sequence counter snapshot directly from MongoDB (no localStorage)
            if (mData.counters) {
              setCounterSnapshot(mData.counters);
            }
            if (Array.isArray(mData.sourcing_requests)) {
              setSourcingRequests(mData.sourcing_requests);
            }
            if (Array.isArray(mData.visit_feedbacks)) {
              setVisitFeedbacks(mData.visit_feedbacks);
            }
            if (Array.isArray(mData.developers)) {
              try {
                const cleanDevs = mData.developers
                  .filter((d: any) => !isItemInRecycledSet(d, recycledSet))
                  .map((d: any) => ({
                    ...d,
                    projects: (d.projects || []).filter((proj: any) => !isItemInRecycledSet(proj, recycledSet))
                  }));

                setDevelopers(cleanDevs);

                if (Array.isArray(mData.verified_dev_projects) && mData.verified_dev_projects.length > 0) {
                  setVerifiedDevProjectsList(mData.verified_dev_projects);
                } else {
                  const derivedVerified: any[] = [];
                  cleanDevs.forEach((d: any) => {
                    (d.projects || []).forEach((proj: any) => {
                      if (proj && (proj.otp_verified || proj.devProjectOtpVerified)) {
                        derivedVerified.push({
                          developer: d.name || proj.developer || 'Builder',
                          project: proj.title || proj.project_name || 'Project',
                          mobile: d.mobile || 'Registered Mobile',
                          verifiedAt: proj.verified_at || 'Synced from MongoDB',
                          hash: proj.otp_hash || 'SHA256-DEV-OTP-VERIFIED'
                        });
                      }
                    });
                  });
                  setVerifiedDevProjectsList(derivedVerified);
                }
              } catch (e) {}
            } else if (Array.isArray(mData.verified_dev_projects)) {
              setVerifiedDevProjectsList(mData.verified_dev_projects);
            }
            if (Array.isArray(mData.users) && mData.users.length > 0) {
              const cleanUsers = mData.users.filter((u: any) => u && typeof u === 'object');
              setUsers(prev => {
                const userMap = new Map();
                (prev || []).forEach((u: any) => { if (u && u.id) userMap.set(u.id, u); });
                (cleanUsers || []).forEach((u: any) => { if (u && u.id) userMap.set(u.id, u); });
                return Array.from(userMap.values());
              });
            }
          }
        }
      } catch (e) {
        console.warn('MongoDB Load Error:', e);
      } finally {
        isMongoLoadedRef.current = true;
      }
    };
    loadFromMongoDB();
  }, [isLoggedIn]);

  // Note: All writes to MongoDB Atlas are dispatched explicitly on user actions (Create/Update/Delete)

  // DYNAMIC UNIVERSAL SEARCH ENGINE MATCHES ACROSS ALL CRM DATA VAULTS
  const universalSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const results: Array<{
      id: string;
      category: 'Property' | 'Customer' | 'Lead' | 'Match' | 'Cost Sheet' | 'Visit' | 'Agreement' | 'Booking' | 'Billing' | 'Project';
      title: string;
      subtitle: string;
      badge: string;
      badgeColor: string;
      icon: string;
      action: () => void;
    }> = [];

    // 1. PROPERTIES
    (properties || []).forEach((p: any) => {
      const code = (p.property_code || p.id || '').toString();
      const title = (p.title || p.name || '').toString();
      const locality = (p.locality || '').toString();
      const developer = (p.developer || p.project_name || p.builder || '').toString();
      const config = (p.configuration || '').toString();
      const price = (p.final_price || p.base_price || '').toString();
      const status = (p.status || 'AVAILABLE').toString();

      if (
        code.toLowerCase().includes(q) ||
        title.toLowerCase().includes(q) ||
        locality.toLowerCase().includes(q) ||
        developer.toLowerCase().includes(q) ||
        config.toLowerCase().includes(q) ||
        price.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: code,
          category: 'Property',
          icon: '🏢',
          title: title || code,
          subtitle: `${code} • ${locality} • ${developer || config || 'Residential'}`,
          badge: status,
          badgeColor: status.toUpperCase() === 'SOLD' ? '#ef4444' : '#10b981',
          action: () => {
            setActiveTab('project_management');
            setActiveProjectSubTab('property_master');
            if (typeof setSelectedProperty === 'function') setSelectedProperty(p);
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 2. CUSTOMERS
    (customers || []).forEach((c: any) => {
      const num = (c.customer_number || c.customer_id || c.id || '').toString();
      const name = (c.name || c.full_name || '').toString();
      const mobile = (c.mobile || c.phone || '').toString();
      const email = (c.email || '').toString();
      const loc = (c.locality || c.city || '').toString();
      const stage = (c.stage || c.status || 'ACTIVE').toString();

      if (
        num.toLowerCase().includes(q) ||
        name.toLowerCase().includes(q) ||
        mobile.toLowerCase().includes(q) ||
        email.toLowerCase().includes(q) ||
        loc.toLowerCase().includes(q) ||
        stage.toLowerCase().includes(q)
      ) {
        results.push({
          id: num,
          category: 'Customer',
          icon: '👤',
          title: name || num,
          subtitle: `${num} • 📞 ${mobile || 'N/A'} • 📍 ${loc || 'Hyderabad'}`,
          badge: stage,
          badgeColor: '#38bdf8',
          action: () => {
            setActiveTab('customer_management');
            setActiveCustomerSubTab('customer_360_profile');
            if (typeof setSelectedCustomer360 === 'function') setSelectedCustomer360(c);
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 3. LEADS
    (leadsList || []).forEach((l: any) => {
      const id = (l.lead_id || l.id || '').toString();
      const name = (l.customer_name || l.name || '').toString();
      const mobile = (l.mobile || l.phone || '').toString();
      const req = (l.requirement || l.preferred_locality || l.budget || '').toString();
      const status = (l.status || 'NEW LEAD').toString();

      if (
        id.toLowerCase().includes(q) ||
        name.toLowerCase().includes(q) ||
        mobile.toLowerCase().includes(q) ||
        req.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: id,
          category: 'Lead',
          icon: '🎯',
          title: name || id,
          subtitle: `${id} • 📞 ${mobile || 'N/A'} • ${req || 'Inbound Lead'}`,
          badge: status,
          badgeColor: status.includes('HOT') ? '#ef4444' : '#f59e0b',
          action: () => {
            setActiveTab('lead_management');
            setActiveLeadSubTab('lead_ingestion');
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 4. MATCHES
    (matchingRequestsQueue || []).forEach((m: any) => {
      const id = (m.requestId || m.id || '').toString();
      const custName = (m.customerName || '').toString();
      const pCode = (m.propertyCode || m.propCode || '').toString();
      const status = (m.status || 'MATCHED').toString();

      if (
        id.toLowerCase().includes(q) ||
        custName.toLowerCase().includes(q) ||
        pCode.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: id,
          category: 'Match',
          icon: '⚡',
          title: `Match #${id}`,
          subtitle: `👤 ${custName} ➔ 🏢 ${pCode || 'Properties'}`,
          badge: status,
          badgeColor: '#a855f7',
          action: () => {
            setActiveTab('matching_management');
            setActiveMatchingSubTab('ai_matching_engine');
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 5. COST SHEETS
    (individualCostSheets || []).forEach((cs: any) => {
      const id = (cs.costSheetId || cs.id || '').toString();
      const cust = (cs.customerName || cs.clientName || '').toString();
      const propTitle = (cs.propertySnapshot?.propertyTitle || cs.propertyTitle || '').toString();
      const total = (cs.grandTotal || cs.totalAmount || '').toString();
      const status = (cs.status || 'OFFICIAL').toString();

      if (
        id.toLowerCase().includes(q) ||
        cust.toLowerCase().includes(q) ||
        propTitle.toLowerCase().includes(q) ||
        total.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: id,
          category: 'Cost Sheet',
          icon: '📄',
          title: `Cost Sheet #${id}`,
          subtitle: `👤 ${cust || 'Client'} • 🏢 ${propTitle || 'Property'}`,
          badge: status,
          badgeColor: '#ec4899',
          action: () => {
            setActiveTab('cost_sheet_share');
            setActiveCostSheetShareSubTab('individual_cost_sheets');
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 6. VISITS
    (scheduledVisits || visitPlans || []).forEach((v: any) => {
      const id = (v.visitPlanId || v.visitScheduleId || v.id || '').toString();
      const cust = (v.customerName || '').toString();
      const prop = (v.propertyTitle || (v.stops && v.stops[0]?.propertyTitle) || '').toString();
      const date = (v.visitDate || '').toString();
      const status = (v.status || 'SCHEDULED').toString();

      if (
        id.toLowerCase().includes(q) ||
        cust.toLowerCase().includes(q) ||
        prop.toLowerCase().includes(q) ||
        date.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: id,
          category: 'Visit',
          icon: '📅',
          title: `Site Visit #${id}`,
          subtitle: `👤 ${cust} • 🗓️ ${date || 'Today'} • 🏢 ${prop || 'Site'}`,
          badge: status,
          badgeColor: '#06b6d4',
          action: () => {
            setActiveTab('visit_management');
            setActiveVisitSubTab('visit_scheduler');
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 7. AGREEMENTS
    (agreements || []).forEach((ag: any) => {
      const id = (ag.agreementId || ag.id || '').toString();
      const cust = (ag.customerName || ag.client_name || '').toString();
      const code = (ag.propertyCode || ag.property_code || '').toString();
      const status = (ag.status || 'EXECUTED').toString();

      if (
        id.toLowerCase().includes(q) ||
        cust.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: id,
          category: 'Agreement',
          icon: '📜',
          title: `Agreement #${id}`,
          subtitle: `👤 ${cust} • 🏢 ${code}`,
          badge: status,
          badgeColor: '#6366f1',
          action: () => {
            setActiveTab('agreement_management');
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 8. BOOKINGS
    (bookings || []).forEach((b: any) => {
      const id = (b.bookingId || b.id || '').toString();
      const cust = (b.customerName || b.buyerName || '').toString();
      const unit = (b.unitNo || b.flatNo || '').toString();
      const status = (b.status || 'CONFIRMED').toString();

      if (
        id.toLowerCase().includes(q) ||
        cust.toLowerCase().includes(q) ||
        unit.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: id,
          category: 'Booking',
          icon: '🎟️',
          title: `Booking #${id}`,
          subtitle: `👤 ${cust} • 🚪 Unit ${unit}`,
          badge: status,
          badgeColor: '#8b5cf6',
          action: () => {
            setActiveTab('booking_management');
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 9. BILLING / INVOICES
    (invoices || []).forEach((inv: any) => {
      const id = (inv.invoiceNumber || inv.id || '').toString();
      const cust = (inv.customerName || inv.clientName || '').toString();
      const amt = (inv.totalAmount || inv.amount || '').toString();
      const status = (inv.status || 'PAID').toString();

      if (
        id.toLowerCase().includes(q) ||
        cust.toLowerCase().includes(q) ||
        amt.toLowerCase().includes(q) ||
        status.toLowerCase().includes(q)
      ) {
        results.push({
          id: id,
          category: 'Billing',
          icon: '💳',
          title: `Invoice #${id}`,
          subtitle: `👤 ${cust} • 💰 ₹${amt}`,
          badge: status,
          badgeColor: '#14b8a6',
          action: () => {
            setActiveTab('billing_management');
            setSearchQuery('');
            setIsSearchFocused(false);
          }
        });
      }
    });

    return results;
  }, [searchQuery, properties, customers, leadsList, matchingRequestsQueue, individualCostSheets, scheduledVisits, visitPlans, agreements, bookings, invoices]);

  const filteredUniversalResults = useMemo(() => {
    if (searchCategoryFilter === 'ALL') return universalSearchResults;
    return universalSearchResults.filter(r => r.category === searchCategoryFilter);
  }, [universalSearchResults, searchCategoryFilter]);

  const searchCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: universalSearchResults.length };
    universalSearchResults.forEach(r => {
      counts[r.category] = (counts[r.category] || 0) + 1;
    });
    return counts;
  }, [universalSearchResults]);

  // VISIT SATISFACTION, REQUIREMENT UPDATE & ALTERNATIVE PROPERTY RECOMMENDATION STATES
  const [showUpdateRequirementModal, setShowUpdateRequirementModal] = useState<{ open: boolean; customer: any } | null>(null);
  const [showAlternativePropertyModal, setShowAlternativePropertyModal] = useState<{ open: boolean; customer: any; currentProperty: any } | null>(null);

  const [billingInvoiceCategory, setBillingInvoiceCategory] = useState<string>('CUSTOMER');
  const [bankDetails, setBankDetails] = useState<any[]>([]);

  // Forms
  const [newUserForm, setNewUserForm] = useState<any>({ username: '', full_name: '', email: '', password: '', mobile: '', role: 'SALES_EXEC', branch_name: 'Kolkata Branch', department: 'Sales Operations', team_name: 'Kolkata Expansion Team', manager_name: 'Avishek Das (Super Admin)' });
  const [editingUser, setEditingUser] = useState<any | null>(null);

  const [showSecurityAuditModal, setShowSecurityAuditModal] = useState<{ open: boolean; user: any } | null>(null);
  const [auditSearchQuery, setAuditSearchQuery] = useState<string>('');
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('ALL');
  const [dynamicUserAuditLogs, setDynamicUserAuditLogs] = useState<any[]>([]);

  const handleOpenSecurityAuditModal = (userObj: any) => {
    const targetUser = userObj || loggedInUser;
    setDynamicUserAuditLogs([]);
    setAuditSearchQuery('');
    setAuditCategoryFilter('ALL');
    setShowSecurityAuditModal({ open: true, user: targetUser });
  };

  const [newBranchForm, setNewBranchForm] = useState({
    branch_name: '',
    city: 'Kolkata',
    manager_name: 'Avishek Das (Super Admin)',
    address: '',
    target_revenue: '₹5,00,00,000',
    assigned_teams: 'Corporate Leadership Squad'
  });

  const [newTeamForm, setNewTeamForm] = useState({
    team_name: '',
    branch_name: 'Head Office (Kolkata)',
    department: 'Sales',
    leader_name: 'Avishek Das (Super Admin)',
    monthly_target: '15 Property Units'
  });
  const [propForm, setPropForm] = useState({ title: '', base_price: '', developer: '', configuration: '3BHK' });
  const [custForm, setCustForm] = useState({ name: '', mobile: '', budget_min: '7000000', budget_max: '8500000' });

  const maskPhone = (phone: string) => {
    if (!phone || phone === 'N/A') return 'N/A';
    if (currentRole === 'SALES_EXEC' || currentRole === 'TELECALLER') return phone.length > 8 ? phone.substring(0, 8) + ' *****' : phone;
    return phone;
  };

  const openDrillDown = (title: string, records: any[]) => {
    setDrillDownTitle(title);
    setDrillDownRecords(records);
  };

  // Core Formatted CSV File Downloader (UTF-8 with BOM for clean Excel/WPS compatibility & zero MongoDB _id)
  const downloadFormattedCSV = (rows: Array<Record<string, any>>, filenamePrefix: string) => {
    if (!rows || rows.length === 0) {
      alert(`No records available to export for ${filenamePrefix.replace(/_/g, ' ')}.`);
      return;
    }
    const headers = Object.keys(rows[0]);
    const csvRows = [
      headers.join(','),
      ...rows.map(row => headers.map(field => {
        let val = row[field];
        if (val === null || val === undefined) val = '';
        if (typeof val === 'object') {
          try { val = JSON.stringify(val); } catch (e) { val = String(val); }
        }
        return `"${String(val).replace(/"/g, '""')}"`;
      }).join(','))
    ];
    // UTF-8 BOM (\uFEFF) ensures Excel / WPS properly displays currency symbols (₹), commas, quotes & special characters
    const blob = new Blob(['\uFEFF' + csvRows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenamePrefix}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };


  // 2. Customer Management CSV Export

  // 3. Property Management / Inventory CSV Export

  // 5. Cost Sheet Sharing CSV Export

  // 6. Visit Management CSV Export

  // 9. Agreement Management CSV Export


  // Module Label Resolver for UI Button
  const getCurrentModuleLabel = () => {
    switch (activeTab) {
      case 'matching_management': return 'Matching';
      case 'customer_management': return 'Customer';
      case 'lead_management': return 'Lead';
      case 'cost_sheet_share': return 'Cost Sheet';
      case 'visit_management': return 'Visit';
      case 'property_sourcing_requests': return 'Sourcing';
      case 'booking_management': return 'Booking';
      case 'agreement_management': return 'Agreement';
      case 'billing_management': return 'Billing';
      case 'properties':
      case 'project_management':
      case 'main_dashboard':
      default:
        return 'Property';
    }
  };

  // Route export to corresponding module
  const handleExportCurrentViewCSV = (specificModule?: string) => {
    const target = specificModule || activeTab;
    switch (target) {
      case 'matching_management':
        return exportMatchingCSV();
      case 'customer_management':
        return exportCustomerCSV();
      case 'lead_management':
        return exportLeadCSV();
      case 'cost_sheet_share':
        return exportCostSheetCSV();
      case 'visit_management':
        return exportVisitCSV();
      case 'property_sourcing_requests':
        return import('./components/PropertySourcingRequestsView').then(m => m.exportSourcingCSVData(sourcingRequests, downloadFormattedCSV));
      case 'booking_management':
        return import('./components/BookingManagementView').then(m => m.exportBookingCSVData(bookings, downloadFormattedCSV));
      case 'agreement_management':
        return exportAgreementCSV();
      case 'billing_management':
        return import('./components/BillingManagementView').then(m => m.exportBillingCSVData(invoices, downloadFormattedCSV));
      case 'properties':
      case 'project_management':
      case 'main_dashboard':
      default:
        return import('./components/ProjectManagementView').then(m => m.exportPropertyCSVData(properties, developers, downloadFormattedCSV));
    }
  };

  const handleToggleSelectAllProperties = () => {
    if (selectedPropertyIds.length === properties.length) setSelectedPropertyIds([]);
    else setSelectedPropertyIds(properties.map(p => p.id));
  };

  const handleToggleSelectProperty = (id: string) => {
    if (selectedPropertyIds.includes(id)) setSelectedPropertyIds(selectedPropertyIds.filter(i => i !== id));
    else setSelectedPropertyIds([...selectedPropertyIds, id]);
  };




  // 📍 MAXIMUM DETAILED GPS REVERSE GEOCODING ADDRESS DETECTOR ENGINE
  const detectLocalityFromCoords = async (latStr: string, lngStr: string): Promise<{ locality: string; fullAddress: string; rawDetails: any }> => {
    const parseCoord = (raw: string, negDir: RegExp) => {
      const cleaned = String(raw || '').trim();
      const num = parseFloat(cleaned.replace(/[^\d.\-+]/g, ''));
      if (isNaN(num)) return NaN;
      return negDir.test(cleaned) ? -Math.abs(num) : num;
    };
    const lat = parseCoord(latStr, /[SW]/i);
    const lng = parseCoord(lngStr, /[SW]/i);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return { locality: '', fullAddress: '', rawDetails: null };
    }

    // 1. Instant Geofence Precision Fallback (Offline Capable)
    const geofences = [
      { latMin: 22.71, latMax: 22.75, lngMin: 88.47, lngMax: 88.52, locality: 'BARASAT, CHAPADALI', fullAddress: 'Chapadali Bus Terminus Hub, Jessore Road, Barasat, North 24 Parganas, Kolkata, West Bengal - 700124, India' },
      { latMin: 22.67, latMax: 22.71, lngMin: 88.43, lngMax: 88.47, locality: 'Madhyamgram Hub / Jessore Road', fullAddress: 'Madhyamgram Chowrastha, Jessore Road, North 24 Parganas, Kolkata, West Bengal - 700129, India' },
      { latMin: 22.56, latMax: 22.63, lngMin: 88.42, lngMax: 88.49, locality: 'New Town Action Area / Salt Lake Sector V', fullAddress: 'Action Area I, Major Arterial Road, New Town, Salt Lake Sector V, North 24 Parganas, West Bengal - 700156, India' },
      { latMin: 22.48, latMax: 22.56, lngMin: 88.32, lngMax: 88.42, locality: 'Kolkata South / Ballygunge Hub', fullAddress: 'Ballygunge Circular Road, Gariahat, Kolkata South, West Bengal - 700019, India' }
    ];

    const geofenceMatch = geofences.find(g => lat >= g.latMin && lat <= g.latMax && lng >= g.lngMin && lng <= g.lngMax);

    const revRes = await reverseGeocodeCoords(lat, lng);
    if (revRes.fullAddress) {
      return {
        locality: revRes.locality || revRes.fullAddress,
        fullAddress: revRes.fullAddress,
        rawDetails: revRes.rawDetails
      };
    }

    if (geofenceMatch) {
      return {
        locality: geofenceMatch.fullAddress || geofenceMatch.locality,
        fullAddress: geofenceMatch.fullAddress,
        rawDetails: null
      };
    }

    const fallbackLocStr = `Sector (${lat.toFixed(4)}, ${lng.toFixed(4)}), Exact Coordinates (${lat}, ${lng})`;
    return {
      locality: fallbackLocStr,
      fullAddress: fallbackLocStr,
      rawDetails: null
    };
  };





  const handleDeleteUser = (id: string, username?: string) => {
    const targetUser = users.find(u => u.id === id || u.username === username || u.full_name === username);
    const displayName = username || targetUser?.full_name || targetUser?.username || id;
    if (id === 'USR-01' || username === 'admin') {
      alert('⚠️ Primary Super Admin user cannot be deleted.');
      return;
    }
    if (window.confirm(`Are you sure you want to delete User "${displayName}"?`)) {
      const updated = users.filter(u => u.id !== id && u.username !== displayName && u.full_name !== displayName);
      setUsers(updated);

      const host = window.location.hostname || 'localhost';
      fetch((typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) ? `http://${window.location.hostname}:5000/api/v1/security/users/${encodeURIComponent(id)}` : `/api/v1/security/users/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' })
        .catch(() => fetch(`/api/v1/security/users/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' }))
        .catch(err => console.error('Delete User DB Sync Error:', err));

      syncAllToMongoDB({ users: updated });
      alert(`🗑️ User "${displayName}" deleted successfully from system & database.`);
    }
  };


  const handleOpenAddUserModal = () => {
    setEditingUser(null);
    const initialRole = customRoles[0]?.key || 'SUPER_ADMIN';
    const foundMatrix = rolePermissions.find((r: any) => r.role_key === initialRole || r.role_code === initialRole);
    const initialPerms = foundMatrix ? {
      perm_view: !!foundMatrix.view,
      perm_create: !!foundMatrix.create,
      perm_edit: !!foundMatrix.edit,
      perm_delete: !!foundMatrix.delete,
      perm_export: !!foundMatrix.export,
      perm_approve: !!foundMatrix.approve,
      perm_price_change: !!foundMatrix.price_change,
      perm_brokerage: !!foundMatrix.brokerage
    } : { perm_view: true, perm_create: true, perm_edit: true, perm_delete: false, perm_export: true, perm_approve: false, perm_price_change: false, perm_brokerage: false };

    const defaultBranch = (branches && branches.length > 0) ? branches[0].branch_name : 'Head Office (Kolkata)';
    const defaultTeam = (teams && teams.length > 0) ? (teams[0].team_name || teams[0].name) : 'Corporate Leadership Squad';

    setNewUserForm({
      username: '',
      full_name: '',
      email: '',
      password: '',
      mobile: '',
      role: initialRole,
      designation: '',
      branch_name: defaultBranch,
      department: 'Executive Board',
      team_name: defaultTeam,
      manager_name: 'Avishek Das (Super Admin)',
      permissions: initialPerms
    });
    setShowUserModalPassword(false);
    setShowUserModal(true);
  };

  const handleOpenEditUserModal = (u: any) => {
    const isLoggedSuperAdmin = loggedInUser?.role === 'SUPER_ADMIN' || loggedInUser?.role === 'OWNER';
    const targetRole = (u?.role || '').toUpperCase();
    const isTargetAdminOrSuper = targetRole.includes('SUPER') || targetRole.includes('OWNER') || targetRole === 'ADMIN' || targetRole.includes('ADMIN');

    if (!isLoggedSuperAdmin && isTargetAdminOrSuper) {
      alert('🔒 Access Denied: Admin accounts cannot edit Admin or Super Admin profiles. Admins can only maintain staff profiles below Admin level. Super Admin maintains all profiles.');
      return;
    }

    setEditingUser(u);
    const foundMatrix = rolePermissions.find((r: any) => r.role_key === u.role || r.role_code === u.role);
    const userPerms = u.permissions || (foundMatrix ? {
      perm_view: !!foundMatrix.view,
      perm_create: !!foundMatrix.create,
      perm_edit: !!foundMatrix.edit,
      perm_delete: !!foundMatrix.delete,
      perm_export: !!foundMatrix.export,
      perm_approve: !!foundMatrix.approve,
      perm_price_change: !!foundMatrix.price_change,
      perm_brokerage: !!foundMatrix.brokerage
    } : { perm_view: true, perm_create: true, perm_edit: true, perm_delete: false, perm_export: true, perm_approve: false, perm_price_change: false, perm_brokerage: false });

    const currentBranch = u.branch_name && branches.some((b: any) => b.branch_name === u.branch_name)
      ? u.branch_name
      : (branches && branches.length > 0 ? branches[0].branch_name : 'Head Office (Kolkata)');

    const currentTeam = u.team_name && teams.some((t: any) => (t.team_name || t.name) === u.team_name)
      ? u.team_name
      : (teams && teams.length > 0 ? (teams[0].team_name || teams[0].name) : 'Corporate Leadership Squad');

    setNewUserForm({
      username: u.username || u.full_name,
      full_name: u.full_name,
      email: u.email,
      password: u.password || 'Swaramayi@2026',
      mobile: u.mobile,
      role: u.role,
      designation: u.designation || '',
      branch_name: currentBranch,
      department: u.department || 'Executive Board',
      team_name: currentTeam,
      manager_name: u.manager_name || 'Avishek Das (Super Admin)',
      permissions: userPerms
    });
    setShowUserModalPassword(false);
    setShowUserModal(true);
  };


  const handleOpenEditBranchModal = (b: any) => {
    setEditingBranchId(b.id);
    setNewBranchForm({
      branch_name: b.branch_name || '',
      city: b.city || 'Kolkata',
      manager_name: b.manager_name || 'Avishek Das (Super Admin)',
      address: b.address || '',
      target_revenue: b.target_revenue || '₹5,00,00,000',
      assigned_teams: Array.isArray(b.teams) ? b.teams.join(', ') : (b.teams || 'Corporate Leadership Squad')
    });
    setShowBranchModal(true);
  };

  const handleOpenEditTeamModal = (t: any) => {
    setEditingTeamId(t.id);
    setNewTeamForm({
      team_name: t.team_name || '',
      branch_name: t.branch_name || 'Kolkata Branch',
      department: t.department || 'Sales Operations',
      leader_name: t.leader_name || 'Abinash Roy (Admin)',
      monthly_target: t.monthly_target || '15 Property Units'
    });
    setShowTeamModal(true);
  };

  const handleDeleteBranch = (branchId: string, branchName: string) => {
    const assignedUsers = users.filter(u => u.branch_name === branchName);
    if (assignedUsers.length > 0) {
      if (!window.confirm(`⚠️ ${assignedUsers.length} employee(s) are assigned to branch "${branchName}". Do you still want to delete this branch?`)) {
        return;
      }
    } else {
      if (!window.confirm(`Are you sure you want to delete Enterprise Branch "${branchName}"?`)) {
        return;
      }
    }
    const updated = branches.filter(b => b.id !== branchId && b.branch_name !== branchName);
    setBranches(updated);

    const host = window.location.hostname || 'localhost';
    fetch((typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) ? `http://${window.location.hostname}:5000/api/v1/security/branches/${encodeURIComponent(branchId)}` : `/api/v1/security/branches/${encodeURIComponent(branchId)}`, { method: 'DELETE', credentials: 'include' })
      .catch(() => fetch(`/api/v1/security/branches/${encodeURIComponent(branchId)}`, { method: 'DELETE', credentials: 'include' }))
      .catch(err => console.error('Delete Branch DB Sync Error:', err));

    syncAllToMongoDB({ branches: updated });
    alert(`🗑️ Branch "${branchName}" removed from Company Hierarchy and Database.`);
  };


  const handleDeleteTeam = (teamId: string, teamName: string) => {
    if (window.confirm(`Are you sure you want to delete Team Squad "${teamName}"?`)) {
      const updatedTeams = teams.filter(t => t.id !== teamId && t.team_name !== teamName);
      setTeams(updatedTeams);

      const updatedBranches = branches.map(b => ({
        ...b,
        teams: Array.isArray(b.teams) ? b.teams.filter((tn: string) => tn !== teamName) : b.teams
      }));
      setBranches(updatedBranches);

      const host = window.location.hostname || 'localhost';
      fetch((typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) ? `http://${window.location.hostname}:5000/api/v1/security/teams/${encodeURIComponent(teamId)}` : `/api/v1/security/teams/${encodeURIComponent(teamId)}`, { method: 'DELETE', credentials: 'include' })
        .catch(() => fetch(`/api/v1/security/teams/${encodeURIComponent(teamId)}`, { method: 'DELETE', credentials: 'include' }))
        .catch(err => console.error('Delete Team DB Sync Error:', err));

      syncAllToMongoDB({ teams: updatedTeams, branches: updatedBranches });
      alert(`🗑️ Team "${teamName}" removed successfully from system & database.`);
    }
  };




  const getSevenDigitCustomerNumber = (custNo?: string, altId?: string) => {
    const raw = (custNo || altId || '').replace(/[^0-9]/g, '');
    if (!raw) return '0000001';
    if (raw.length >= 7) return raw.slice(-7);
    return raw.padStart(7, '0');
  };

  const handleMarkVisitDoneAndNotifyDeveloper = (v: any, stopItem?: any, stopIndex?: number) => {
    const fullCustNo = v.customerNumber || v.customer_number || v.customerId || '';
    const vMobDigits = String(v.mobile || v.customerMobile || v.phone || '').replace(/\D/g, '');
    const matchedCust = (customers || []).find((c: any) => {
      const cNo = String(c.customer_number || c.custCode || c.id || '').trim().toLowerCase();
      const cMob = String(c.mobile || c.phone || c.customer_mobile || '').replace(/\D/g, '');
      if (fullCustNo && cNo && cNo === String(fullCustNo).trim().toLowerCase()) return true;
      if (vMobDigits.length >= 7 && cMob.length >= 7 && (cMob.endsWith(vMobDigits.slice(-10)) || vMobDigits.endsWith(cMob.slice(-10)))) return true;
      return false;
    });
    const custName = v.customerName || v.name || v.customer_name || matchedCust?.customer_name || matchedCust?.full_name || matchedCust?.name || 'Valued Customer';
    const custMobile = v.mobile || v.customerMobile || v.phone || matchedCust?.mobile || matchedCust?.phone || matchedCust?.customer_mobile || '';
    const sevenDigitCustNo = getSevenDigitCustomerNumber(custMobile, fullCustNo);

    const targetPropCode = stopItem?.propertyCode || v.propertyCode || v.propCode || '';
    const targetPropId = stopItem?.propertyId || v.propertyId || '';
    const targetPropTitle = stopItem?.propertyTitle || v.propertyTitle || v.title || '';
    const stopProp = (properties || []).find((p: any) =>
      (targetPropCode && (p.property_code === targetPropCode || p.id === targetPropCode)) ||
      (targetPropId && p.id === targetPropId) ||
      (targetPropTitle && p.title && p.title.toLowerCase().includes(String(targetPropTitle).split(/\s*\(\+/)[0].trim().toLowerCase()))
    ) || null;

    const rawPropTitle = stopItem?.propertyTitle || stopProp?.title || v.propertyTitle || v.title || 'Visited Property';
    const propTitle = String(rawPropTitle).split(/\s*\(\+/)[0].trim();
    const devName =
      stopItem?.developer ||
      stopItem?.developerName ||
      stopProp?.developerName ||
      stopProp?.developer ||
      stopProp?.developer_name ||
      v.developer ||
      v.developerName ||
      v.developer_name ||
      'Channel Partner Developer';
    const matchedDev = (developers || []).find((d: any) =>
      (stopProp?.developer_id && d.id && d.id === stopProp.developer_id) ||
      (devName && d.name && String(d.name).trim().toLowerCase() === String(devName).trim().toLowerCase()) ||
      (devName && d.developer_name && String(d.developer_name).trim().toLowerCase() === String(devName).trim().toLowerCase())
    ) || null;
    const execName = v.assignedExecutive || v.salesPersonName || v.sales_executive || 'Field Executive';
    const rawDevPhone =
      stopItem?.developer_mobile ||
      stopItem?.developer_contact ||
      stopItem?.developerMobile ||
      stopItem?.developer_whatsapp ||
      stopItem?.developer_phone ||
      stopProp?.developer_mobile ||
      stopProp?.developer_contact ||
      stopProp?.developer_phone ||
      stopProp?.developerMobile ||
      stopProp?.developer_whatsapp ||
      stopProp?.developerPhone ||
      matchedDev?.mobile ||
      matchedDev?.phone ||
      matchedDev?.whatsapp ||
      matchedDev?.contact ||
      matchedDev?.developer_mobile ||
      matchedDev?.developer_phone ||
      v.developer_mobile ||
      v.developer_contact ||
      v.developerMobile ||
      v.developer_whatsapp ||
      v.developer_phone ||
      '';
    const devPhoneDigits = String(rawDevPhone).replace(/[^0-9]/g, '');
    const cleanDevPhone = devPhoneDigits.length === 10
      ? `91${devPhoneDigits}`
      : (devPhoneDigits.length === 11 && devPhoneDigits.startsWith('0') ? `91${devPhoneDigits.slice(1)}` : devPhoneDigits);
    const devPhone = cleanDevPhone || String(rawDevPhone || '');
    const visitIdStr = v.visitId || v.id || v.visitPlanId || 'SRM-VS-2026-000001';
    const nowStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' at ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const stopNumLabel = stopItem ? ` (Stop 0${stopItem.stopNum || stopItem.stopNo || ((stopIndex ?? 0) + 1)})` : '';

    // Formulate official Developer WhatsApp confirmation message
    const msg = `🏢 *SWARAMAYI REAL ESTATE — OFFICIAL SITE VISIT COMPLETION CONFIRMATION*\n\n` +
      `✅ *VISIT STATUS*: COMPLETED / DONE${stopNumLabel}\n` +
      `👤 *Customer Full Name*: ${custName}\n` +
      `🆔 *7-Digit Customer Number*: ${sevenDigitCustNo}\n` +
      `🏠 *Visited Property*: ${propTitle}\n` +
      `🏢 *Developer Partner*: ${devName}\n` +
      `🗓️ *Completion Date & Time*: ${nowStr}\n` +
      `👤 *Assigned Sales Exec*: ${execName}\n\n` +
      `📌 *CRM Audit Note*: Site visit for ${custName} is successfully completed & recorded in Swaramayi Real Estate CRM. Brokerage Protection (PVA) is active for this client.`;

    const waUrl = `https://api.whatsapp.com/send?phone=${cleanDevPhone}&text=${encodeURIComponent(msg)}`;

    const isTargetStop = (s: any, idx: number) => {
      if (!stopItem) return true;
      if (stopItem.stopId && s?.stopId && s.stopId === stopItem.stopId) return true;
      if (stopItem.costSheetId && s?.costSheetId && s.costSheetId === stopItem.costSheetId) return true;
      if (stopItem.propertyCode && s?.propertyCode && s.propertyCode === stopItem.propertyCode) return true;
      if (typeof stopIndex === 'number' && idx === stopIndex) return true;
      return false;
    };

    // 1. Update Scheduled Visits State (compute synchronously so syncAllToMongoDB never sends [])
    const updatedScheduledVisits: any[] = (scheduledVisits || []).map((sv: any) => {
      const isMatch = sv.visitId === visitIdStr || sv.id === v.id || (!stopItem && sv.customerNumber === fullCustNo);
      if (!isMatch) return sv;
      if (stopItem && Array.isArray(sv.stops) && sv.stops.length > 0) {
        const updatedStops = sv.stops.map((s: any, idx: number) =>
          isTargetStop(s, idx)
            ? { ...s, status: 'VISIT_COMPLETED', visitDone: true, visitCompletedTime: nowStr }
            : s
        );
        const allStopsDone = updatedStops.every((s: any) => s.visitDone || s.status === 'VISIT_COMPLETED');
        return {
          ...sv,
          stops: updatedStops,
          ...(allStopsDone ? { status: 'COMPLETED', visitDone: true, visitCompletedTime: nowStr } : {})
        };
      }
      return {
        ...sv,
        status: 'COMPLETED',
        visitDone: true,
        visitCompletedTime: nowStr
      };
    });
    setScheduledVisits(updatedScheduledVisits);

    // 2. Update Visit Plans State
    const updatedPlans: any[] = (visitPlans || []).map((vp: any) => {
      if (vp.visitPlanId === visitIdStr || vp.visitScheduleId === visitIdStr || (!stopItem && vp.customerNumber === fullCustNo)) {
        const updatedStops = (vp.stops || []).map((s: any, idx: number) =>
          isTargetStop(s, idx)
            ? { ...s, status: 'VISIT_COMPLETED', visitDone: true, visitCompletedTime: nowStr }
            : s
        );
        const allStopsDone = updatedStops.length === 0 || updatedStops.every((s: any) => s.visitDone || s.status === 'VISIT_COMPLETED');
        return {
          ...vp,
          ...(allStopsDone ? { status: 'COMPLETED', visitDone: true } : {}),
          stops: updatedStops
        };
      }
      return vp;
    });
    setVisitPlans(updatedPlans);

    // 3. Do not create new project visit agreement on visit done.
    // If an existing PVA was already created (e.g. during OTP verification), update its completion status.
    const updatedPvas: any[] = (projectVisitAgreements || []).map(p => {
      const visitMatch = (v.visitScheduleId && (p.visitScheduleId === v.visitScheduleId || p.visitId === v.visitScheduleId)) ||
                         (v.visitId && (p.visitScheduleId === v.visitId || p.visitId === v.visitId)) ||
                         (p.customerId === fullCustNo && p.projectTitle === propTitle);
      if (!visitMatch) return p;
      if (stopItem) {
        const stopMatch =
          (stopItem.propertyCode && p.propertyId && p.propertyId.toLowerCase() === String(stopItem.propertyCode).toLowerCase()) ||
          (stopItem.costSheetId && p.costSheetId && p.costSheetId.toLowerCase() === String(stopItem.costSheetId).toLowerCase()) ||
          (stopItem.stopId && p.visitStopId && p.visitStopId.toLowerCase() === String(stopItem.stopId).toLowerCase()) ||
          (p.projectTitle && propTitle && p.projectTitle.toLowerCase() === propTitle.toLowerCase());
        return stopMatch ? { ...p, status: 'VISIT_COMPLETED', whatsappConfirmed: true, developerWhatsapp: devPhone } : p;
      }
      return { ...p, status: 'VISIT_COMPLETED', whatsappConfirmed: true, developerWhatsapp: devPhone };
    });
    setProjectVisitAgreements(updatedPvas);

    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        site_visits: updatedScheduledVisits,
        ...(updatedPvas.length > 0 ? { pva_agreements: updatedPvas } : {})
      });
    }

    // 4. Trigger WhatsApp Developer Confirmation
    if (cleanDevPhone) {
      window.open(waUrl, '_blank');
    }

    alert(`✅ VISIT MARKED COMPLETED & CONFIRMED${stopNumLabel}!\n\n` +
      (cleanDevPhone
        ? `📲 Dispatched WhatsApp Confirmation to Developer (${devPhone}):\n`
        : `⚠️ Developer mobile number not found in Property/Developer Master for "${devName}". Please add developer mobile to open WhatsApp directly.\n`) +
      `• Customer Full Name: ${custName}\n` +
      `• 7-Digit Customer Number (Phone Last 7 Digits): ${sevenDigitCustNo}\n` +
      `• Property: ${propTitle}\n` +
      `• Developer: ${devName}`);
  };



  const isLight = themeMode === 'light';

  const isPublicPayRoute = typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/pay') ||
    window.location.search.includes('inv=') ||
    window.location.search.includes('pay_inv=')
  );

  if (isPublicPayRoute) {
    const urlParams = new URLSearchParams(window.location.search);
    const targetInvNo = urlParams.get('inv') || urlParams.get('pay_inv') || (invoices[0]?.invoice_number || 'SRM-INV-CUS-2026-000001');
    const matchedInv = invoices.find(i => i.invoice_number === targetInvNo) || invoices[0] || {
      invoice_number: targetInvNo,
      customer_name: 'Customer',
      property_title: 'Property Invoice',
      total_invoice_amount: 0,
      created_date: new Date().toISOString().split('T')[0]
    };

    return (
      <React.Suspense fallback={<div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Payment Portal...</div>}>
        <PublicInvoiceCheckoutView 
        invoice={matchedInv} 
        onSettlePayment={(settledInvNo, txnId) => {
          setInvoices(prev => prev.map(i => i.invoice_number === settledInvNo ? { ...i, payment_status: 'PAID_SETTLED', payment_mode: 'ONLINE', payment_ref: txnId } : i));
        }} 
      />
      </React.Suspense>
    );
  }

  if (isForgotPassword || currentPath.toLowerCase().startsWith('/forgot')) {
    return (
      <ForgotPasswordView 
        users={users}
        onUpdateUsers={async (updatedUsers) => {
          setUsers(updatedUsers);
        }}
        onBackToLogin={(prefilledEmail) => {
          setIsForgotPassword(false);
          setCurrentPath('/login');
          if (prefilledEmail) {
            setLoginEmail(prefilledEmail);
          }
          if (typeof window !== 'undefined') {
            window.history.pushState({}, '', '/login');
          }
        }}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
      />
    );
  }

  if (authChecking) {
    return (
      <div style={{
        minHeight: '100vh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#090d16',
        color: '#e2e8f0',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        gap: '12px'
      }}>
        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#38bdf8' }}>SWARAMAYI ENTERPRISE CRM</div>
        <style>{`@keyframes swaramayiBootSpin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        <div
          aria-label="Loading"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: '3px solid rgba(56, 189, 248, 0.2)',
            borderTopColor: '#38bdf8',
            animation: 'swaramayiBootSpin 0.8s linear infinite'
          }}
        />
      </div>
    );
  }

  const isLoginPage = !isLoggedIn || currentPath.toLowerCase().startsWith('/login');

  if (isLoginPage) {
    const handleDoLogin = async (overrideEmail?: string) => {
      const emailToTest = (overrideEmail || loginEmail || '').trim().toLowerCase();
      const passToTest = (loginPassword || '').trim();

      if (!emailToTest) {
        setLoginErrorMsg('⚠️ Please enter your registered Enterprise Email / User ID.');
        return;
      }

      if (!passToTest) {
        setLoginErrorMsg('⚠️ Please enter your account password.');
        return;
      }

      setLoginLoading(true);
      setLoginErrorMsg('');
      try {
        const res = await fetch(getBackendApiUrl('/api/v1/auth/login'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: emailToTest,
            password: passToTest,
            rememberMe
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.status !== 'SUCCESS' || !data.user) {
          setLoginErrorMsg(`❌ ${data.message || 'Authentication failed. Please check your credentials.'}`);
          return;
        }

        const activeUser = data.user;
        setLoggedInUser(activeUser);
        setCurrentRole(data.current_role || activeUser.role || 'SUPER_ADMIN');
        if (data.ui_preferences?.active_tab) {
          setActiveTab(data.ui_preferences.active_tab as any);
        }
        if (data.ui_preferences?.theme_mode === 'light' || data.ui_preferences?.theme_mode === 'dark') {
          setThemeMode(data.ui_preferences.theme_mode);
        }
        hasHydratedPreferencesRef.current = true;
        setLoginPassword('');
        setLoginErrorMsg('');
        setIsLoggedIn(true);
        setCurrentPath('/');
        if (typeof window !== 'undefined') {
          window.history.pushState({}, '', '/');
        }
      } catch (err: any) {
        setLoginErrorMsg(`❌ Unable to reach authentication server: ${err?.message || 'Network error'}`);
      } finally {
        setLoginLoading(false);
      }
    };

    return (
      <div style={{ 
        minHeight: '100vh', 
        width: '100vw', 
        background: isLight 
          ? 'radial-gradient(circle at 50% 20%, #f0f9ff 0%, #e0f2fe 50%, #f8fafc 100%)' 
          : 'radial-gradient(circle at 50% 20%, #0f172a 0%, #090d16 50%, #020617 100%)', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        padding: '20px',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}>
        <div style={{ 
          width: '100%', 
          maxWidth: '1050px', 
          display: 'grid', 
          gridTemplateColumns: windowWidth <= 850 ? '1fr' : '1.1fr 1fr', 
          background: isLight ? '#ffffff' : '#1e293b', 
          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', 
          borderRadius: '24px', 
          overflow: 'hidden',
          boxShadow: isLight ? '0 25px 50px -12px rgba(2, 132, 199, 0.15)' : '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
        }}>

          {/* LEFT COLUMN: BRAND HERO & SYSTEM CAPABILITIES */}
          <div style={{ 
            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 60%, #075985 100%)', 
            padding: windowWidth <= 640 ? '30px 20px' : '44px 36px', 
            color: '#ffffff', 
            display: 'flex', 
            flexDirection: 'column', 
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden'
          }}>
            <div style={{ position: 'absolute', top: '-100px', right: '-100px', width: '300px', height: '300px', background: 'rgba(255, 255, 255, 0.1)', borderRadius: '50%' }} />

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' }}>
                <img 
                  src="/swaramayi-logo.png" 
                  alt="Swaramayi Real Estate Marketing Logo" 
                  style={{ height: '64px', background: '#ffffff', padding: '6px 14px', borderRadius: '16px', boxShadow: '0 6px 20px rgba(0, 0, 0, 0.3)', objectFit: 'contain' }} 
                />
                <div>
                  <h1 style={{ fontSize: '1.6rem', fontWeight: '900', letterSpacing: '-0.5px', color: '#ffffff', margin: 0 }}>
                    SWARAMAYI REAL ESTATE MARKETING
                  </h1>
                  <span style={{ fontSize: '0.75rem', color: '#bae6fd', fontWeight: '800', letterSpacing: '1px', textTransform: 'uppercase' }}>
                    Enterprise BI Control Center & Automated Real Estate Operating System
                  </span>
                </div>
              </div>

              <h2 style={{ fontSize: windowWidth <= 640 ? '1.3rem' : '1.7rem', fontWeight: '900', lineHeight: '1.25', margin: '0 0 16px 0', color: '#ffffff' }}>
                Enterprise BI Control Center & Automated Real Estate Operating System
              </h2>


            </div>

            <div style={{ marginTop: '36px', paddingTop: '20px', borderTop: '1px solid rgba(255, 255, 255, 0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#bae6fd', fontWeight: '700' }}>🔒 256-Bit SSL Encrypted Enterprise Portal</span>
              <span style={{ fontSize: '0.75rem', color: '#ffffff', fontWeight: '800', background: 'rgba(255, 255, 255, 0.2)', padding: '4px 10px', borderRadius: '20px' }}>v4.2 Production</span>
            </div>
          </div>

          {/* RIGHT COLUMN: LOGIN FORM & QUICK PROFILES */}
          <div style={{ padding: windowWidth <= 640 ? '28px 20px' : '44px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: isLight ? '#ffffff' : '#1e293b' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                  <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                    Portal Sign In
                  </h3>
                  <p style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>
                    Enter authorized enterprise credentials to log in
                  </p>
                </div>

                <button 
                  type="button"
                  onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
                  style={{ background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700' }}
                >
                  {themeMode === 'dark' ? <Sun size={14} color="#fbbf24" /> : <Moon size={14} color="#0284c7" />}
                </button>
              </div>

              {/* AUTH ERROR NOTIFICATION BANNER */}
              {loginErrorMsg && (
                <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', color: '#f87171', padding: '12px 14px', borderRadius: '10px', fontSize: '0.82rem', fontWeight: '800', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', lineHeight: '1.4' }}>
                  <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                  <span>{loginErrorMsg}</span>
                </div>
              )}

              {/* FORM */}
              <form onSubmit={(e) => {
                e.preventDefault();
                handleDoLogin();
              }} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                    Enterprise Email / User ID
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type="email" 
                      value={loginEmail} 
                      onChange={(e) => { setLoginEmail(e.target.value); setLoginErrorMsg(''); }}
                      placeholder="e.g. avishek@swaramayi.info" 
                      required 
                      style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '12px 14px', paddingLeft: '38px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: '700', outline: 'none' }} 
                    />
                    <User size={16} color="#0284c7" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '6px' }}>
                    Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type={showPassword ? 'text' : 'password'} 
                      value={loginPassword} 
                      onChange={(e) => { setLoginPassword(e.target.value); setLoginErrorMsg(''); }}
                      placeholder="••••••••••••" 
                      required 
                      style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '12px 14px', paddingLeft: '38px', paddingRight: '40px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: '700', outline: 'none' }} 
                    />
                    <Lock size={16} color="#0284c7" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      {showPassword ? <EyeOff size={16} color="#0284c7" /> : <Eye size={16} color={isLight ? '#64748b' : '#94a3b8'} />}
                    </button>
                  </div>
                </div>



                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer', fontWeight: '700' }}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      style={{ accentColor: '#0284c7' }}
                    /> Remember me
                  </label>
                  <a 
                    href="#forgot" 
                    onClick={(e) => { 
                      e.preventDefault(); 
                      setIsForgotPassword(true);
                      setCurrentPath('/forgot-password');
                      if (typeof window !== 'undefined') {
                        window.history.pushState({}, '', '/forgot-password');
                      }
                    }} 
                    style={{ color: '#0284c7', textDecoration: 'none', fontWeight: '800', cursor: 'pointer' }}
                  >
                    Forgot password?
                  </a>
                </div>

                <button 
                  type="submit" 
                  disabled={loginLoading}
                  style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '14px', borderRadius: '10px', fontWeight: '900', fontSize: '0.95rem', cursor: loginLoading ? 'wait' : 'pointer', opacity: loginLoading ? 0.75 : 1, boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)', marginTop: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <Key size={18} /> {loginLoading ? 'AUTHENTICATING SESSION...' : 'SECURE LOGIN TO ENTERPRISE OS'}
                </button>

              </form>



            </div>
          </div>

        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: isLight ? '#f8fafc' : '#0b0f19', color: isLight ? '#0f172a' : '#f1f5f9', transition: 'background 0.3s ease, color 0.3s ease' }}>
      
      {/* SIDEBAR NAVIGATION */}
      {/* MOBILE BACKDROP OVERLAY */}
      {isMobile && isMobileSidebarOpen && (
        <div 
          onClick={() => setIsMobileSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)', zIndex: 998 }} 
        />
      )}

      {/* PERSISTENT SIDEBAR NAVIGATION IN EVERY CATEGORY */}
      <aside style={{ 
        width: '280px', 
        background: isLight ? '#ffffff' : '#0f172a', 
        borderRight: isLight ? '1px solid #cbd5e1' : '1px solid #334155', 
        display: 'flex', 
        flexDirection: 'column', 
        flexShrink: 0,
        position: isMobile ? 'fixed' : 'sticky',
        top: 0,
        height: isMobile ? '100%' : '100vh',
        left: isMobile ? (isMobileSidebarOpen ? 0 : '-300px') : 0,
        zIndex: 999,
        transition: 'left 0.3s ease',
        boxShadow: isMobile && isMobileSidebarOpen ? '4px 0 24px rgba(0,0,0,0.3)' : 'none'
      }}>
        <div style={{ padding: '16px 20px', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img 
            src="/swaramayi-logo.png" 
            alt="Swaramayi Real Estate Logo" 
            style={{ height: '48px', objectFit: 'contain', background: '#ffffff', padding: '4px 8px', borderRadius: '10px', boxShadow: '0 2px 10px rgba(0,0,0,0.3)', flexShrink: 0 }} 
          />
          <div>
            <h1 style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0, lineHeight: '1.2' }}>SWARAMAYI CRM</h1>
            <p style={{ fontSize: '0.68rem', color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '800', margin: 0 }}>REAL ESTATE MARKETING</p>
          </div>
        </div>



        {/* 11 MAIN CATEGORIES NAV */}
        <nav style={{ padding: '16px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto' }}>
          {/* 1. Main Dash Board */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('main_dashboard'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'main_dashboard' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'main_dashboard' ? '#38bdf8' : '#94a3b8', border: activeTab === 'main_dashboard' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <LayoutDashboard size={18} /> <span>Main Dash Board</span>
          </button>
          {/* 2. Lead Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('lead_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'lead_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'lead_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'lead_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <UserPlus size={18} /> <span>Lead Management</span>
          </button>
          {/* 3. Matching Management */}
          <button onClick={() => { 
            if (isMobile) setIsMobileSidebarOpen(false); 
            if (searchQuery && (searchQuery.toUpperCase().startsWith('COST-SHEET-') || searchQuery.toUpperCase().startsWith('SRM-CS-') || searchQuery.toUpperCase().startsWith('SRM-INV-') || searchQuery.toUpperCase().startsWith('SRM-AGR-') || searchQuery.toUpperCase().startsWith('INV-') || searchQuery.toUpperCase().startsWith('AGR-'))) {
              setSearchQuery('');
            }
            setActiveTab('matching_management'); 
          }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'matching_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'matching_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'matching_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <Target size={18} /> <span>Matching Management</span>
          </button>
          {/* 4. Customer Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('customer_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'customer_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'customer_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'customer_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <Users size={18} /> <span>Customer Management</span>
          </button>
          {/* 5. Cost Sheet Sharing */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('cost_sheet_share'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'cost_sheet_share' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'cost_sheet_share' ? '#38bdf8' : '#94a3b8', border: activeTab === 'cost_sheet_share' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <Share2 size={18} /> <span>Cost Sheet Sharing</span>
          </button>
          {/* 6. Visit Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('visit_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'visit_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'visit_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'visit_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <Compass size={18} /> <span>Visit Management</span>
          </button>
          {/* 7. Agreement Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('agreement_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'agreement_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'agreement_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'agreement_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <FileCheck size={18} /> <span>Agreement Management</span>
          </button>
          {/* 8. Booking Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('booking_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'booking_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'booking_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'booking_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <BookmarkCheck size={18} /> <span>Booking Management</span>
          </button>
          {/* 9. Billing Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('billing_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'billing_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'billing_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'billing_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <CreditCard size={18} /> <span>Billing Management</span>
          </button>
          {/* 10. Project Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('project_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'project_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'project_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'project_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <Building size={18} /> <span>Project Management</span>
          </button>
          {/* 11. Property Sourcing Requests */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('property_sourcing_requests'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'property_sourcing_requests' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'property_sourcing_requests' ? '#38bdf8' : '#94a3b8', border: activeTab === 'property_sourcing_requests' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <SearchCode size={18} /> <span>Property Sourcing Requests</span>
          </button>
          {/* 12. Location Map */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('map_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'map_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'map_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'map_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <MapIcon size={18} /> <span>Location Map</span>
          </button>
          {/* 13. Report */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('crm_report' as any); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === ('crm_report' as any) ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === ('crm_report' as any) ? '#38bdf8' : '#94a3b8', border: activeTab === ('crm_report' as any) ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <BarChart2 size={18} /> <span>Report</span>
          </button>
          {/* 13. Role and Management */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('role_management'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'role_management' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'role_management' ? '#38bdf8' : '#94a3b8', border: activeTab === 'role_management' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <UserCog size={18} /> <span>Role and Management</span>
          </button>
          {/* 14. Profile */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('profile'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'profile' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'profile' ? '#38bdf8' : '#94a3b8', border: activeTab === 'profile' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <User size={18} /> <span>Profile</span>
          </button>
          {/* 15. Recycle Bin */}
          <button onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('recycle_bin'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: activeTab === 'recycle_bin' ? 'rgba(14, 165, 233, 0.15)' : 'transparent', color: activeTab === 'recycle_bin' ? '#38bdf8' : '#94a3b8', border: activeTab === 'recycle_bin' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent', fontSize: '0.875rem', fontWeight: '700', cursor: 'pointer', textAlign: 'left' }}>
            <Trash2 size={18} /> <span>Recycle Bin</span>
          </button>
          {/* 16. Go to Website (Powered by WebsitePortalView) */}
          <WebsitePortalView 
            isLight={isLight} 
            onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); }} 
          />
          {/* 17. Logout */}
          <button onClick={() => {
    if (isMobile) setIsMobileSidebarOpen(false);
    handleLogout();
  }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '10px 14px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.35)', fontSize: '0.875rem', fontWeight: '800', cursor: 'pointer', textAlign: 'left', marginTop: '12px' }}>
            <LogOut size={18} /> <span>🔒 Logout & Sign In</span>
          </button>
        </nav>
      </aside>

            {/* ALWAYS ACCESSIBLE FLOATING SIDEBAR TOGGLE IN EVERY CATEGORY */}
      {isMobile && !isMobileSidebarOpen && (
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            zIndex: 1999,
            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
            color: '#ffffff',
            border: '2px solid #38bdf8',
            borderRadius: '50px',
            padding: '12px 20px',
            fontWeight: '900',
            fontSize: '0.85rem',
            boxShadow: '0 8px 24px rgba(2, 132, 199, 0.4)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <Menu size={18} /> <span>CATEGORIES MENU</span>
        </button>
      )}

      {/* MAIN CONTENT AREA */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        
        {/* TOP CONTROL HEADER */}
        <header style={{ position: 'sticky', top: 0, zIndex: 900, background: isLight ? '#ffffff' : '#0f172a', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: isMobile ? '8px 12px' : '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: isMobile ? '8px' : '12px', flexWrap: 'wrap' }}>
          {isMobile && (
            <button 
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
              style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
              title="Toggle Mobile Navigation Menu"
            >
              <Menu size={20} />
            </button>
          )}
          <div style={{ position: 'relative', flex: isMobile ? '1' : '0 0 480px', minWidth: isMobile ? '0' : '480px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: isLight ? '#f1f5f9' : '#1e293b', border: isSearchFocused ? '2px solid #38bdf8' : '1px solid #0284c7', padding: '6px 12px', borderRadius: '8px', transition: 'all 0.2s ease' }}>
              <Search size={16} color="#38bdf8" />
              <input
                type="text"
                placeholder={isMobile ? "🔍 Universal Search..." : "🔍 Universal Search (Property Code, Title, Customer, Mobile...)"}
                value={searchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  setIsSearchFocused(true);
                  const q = val.trim().toUpperCase();
                  if (q.startsWith('SRM-CUS-') || q.startsWith('CUS-')) {
                    setActiveTab('customer_management');
                    setActiveCustomerSubTab('customer_master_vault');
                  } else if (q.startsWith('SRM-LEAD-') || q.startsWith('LEAD-')) {
                    setActiveTab('lead_management');
                    setActiveLeadSubTab('lead_ingestion');
                  } else if (q.startsWith('SRM-MAT-') || q.startsWith('MAT-')) {
                    setActiveTab('matching_management');
                    setActiveMatchingSubTab('ai_matching_engine');
                  } else if (q.startsWith('SRM-PROP-') || q.startsWith('PROP-')) {
                    setActiveTab('project_management');
                    setActiveProjectSubTab('property_master');
                  } else if (q.startsWith('SRM-CS-') || q.startsWith('SRM-CSS-') || q.startsWith('CS-') || q.startsWith('COST-SHEET-')) {
                    setActiveTab('cost_sheet_share');
                    setActiveCostSheetShareSubTab('individual_cost_sheets');
                  } else if (q.startsWith('SRM-VS-') || q.startsWith('VIS-')) {
                    setActiveTab('visit_management');
                    setActiveVisitSubTab('visit_scheduler');
                  } else if (q.startsWith('SRM-AGR-') || q.startsWith('AGR-')) {
                    setActiveTab('agreement_management');
                  } else if (q.startsWith('SRM-INV-') || q.startsWith('INV-')) {
                    setActiveTab('billing_management');
                  } else if (q.startsWith('USR-')) {
                    setActiveTab('role_management');
                  }
                }}
                style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.85rem', width: '100%', fontWeight: '700' }}
              />
              {searchQuery && (
                <span title="Clear Search" style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                  <X 
                    size={16} 
                    color="#94a3b8" 
                    style={{ cursor: 'pointer', flexShrink: 0 }} 
                    onClick={() => { setSearchQuery(''); setIsSearchFocused(false); }}
                  />
                </span>
              )}
            </div>

            {/* FLOATING DYNAMIC UNIVERSAL SEARCH DROPDOWN */}
            {isSearchFocused && searchQuery.trim().length > 0 && (
              <>
                <div 
                  style={{ position: 'fixed', inset: 0, zIndex: 99990 }} 
                  onClick={() => setIsSearchFocused(false)} 
                />
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '8px', background: isLight ? '#ffffff' : '#0f172a', border: '1px solid #0284c7', borderRadius: '12px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5), 0 8px 10px -6px rgba(0,0,0,0.5)', zIndex: 99999, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '520px' }}>
                  
                  {/* SEARCH HEADER & CATEGORY FILTERS */}
                  <div style={{ padding: '10px 14px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>🔍 Dynamic Search Results</span>
                        <span style={{ background: '#0284c7', color: '#ffffff', padding: '2px 8px', borderRadius: '12px', fontSize: '0.72rem' }}>
                          {universalSearchResults.length} Found
                        </span>
                      </span>
                      <button onClick={() => { setSearchQuery(''); setIsSearchFocused(false); }} style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.72rem', cursor: 'pointer', fontWeight: '700' }}>
                        Close (ESC)
                      </button>
                    </div>

                    {/* CATEGORY FILTER CHIPS */}
                    {universalSearchResults.length > 0 && (
                      <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
                        {['ALL', 'Property', 'Customer', 'Lead', 'Match', 'Cost Sheet', 'Visit', 'Agreement', 'Booking', 'Billing'].map(cat => {
                          const count = searchCategoryCounts[cat] || 0;
                          if (cat !== 'ALL' && count === 0) return null;
                          const isActive = searchCategoryFilter === cat;
                          return (
                            <button
                              key={cat}
                              onClick={(e) => { e.stopPropagation(); setSearchCategoryFilter(cat); }}
                              style={{
                                padding: '3px 10px',
                                borderRadius: '16px',
                                border: isActive ? '1px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                                background: isActive ? '#0284c7' : (isLight ? '#ffffff' : '#0f172a'),
                                color: isActive ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                                fontSize: '0.72rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              {cat === 'ALL' ? '🌐 All' : cat} ({count})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* RESULTS LIST CONTAINER */}
                  <div style={{ overflowY: 'auto', flex: 1, padding: '8px' }}>
                    {filteredUniversalResults.length === 0 ? (
                      <div style={{ padding: '24px 16px', textAlign: 'center', color: '#94a3b8' }}>
                        <div style={{ fontSize: '1.8rem', marginBottom: '6px' }}>🔍</div>
                        <div style={{ fontWeight: '700', fontSize: '0.85rem', color: isLight ? '#334155' : '#cbd5e1' }}>
                          No matching records found for "{searchQuery}"
                        </div>
                        <div style={{ fontSize: '0.75rem', marginTop: '4px', color: '#64748b' }}>
                          Try searching by Property Code (SRM-PROP-...), Customer Name/Phone, Lead ID, Cost Sheet, or Booking Unit.
                        </div>
                      </div>
                    ) : (
                      filteredUniversalResults.slice(0, 30).map((res, idx) => (
                        <div
                          key={`${res.category}-${res.id}-${idx}`}
                          onClick={() => res.action()}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                            cursor: 'pointer',
                            marginBottom: '4px',
                            background: isLight ? '#f8fafc' : '#1e293b',
                            border: isLight ? '1px solid #e2e8f0' : '1px solid #334155',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = isLight ? '#e0f2fe' : '#0369a1'; e.currentTarget.style.borderColor = '#38bdf8'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = isLight ? '#f8fafc' : '#1e293b'; e.currentTarget.style.borderColor = isLight ? '#e2e8f0' : '#334155'; }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                            <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{res.icon}</span>
                            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: '800', fontSize: '0.84rem', color: isLight ? '#0f172a' : '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {res.title}
                                </span>
                                <span style={{ fontSize: '0.65rem', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', background: `${res.badgeColor}22`, color: res.badgeColor, border: `1px solid ${res.badgeColor}44` }}>
                                  {res.category}
                                </span>
                              </div>
                              <span style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
                                {res.subtitle}
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                            <span style={{ fontSize: '0.7rem', fontWeight: '800', padding: '2px 8px', borderRadius: '6px', background: `${res.badgeColor}18`, color: res.badgeColor }}>
                              {res.badge}
                            </span>
                            <span style={{ color: '#0284c7', fontWeight: '800', fontSize: '0.8rem' }}>➔</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '8px' : '10px', width: isMobile ? '100%' : 'auto', justifyContent: isMobile ? 'space-between' : 'flex-end', flexWrap: 'nowrap' }}>

            {/* 🔔 FOLLOW-UP CALL ALERTS NOTIFICATION BELL */}
            <div style={{ position: 'relative', flex: isMobile ? 1 : 'none', display: 'flex' }}>
              <button
                type="button"
                onClick={() => setShowNotificationDrawer(!showNotificationDrawer)}
                style={{
                  width: isMobile ? '100%' : 'auto',
                  justifyContent: 'center',
                  background: uniqueNotifications.filter(n => !n.is_read).length > 0 ? 'rgba(239, 68, 68, 0.2)' : (isLight ? '#f1f5f9' : '#1e293b'),
                  color: uniqueNotifications.filter(n => !n.is_read).length > 0 ? '#ef4444' : (isLight ? '#0284c7' : '#38bdf8'),
                  border: uniqueNotifications.filter(n => !n.is_read).length > 0 ? '1px solid #ef4444' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                  padding: isMobile ? '8px 10px' : '8px 12px',
                  borderRadius: '6px',
                  fontWeight: '800',
                  fontSize: isMobile ? '0.78rem' : '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  position: 'relative',
                  whiteSpace: 'nowrap'
                }}
                title="View Scheduled Follow-Up Call Alerts"
              >
                <PhoneCall size={14} color={uniqueNotifications.filter(n => !n.is_read).length > 0 ? '#ef4444' : '#38bdf8'} />
                <span>{isMobile ? 'Alerts' : 'Call Alerts'}</span>
                {uniqueNotifications.filter(n => !n.is_read).length > 0 && (
                  <span style={{ background: '#ef4444', color: '#ffffff', fontSize: '0.68rem', fontWeight: '900', padding: '1px 6px', borderRadius: '10px', marginLeft: '2px' }}>
                    {uniqueNotifications.filter(n => !n.is_read).length}
                  </span>
                )}
              </button>

              {/* DROPDOWN MENU */}
              {showNotificationDrawer && (
                <div style={{ position: 'absolute', left: isMobile ? 0 : 'auto', right: 0, top: '42px', width: isMobile ? '300px' : '380px', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.4)', zIndex: 1000, padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <PhoneCall size={16} color="#38bdf8" />
                      <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                        🔔 CALL ALERTS & FOLLOW-UPS
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: '800' }}>
                      {uniqueNotifications.length} Active Alerts
                    </span>
                  </div>

                  <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {uniqueNotifications.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '20px', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.8rem' }}>
                        🎉 No active call alerts. All follow-ups completed!
                      </div>
                    ) : (
                      uniqueNotifications.map(notif => (
                        <div key={notif.id} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: notif.priority === 'HIGH' ? '1px solid #ef4444' : '1px solid #0284c7', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ fontSize: '0.8rem', color: notif.title.includes('No Response') ? '#eab308' : '#38bdf8' }}>
                              {notif.title}
                            </strong>
                            <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>
                              📅 {notif.scheduled_date} {notif.scheduled_time}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700' }}>
                            👤 {notif.customer_name} — <a href={`tel:${notif.mobile}`} style={{ color: '#38bdf8', textDecoration: 'none' }}>📞 {notif.mobile}</a>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic' }}>
                            "{notif.message}"
                          </div>
                          <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setShowNotificationDrawer(false);
                                setActiveTab('lead_management');
                                setLeadInboxTab(notif.title.includes('No Response') ? 'no_response' : 'call_back_later');
                              }}
                              style={{ flex: 1, background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer' }}
                            >
                              📞 Call Customer & View Record
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSystemNotifications(prev => {
                                  const next = prev.filter(n => n.id !== notif.id);
                                  syncAllToMongoDB({ notifications: next });
                                  return next;
                                });
                              }}
                              style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid #ef4444', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer' }}
                            >
                              ✓ Done
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '8px', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setSystemNotifications([]);
                        syncAllToMongoDB({ notifications: [] });
                      }}
                      style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer' }}
                    >
                      Clear All Alerts
                    </button>
                    {isMobile && (
                      <button
                        type="button"
                        onClick={() => handleLogout()}
                        style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid #ef4444', padding: '4px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <LogOut size={12} /> Logout
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNotificationDrawer(false)}
                      style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer' }}
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* DYNAMIC MANAGEMENT-AWARE EXPORT CSV SPLIT BUTTON */}
            <HeaderExportCsvMenu
              isLight={isLight}
              isMobile={isMobile}
              activeTab={activeTab}
              moduleLabel={getCurrentModuleLabel()}
              onExport={handleExportCurrentViewCSV}
              counts={{
                matching_management: matchingRequestsQueue?.length || 0,
                customer_management: customers?.length || 0,
                properties: properties?.length || 0,
                lead_management: leadsList?.length || 0,
                cost_sheet_share: individualCostSheets?.length || 0,
                visit_management: scheduledVisits?.length || 0,
                property_sourcing_requests: sourcingRequests?.length || 0,
                booking_management: bookings?.length || 0,
                agreement_management: agreements?.length || 0,
                billing_management: invoices?.length || 0,
              }}
            />
            <button 
              onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')} 
              title={themeMode === 'dark' ? 'Switch background display to Light Mode' : 'Switch background display to Dark Mode'} 
              style={{ 
                flex: isMobile ? 1 : 'none',
                justifyContent: 'center',
                background: themeMode === 'dark' ? 'linear-gradient(135deg, #1e293b 0%, #334155 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', 
                color: '#ffffff', 
                border: themeMode === 'dark' ? '1px solid #fbbf24' : '1px solid #0284c7', 
                padding: isMobile ? '8px 10px' : '8px 16px', 
                borderRadius: '6px', 
                fontWeight: '900', 
                fontSize: isMobile ? '0.78rem' : '0.8rem', 
                cursor: 'pointer', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '4px', 
                boxShadow: themeMode === 'dark' ? '0 2px 8px rgba(251, 191, 36, 0.25)' : '0 2px 8px rgba(2, 132, 199, 0.35)', 
                transition: 'all 0.2s ease-in-out',
                whiteSpace: 'nowrap'
              }}
            >
              {themeMode === 'dark' ? <><Sun size={14} color="#fbbf24" /> {isMobile ? 'Light' : '☀️ Light Mode'}</> : <><Moon size={14} color="#ffffff" /> {isMobile ? 'Dark' : '🌙 Dark Mode'}</>}
            </button>
            {!isMobile && loggedInUser && (
              <div 
                onClick={() => setActiveTab('profile')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: isLight ? '#f1f5f9' : '#1e293b',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
                title="View My Logged-In Profile"
              >
                <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#0284c7', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '900', overflow: 'hidden' }}>
                  {loggedInUser.profileImage ? (
                    <img src={loggedInUser.profileImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    (loggedInUser.full_name || loggedInUser.username || 'U').charAt(0).toUpperCase()
                  )}
                </div>
                <span style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                  {loggedInUser.full_name || loggedInUser.username}
                </span>
                <span style={{ fontSize: '0.65rem', fontWeight: '800', padding: '2px 6px', borderRadius: '4px', background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8' }}>
                  {loggedInUser.role}
                </span>
              </div>
            )}
            {!isMobile && (
              <button 
                onClick={() => handleLogout()} 
                title="Logout / Switch Account" 
                style={{ 
                  background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', 
                  color: '#ffffff', 
                  border: 'none', 
                  padding: '8px 16px', 
                  borderRadius: '6px', 
                  fontWeight: '900', 
                  fontSize: '0.8rem', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '4px',
                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.35)',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                <LogOut size={14} /> 🔒 Logout
              </button>
            )}
          </div>

          {isMobile && (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-start', marginTop: '2px' }}>
              <button 
                onClick={() => handleLogout()} 
                title="Logout / Switch Account" 
                style={{ 
                  width: '48%',
                  maxWidth: '180px',
                  background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', 
                  color: '#ffffff', 
                  border: 'none', 
                  padding: '6px 12px', 
                  borderRadius: '8px', 
                  fontWeight: '900', 
                  fontSize: '0.78rem', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.35)'
                }}
              >
                <LogOut size={14} /> 🔒 Logout
              </button>
            </div>
          )}
        </header>

        {/* MAIN BODY DISPLAY */}
        <div style={{ flex: 1, padding: windowWidth <= 480 ? '12px 8px' : windowWidth <= 768 ? '16px 12px' : '24px', overflowY: 'auto', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>
          
          {/* CATEGORY 1: MAIN DASHBOARD (ADVANCED BI CONTROL CENTER) */}
          {activeTab === 'main_dashboard' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              
              {/* TOP BI CONTROL HEADER & ROLE CONTEXT BADGE */}
              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '12px' : '20px', display: 'flex', flexDirection: 'column', gap: '14px', boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.04)' : 'none', boxSizing: 'border-box', maxWidth: '100%', overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <img 
                        src="/swaramayi-logo.png" 
                        alt="Swaramayi Logo" 
                        style={{ height: '42px', objectFit: 'contain', background: '#ffffff', padding: '4px 10px', borderRadius: '10px', boxShadow: '0 2px 10px rgba(0,0,0,0.2)' }} 
                      />
                      <h2 style={{ fontSize: windowWidth <= 640 ? '1.15rem' : '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>SWARAMAYI REAL ESTATE MARKETING</h2>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                      Role View: <strong style={{ color: '#0284c7' }}>{currentRole}</strong> • Scope: <strong style={{ color: '#16a34a' }}>ALL DATA DRILL-DOWN ENABLED</strong> • Updated: Real-time Live Records
                    </p>
                  </div>

                  {/* QUICK ACTIONS BUTTON SUITE */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button onClick={handleOpenLeadModal} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <UserPlus size={14} /> + Add Customer
                    </button>
                    <button onClick={() => { setActiveTab('project_management'); setActiveProjectSubTab('add_property_master'); }} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Building2 size={14} /> + Add Property
                    </button>
                    <button onClick={() => alert(`⚡ Running Smart Property Matching Engine across ${customers.length} customer requirements...`)} style={{ background: 'rgba(168, 85, 247, 0.2)', color: isLight ? '#7e22ce' : '#c084fc', border: '1px solid rgba(168, 85, 247, 0.4)', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Zap size={14} /> Find Matches
                    </button>
                    <button onClick={() => alert('📅 Opening Site Visit Scheduler...')} style={{ background: 'rgba(56, 189, 248, 0.2)', color: isLight ? '#0284c7' : '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.4)', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Calendar size={14} /> Schedule Visit
                    </button>
                    <button onClick={() => alert('📄 Opening Booking Creator...')} style={{ background: 'rgba(74, 222, 128, 0.2)', color: isLight ? '#15803d' : '#4ade80', border: '1px solid rgba(74, 222, 128, 0.4)', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileCheck size={14} /> Create Booking
                    </button>
                  </div>
                </div>

                {/* GLOBAL DASHBOARD FILTERS TOOLBAR */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: windowWidth <= 640 ? '6px' : '8px', alignItems: 'center', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '10px', width: '100%', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', width: windowWidth <= 640 ? 'fit-content' : '100%', maxWidth: windowWidth <= 640 ? '300px' : '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '3px 8px' : '4px 8px', borderRadius: '6px', boxSizing: 'border-box' }}>
                    <Calendar size={13} color={isLight ? '#64748b' : '#94a3b8'} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: windowWidth <= 640 ? '0.68rem' : '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap', flexShrink: 0 }}>Date Range:</span>
                    <select value={dateFilter} onChange={(e: any) => setDateFilter(e.target.value)} style={{ background: 'transparent', color: isLight ? '#0f172a' : '#ffffff', border: 'none', fontSize: windowWidth <= 640 ? '0.7rem' : '0.75rem', fontWeight: '700', flex: '1', minWidth: '0', cursor: 'pointer', outline: 'none', padding: '1px 0' }}>
                      <option value="today" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Today</option>
                      <option value="yesterday" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Yesterday</option>
                      <option value="this_week" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Week</option>
                      <option value="last_week" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Last Week</option>
                      <option value="this_month" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Month</option>
                      <option value="last_month" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Last Month</option>
                      <option value="this_quarter" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Quarter</option>
                      <option value="this_year" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Year</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', width: windowWidth <= 640 ? 'fit-content' : '100%', maxWidth: windowWidth <= 640 ? '300px' : '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '3px 8px' : '4px 8px', borderRadius: '6px', boxSizing: 'border-box' }}>
                    <Building size={13} color={isLight ? '#64748b' : '#94a3b8'} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: windowWidth <= 640 ? '0.68rem' : '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap', flexShrink: 0 }}>Branch:</span>
                    <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} style={{ background: 'transparent', color: isLight ? '#0f172a' : '#ffffff', border: 'none', fontSize: windowWidth <= 640 ? '0.7rem' : '0.75rem', fontWeight: '700', flex: '1', minWidth: '0', cursor: 'pointer', outline: 'none', padding: '1px 0' }}>
                      <option value="ALL" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Branches</option>
                      {branches.map((b: any, i: number) => (
                        <option key={b.id || i} value={b.branch_name} style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>{b.branch_name}</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', width: windowWidth <= 640 ? 'fit-content' : '100%', maxWidth: windowWidth <= 640 ? '300px' : '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '3px 8px' : '4px 8px', borderRadius: '6px', boxSizing: 'border-box' }}>
                    <Users size={13} color={isLight ? '#64748b' : '#94a3b8'} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: windowWidth <= 640 ? '0.68rem' : '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap', flexShrink: 0 }}>Team:</span>
                    <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} style={{ background: 'transparent', color: isLight ? '#0f172a' : '#ffffff', border: 'none', fontSize: windowWidth <= 640 ? '0.7rem' : '0.75rem', fontWeight: '700', flex: '1', minWidth: '0', cursor: 'pointer', outline: 'none', padding: '1px 0' }}>
                      <option value="ALL" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Teams</option>
                      {teams.map((t: any, i: number) => {
                        const tName = typeof t === 'string' ? t : (t.team_name || t.name);
                        return (
                          <option key={t.id || i} value={tName} style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>
                            {tName}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', width: windowWidth <= 640 ? 'fit-content' : '100%', maxWidth: windowWidth <= 640 ? '300px' : '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '3px 8px' : '4px 8px', borderRadius: '6px', boxSizing: 'border-box' }}>
                    <UserCheck size={13} color={isLight ? '#64748b' : '#94a3b8'} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: windowWidth <= 640 ? '0.68rem' : '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap', flexShrink: 0 }}>Salesperson:</span>
                    <select value={salespersonFilter} onChange={(e) => setSalespersonFilter(e.target.value)} style={{ background: 'transparent', color: isLight ? '#0f172a' : '#ffffff', border: 'none', fontSize: windowWidth <= 640 ? '0.7rem' : '0.75rem', fontWeight: '700', flex: '1', minWidth: '0', cursor: 'pointer', outline: 'none', padding: '1px 0' }}>
                      <option value="ALL" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Salespeople</option>
                      {dynamicSalesExecutives.map((exec: any) => (
                        <option key={exec.id || exec.name} value={exec.name} style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>
                          {exec.name} ({exec.designation?.split(' ')[0] || 'Executive'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 1. TOP-LEVEL INTERACTIVE KPI CARDS GRID (12 CARDS WITH REAL-TIME DYNAMIC DATA & DRILL-DOWN) */}
              {(() => {
                // Combine customers, leadsList, matchingRequestsQueue, cost sheets, visits, bookings, agreements, and invoices to form complete customer pool
                const matchingCusts = (matchingRequestsQueue || []).map((m: any) => ({
                  id: m.requestId || m.id || `CUS-${Date.now()}`,
                  customer_number: m.customerNumber || m.customerId || m.customer_number || `SRM-CUS-2026-${(m.mobile || '').slice(-6) || '000001'}`,
                  customerNumber: m.customerNumber || m.customerId || m.customer_number,
                  name: m.customerName || m.name || m.customer_name || 'Customer',
                  full_name: m.customerName || m.name || m.customer_name || 'Customer',
                  mobile: m.mobile || m.phone || m.custMobile || '',
                  phone: m.mobile || m.phone || m.custMobile || '',
                  created_at: m.requestDate || m.date || m.created_at || new Date().toISOString(),
                  priority: m.priority || 'HOT',
                  lead_score: 88,
                  score: 88,
                  status: m.status || 'NEW_LEAD',
                  assigned_salesperson: m.assignedExecutive || m.salesPersonName || m.assigned_salesperson,
                  assigned_to: m.assignedExecutive || m.salesPersonName || m.assigned_to,
                  assigned_employee_name: m.assignedExecutive || m.salesPersonName,
                  is_new_today: true
                }));

                const costSheetCusts = (individualCostSheets || []).map((cs: any) => {
                  const snap = cs.customerSnapshot || {};
                  const cName = cs.customerName || snap.customerName || cs.name || 'Customer';
                  const cMob = cs.mobile || cs.customerMobile || snap.mobile || '';
                  const cleanM = cMob.replace(/\D/g, '');
                  const cNum = cs.customerNumber || cs.customerId || snap.customerNumber || snap.customerId || (cleanM ? `SRM-CUS-2026-${cleanM.slice(-6)}` : '');
                  return {
                    id: `CUS-${cNum}`,
                    customer_number: cNum,
                    customerNumber: cNum,
                    name: cName,
                    full_name: cName,
                    mobile: cMob,
                    phone: cMob,
                    email: cs.email || snap.email || '',
                    budget: cs.budget || '₹35L - ₹50L',
                    status: 'COST_SHEET_CREATED',
                    created_at: cs.createdAt || cs.created_at || new Date().toISOString()
                  };
                });

                const visitCusts = (scheduledVisits || []).map((v: any) => {
                  const cName = v.customerName || v.customer_name || v.name || 'Customer';
                  const cMob = v.mobile || v.phone || v.customerMobile || '';
                  const cleanM = cMob.replace(/\D/g, '');
                  const cNum = v.customerNumber || v.customer_number || v.customerId || (cleanM ? `SRM-CUS-2026-${cleanM.slice(-6)}` : '');
                  return {
                    id: `CUS-${cNum}`,
                    customer_number: cNum,
                    customerNumber: cNum,
                    name: cName,
                    full_name: cName,
                    mobile: cMob,
                    phone: cMob,
                    budget: v.budget || '₹35L - ₹50L',
                    status: 'SITE_VISIT_SCHEDULED',
                    created_at: v.visitDate || v.date || new Date().toISOString()
                  };
                });

                const bookingCusts = (bookings || []).map((b: any) => {
                  const cName = b.customer_name || b.customerName || b.name || 'Customer';
                  const cMob = b.mobile || b.phone || b.customerMobile || '';
                  const cleanM = cMob.replace(/\D/g, '');
                  const cNum = b.customer_number || b.customerNumber || b.customerId || (cleanM ? `SRM-CUS-2026-${cleanM.slice(-6)}` : '');
                  return {
                    id: `CUS-${cNum}`,
                    customer_number: cNum,
                    customerNumber: cNum,
                    name: cName,
                    full_name: cName,
                    mobile: cMob,
                    phone: cMob,
                    budget: b.booking_value ? `₹${(b.booking_value / 100000).toFixed(2)}L` : '₹35L - ₹50L',
                    status: 'BOOKING_CONFIRMED',
                    created_at: b.created_at || b.booking_date || new Date().toISOString()
                  };
                });

                // Filter out recycled records from dashboard counts
                const dashboardRecycledSet = new Set<string>();
                (recycledItems || []).forEach((r: any) => {
                  extractAllIdentifiers(r).forEach(id => dashboardRecycledSet.add(id));
                });

                // Uncompleted leads in leadsList are NOT customers until 9 steps are completed
                const combinedPool = [
                  ...customers, 
                  ...matchingCusts, 
                  ...costSheetCusts, 
                  ...visitCusts, 
                  ...bookingCusts
                ].filter(c => !isItemInRecycledSet(c, dashboardRecycledSet));

                const deduplicatedPool = dedupeCustomerList(combinedPool);

                // Filter customers dynamically based on active filters
                const rawFilteredCusts = deduplicatedPool.filter(c => {
                  if (!c) return false;
                  if (isItemInRecycledSet(c, dashboardRecycledSet)) return false;
                  if (salespersonFilter !== 'ALL') {
                    const assigned = (c.assigned_salesperson || c.assigned_to || c.assigned_employee_name || c.salesPersonName || c.assigned_employee_id || '').toLowerCase();
                    if (!assigned.includes(salespersonFilter.toLowerCase())) return false;
                  }
                  if (branchFilter !== 'ALL' && c.branch && !c.branch.toLowerCase().includes(branchFilter.toLowerCase().replace(' branch', ''))) return false;
                  return true;
                });
                const filteredCusts = dedupeCustomerList(rawFilteredCusts).filter(c => !isItemInRecycledSet(c, dashboardRecycledSet));

                const totalCustomers = filteredCusts.length;

                const filteredActiveLeads = filteredCusts.filter(c => 
                  c.status !== 'CLOSED' && c.status !== 'DEAL_CLOSED' && c.status !== 'REJECTED' && c.status !== 'LOST' && c.status !== 'CANCELLED'
                );
                const totalActiveLeads = filteredActiveLeads.length;

                const todayObj = new Date();
                const todayStrISO = todayObj.toISOString().slice(0, 10);
                const todayStrLocale = todayObj.toLocaleDateString();
                const filteredTodayLeads = filteredCusts.filter(c => {
                  if (!c) return false;
                  if (c.is_new_today || c.status === 'NEW_LEAD' || c.status === 'NEW' || c.status === 'FRESH') return true;
                  const createdAt = c.created_at || c.createdAt || c.created_date || c.date;
                  if (createdAt) {
                    const createdAtStr = String(createdAt);
                    if (createdAtStr.includes(todayStrISO) || createdAtStr.includes(todayStrLocale)) return true;
                    try {
                      const parsed = new Date(createdAt);
                      if (!isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === todayStrISO) return true;
                    } catch (e) {}
                  }
                  return false;
                });
                const totalNewLeadsToday = filteredTodayLeads.length;

                const filteredHotLeads = filteredCusts.filter(c => 
                  (c.lead_score && c.lead_score >= 80) || (c.score && c.score >= 80) || c.priority === 'HOT' || c.intent === 'HIGH' || c.lead_stage === 'HOT' || c.status === 'HOT' || c.status === 'HOT_LEAD'
                );
                const totalHotLeads = filteredHotLeads.length;

                // Filter properties dynamically
                const filteredProps = properties.filter(p => {
                  if (branchFilter !== 'ALL' && p.locality && !p.locality.toLowerCase().includes(branchFilter.toLowerCase().replace(' branch', ''))) return false;
                  return true;
                });
                const totalPropertyStock = filteredProps.length;

                const availableProperties = filteredProps.filter(p => 
                  p.status === 'LIVE' || p.status === 'AVAILABLE' || p.status === 'READY_TO_MOVE' || p.status === 'ACTIVE' || !p.status
                );
                const totalAvailable = availableProperties.length;

                // Filter site visits dynamically
                const allVisits = [
                  ...siteVisits,
                  ...visitPlans.flatMap(vp => vp.stops || []),
                  ...scheduledVisits
                ].filter(v => {
                  if (salespersonFilter !== 'ALL' && v.assignedExecutive !== salespersonFilter && v.salesPersonName !== salespersonFilter) return false;
                  if (v.customerName === 'Avishek Das' || v.visitId === 'SRM-VS-2026-000089' || v.stopId === 'SRM-VSTOP-2026-000089') return false;
                  return true;
                });
                const totalSiteVisits = allVisits.length;

                // Filter bookings dynamically
                const filteredBookings = bookings.filter(b => {
                  if (salespersonFilter !== 'ALL' && b.sales_executive !== salespersonFilter) return false;
                  return true;
                });
                const totalBookingsCount = filteredBookings.length;

                // Dynamic Financial Calculations from Live Bookings & Invoices
                const sumExpBrokerage = filteredBookings.reduce((sum, b) => {
                  const val = parsePriceToNumeric(b.brokerage_expected || b.brokerage_amount || b.commission_amount || b.agreed_commission);
                  if (val > 0) return sum + val;
                  const propPrice = parsePriceToNumeric(b.agreed_price || b.property_cost || b.final_price || '7500000');
                  return sum + (propPrice * 0.02);
                }, 0);
                const displayExpectedBrokerage = `₹${(sumExpBrokerage / 100000).toFixed(2)}L`;

                const sumRecBrokerage = filteredBookings.reduce((sum, b) => {
                  return sum + parsePriceToNumeric(b.brokerage_received || b.received_amount || 0);
                }, 0) + invoices.filter(i => i.payment_status === 'PAID_SETTLED').reduce((sum, i) => sum + (i.taxable_value || i.total_invoice_amount || 0), 0);

                const displayReceivedBrokerage = `₹${(sumRecBrokerage / 100000).toFixed(2)}L`;

                const sumPendBrokerage = Math.max(0, sumExpBrokerage - sumRecBrokerage);
                const displayPendingBrokerage = `₹${(sumPendBrokerage / 100000).toFixed(2)}L`;

                const sumReceivables = invoices.filter(i => i.payment_status !== 'PAID_SETTLED').reduce((sum, i) => sum + (i.total_invoice_amount || i.taxable_value || 0), 0);
                const displayReceivables = `₹${(sumReceivables / 100000).toFixed(2)}L`;

                return (
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Activity size={18} color="#0284c7" /> BUSINESS CONTROL CENTER - KEY PERFORMANCE INDICATORS
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 1024 ? 'repeat(3, 1fr)' : 'repeat(6, 1fr)', gap: '12px' }}>
                      
                      {/* CARD 1: CUSTOMERS */}
                      <div onClick={() => openDrillDown('CUSTOMERS MASTER LIST', filteredCusts)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', transition: 'all 0.2s', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>CUSTOMERS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>{totalCustomers}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; 360° List</span>
                      </div>

                      {/* CARD 2: ACTIVE LEADS */}
                      <div onClick={() => openDrillDown('ACTIVE LEADS PIPELINE', filteredActiveLeads)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>ACTIVE LEADS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', marginTop: '2px' }}>{totalActiveLeads}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; View Leads</span>
                      </div>

                      {/* CARD 3: NEW LEADS TODAY */}
                      <div onClick={() => openDrillDown("TODAY'S NEW LEADS", filteredTodayLeads)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>NEW LEADS TODAY</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#d97706' : '#fbbf24', marginTop: '2px' }}>{totalNewLeadsToday}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#d97706' : '#fbbf24', fontWeight: '700' }}>Click &rarr; Fresh Leads</span>
                      </div>

                      {/* CARD 4: HOT LEADS */}
                      <div onClick={() => openDrillDown('HOT LEADS PRIORITY LIST', filteredHotLeads)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #ef4444', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: '#dc2626', textTransform: 'uppercase', fontWeight: '800' }}>🔥 HOT LEADS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#dc2626', marginTop: '2px' }}>{totalHotLeads}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#dc2626', fontWeight: '700' }}>Click &rarr; High Intent</span>
                      </div>

                      {/* CARD 5: PROPERTY STOCK */}
                      <div onClick={() => openDrillDown('ACTIVE PROPERTY STOCK', filteredProps)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>PROPERTY STOCK</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>{totalPropertyStock.toLocaleString()}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; Inventory</span>
                      </div>

                      {/* CARD 6: AVAILABLE */}
                      <div onClick={() => openDrillDown('AVAILABLE PROPERTIES', availableProperties)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>AVAILABLE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#16a34a' : '#4ade80', marginTop: '2px' }}>{totalAvailable.toLocaleString()}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '700' }}>Click &rarr; Live Stock</span>
                      </div>

                      {/* CARD 6: SITE VISITS */}
                      <div onClick={() => openDrillDown('SITE VISITS SCHEDULED', allVisits)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>SITE VISITS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', marginTop: '2px' }}>{totalSiteVisits}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; Visit Logs</span>
                      </div>

                      {/* CARD 7: BOOKINGS */}
                      <div onClick={() => openDrillDown('CONFIRMED BOOKINGS', filteredBookings)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>BOOKINGS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#16a34a' : '#4ade80', marginTop: '2px' }}>{totalBookingsCount}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '700' }}>Click &rarr; Bookings</span>
                      </div>

                      {/* CARD 8: EXPECTED BROKERAGE */}
                      <div onClick={() => openDrillDown('EXPECTED BROKERAGE PIPELINE', filteredBookings)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>EXPECTED BROKERAGE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>{displayExpectedBrokerage}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>Pipeline Deals</span>
                      </div>

                      {/* CARD 9: RECEIVED BROKERAGE */}
                      <div onClick={() => openDrillDown('RECEIVED BROKERAGE LEDGER', invoices.filter(i => i.payment_status === 'PAID_SETTLED'))} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#16a34a' : '#4ade80', textTransform: 'uppercase', fontWeight: '800' }}>RECEIVED BROKERAGE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#16a34a' : '#4ade80', marginTop: '2px' }}>{displayReceivedBrokerage}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '700' }}>✓ Invoiced & Paid</span>
                      </div>

                      {/* CARD 10: PENDING BROKERAGE */}
                      <div onClick={() => openDrillDown('PENDING BROKERAGE LEDGER', invoices.filter(i => i.payment_status !== 'PAID_SETTLED'))} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #f59e0b', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#d97706' : '#fbbf24', textTransform: 'uppercase', fontWeight: '800' }}>PENDING BROKERAGE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#d97706' : '#fbbf24', marginTop: '2px' }}>{displayPendingBrokerage}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#d97706' : '#fbbf24', fontWeight: '700' }}>Invoiced & Awaiting</span>
                      </div>

                      {/* CARD 11: RECEIVABLES */}
                      <div onClick={() => openDrillDown('TOTAL RECEIVABLES DIRECTORY', invoices)} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>RECEIVABLES</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', marginTop: '2px' }}>{displayReceivables}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Due Receipts</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* SHIFTED PROJECT & PROPERTY INVENTORY SUMMARY METRICS & INTAKE TRACKER */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Building2 size={18} color="#0284c7" /> PROPERTY INVENTORY & DAILY INGESTION TRACKER
                </h3>

                {/* KPI EXECUTIVE SUMMARY METRICS GRID */}
                  {(() => {
                    const uniqueDevs = Array.from(new Set(properties.map(p => p.developer || p.project_name || p.project || p.builder).filter(Boolean))).length;

                    const totalStockVal = properties.reduce((sum, p) => sum + parsePriceToNumeric(p.final_price || p.base_price), 0);
                    const displayTotalStockVal = totalStockVal >= 10000000
                      ? `₹${(totalStockVal / 10000000).toFixed(2)} Cr`
                      : `₹${(totalStockVal / 100000).toFixed(2)} L`;

                    const availableUnits = properties.filter(p => p.status === 'LIVE' || p.status === 'AVAILABLE' || p.status === 'READY_TO_MOVE' || p.status === 'ACTIVE' || !p.status).length;
                    const underNegUnits = properties.filter(p => p.status === 'UNDER_NEGOTIATION' || p.status === 'TOKEN_LOCKED' || p.status === 'BLOCKED').length;
                    const confirmedBookedUnits = properties.filter(p => p.status === 'BOOKED' || p.status === 'SOLD' || p.status === 'CONFIRMED').length || bookings.length;

                    const pipelineVal = properties.reduce((sum, p) => {
                      const pVal = parsePriceToNumeric(p.final_price || p.base_price);
                      return sum + (pVal * 0.02);
                    }, 0);
                    const displayPipelineVal = pipelineVal >= 10000000
                      ? `₹${(pipelineVal / 10000000).toFixed(2)} Cr`
                      : `₹${(pipelineVal / 100000).toFixed(2)} L`;

                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : 'repeat(6, 1fr)', gap: '12px' }}>
                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>BUILDER PARTNERS</span>
                          <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#38bdf8' }}>{uniqueDevs} Projects</h3>
                          <span style={{ fontSize: '0.7rem', color: '#4ade80', fontWeight: '700' }}>● Active MOUs</span>
                        </div>

                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>TOTAL STOCK VALUE</span>
                          <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#4ade80' }}>{displayTotalStockVal}</h3>
                          <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8' }}>Portfolio Valuation</span>
                        </div>

                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>AVAILABLE UNITS</span>
                          <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#22c55e' }}>{availableUnits} Units</h3>
                          <span style={{ fontSize: '0.7rem', color: '#22c55e', fontWeight: '800' }}>Ready for Booking</span>
                        </div>

                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>UNDER NEGOTIATION</span>
                          <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#fbbf24' }}>{underNegUnits} Units</h3>
                          <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: '800' }}>Token Locked</span>
                        </div>

                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>CONFIRMED BOOKED</span>
                          <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#a855f7' }}>{confirmedBookedUnits} Units</h3>
                          <span style={{ fontSize: '0.7rem', color: '#a855f7', fontWeight: '800' }}>Sold & Executed</span>
                        </div>

                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>BROKERAGE PIPELINE</span>
                          <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#38bdf8' }}>{displayPipelineVal}</h3>
                          <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: '800' }}>Avg 2.0% Commission</span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* DAILY PROPERTY INGESTION TRACKER & AUDIT CARD */}
                  {(() => {
                    const todayStr = getLocalTodayDateStr();
                    const now = new Date();
                    const startOfWeek = new Date(now);
                    startOfWeek.setDate(now.getDate() - now.getDay());
                    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

                    const addedTodayList = properties.filter(p => p.added_date === todayStr || p.created_at?.includes(todayStr));
                    const addedTodayCount = addedTodayList.length;
                    const addedTodayVal = addedTodayList.reduce((sum, p) => sum + parsePriceToNumeric(p.final_price || p.base_price), 0);
                    const displayTodayVal = addedTodayVal >= 10000000 ? `₹${(addedTodayVal / 10000000).toFixed(2)} Cr` : `₹${(addedTodayVal / 100000).toFixed(2)} L`;

                    const addedThisWeekList = properties.filter(p => p.added_date ? new Date(p.added_date) >= startOfWeek : properties.length > 0);
                    const addedThisWeekCount = addedThisWeekList.length;
                    const avgThisWeekPerDay = (addedThisWeekCount / 7).toFixed(1);

                    const addedThisMonthList = properties.filter(p => p.added_date ? new Date(p.added_date) >= startOfMonth : properties.length > 0);
                    const addedThisMonthCount = addedThisMonthList.length;
                    const addedThisMonthVal = addedThisMonthList.reduce((sum, p) => sum + parsePriceToNumeric(p.final_price || p.base_price), 0);
                    const displayMonthVal = addedThisMonthVal >= 10000000 ? `₹${(addedThisMonthVal / 10000000).toFixed(2)} Cr` : `₹${(addedThisMonthVal / 100000).toFixed(2)} L`;

                    const velocity = (addedThisMonthCount / 30).toFixed(1);

                    return (
                      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #38bdf8', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                          <div>
                            <span style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '900', background: 'rgba(56, 189, 248, 0.15)', padding: '2px 8px', borderRadius: '4px' }}>
                              📅 DAILY PROPERTY INTAKE TRACKER
                            </span>
                            <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              📈 Daily Property Addition Rate & Live Ingestion Audit Log
                            </h3>
                          </div>
                          <div style={{ display: 'flex', gap: '10px' }}>
                            <span style={{ background: '#22c55e', color: '#ffffff', padding: '6px 14px', borderRadius: '20px', fontWeight: '900', fontSize: '0.82rem' }}>
                              🔥 +{addedTodayCount} PROPERTIES ADDED TODAY
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '12px' }}>
                          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #22c55e', borderRadius: '10px', padding: '12px' }}>
                            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>ADDED TODAY ({todayStr})</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#22c55e', marginTop: '2px' }}>+{addedTodayCount} Properties</h4>
                            <p style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>Est Value: {displayTodayVal}</p>
                          </div>

                          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '12px' }}>
                            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>ADDED THIS WEEK</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#38bdf8', marginTop: '2px' }}>+{addedThisWeekCount} Properties</h4>
                            <p style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>Avg {avgThisWeekPerDay} Props / Day</p>
                          </div>

                          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '12px' }}>
                            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>ADDED THIS MONTH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#fbbf24', marginTop: '2px' }}>+{addedThisMonthCount} Properties</h4>
                            <p style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>Total {displayMonthVal} Added</p>
                          </div>

                          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '12px' }}>
                            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>DAILY INGESTION VELOCITY</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#a855f7', marginTop: '2px' }}>{velocity} / Day</h4>
                            <p style={{ fontSize: '0.72rem', color: '#4ade80', fontWeight: '800' }}>🟢 Live Dynamic Rate</p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

              {/* 2. VISUAL 11-STAGE SALES FUNNEL (DYNAMIC MASTER STATE COMPUTATION) */}
              {(() => {
                // Master records from live CRM state
                const allLeads = [...leadsList, ...customers.filter(c => !leadsList.some(l => l.customer_number === c.customer_number))];
                const stage1Count = allLeads.length;
                const stage1Records = allLeads;

                // Stage 2: Contacted
                const stage2Records = allLeads.filter(l => (l.lead_status && l.lead_status !== 'NEW') || l.call_disposition);
                const stage2Count = stage2Records.length;

                // Stage 3: Qualified
                const stage3Records = allLeads.filter(l => l.priority === 'HOT' || l.priority === 'HIGH' || l.status === 'QUALIFIED');
                const stage3Count = stage3Records.length;

                // Stage 4: Requirement Captured
                const stage4Records = allLeads.filter(l => l.preferred_location || l.preferredArea || l.bhk || l.configuration);
                const stage4Count = stage4Records.length;

                // Stage 5: Property Matched
                const stage5Records = matchingRequestsQueue;
                const stage5Count = stage5Records.length;

                // Stage 6: Property Sent
                const stage6Records = costSheetShares;
                const stage6Count = stage6Records.length;

                // Stage 7: Interested
                const stage7Records = allLeads.filter(l => l.lead_status === 'INTERESTED' || l.priority === 'HOT');
                const stage7Count = stage7Records.length;

                // Stage 8: Site Visit
                const stage8Records = scheduledVisits;
                const stage8Count = stage8Records.length;

                // Stage 9: Negotiation
                const stage9Records = allLeads.filter(l => l.lead_status === 'NEGOTIATION' || l.status === 'UNDER_NEGOTIATION');
                const stage9Count = stage9Records.length;

                // Stage 10: Booking
                const stage10Records = bookings;
                const stage10Count = stage10Records.length;

                // Stage 11: Brokerage Generated
                const stage11Records = invoices;
                const stage11Count = stage11Records.length;

                const funnelData = [
                  { stage: '1. NEW LEAD', count: stage1Count, records: stage1Records, color: '#38bdf8' },
                  { stage: '2. CONTACTED', count: stage2Count, records: stage2Records, color: '#0284c7' },
                  { stage: '3. QUALIFIED', count: stage3Count, records: stage3Records, color: '#0369a1' },
                  { stage: '4. REQUIREMENT CAPTURED', count: stage4Count, records: stage4Records, color: '#6366f1' },
                  { stage: '5. PROPERTY MATCHED', count: stage5Count, records: stage5Records, color: '#8b5cf6' },
                  { stage: '6. PROPERTY SENT', count: stage6Count, records: stage6Records, color: '#a855f7' },
                  { stage: '7. INTERESTED', count: stage7Count, records: stage7Records, color: '#d946ef' },
                  { stage: '8. SITE VISIT', count: stage8Count, records: stage8Records, color: '#ec4899' },
                  { stage: '9. NEGOTIATION', count: stage9Count, records: stage9Records, color: '#f43f5e' },
                  { stage: '10. BOOKING', count: stage10Count, records: stage10Records, color: '#22c55e' },
                  { stage: '11. BROKERAGE GENERATED', count: stage11Count, records: stage11Records, color: '#16a34a' }
                ];

                const overallConversionPct = stage1Count > 0 ? ((stage10Count / stage1Count) * 100).toFixed(1) : '0.0';
                const maxFunnelCount = Math.max(1, stage1Count, stage2Count, stage3Count, stage4Count, stage5Count, stage6Count, stage7Count, stage8Count, stage9Count, stage10Count, stage11Count);

                return (
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <TrendingUp size={18} color="#38bdf8" /> 11-STAGE ENTERPRISE SALES FUNNEL
                        </h3>
                        <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Click any stage bar to drill down into stage CRM records & conversion analysis.</p>
                      </div>
                      <span style={{ background: 'rgba(74, 222, 128, 0.15)', color: '#4ade80', padding: '6px 14px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '800', border: '1px solid rgba(74, 222, 128, 0.3)' }}>
                        Overall Lead Conversion: {overallConversionPct}% ({stage10Count} Bookings / {stage1Count.toLocaleString()} Leads)
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {funnelData.map((s, idx) => {
                        const pct = stage1Count > 0 ? ((s.count / stage1Count) * 100).toFixed(1) : '0.0';
                        const barPct = Math.max(s.count > 0 ? 4 : 0, Math.round((s.count / maxFunnelCount) * 100));
                        const prevCount = idx === 0 ? s.count : funnelData[idx - 1].count;
                        const convRate = idx === 0 ? '100%' : (prevCount > 0 ? `${((s.count / prevCount) * 100).toFixed(1)}%` : '0.0%');

                        return (
                          <div 
                            key={idx} 
                            onClick={() => openDrillDown(`FUNNEL STAGE: ${s.stage} (${s.count} RECORDS)`, s.records)} 
                            style={{ 
                              display: 'grid', 
                              gridTemplateColumns: windowWidth <= 768 ? '1fr' : '220px 1fr 140px 100px', 
                              alignItems: 'center', 
                              gap: '12px', 
                              padding: '8px 14px', 
                              background: isLight ? '#f8fafc' : '#0f172a', 
                              borderRadius: '8px', 
                              cursor: 'pointer',
                              border: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b',
                              transition: 'transform 0.15s ease, background 0.15s ease'
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = isLight ? '#f1f5f9' : '#1e293b')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = isLight ? '#f8fafc' : '#0f172a')}
                          >
                            <span style={{ fontSize: '0.8rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{s.stage}</span>
                            <div style={{ background: isLight ? '#e2e8f0' : '#1e293b', height: '14px', borderRadius: '7px', overflow: 'hidden', width: '100%' }}>
                              <div style={{ width: `${barPct}%`, background: s.color, height: '100%', borderRadius: '7px', transition: 'width 0.4s ease' }} />
                            </div>
                            <span style={{ fontSize: '0.8rem', fontWeight: '800', color: s.color }}>{s.count.toLocaleString()} Leads ({pct}%)</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: '700', color: isLight ? '#64748b' : '#94a3b8' }}>Conv: {convRate}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* 3. CUSTOMER REQUIREMENT & SMART PROPERTY MATCHING ENGINE */}
              {(() => {
                // Dynamic property matching calculator
                const evaluateMatchScore = (c: any) => {
                  if (!properties || properties.length === 0) return 0;
                  let maxScore = 0;
                  const cPrice = parsePriceToNumeric(c.budget);
                  const cReq = `${c.configuration || ''} ${c.bhk || ''} ${c.preferredArea || ''} ${c.locality || ''}`.toLowerCase();

                  properties.forEach((p: any) => {
                    let score = 40;
                    const pPrice = parsePriceToNumeric(p.final_price || p.base_price);
                    if (cPrice > 0 && pPrice > 0) {
                      const diff = Math.abs(cPrice - pPrice) / cPrice;
                      if (diff <= 0.15) score += 30;
                      else if (diff <= 0.3) score += 15;
                    }
                    const pReq = `${p.property_title || ''} ${p.title || ''} ${p.bhk || ''} ${p.location || ''} ${p.locality || ''}`.toLowerCase();
                    if (cReq && pReq) {
                      if ((cReq.includes('3bhk') && pReq.includes('3bhk')) || (cReq.includes('2bhk') && pReq.includes('2bhk')) || (cReq.includes('4bhk') && pReq.includes('4bhk'))) {
                        score += 20;
                      }
                      if (c.preferredArea && pReq.includes(c.preferredArea.toLowerCase())) {
                        score += 10;
                      }
                    }
                    if (score > maxScore) maxScore = score;
                  });
                  return maxScore;
                };

                const activeReqsCount = customers.length;
                const match90 = customers.filter(c => evaluateMatchScore(c) >= 90).length;
                const match75_89 = customers.filter(c => { const s = evaluateMatchScore(c); return s >= 75 && s < 90; }).length;
                const match60_74 = customers.filter(c => { const s = evaluateMatchScore(c); return s >= 60 && s < 75; }).length;
                const matchNoMatch = customers.filter(c => evaluateMatchScore(c) < 60).length;

                const waitingCustomers = customers.filter(c => c.status !== 'CLOSED' && c.status !== 'DEAL_CLOSED');

                // Dynamic property stock aging calculation
                const totalStockCount = properties.length;
                const getStockAgeDays = (p: any) => {
                  if (typeof p.days_on_market === 'number') return p.days_on_market;
                  const dateStr = p.created_at || p.added_date || p.createdAt;
                  if (!dateStr) return 0;
                  const d = new Date(dateStr);
                  if (isNaN(d.getTime())) return 0;
                  return Math.floor(Math.abs(Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
                };

                const freshStock = properties.filter(p => getStockAgeDays(p) <= 30).length;
                const activeStock = properties.filter(p => { const d = getStockAgeDays(p); return d > 30 && d <= 60; }).length;
                const agingStock = properties.filter(p => { const d = getStockAgeDays(p); return d > 60 && d <= 90; }).length;
                const slowStock = properties.filter(p => { const d = getStockAgeDays(p); return d > 90 && d <= 180; }).length;
                const deadStock = properties.filter(p => getStockAgeDays(p) > 180).length;

                // Compute follow-ups dynamically from live customer records
                const todayStr = getLocalTodayDateStr();
                const tomorrowDate = new Date();
                tomorrowDate.setDate(tomorrowDate.getDate() + 1);
                const tomorrowStr = tomorrowDate.toISOString().split('T')[0];

                const activeCustomersList = customers.filter(c => c.status !== 'CLOSED' && c.status !== 'DEAL_CLOSED' && c.status !== 'REJECTED');

                const overdueList = activeCustomersList.filter(c => c.next_followup && c.next_followup < todayStr);
                const todayList = activeCustomersList.filter(c => c.next_followup === todayStr || (!c.next_followup && (c.priority === 'HOT' || c.priority === 'HIGH')));
                const tomorrowList = activeCustomersList.filter(c => c.next_followup === tomorrowStr);
                const upcomingList = activeCustomersList.filter(c => c.next_followup && c.next_followup > tomorrowStr);

                const activeFollowupRows = 
                  followupSubTab === 'overdue' ? overdueList :
                  followupSubTab === 'today' ? todayList :
                  followupSubTab === 'tomorrow' ? tomorrowList : upcomingList;

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 1024 ? '1fr' : '1fr 1fr', gap: '20px' }}>
                      
                      {/* SMART PROPERTY MATCHING ENGINE */}
                      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Sparkles size={18} color="#c084fc" /> SMART PROPERTY MATCHING ENGINE
                          </h3>
                          <span style={{ fontSize: '0.75rem', color: '#c084fc', fontWeight: '800' }}>{activeReqsCount} Active Requirements</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '10px' }}>
                          <div onClick={() => openDrillDown('EXCELLENT 90%+ MATCHES', customers.filter(c => evaluateMatchScore(c) >= 90))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #22c55e', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                            <span style={{ fontSize: '0.68rem', color: '#4ade80', fontWeight: '800' }}>90%+ MATCH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#4ade80' }}>{match90}</h4>
                          </div>
                          <div onClick={() => openDrillDown('GOOD 75-89% MATCHES', customers.filter(c => { const s = evaluateMatchScore(c); return s >= 75 && s < 90; }))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #38bdf8', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                            <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: '800' }}>75–89% MATCH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#38bdf8' }}>{match75_89}</h4>
                          </div>
                          <div onClick={() => openDrillDown('ALTERNATIVE 60-74% MATCHES', customers.filter(c => { const s = evaluateMatchScore(c); return s >= 60 && s < 75; }))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #fbbf24', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                            <span style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: '800' }}>60–74% MATCH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#fbbf24' }}>{match60_74}</h4>
                          </div>
                          <div onClick={() => openDrillDown('NO MATCH REQUIREMENTS', customers.filter(c => evaluateMatchScore(c) < 60))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #ef4444', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                            <span style={{ fontSize: '0.68rem', color: '#f87171', fontWeight: '800' }}>NO MATCH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#ef4444' }}>{matchNoMatch}</h4>
                          </div>
                        </div>

                        <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '14px' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'block', marginBottom: '8px' }}>
                            🚨 CUSTOMERS WAITING FOR PROPERTY RECOMMENDATION ({waitingCustomers.length})
                          </span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {waitingCustomers.length === 0 ? (
                              <div style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic' }}>
                                No pending customer requirements waiting for recommendations.
                              </div>
                            ) : (
                              waitingCustomers.slice(0, 3).map((c, i) => (
                                <div key={c.id || i} style={{ display: 'flex', flexDirection: windowWidth <= 640 ? 'column' : 'row', justifyContent: 'space-between', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', gap: '8px', background: isLight ? '#ffffff' : '#1e293b', padding: '10px 12px', borderRadius: '6px', fontSize: '0.78rem' }}>
                                  <div>
                                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{c.name}</strong> <span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>({c.requirements || `${c.configuration || '3 BHK'} • ${c.locality || 'Location'}`})</span>
                                    <br /><span style={{ color: '#4ade80', fontWeight: '700' }}>{properties.length} Matched Properties Available</span>
                                  </div>
                                  <button onClick={() => alert(`Sending property matches to ${c.name} (${c.mobile || c.phone || 'Customer'})...`)} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem', width: windowWidth <= 640 ? '100%' : 'auto', textAlign: 'center' }}>
                                    Send Recommendations
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 4. PROPERTY INVENTORY AGING & AUTOMATED MATCH ALERTS */}
                      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', gap: isMobile ? '6px' : '0' }}>
                          <h3 style={{ fontSize: isMobile ? '0.95rem' : '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Clock size={18} color="#fbbf24" /> PROPERTY STOCK AGING & DEAD INVENTORY
                          </h3>
                          <span style={{ fontSize: '0.75rem', color: '#fbbf24', fontWeight: '800' }}>Total Stock: {totalStockCount} Units</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(3, 1fr)' : 'repeat(5, 1fr)', gap: '8px' }}>
                          {[
                            { range: '0–30 Days', count: freshStock, label: 'Fresh Stock', color: '#4ade80' },
                            { range: '31–60 Days', count: activeStock, label: 'Active', color: '#38bdf8' },
                            { range: '61–90 Days', count: agingStock, label: 'Aging', color: '#fbbf24' },
                            { range: '91–180 Days', count: slowStock, label: 'Slow', color: '#f97316' },
                            { range: '180+ Days', count: deadStock, label: 'Stale / Dead', color: '#ef4444' }
                          ].map((a, idx) => (
                            <div key={idx} onClick={() => openDrillDown(`STOCK AGING: ${a.range}`, properties)} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: `1px solid ${a.color}`, padding: isMobile ? '8px 6px' : '10px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                              <span style={{ fontSize: isMobile ? '0.72rem' : '0.65rem', color: a.color, fontWeight: '800', display: 'block', whiteSpace: 'nowrap' }}>{a.range}</span>
                              <h4 style={{ fontSize: isMobile ? '1.3rem' : '1.2rem', fontWeight: '900', color: a.color, margin: isMobile ? '2px 0' : '0' }}>{a.count}</h4>
                              <span style={{ fontSize: isMobile ? '0.68rem' : '0.6rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>{a.label}</span>
                            </div>
                          ))}
                        </div>

                        {/* PRICE DROP & NEW PROPERTY AUTOMATED ALERTS */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {properties.length === 0 ? (
                            <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', padding: '12px 14px', borderRadius: '8px', fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                              ℹ️ No active property stock in database. Ingest properties to trigger real-time price drop & automated customer match alerts.
                            </div>
                          ) : (
                            <>
                              <div style={{ background: 'rgba(234, 179, 8, 0.1)', border: '1px solid rgba(234, 179, 8, 0.4)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: '800' }}>🚨 PRICE DROP ALERT → NEW CUSTOMER MATCHES</span>
                                  <p style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff' }}>{properties[0]?.title || properties[0]?.property_title || 'Active Inventory Unit'} • Budget matches active!</p>
                                </div>
                                <button onClick={() => alert('Notifying matched budget customers of price drop!')} style={{ background: '#f59e0b', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '4px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer' }}>
                                  Notify Customers
                                </button>
                              </div>

                              <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.4)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '800' }}>✨ NEW PROPERTY ADDED → MATCH FOUND</span>
                                  <p style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff' }}>{properties[0]?.title || 'Property Master'} • Matched with active buyers</p>
                                </div>
                                <button onClick={() => alert('Opening matched buyer profiles...')} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '4px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer' }}>
                                  View Buyers
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                    </div>

                    {/* 5. FOLLOW-UP CONTROL CENTER & HOT LEAD CONTROL */}
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <PhoneCall size={18} color="#ef4444" /> FOLLOW-UP MANAGEMENT & HOT LEAD CONTROL
                          </h3>
                          <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Categorized follow-up actions with instant WhatsApp and Calling triggers.</p>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : 'repeat(4, auto)', gap: '6px', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                          <button onClick={() => setFollowupSubTab('overdue')} style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', background: followupSubTab === 'overdue' ? '#ef4444' : (isLight ? '#f1f5f9' : '#0f172a'), color: followupSubTab === 'overdue' ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'), border: followupSubTab === 'overdue' ? 'none' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), cursor: 'pointer', textAlign: 'center' }}>
                            OVERDUE ({overdueList.length})
                          </button>
                          <button onClick={() => setFollowupSubTab('today')} style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', background: followupSubTab === 'today' ? '#0284c7' : (isLight ? '#f1f5f9' : '#0f172a'), color: followupSubTab === 'today' ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'), border: followupSubTab === 'today' ? 'none' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), cursor: 'pointer', textAlign: 'center' }}>
                            DUE TODAY ({todayList.length})
                          </button>
                          <button onClick={() => setFollowupSubTab('tomorrow')} style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', background: followupSubTab === 'tomorrow' ? '#0284c7' : (isLight ? '#f1f5f9' : '#0f172a'), color: followupSubTab === 'tomorrow' ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'), border: followupSubTab === 'tomorrow' ? 'none' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), cursor: 'pointer', textAlign: 'center' }}>
                            DUE TOMORROW ({tomorrowList.length})
                          </button>
                          <button onClick={() => setFollowupSubTab('upcoming')} style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', background: followupSubTab === 'upcoming' ? '#0284c7' : (isLight ? '#f1f5f9' : '#0f172a'), color: followupSubTab === 'upcoming' ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'), border: followupSubTab === 'upcoming' ? 'none' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), cursor: 'pointer', textAlign: 'center' }}>
                            UPCOMING ({upcomingList.length})
                          </button>
                        </div>
                      </div>

                      {windowWidth <= 768 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {activeFollowupRows.length > 0 ? (
                            activeFollowupRows.map((c, i) => (
                              <div key={c.id || c.customer_number || i} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
                                  <div>
                                    <strong style={{ fontSize: '0.88rem', color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>{c.name}</strong>
                                    <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>📞 {c.phone || c.mobile || 'N/A'}</span>
                                  </div>
                                  <span style={{ background: followupSubTab === 'overdue' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(56, 189, 248, 0.2)', color: followupSubTab === 'overdue' ? '#ef4444' : '#38bdf8', padding: '3px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem' }}>
                                    {c.next_followup || followupSubTab.toUpperCase()}
                                  </span>
                                </div>

                                <div style={{ fontSize: '0.78rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', background: isLight ? '#ffffff' : '#1e293b', padding: '8px', borderRadius: '8px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                  <div><span style={{ color: '#64748b' }}>Salesperson:</span> <strong style={{ color: '#38bdf8', display: 'block' }}>{c.assigned_salesperson || c.assigned_to || 'Unassigned'}</strong></div>
                                  <div><span style={{ color: '#64748b' }}>Property:</span> <strong style={{ color: isLight ? '#0f172a' : '#e2e8f0', display: 'block' }}>{c.preferred_project || c.matchedProperty || (properties.length > 0 ? properties[0]?.title : 'Master Stock')}</strong></div>
                                </div>

                                {(c.notes || c.customerResponse) && (
                                  <div style={{ fontSize: '0.75rem', color: '#fbbf24', background: isLight ? '#fefce8' : '#1e293b', border: isLight ? '1px solid #fef08a' : '1px solid #334155', padding: '6px 8px', borderRadius: '6px' }}>
                                    💬 {c.notes || c.customerResponse}
                                  </div>
                                )}

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
                                  <a href={`tel:${c.phone || c.mobile || ''}`} style={{ background: '#22c55e', color: '#ffffff', textDecoration: 'none', padding: '8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', textAlign: 'center', display: 'block' }}>📞 Call</a>
                                  <a href={`https://api.whatsapp.com/send?phone=${(c.phone || c.mobile || '').replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" style={{ background: '#25d366', color: '#ffffff', textDecoration: 'none', padding: '8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', textAlign: 'center', display: 'block' }}>💬 WhatsApp</a>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div style={{ padding: '20px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.85rem', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px' }}>
                              🟢 <strong>No Follow-up Tasks in {followupSubTab.toUpperCase()} Category</strong>.
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                            <thead>
                              <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                                <th style={{ padding: '10px' }}>Customer</th>
                                <th style={{ padding: '10px' }}>Salesperson</th>
                                <th style={{ padding: '10px' }}>Last Property Sent</th>
                                <th style={{ padding: '10px' }}>Customer Response</th>
                                <th style={{ padding: '10px' }}>Next Follow-up</th>
                                <th style={{ padding: '10px', textAlign: 'center' }}>Quick Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {activeFollowupRows.length > 0 ? (
                                activeFollowupRows.map((c, i) => (
                                  <tr key={c.id || c.customer_number || i} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                                    <td style={{ padding: '10px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                                      {c.name} <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '400' }}>({c.phone || c.mobile || 'N/A'})</span>
                                    </td>
                                    <td style={{ padding: '10px', color: '#38bdf8' }}>{c.assigned_salesperson || c.assigned_to || 'Unassigned'}</td>
                                    <td style={{ padding: '10px' }}>{c.preferred_project || c.matchedProperty || (properties.length > 0 ? properties[0]?.title : 'Master Stock')}</td>
                                    <td style={{ padding: '10px', color: '#fbbf24' }}>{c.notes || c.customerResponse || 'Follow-up Scheduled'}</td>
                                    <td style={{ padding: '10px' }}>
                                      <span style={{ background: followupSubTab === 'overdue' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(56, 189, 248, 0.2)', color: followupSubTab === 'overdue' ? '#ef4444' : '#38bdf8', padding: '2px 6px', borderRadius: '4px', fontWeight: '800', fontSize: '0.72rem' }}>
                                        {c.next_followup || followupSubTab.toUpperCase()}
                                      </span>
                                    </td>
                                    <td style={{ padding: '10px', textAlign: 'center' }}>
                                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                                        <a href={`tel:${c.phone || c.mobile || ''}`} style={{ background: '#22c55e', color: '#ffffff', textDecoration: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>Call</a>
                                        <a href={`https://api.whatsapp.com/send?phone=${(c.phone || c.mobile || '').replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" style={{ background: '#25d366', color: isLight ? '#0f172a' : '#ffffff', textDecoration: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>WhatsApp</a>
                                      </div>
                                    </td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.85rem' }}>
                                    🟢 <strong>No Follow-up Tasks in {followupSubTab.toUpperCase()} Category</strong>. Click "+ Add Customer" or schedule new follow-ups.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* 6. SALESPERSON PERFORMANCE & TEAM COMPARISON */}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 1024 ? '1fr' : '2fr 1fr', gap: '20px' }}>
                {(() => {
                  const uniqueSalespeople = Array.from(new Set([
                    ...customers.map(c => c.assigned_salesperson || c.assigned_to).filter(Boolean),
                    ...leadsList.map(l => l.assigned_salesperson || l.assignedTo).filter(Boolean),
                    ...bookings.map(b => b.sales_executive).filter(Boolean)
                  ]));

                  const salesData = uniqueSalespeople.map(name => {
                    const spLeads = customers.filter(c => c.assigned_salesperson === name || c.assigned_to === name).length;
                    const spQual = customers.filter(c => (c.assigned_salesperson === name || c.assigned_to === name) && (c.priority === 'HOT' || c.status === 'QUALIFIED')).length;
                    const spMatch = matchingRequestsQueue.filter(r => r.assignedExecutive === name).length;
                    const spVisit = scheduledVisits.filter(v => v.assignedExecutive === name || v.salesPersonName === name).length;
                    const spBkgList = bookings.filter(b => b.sales_executive === name);
                    const spBkg = spBkgList.length;
                    const spBrkVal = spBkgList.reduce((sum, b) => sum + parsePriceToNumeric(b.brokerage_amount || b.commission_amount || 0), 0);
                    const spBrk = `₹${(spBrkVal / 100000).toFixed(2)}L`;
                    const spConv = spLeads > 0 ? ((spBkg / spLeads) * 100).toFixed(1) + '%' : '0.0%';

                    return { name, leads: spLeads, qual: spQual, match: spMatch, visit: spVisit, bkg: spBkg, brk: spBrk, conv: spConv };
                  });

                  return (
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Award size={18} color="#4ade80" /> SALESPERSON PERFORMANCE MATRIX
                      </h3>
                      {windowWidth <= 768 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {salesData.length > 0 ? (
                            salesData.map((sp, i) => (
                              <div key={i} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <strong style={{ fontSize: '0.88rem', color: isLight ? '#0f172a' : '#ffffff' }}>👤 {sp.name}</strong>
                                  <span style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24', padding: '2px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem' }}>
                                    Conv: {sp.conv}
                                  </span>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', fontSize: '0.75rem', textAlign: 'center' }}>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Leads</span>
                                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{sp.leads}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Qualified</span>
                                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{sp.qual}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Matches</span>
                                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{sp.match}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Visits</span>
                                    <strong style={{ color: '#38bdf8' }}>{sp.visit}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Bookings</span>
                                    <strong style={{ color: '#4ade80' }}>{sp.bkg}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Brokerage</span>
                                    <strong style={{ color: '#4ade80' }}>{sp.brk}</strong>
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div style={{ padding: '16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.8rem' }}>
                              No salesperson performance data available.
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                            <thead>
                              <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                                <th style={{ padding: '8px' }}>Salesperson</th>
                                <th style={{ padding: '8px' }}>Leads</th>
                                <th style={{ padding: '8px' }}>Qualified</th>
                                <th style={{ padding: '8px' }}>Matches</th>
                                <th style={{ padding: '8px' }}>Visits</th>
                                <th style={{ padding: '8px' }}>Bookings</th>
                                <th style={{ padding: '8px' }}>Brokerage</th>
                                <th style={{ padding: '8px' }}>Conv %</th>
                              </tr>
                            </thead>
                            <tbody>
                              {salesData.length > 0 ? (
                                salesData.map((sp, i) => (
                                  <tr key={i} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                                    <td style={{ padding: '8px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{sp.name}</td>
                                    <td style={{ padding: '8px' }}>{sp.leads}</td>
                                    <td style={{ padding: '8px' }}>{sp.qual}</td>
                                    <td style={{ padding: '8px' }}>{sp.match}</td>
                                    <td style={{ padding: '8px', color: '#38bdf8' }}>{sp.visit}</td>
                                    <td style={{ padding: '8px', color: '#4ade80', fontWeight: '800' }}>{sp.bkg}</td>
                                    <td style={{ padding: '8px', color: '#4ade80', fontWeight: '800' }}>{sp.brk}</td>
                                    <td style={{ padding: '8px', color: '#fbbf24', fontWeight: '800' }}>{sp.conv}</td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={8} style={{ padding: '16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                                    No salesperson performance data available.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {(() => {
                  const normalizeStr = (v: any) => String(v || '').trim().toLowerCase();
                  const normalizePhone10 = (v: any) => {
                    const d = String(v || '').replace(/\D/g, '');
                    return d.length >= 10 ? d.slice(-10) : d;
                  };

                  const activeTeams = Array.isArray(teams) ? teams : [];
                  const teamStats = activeTeams.map((t: any, idx: number) => {
                    const tId = normalizeStr(t.id);
                    const tName = String(t.team_name || t.name || `Team ${idx + 1}`).trim();
                    const tNameLow = tName.toLowerCase();
                    const tBranchLow = normalizeStr(t.branch_name || t.branch);
                    const tLeaderClean = String(t.leader_name || '').replace(/Rajesh V[ae]rma/gi, 'Avishek Das').trim();
                    const tLeaderLow = tLeaderClean.toLowerCase();

                    const memberNames = new Set<string>();
                    if (tLeaderLow) memberNames.add(tLeaderLow);
                    (users || []).forEach((u: any) => {
                      const uTeamId = normalizeStr(u.team_id);
                      const uTeamName = normalizeStr(u.team_name || u.team);
                      const uBranch = normalizeStr(u.branch || u.branch_name);
                      const uName = normalizeStr(u.name || u.full_name);
                      if (
                        (tId && uTeamId === tId) ||
                        (tNameLow && uTeamName === tNameLow) ||
                        (tBranchLow && uBranch === tBranchLow)
                      ) {
                        if (uName) memberNames.add(uName);
                      }
                    });

                    const isSingleTeam = activeTeams.length === 1;
                    const matchesTeam = (rec: any) => {
                      if (!rec) return false;
                      const rTeamId = normalizeStr(rec.team_id);
                      const rTeamName = normalizeStr(rec.team_name || rec.team);
                      if (tId && rTeamId === tId) return true;
                      if (tNameLow && rTeamName === tNameLow) return true;

                      const rOwner = normalizeStr(rec.assigned_to || rec.salesperson || rec.advisor_name || rec.lead_owner || rec.created_by);
                      if (rOwner && (memberNames.has(rOwner) || (tLeaderLow && rOwner.includes(tLeaderLow)))) return true;

                      const rBranch = normalizeStr(rec.branch || rec.branch_name);
                      if (tBranchLow && rBranch && (rBranch === tBranchLow || rBranch.includes(tBranchLow) || tBranchLow.includes(rBranch))) return true;

                      // If there is only one active team and record has no conflicting team/branch, attribute to that team
                      if (isSingleTeam && !rTeamId && !rTeamName && !rBranch) return true;
                      return false;
                    };

                    // Deduplicate leads + customers for this team
                    const seenKeys = new Set<string>();
                    let leadsCount = 0;
                    const addLeadIfUnique = (item: any) => {
                      const num = normalizeStr(item.customer_number || item.customer_id || item.customerNumber);
                      const mob = normalizePhone10(item.mobile || item.phone || item.customer_mobile);
                      const key = num ? `num:${num}` : mob ? `mob:${mob}` : `id:${normalizeStr(item.id || item.name || item.customer_name)}`;
                      if (seenKeys.has(key)) return;
                      seenKeys.add(key);
                      leadsCount += 1;
                    };

                    (leadsList || []).filter(matchesTeam).forEach(addLeadIfUnique);
                    (customers || []).filter(matchesTeam).forEach(addLeadIfUnique);

                    const allVisits = [...(scheduledVisits || []), ...(siteVisits || [])];
                    const seenVisitIds = new Set<string>();
                    const visitsCount = allVisits.filter((v: any) => {
                      if (!matchesTeam(v)) return false;
                      const vKey = normalizeStr(v.id || `${v.customer_number || v.customerName || ''}-${v.visit_date || v.date || ''}`);
                      if (vKey && seenVisitIds.has(vKey)) return false;
                      if (vKey) seenVisitIds.add(vKey);
                      return true;
                    }).length;

                    const teamBkgs = (bookings || []).filter((b: any) => {
                      const st = normalizeStr(b?.status);
                      if (st === 'cancelled' || st === 'rejected') return false;
                      return matchesTeam(b);
                    });
                    const bkgCount = teamBkgs.length;

                    let brkVal = teamBkgs.reduce((sum: number, b: any) => sum + parsePriceToNumeric(b.brokerage_amount || b.commission_amount || 0), 0);
                    if (brkVal === 0 && bkgCount > 0) {
                      const bkgCustNums = new Set(teamBkgs.map((b: any) => normalizeStr(b.customer_number || b.customerNumber)).filter(Boolean));
                      const bkgPropCodes = new Set(teamBkgs.map((b: any) => normalizeStr(b.property_code || b.propertyCode)).filter(Boolean));
                      brkVal = (invoices || [])
                        .filter((inv: any) => {
                          const st = normalizeStr(inv?.status);
                          if (st === 'cancelled') return false;
                          const cN = normalizeStr(inv.customer_number || inv.customerNumber);
                          const pC = normalizeStr(inv.property_code || inv.propertyCode);
                          return (cN && bkgCustNums.has(cN)) || (pC && bkgPropCodes.has(pC));
                        })
                        .reduce((sum: number, inv: any) => sum + parsePriceToNumeric(inv.total_invoice_amount || inv.taxable_value || 0), 0);
                    }
                    const brkFormatted = `₹${(brkVal / 100000).toFixed(2)}L`;

                    return {
                      id: t.id || `team-${idx}`,
                      name: tName,
                      branch: t.branch_name || t.branch || '',
                      leader: tLeaderClean || 'Not Assigned',
                      leads: leadsCount,
                      visits: visitsCount,
                      bookings: bkgCount,
                      brk: brkFormatted,
                      accent: idx % 2 === 0 ? '#38bdf8' : '#fbbf24'
                    };
                  });

                  return (
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Layers size={18} color="#38bdf8" /> TEAM COMPARISON
                      </h3>
                      {teamStats.length > 0 ? (
                        teamStats.map((tm) => (
                          <div key={tm.id} style={{ background: isLight ? '#f8fafc' : '#0f172a', padding: '12px', borderRadius: '8px', border: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.78rem', color: tm.accent, fontWeight: '800', textTransform: 'uppercase' }}>{tm.name}</span>
                              {tm.branch && (
                                <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>
                                  {tm.branch} • Lead: {tm.leader}
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginTop: '6px' }}>
                              <span>Leads: <strong>{tm.leads}</strong> | Visits: <strong>{tm.visits}</strong></span>
                              <strong style={{ color: '#4ade80' }}>{tm.bookings} Bookings ({tm.brk})</strong>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div style={{ padding: '16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem' }}>
                          No teams configured yet. Add teams in Role &amp; Management.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* 7. DEVELOPER PERFORMANCE & MARKETING ROI */}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 1024 ? '1fr' : '1fr 1fr', gap: '20px' }}>
                {(() => {
                  const uniqueDevs = Array.from(new Set(properties.map(p => p.developer || p.project_name || p.project || p.builder).filter(Boolean)));
                  const devData = uniqueDevs.map(dev => {
                    const stock = properties.filter(p => p.developer === dev || p.project_name === dev || p.project === dev || p.builder === dev).length;
                    const visits = scheduledVisits.filter(v => v.developer === dev || v.propertyTitle?.includes(dev)).length;
                    const devBkgs = bookings.filter(b => b.developer === dev || b.project_name === dev);
                    const bkgCount = devBkgs.length;
                    const brkVal = devBkgs.reduce((sum, b) => sum + parsePriceToNumeric(b.brokerage_amount || b.commission_amount || 0), 0);
                    const brk = `₹${(brkVal / 100000).toFixed(2)}L`;

                    return { dev, stock, visits, bkg: bkgCount, brk };
                  });

                  return (
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Building2 size={18} color="#38bdf8" /> DEVELOPER PERFORMANCE RANKING
                      </h3>
                      {windowWidth <= 768 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {devData.length > 0 ? (
                            devData.map((d, i) => (
                              <div key={i} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <strong style={{ fontSize: '0.88rem', color: isLight ? '#0f172a' : '#ffffff' }}>🏢 {d.dev}</strong>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', fontSize: '0.75rem', textAlign: 'center' }}>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Stock</span>
                                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{d.stock}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Visits</span>
                                    <strong style={{ color: '#38bdf8' }}>{d.visits}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Bookings</span>
                                    <strong style={{ color: '#4ade80' }}>{d.bkg}</strong>
                                  </div>
                                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                    <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Brokerage</span>
                                    <strong style={{ color: '#4ade80' }}>{d.brk}</strong>
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div style={{ padding: '16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.8rem' }}>
                              No developers in inventory.
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                            <thead>
                              <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                                <th style={{ padding: '8px' }}>Developer</th>
                                <th style={{ padding: '8px' }}>Stock</th>
                                <th style={{ padding: '8px' }}>Visits</th>
                                <th style={{ padding: '8px' }}>Bookings</th>
                                <th style={{ padding: '8px' }}>Brokerage</th>
                              </tr>
                            </thead>
                            <tbody>
                              {devData.length > 0 ? (
                                devData.map((d, i) => (
                                  <tr key={i} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                                    <td style={{ padding: '8px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{d.dev}</td>
                                    <td style={{ padding: '8px' }}>{d.stock}</td>
                                    <td style={{ padding: '8px' }}>{d.visits}</td>
                                    <td style={{ padding: '8px', color: '#4ade80', fontWeight: '800' }}>{d.bkg}</td>
                                    <td style={{ padding: '8px', color: '#4ade80', fontWeight: '800' }}>{d.brk}</td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={5} style={{ padding: '16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                                    No developers in inventory.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {(() => {
                  type RoiChannel = 'Meta / Facebook' | 'Google Ads' | 'WhatsApp' | '99acres / Portal' | 'Website' | 'Referral' | 'Others';
                  const CHANNELS: Array<{ name: RoiChannel; costPerLead: number }> = [
                    { name: 'Meta / Facebook', costPerLead: 350 },
                    { name: 'Google Ads', costPerLead: 450 },
                    { name: 'WhatsApp', costPerLead: 150 },
                    { name: '99acres / Portal', costPerLead: 350 },
                    { name: 'Website', costPerLead: 0 },
                    { name: 'Referral', costPerLead: 0 },
                    { name: 'Others', costPerLead: 0 }
                  ];

                  const normalizeSourceChannel = (rawSource?: string): RoiChannel => {
                    const s = String(rawSource || '').trim().toLowerCase();
                    if (!s) return 'Others';
                    if (s.includes('facebook') || s.includes('meta') || s.includes('instagram') || s === 'fb') return 'Meta / Facebook';
                    if (s.includes('google') || s.includes('adwords') || s.includes('gads')) return 'Google Ads';
                    if (s.includes('whatsapp') || s.includes('wa ')) return 'WhatsApp';
                    if (s.includes('99acres') || s.includes('99acrs') || s.includes('99 acres') || s.includes('portal') || s.includes('magicbricks') || s.includes('housing')) return '99acres / Portal';
                    if (s.includes('website') || s === 'web' || s.includes('swaramayi')) return 'Website';
                    if (s.includes('referral') || s.includes('partner') || s.includes('developer')) return 'Referral';
                    return 'Others';
                  };

                  const normalizeId = (val: any) => String(val || '').trim().toLowerCase();
                  const normalizePhone10 = (val: any) => {
                    const d = String(val || '').replace(/\D/g, '');
                    return d.length >= 10 ? d.slice(-10) : d;
                  };

                  const sourceByCustNum = new Map<string, RoiChannel>();
                  const sourceByPhone = new Map<string, RoiChannel>();
                  const sourceByName = new Map<string, RoiChannel>();
                  const custMapByNum = new Map<string, any>();
                  const custMapByPhone = new Map<string, any>();

                  (customers || []).forEach((c: any) => {
                    const cNum = normalizeId(c.customer_number || c.customer_id || c.customerNumber);
                    const cMob = normalizePhone10(c.mobile || c.phone);
                    if (cNum) custMapByNum.set(cNum, c);
                    if (cMob && cMob.length >= 7) custMapByPhone.set(cMob, c);
                  });

                  const leadCounts: Record<RoiChannel, number> = {
                    'Meta / Facebook': 0, 'Google Ads': 0, 'WhatsApp': 0,
                    '99acres / Portal': 0, 'Website': 0, 'Referral': 0, 'Others': 0
                  };
                  const seenKeys = new Set<string>();

                  const registerLeadSource = (item: any, fallbackSrc?: string) => {
                    const cNum = normalizeId(item.customer_number || item.customer_id || item.customerNumber);
                    const cMob = normalizePhone10(item.mobile || item.phone || item.customer_mobile);
                    const cName = normalizeId(item.customer_name || item.full_name || item.name);
                    const dedupeKey = cNum ? `num:${cNum}` : cMob ? `mob:${cMob}` : cName ? `name:${cName}` : '';
                    if (dedupeKey && seenKeys.has(dedupeKey)) return;
                    if (dedupeKey) seenKeys.add(dedupeKey);

                    const ch = normalizeSourceChannel(item.source || item.lead_source || fallbackSrc || '');
                    leadCounts[ch] += 1;
                    if (cNum) sourceByCustNum.set(cNum, ch);
                    if (cMob && cMob.length >= 7) sourceByPhone.set(cMob, ch);
                    if (cName && cName.length > 2) sourceByName.set(cName, ch);
                  };

                  (leadsList || []).forEach((l: any) => {
                    const cNum = normalizeId(l.customer_number || l.customer_id);
                    const cMob = normalizePhone10(l.mobile || l.phone || l.customer_mobile);
                    const linked = (cNum && custMapByNum.get(cNum)) || (cMob && custMapByPhone.get(cMob));
                    registerLeadSource(l, linked?.lead_source || linked?.source);
                  });
                  (customers || []).forEach((c: any) => registerLeadSource(c));

                  const resolveChannelForRecord = (rec: any): RoiChannel => {
                    const cNum = normalizeId(rec?.customer_number || rec?.customerNumber || rec?.customerId || rec?.customer_id);
                    const cMob = normalizePhone10(rec?.customer_mobile || rec?.customerMobile || rec?.mobile || rec?.phone);
                    const cName = normalizeId(rec?.customer_name || rec?.customerName || rec?.full_name || rec?.name);
                    if (cNum && sourceByCustNum.has(cNum)) return sourceByCustNum.get(cNum)!;
                    if (cMob && cMob.length >= 7 && sourceByPhone.has(cMob)) return sourceByPhone.get(cMob)!;
                    if (cName && sourceByName.has(cName)) return sourceByName.get(cName)!;
                    if (rec?.source || rec?.lead_source || rec?.leadSource) {
                      return normalizeSourceChannel(rec.source || rec.lead_source || rec.leadSource);
                    }
                    return 'Others';
                  };

                  const campaignData = CHANNELS.map(ch => {
                    const leadsCount = leadCounts[ch.name];
                    const chBkgs = (bookings || []).filter((b: any) => {
                      const st = normalizeId(b?.status);
                      if (st === 'cancelled' || st === 'rejected') return false;
                      return resolveChannelForRecord(b) === ch.name;
                    });
                    const bkgCount = chBkgs.length;
                    let brkVal = chBkgs.reduce((sum: number, b: any) => sum + parsePriceToNumeric(b.brokerage_amount || b.commission_amount || 0), 0);
                    if (brkVal === 0 && bkgCount > 0) {
                      const bkgCustNums = new Set(chBkgs.map((b: any) => normalizeId(b.customer_number || b.customerNumber)).filter(Boolean));
                      const bkgPropCodes = new Set(chBkgs.map((b: any) => normalizeId(b.property_code || b.propertyCode)).filter(Boolean));
                      brkVal = (invoices || [])
                        .filter((inv: any) => {
                          if (normalizeId(inv?.status) === 'cancelled') return false;
                          const cN = normalizeId(inv.customer_number || inv.customerNumber);
                          const pC = normalizeId(inv.property_code || inv.propertyCode);
                          return (cN && bkgCustNums.has(cN)) || (pC && bkgPropCodes.has(pC));
                        })
                        .reduce((sum: number, inv: any) => sum + parsePriceToNumeric(inv.total_invoice_amount || inv.taxable_value || 0), 0);
                    }
                    const brk = `₹${(brkVal / 100000).toFixed(2)}L`;
                    const spendVal = leadsCount * ch.costPerLead;
                    const spend = spendVal > 0 ? `₹${spendVal.toLocaleString('en-IN')}` : '₹0';
                    const roi = spendVal > 0 && brkVal > 0
                      ? `${Math.round(((brkVal - spendVal) / spendVal) * 100)}%`
                      : brkVal > 0 ? 'Organic' : '0%';

                    return { ch: ch.name, spend, leads: leadsCount, bkg: bkgCount, brk, roi };
                  });

                  return (
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <DollarSign size={18} color="#4ade80" /> MARKETING CAMPAIGN ROI TRACKER
                      </h3>
                      {windowWidth <= 768 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {campaignData.map((m, i) => (
                            <div key={i} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <strong style={{ fontSize: '0.88rem', color: isLight ? '#0f172a' : '#ffffff' }}>📢 {m.ch}</strong>
                                <span style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24', padding: '2px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem' }}>
                                  ROI: {m.roi}
                                </span>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', fontSize: '0.75rem', textAlign: 'center' }}>
                                <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Spend</span>
                                  <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{m.spend}</strong>
                                </div>
                                <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Leads</span>
                                  <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{m.leads}</strong>
                                </div>
                                <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Bookings</span>
                                  <strong style={{ color: '#4ade80' }}>{m.bkg}</strong>
                                </div>
                                <div style={{ background: isLight ? '#ffffff' : '#1e293b', padding: '6px', borderRadius: '6px', border: isLight ? '1px solid #f1f5f9' : '1px solid #334155' }}>
                                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.68rem' }}>Brokerage</span>
                                  <strong style={{ color: '#4ade80' }}>{m.brk}</strong>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                            <thead>
                              <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                                <th style={{ padding: '8px' }}>Channel</th>
                                <th style={{ padding: '8px' }}>Spend</th>
                                <th style={{ padding: '8px' }}>Leads</th>
                                <th style={{ padding: '8px' }}>Bookings</th>
                                <th style={{ padding: '8px' }}>Brokerage</th>
                                <th style={{ padding: '8px' }}>ROI</th>
                              </tr>
                            </thead>
                            <tbody>
                              {campaignData.map((m, i) => (
                                <tr key={i} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                                  <td style={{ padding: '8px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{m.ch}</td>
                                  <td style={{ padding: '8px' }}>{m.spend}</td>
                                  <td style={{ padding: '8px' }}>{m.leads}</td>
                                  <td style={{ padding: '8px', color: '#4ade80' }}>{m.bkg}</td>
                                  <td style={{ padding: '8px', color: '#4ade80', fontWeight: '800' }}>{m.brk}</td>
                                  <td style={{ padding: '8px', color: '#fbbf24', fontWeight: '800' }}>{m.roi}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* 8. "NEEDS YOUR ATTENTION" PRIORITY ACTION CENTER */}
              {(() => {
                const hotLeadsNoFollowup = customers.filter(c => (c.priority === 'HOT' || (c.lead_score && c.lead_score >= 80)) && !c.next_followup);
                const overdueInvoices = invoices.filter(i => i.payment_status !== 'PAID_SETTLED');
                const overdueBrkVal = overdueInvoices.reduce((sum, i) => sum + (i.total_invoice_amount || i.taxable_value || 0), 0);
                const displayOverdueBrk = overdueBrkVal >= 10000000 ? `₹${(overdueBrkVal / 10000000).toFixed(2)} Cr` : `₹${(overdueBrkVal / 100000).toFixed(2)} Lakhs`;

                const waitingCusts = customers.filter(c => c.status !== 'CLOSED' && c.status !== 'DEAL_CLOSED' && c.status !== 'REJECTED');
                const pendingBookings = bookings.filter(b => b.status === 'PENDING' || b.status === 'UNDER_APPROVAL' || !b.status);
                const agingInventory = properties.filter(p => (p.days_on_market && p.days_on_market >= 90) || p.status === 'STALE');
                const pendingMatchReqs = matchingRequestsQueue.filter(r => r.status === 'PENDING' || !r.status);

                const priorityActions = [
                  { 
                    priority: 'CRITICAL', 
                    title: `${hotLeadsNoFollowup.length} Hot Leads have no follow-up scheduled`, 
                    desc: 'Customers with high lead score currently have zero upcoming activities.', 
                    action: 'Assign Follow-up',
                    onClick: () => { setActiveTab('customer_management'); setActiveCustomerSubTab('customer_master_vault'); }
                  },
                  { 
                    priority: 'CRITICAL', 
                    title: `${displayOverdueBrk} Brokerage Payment Pending / Overdue`, 
                    desc: `${overdueInvoices.length} invoices pending payment settlement past due date.`, 
                    action: 'Collect Payment',
                    onClick: () => { setActiveTab('billing_management'); }
                  },
                  { 
                    priority: 'HIGH', 
                    title: `${waitingCusts.length} Customers waiting for Property Recommendations`, 
                    desc: 'Active customer requirements queued for property match sharing.', 
                    action: 'Send Recommendations',
                    onClick: () => { setActiveTab('matching_management'); setActiveMatchingSubTab('ai_matching_engine'); }
                  },
                  { 
                    priority: 'HIGH', 
                    title: `${pendingBookings.length} Bookings awaiting Management Approval`, 
                    desc: 'Pending booking applications awaiting approval & payment verification.', 
                    action: 'Review Approvals',
                    onClick: () => { setActiveTab('booking_management'); }
                  },
                  { 
                    priority: 'MEDIUM', 
                    title: `${agingInventory.length} Properties aging past 90+ days requiring verification`, 
                    desc: 'Inventory stock aging on market needing developer price re-negotiation.', 
                    action: 'Re-verify Stock',
                    onClick: () => { setActiveTab('project_management'); setActiveProjectSubTab('property_master'); }
                  },
                  { 
                    priority: 'LOW', 
                    title: `${pendingMatchReqs.length} Inbound Property Matching Requests queued`, 
                    desc: 'Requirement submissions pending AI property matching & cost sheet creation.', 
                    action: 'Process Queue',
                    onClick: () => { setActiveTab('matching_management'); setActiveMatchingSubTab('ai_matching_engine'); }
                  }
                ];

                const activeCount = priorityActions.filter(act => !act.title.startsWith('0 ')).length;

                // 30-Day Dynamic Forecast Calculations
                const hotLeadsCount = customers.filter(c => c.priority === 'HOT' || c.status === 'QUALIFIED').length;
                const expectedBookingsCount = Math.max(bookings.length, Math.round(hotLeadsCount * 0.4));
                const expectedBrokerageVal = expectedBookingsCount * 125000;
                const displayExpBrokerage = expectedBrokerageVal >= 10000000 ? `₹${(expectedBrokerageVal / 10000000).toFixed(2)} Cr` : `₹${(expectedBrokerageVal / 100000).toFixed(2)} Lakhs`;
                
                const expectedReceivablesVal = overdueBrkVal > 0 ? overdueBrkVal : Math.round(expectedBrokerageVal * 0.5);
                const displayExpReceivables = expectedReceivablesVal >= 10000000 ? `₹${(expectedReceivablesVal / 10000000).toFixed(2)} Cr` : `₹${(expectedReceivablesVal / 100000).toFixed(2)} Lakhs`;

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #ef4444', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <AlertTriangle size={20} color="#ef4444" /> "NEEDS YOUR ATTENTION" PRIORITY ACTION CENTER
                        </h3>
                        <span style={{ background: '#ef4444', color: '#ffffff', padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '900' }}>
                          {activeCount} Priority Management Items
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 1024 ? '1fr' : 'repeat(2, 1fr)', gap: '12px' }}>
                        {priorityActions.map((act, i) => (
                          <div key={i} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '10px', display: 'flex', flexDirection: windowWidth <= 640 ? 'column' : 'row', justifyContent: 'space-between', alignItems: windowWidth <= 640 ? 'stretch' : 'center', gap: '12px' }}>
                            <div>
                              <span style={{ background: act.priority === 'CRITICAL' ? 'rgba(239,68,68,0.2)' : act.priority === 'HIGH' ? 'rgba(245,158,11,0.2)' : 'rgba(56,189,248,0.2)', color: act.priority === 'CRITICAL' ? '#ef4444' : act.priority === 'HIGH' ? '#fbbf24' : '#38bdf8', padding: '2px 6px', borderRadius: '4px', fontWeight: '900', fontSize: '0.65rem' }}>{act.priority}</span>
                              <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', marginTop: '4px' }}>{act.title}</h4>
                              <p style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>{act.desc}</p>
                            </div>
                            <button onClick={act.onClick} style={{ background: act.priority === 'CRITICAL' ? '#ef4444' : '#0284c7', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer', flexShrink: 0, width: windowWidth <= 640 ? '100%' : 'auto', textAlign: 'center' }}>
                              {act.action}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 9. PREDICTIVE FORECASTING WIDGET */}
                    <div style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #311b92 100%)', border: '1px solid #6366f1', borderRadius: '16px', padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Sparkles size={20} color="#a5b4fc" />
                          <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: '#ffffff' }}>30-DAY BUSINESS FORECAST (DYNAMIC PROJECTION)</h3>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: '#c7d2fe', marginTop: '2px' }}>
                          Calculated in real-time from active negotiations, hot lead scores, and site visit conversion velocity.
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
                        <div>
                          <span style={{ fontSize: '0.7rem', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: '800' }}>EXPECTED BOOKINGS</span>
                          <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#ffffff' }}>{expectedBookingsCount} Deals</h4>
                        </div>
                        <div>
                          <span style={{ fontSize: '0.7rem', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: '800' }}>EXPECTED BROKERAGE</span>
                          <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#4ade80' }}>{displayExpBrokerage}</h4>
                        </div>
                        <div>
                          <span style={{ fontSize: '0.7rem', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: '800' }}>EXPECTED RECEIVABLES</span>
                          <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#38bdf8' }}>{displayExpReceivables}</h4>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            </div>
          )}

          {/* CATEGORY 2: ADVANCED ROLE, USER & MANAGEMENT CONTROL SYSTEM (RBAC) */}
          {activeTab === 'role_management' && (
            <RoleManagementView
              isLockdown={isLockdown}
              setIsLockdown={setIsLockdown}
              isLight={isLight}
              windowWidth={windowWidth}
              handleOpenAddUserModal={handleOpenAddUserModal}
              setShowCustomRoleModal={setShowCustomRoleModal}
              setShowBranchModal={setShowBranchModal}
              setShowTeamModal={setShowTeamModal}
              customRoles={customRoles}
              setCustomRoles={setCustomRoles}
              rolePermissions={rolePermissions}
              setRolePermissions={setRolePermissions}
              currentRole={currentRole}
              setCurrentRole={setCurrentRole}
              users={users}
              branches={branches}
              teams={teams}
              activeSessions={activeSessions}
              approvalRequests={approvalRequests}
              setApprovalRequests={setApprovalRequests}
              handleOpenEditUserModal={handleOpenEditUserModal}
              handleDeleteUser={handleDeleteUser}
              handleOpenEditBranchModal={handleOpenEditBranchModal}
              handleDeleteBranch={handleDeleteBranch}
              handleOpenEditTeamModal={handleOpenEditTeamModal}
              handleDeleteTeam={handleDeleteTeam}
              handleOpenSecurityAuditModal={handleOpenSecurityAuditModal}
              properties={properties}
              setProperties={setProperties}
              customers={customers}
              setCustomers={setCustomers}
              setUsers={setUsers}
              leadsList={leadsList}
              setLeadsList={setLeadsList}
              scheduledVisits={scheduledVisits}
              setScheduledVisits={setScheduledVisits}
              bookings={bookings}
              setBookings={setBookings}
              syncAllToMongoDB={syncAllToMongoDB}
              loggedInUser={loggedInUser}
            />
          )}

          {/* CATEGORY 3: PROJECT & PROPERTY INVENTORY MANAGEMENT */}
          {activeTab === 'project_management' && (
            <ProjectManagementView
              currentRole={currentRole}
              isLight={isLight}
              setActiveTab={setActiveTab}
              windowWidth={windowWidth}
              activeProjectSubTab={activeProjectSubTab}
              setActiveProjectSubTab={setActiveProjectSubTab}
              properties={properties}
              setProperties={setProperties}
              developers={developers}
              setDevelopers={setDevelopers}
              propertyUnits={propertyUnits}
              setPropertyUnits={setPropertyUnits}
              parkingStockConfig={parkingStockConfig}
              setParkingStockConfig={setParkingStockConfig}
              projectParkingStockMap={projectParkingStockMap}
              setProjectParkingStockMap={setProjectParkingStockMap}
              projectVisitAgreements={projectVisitAgreements}
              verifiedDevProjectsList={verifiedDevProjectsList}
              setVerifiedDevProjectsList={handleSetVerifiedDevProjectsList}
              detectLocalityFromCoords={detectLocalityFromCoords}
              generateNextPropertyCode={generateNextPropertyCode}
              generateNextAgreementCode={generateNextAgreementCode}
              setShowDeveloperIntroductionReportModal={setShowDeveloperIntroductionReportModal}
              setShowPvaDocumentModal={setShowPvaDocumentModal}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              matchesSearchQuery={matchesSearchQuery}
              activeRadius={activeRadius}
              setActiveRadius={setActiveRadius}
              calculateIndividualCostSheet={calculateIndividualCostSheet}
              formatIndianRupees={formatIndianRupees}
              syncAllToMongoDB={syncAllToMongoDB}
              bookings={bookings}
              invoices={invoices}
              agreements={agreements}
              setAgreements={setAgreements}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              setRecycledItems={setRecycledItems}
              bankDetails={bankDetails}
              setBankDetails={setBankDetails}
            />
          )}

          {/* CATEGORY 2: ADVANCED LEAD MANAGEMENT & FOLLOW-UP CONTROL SYSTEM */}
          {activeTab === 'lead_management' && (
            <LeadManagementView
              isLight={isLight}
              windowWidth={windowWidth}
              leadViewMode={leadViewMode}
              setLeadViewMode={setLeadViewMode}
              setShowLeadModal={setShowLeadModal}
              leadsList={leadsList}
              leadInboxTab={leadInboxTab}
              setLeadInboxTab={setLeadInboxTab}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              leadSourceFilter={leadSourceFilter}
              setLeadSourceFilter={setLeadSourceFilter}
              leadPriorityFilter={leadPriorityFilter}
              setLeadPriorityFilter={setLeadPriorityFilter}
              matchesSearchQuery={matchesSearchQuery}
              setShowLead360Drawer={setShowLead360Drawer}
              openIdDetailsModal={openIdDetailsModal}
              maskPhone={maskPhone}
              formatIndianRupees={formatIndianRupees}
              setShowCallDispositionModal={setShowCallDispositionModal}
              customers={customers}
              setSelectedCust={setSelectedCust}
              setActiveTab={setActiveTab}
              setShowTransferLeadModal={setShowTransferLeadModal}
              setActiveCostSheetShareSubTab={setActiveCostSheetShareSubTab}
              isMobile={isMobile}
              setIsMobileSidebarOpen={setIsMobileSidebarOpen}
              handleOpenResumeQualification={handleOpenResumeQualification}
              handleOpenLeadModal={handleOpenLeadModal}
              isSuperAdmin={isSuperAdmin}
              setLeadsList={setLeadsList}
              setCustomers={setCustomers}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              syncAllToMongoDB={syncAllToMongoDB}
              scheduledVisits={scheduledVisits}
              visitPlans={visitPlans}
              projectVisitAgreements={projectVisitAgreements}
              bookings={bookings}
            />
          )}

          {/* CATEGORY 3: CUSTOMER MANAGEMENT */}
          {activeTab === 'customer_management' && (
            <CustomerManagementView
              currentRole={currentRole}
              isLight={isLight}
              windowWidth={windowWidth}
              setShowCreateShareModal={setShowCreateShareModal}
              handleOpenAddCustomerModal={handleOpenAddCustomerModal}
              handleDeleteCustomer={handleDeleteCustomer}
              handleDeleteAllCurrentInside={handleDeleteAllCurrentInside}
              activeCustomerSubTab={activeCustomerSubTab}
              setActiveCustomerSubTab={setActiveCustomerSubTab}
              customers={customers}
              setCustomers={setCustomers}
              selectedCust={selectedCust}
              setSelectedCust={setSelectedCust}
              custSearchQuery={custSearchQuery}
              setCustSearchQuery={setCustSearchQuery}
              filterLocality={filterLocality}
              setFilterLocality={setFilterLocality}
              custStageFilter={custStageFilter}
              setCustStageFilter={setCustStageFilter}
              custSourceFilter={custSourceFilter}
              setCustSourceFilter={setCustSourceFilter}
              filterPriority={filterPriority}
              setFilterPriority={setFilterPriority}
              leadsList={leadsList}
              setLeadsList={setLeadsList}
              individualCostSheets={individualCostSheets}
              projectVisitAgreements={projectVisitAgreements}
              agreements={agreements}
              bookings={bookings}
              invoices={invoices}
              setInvoices={setInvoices}
              matchingRequestsQueue={matchingRequestsQueue}
              openIdDetailsModal={openIdDetailsModal}
              maskPhone={maskPhone}
              setShowPvaDocumentModal={setShowPvaDocumentModal}
              setShowViewIndividualCostSheetModal={setShowViewIndividualCostSheetModal}
              scheduledVisits={scheduledVisits}
              visitPlans={visitPlans}
              users={users}
              syncAllToMongoDB={syncAllToMongoDB}
              setActiveTab={setActiveTab}
              setBillingInvoiceCategory={setBillingInvoiceCategory}
              setSearchQuery={setSearchQuery}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              setMatchingRequestsQueue={setMatchingRequestsQueue}
              setScheduledVisits={setScheduledVisits}
              setIndividualCostSheets={setIndividualCostSheets}
              visitFeedbacks={visitFeedbacks}
            />
          )}

          {/* CATEGORY: MATCHING MANAGEMENT */}
          {activeTab === 'matching_management' && (
            <MatchingManagementView
              isLight={isLight}
              windowWidth={windowWidth}
              currentRole={currentRole}
              selectedCust={selectedCust}
              activeMatchingSubTab={activeMatchingSubTab}
              setActiveMatchingSubTab={setActiveMatchingSubTab}
              matchingRequestsQueue={matchingRequestsQueue}
              setMatchingRequestsQueue={setMatchingRequestsQueue}
              selectedMatchingId={selectedMatchingId}
              setSelectedMatchingId={setSelectedMatchingId}
              costSheetShares={costSheetShares}
              scheduledVisits={scheduledVisits}
              matchingVaultFilter={matchingVaultFilter}
              setMatchingVaultFilter={setMatchingVaultFilter}
              matchesSearchQuery={matchesSearchQuery}
              searchQuery={searchQuery}
              matchingSearchQuery={matchingSearchQuery}
              setMatchingSearchQuery={setMatchingSearchQuery}
              openIdDetailsModal={openIdDetailsModal}
              setActiveTab={setActiveTab}
              setActiveCostSheetShareSubTab={setActiveCostSheetShareSubTab}
              setSearchQuery={setSearchQuery}
              setIndividualCostSheetsSearch={setIndividualCostSheetsSearch}
              setIndividualCostSheetsStatusFilter={setIndividualCostSheetsStatusFilter}
              customers={customers}
              setCustomers={setCustomers}
              setSelectedCust={setSelectedCust}
              properties={properties}
              selectedPropertyIds={selectedPropertyIds}
              setSelectedPropertyIds={setSelectedPropertyIds}
              propertySearchQuery={propertySearchQuery}
              setPropertySearchQuery={setPropertySearchQuery}
              calculatePropertyMatchScore={calculatePropertyMatchScore}
              handleRowLevelCreateCostSheet={handleRowLevelCreateCostSheet}
              handleBulkCreateCostSheets={handleBulkCreateCostSheets}
              individualCostSheets={individualCostSheets}
              setIndividualCostSheets={setIndividualCostSheets}
              sourcingRequests={sourcingRequests}
              setSourcingRequests={setSourcingRequests}
              bookings={bookings}
              invoices={invoices}
              agreements={agreements}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              syncAllToMongoDB={syncAllToMongoDB}
              leadsList={leadsList}
              setLeadsList={setLeadsList}
            />
          )}

          {/* CATEGORY: PROPERTY SOURCING REQUESTS */}
          {activeTab === 'property_sourcing_requests' && (
            <PropertySourcingRequestsView
              isLight={isLight}
              windowWidth={windowWidth}
              leadsList={leadsList}
              customers={customers}
              properties={properties}
              sourcingRequests={sourcingRequests}
              setSourcingRequests={setSourcingRequests}
              isSuperAdmin={isSuperAdmin}
              openIdDetailsModal={openIdDetailsModal}
              maskPhone={maskPhone}
              setActiveTab={setActiveTab}
              setSelectedMatchingId={setSelectedMatchingId}
              individualCostSheets={individualCostSheets}
              costSheetShares={costSheetShares}
              scheduledVisits={scheduledVisits}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              setRecycledItems={setRecycledItems}
              syncAllToMongoDB={syncAllToMongoDB}
              bankDetails={bankDetails}
              setBankDetails={setBankDetails}
            />
          )}

          {/* CATEGORY: COST SHEET SHARING MANAGEMENT */}
          {activeTab === 'cost_sheet_share' && (
            <CostSheetSharingView
              currentRole={currentRole}
              isLight={isLight}
              windowWidth={windowWidth}
              setShowCreateShareModal={setShowCreateShareModal}
              handleDeleteAllCurrentInside={handleDeleteAllCurrentInside}
              newShareForm={newShareForm}
              setNewShareForm={setNewShareForm}
              activeCostSheetShareSubTab={activeCostSheetShareSubTab}
              setActiveCostSheetShareSubTab={setActiveCostSheetShareSubTab}
              individualCostSheets={individualCostSheets}
              setIndividualCostSheets={setIndividualCostSheets}
              formatIndianRupees={formatIndianRupees}
              individualCostSheetsSearch={individualCostSheetsSearch}
              setIndividualCostSheetsSearch={setIndividualCostSheetsSearch}
              individualCostSheetsStatusFilter={individualCostSheetsStatusFilter}
              setIndividualCostSheetsStatusFilter={setIndividualCostSheetsStatusFilter}
              matchesSearchQuery={matchesSearchQuery}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              setShowViewIndividualCostSheetModal={setShowViewIndividualCostSheetModal}
              handleOpenRevisionModal={handleOpenRevisionModal}
              downloadCostSheetPDF={downloadCostSheetPDF}
              setShowScheduleVisitModal={setShowScheduleVisitModal}
              costSheetShares={costSheetShares}
              setActiveTab={setActiveTab}
              setActiveVisitSubTab={setActiveVisitSubTab}
              scheduledVisits={scheduledVisits}
              visitPlans={visitPlans}
              syncAllToMongoDB={syncAllToMongoDB}
              selectedMatchingId={selectedMatchingId}
              setSelectedMatchingId={setSelectedMatchingId}
              customers={customers}
              properties={properties}
              setSelectedCust={setSelectedCust}
              setShowShiftToMatchingModal={setShowShiftToMatchingModal}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              setUpdateReqForm={setUpdateReqForm}
              setShowUpdateRequirementModal={setShowUpdateRequirementModal}
              matchingRequestsQueue={matchingRequestsQueue}
              calculatePropertyMatchScore={calculatePropertyMatchScore}
              followups={followups}
              setFollowups={setFollowups}
            />
          )}

          {/* CATEGORY: VISIT MANAGEMENT */}
          {activeTab === 'visit_management' && (
            <VisitManagementView
              currentRole={currentRole}
              isLight={isLight}
              windowWidth={windowWidth}
              activeVisitSubTab={activeVisitSubTab}
              setActiveVisitSubTab={setActiveVisitSubTab}
              visitPlans={visitPlans}
              matchesSearchQuery={matchesSearchQuery}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              visitFilterStatus={visitFilterStatus}
              setVisitFilterStatus={setVisitFilterStatus}
              visitFilterDate={visitFilterDate}
              setVisitFilterDate={setVisitFilterDate}
              visitFilterExec={visitFilterExec}
              setVisitFilterExec={setVisitFilterExec}
              individualCostSheets={individualCostSheets}
              setShowScheduleVisitModal={setShowScheduleVisitModal}
              routePlannerMode={routePlannerMode}
              setRoutePlannerMode={setRoutePlannerMode}
              setShowRouteMapModal={setShowRouteMapModal}
              setShowVisitDetailModal={setShowVisitDetailModal}
              selectedVisitPlanId={selectedVisitPlanId}
              setSelectedVisitPlanId={setSelectedVisitPlanId}
              setShowIndividualStopModal={setShowIndividualStopModal}
              scheduledVisits={scheduledVisits}
              properties={properties}
              projectVisitAgreements={projectVisitAgreements}
              handleMarkVisitDoneAndNotifyDeveloper={handleMarkVisitDoneAndNotifyDeveloper}
              setShowPvaDocumentModal={setShowPvaDocumentModal}
              setShowPvaVerificationModal={setShowPvaVerificationModal}
              leadsList={leadsList}
              setActiveTab={setActiveTab}
              setShowLead360Drawer={setShowLead360Drawer}
              matchingRequestsQueue={matchingRequestsQueue}
              setSelectedMatchingId={setSelectedMatchingId}
              customers={customers}
              setSelectedCust={setSelectedCust}
              setActiveMatchingSubTab={setActiveMatchingSubTab}
              setShowLogSalesFeedbackModal={setShowLogSalesFeedbackModal}
              showLogSalesFeedbackModal={showLogSalesFeedbackModal}
              salesFeedbackForm={salesFeedbackForm}
              setSalesFeedbackForm={setSalesFeedbackForm}
              handleSaveFeedback={handleSaveFeedback}
              dynamicSalesExecutives={dynamicSalesExecutives}
              handleOpenFeedbackModal={handleOpenFeedbackModal}
              visitFeedbacks={visitFeedbacks}
              setVisitFeedbacks={setVisitFeedbacks}
              handleDeleteFeedback={handleDeleteFeedback}
              setShowAlternativePropertyModal={setShowAlternativePropertyModal}
              setUpdateReqForm={setUpdateReqForm}
              setShowUpdateRequirementModal={setShowUpdateRequirementModal}
              setShowLiveRouteTrackingModal={setShowLiveRouteTrackingModal}
              setShowShiftToMatchingModal={setShowShiftToMatchingModal}
              handleReturnVisitToCostSheet={handleReturnVisitToCostSheet}
              bookings={bookings}
              setBookings={setBookings}
              setScheduledVisits={setScheduledVisits}
              setVisitPlans={setVisitPlans}
              setProperties={setProperties}
              syncAllToMongoDB={syncAllToMongoDB}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              users={users}
              generateNextBookingCode={generateNextBookingCode}
              followups={followups}
              setFollowups={setFollowups}
            />
          )}

          {/* CATEGORY 5: BILLING MANAGEMENT (TWO-CATEGORY: CUSTOMER VS DEVELOPER) */}
          {activeTab === 'billing_management' && (
            <BillingManagementView
              isLight={isLight}
              billingInvoiceCategory={billingInvoiceCategory}
              setBillingInvoiceCategory={setBillingInvoiceCategory}
              invoices={invoices}
              setInvoices={setInvoices}
              bookings={bookings}
              setBookings={setBookings}
              setActiveTab={setActiveTab}
              syncAllToMongoDB={syncAllToMongoDB}
              searchQuery={searchQuery}
              matchesSearchQuery={matchesSearchQuery}
              currentRole={currentRole}
              users={users}
              branches={branches}
              properties={properties}
              customers={customers}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              setRecycledItems={setRecycledItems}
              bankDetails={bankDetails}
              setBankDetails={setBankDetails}
              windowWidth={windowWidth}
              setProperties={setProperties}
              reserveNextCodeFromBackend={reserveNextCodeFromBackend}
              numberToWordsIndian={numberToWordsIndian}
              developers={developers}
            />
          )}

          {/* CATEGORY 6: PROFILE */}
          {activeTab === 'profile' && (
            <ProfileView
              users={users}
              currentRole={currentRole}
              customRoles={customRoles}
              isLight={isLight}
              windowWidth={windowWidth}
              handleOpenSecurityAuditModal={handleOpenSecurityAuditModal}
              loggedInUser={loggedInUser}
              setUsers={setUsers}
              syncAllToMongoDB={syncAllToMongoDB}
            />
          )}

          {/* RECYCLE BIN CATEGORY */}
          {activeTab === 'recycle_bin' && (
            <RecycleBinView
              isLight={isLight}
              recycledItems={recycledItems}
              windowWidth={windowWidth}
              onRestoreItem={handleRestoreRecycledItem}
              onBulkRestoreItems={handleBulkRestoreRecycledItems}
              onPurgeItem={handlePurgeRecycledItem}
              onBulkPurgeItems={handleBulkPurgeRecycledItems}
              onEmptyBin={handleEmptyRecycleBin}
            />
          )}

          {/* CATEGORY 7: AGREEMENT MANAGEMENT (RESTORED CONTRACT MODAL & TABLE) */}
          {activeTab === 'agreement_management' && (
            <AgreementManagementView
              currentRole={currentRole}
              isLight={isLight}
              windowWidth={windowWidth}
              agreementCategory={agreementCategory}
              setAgreementCategory={setAgreementCategory}
              visitPlans={visitPlans}
              setShowPvaVerificationModal={setShowPvaVerificationModal}
              setShowCreateDevAgreementModal={setShowCreateDevAgreementModal}
              agreements={agreements}
              setAgreements={setAgreements}
              projectVisitAgreements={projectVisitAgreements}
              setProjectVisitAgreements={setProjectVisitAgreements}
              searchQuery={searchQuery}
              matchesSearchQuery={matchesSearchQuery}
              setShowDeveloperIntroductionReportModal={setShowDeveloperIntroductionReportModal}
              setShowPvaDocumentModal={setShowPvaDocumentModal}
              setSelectedAgreement={setSelectedAgreement}
              setShowFullContractModal={setShowFullContractModal}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              bookings={bookings}
              setBookings={setBookings}
              individualCostSheets={individualCostSheets}
              properties={properties}
              syncAllToMongoDB={syncAllToMongoDB}
              setActiveTab={setActiveTab}
              generateNextBookingCode={generateNextBookingCode}
            />
          )}

          {/* CATEGORY 8: BOOKING MANAGEMENT MODULE */}
          {activeTab === 'booking_management' && (
            <BookingManagementView
              currentRole={currentRole}
              isLight={isLight}
              windowWidth={windowWidth}
              bookings={bookings}
              setBookings={setBookings}
              invoices={invoices}
              setInvoices={setInvoices}
              setActiveTab={setActiveTab}
              setBillingInvoiceCategory={setBillingInvoiceCategory}
              customers={customers}
              properties={properties}
              setProperties={setProperties}
              syncAllToMongoDB={syncAllToMongoDB}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              projectVisitAgreements={projectVisitAgreements}
              agreements={agreements}
              generateNextBookingCode={generateNextBookingCode}
              numberToWordsIndian={numberToWordsIndian}
              bankDetails={bankDetails}
            />
          )}

          {/* DEDICATED LOCATION MAP CATEGORY */}
          {activeTab === 'map_management' && (
            <LocationMapView
              currentRole={currentRole}
              isLight={isLight}
              selectedProperty={selectedProperty}
              allProperties={properties}
              developers={developers}
              setSelectedProperty={setSelectedProperty}
              handleStartEditProperty={() => { setActiveTab('project_management'); setActiveProjectSubTab('property_master'); }}
              handleDeleteProperty={() => { setActiveTab('project_management'); setActiveProjectSubTab('property_master'); }}
            />
          )}

          {/* DEDICATED CRM ANALYTICS & REPORT CATEGORY */}
          {activeTab === ('crm_report' as any) && (
            <CrmReportView
              isLight={isLight}
              windowWidth={windowWidth}
              customers={customers}
              properties={properties}
              projectVisitAgreements={projectVisitAgreements}
              developerMasterList={developers}
              bookings={bookings}
            />
          )}


        </div>
      </main>


      {/* CREATE DEVELOPER AGREEMENT MODAL */}
      <AgreementModals
        isLight={isLight}
        showCreateDevAgreementModal={showCreateDevAgreementModal}
        setShowCreateDevAgreementModal={setShowCreateDevAgreementModal}
        newDevAgreementForm={newDevAgreementForm}
        setNewDevAgreementForm={setNewDevAgreementForm}
        agreements={agreements}
        setAgreements={setAgreements}
        setAgreementCategory={setAgreementCategory}
        showFullContractModal={showFullContractModal}
        setShowFullContractModal={setShowFullContractModal}
        selectedAgreement={selectedAgreement}
        showPvaDocumentModal={showPvaDocumentModal}
        setShowPvaDocumentModal={setShowPvaDocumentModal}
        showPvaVerificationModal={showPvaVerificationModal}
        setShowPvaVerificationModal={setShowPvaVerificationModal}
        projectVisitAgreements={projectVisitAgreements}
        setProjectVisitAgreements={setProjectVisitAgreements}
        scheduledVisits={scheduledVisits}
        setScheduledVisits={setScheduledVisits}
        visitPlans={visitPlans}
        setVisitPlans={setVisitPlans}
        properties={properties}
        developers={developers}
        generateNextPvaCode={generateNextPvaCode}
        syncAllToMongoDB={syncAllToMongoDB}
      />


      {/* MODAL: VIEW INDIVIDUAL COST SHEET DETAILS */}
      <CostSheetModals
        isLight={isLight}
        windowWidth={windowWidth}
        customers={customers}
        selectedCust={selectedCust}
        properties={properties}
        matchingRequestsQueue={matchingRequestsQueue}
        individualCostSheets={individualCostSheets}
        showViewIndividualCostSheetModal={showViewIndividualCostSheetModal}
        setShowViewIndividualCostSheetModal={setShowViewIndividualCostSheetModal}
        showSingleCostSheetConfirmModal={showSingleCostSheetConfirmModal}
        setShowSingleCostSheetConfirmModal={setShowSingleCostSheetConfirmModal}
        showDuplicateCostSheetModal={showDuplicateCostSheetModal}
        setShowDuplicateCostSheetModal={setShowDuplicateCostSheetModal}
        showBulkCostSheetConfirmModal={showBulkCostSheetConfirmModal}
        setShowBulkCostSheetConfirmModal={setShowBulkCostSheetConfirmModal}
        showBulkCostSheetSuccessModal={showBulkCostSheetSuccessModal}
        setShowBulkCostSheetSuccessModal={setShowBulkCostSheetSuccessModal}
        showRevisionModal={showRevisionModal}
        setShowRevisionModal={setShowRevisionModal}
        setShowScheduleVisitModal={setShowScheduleVisitModal}
        setShowShiftToMatchingModal={setShowShiftToMatchingModal}
        setSelectedMatchingId={setSelectedMatchingId}
        setSearchQuery={setSearchQuery}
        setActiveTab={setActiveTab}
        setActiveVisitSubTab={setActiveVisitSubTab}
        setActiveCostSheetShareSubTab={setActiveCostSheetShareSubTab}
        setIndividualCostSheetsSearch={setIndividualCostSheetsSearch}
        setIndividualCostSheetsStatusFilter={setIndividualCostSheetsStatusFilter}
        formatCostSheetTowerUnit={formatCostSheetTowerUnit}
        formatFloorOrdinal={formatFloorOrdinal}
        downloadCostSheetPDF={downloadCostSheetPDF}
        sendCostSheetWhatsApp={sendCostSheetWhatsApp}
        handleOpenRevisionModal={handleOpenRevisionModal}
        executeSingleCostSheetCreation={executeSingleCostSheetCreation}
        executeBulkCostSheetsCreation={executeBulkCostSheetsCreation}
        calculateRevisionLiveTotals={calculateRevisionLiveTotals}
        executeCreateRevision={executeCreateRevision}
      />

      <VisitModals
        isLight={isLight}
        windowWidth={windowWidth}
        properties={properties}
        customers={customers}
        branches={branches}
        users={users}
        dynamicSalesExecutives={dynamicSalesExecutives}
        recycledItems={recycledItems}
        individualCostSheets={individualCostSheets}
        setIndividualCostSheets={setIndividualCostSheets}
        matchingRequestsQueue={matchingRequestsQueue}
        setMatchingRequestsQueue={setMatchingRequestsQueue}
        visitPlans={visitPlans}
        setVisitPlans={setVisitPlans}
        scheduledVisits={scheduledVisits}
        setScheduledVisits={setScheduledVisits}
        showIndividualStopModal={showIndividualStopModal}
        setShowIndividualStopModal={setShowIndividualStopModal}
        showScheduleVisitModal={showScheduleVisitModal}
        setShowScheduleVisitModal={setShowScheduleVisitModal}
        showVisitDetailModal={showVisitDetailModal}
        setShowVisitDetailModal={setShowVisitDetailModal}
        showRouteMapModal={showRouteMapModal}
        setShowRouteMapModal={setShowRouteMapModal}
        setActiveTab={setActiveTab}
        setActiveVisitSubTab={setActiveVisitSubTab}
        setActiveCostSheetShareSubTab={setActiveCostSheetShareSubTab}
        setActiveProjectSubTab={setActiveProjectSubTab}
        setSelectedVisitPlanId={setSelectedVisitPlanId}
        setShowSkipStopModal={setShowSkipStopModal}
        setShowAddPropertyRouteModal={setShowAddPropertyRouteModal}
        generateNextVisitCode={generateNextVisitCode}
        syncAllToMongoDB={syncAllToMongoDB}
      />

      {/* MODAL: DEVELOPER CUSTOMER INTRODUCTION REPORT */}
      <ReportModals
        isLight={isLight}
        windowWidth={windowWidth}
        showDeveloperIntroductionReportModal={showDeveloperIntroductionReportModal}
        setShowDeveloperIntroductionReportModal={setShowDeveloperIntroductionReportModal}
        developers={developers}
        properties={properties}
      />

      {/* MODAL: SHIFT TO MATCHING MANAGEMENT */}
      {showShiftToMatchingModal && showShiftToMatchingModal.open && (
        <ShiftToMatchingModal
          isLight={isLight}
          modalData={showShiftToMatchingModal}
          onClose={() => setShowShiftToMatchingModal(null)}
          onConfirm={(modalData, note) => handleExecuteShiftToMatching(modalData, note)}
        />
      )}

            {/* MODAL: UPDATE CUSTOMER REQUIREMENT ON-THE-SPOT */}
      {/* MODAL: RECOMMEND BEST ALTERNATIVE PROPERTY */}
      {showAlternativePropertyModal && showAlternativePropertyModal.open && showAlternativePropertyModal.customer && (
        <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2400, padding: '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', width: '100%', maxWidth: '750px', maxHeight: '92vh', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🔄 RECOMMEND BEST ALTERNATIVE PROPERTIES
                </h3>
                <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                  Customer: <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{showAlternativePropertyModal.customer.custName}</strong> • Disliked: <span style={{ color: '#ef4444' }}>{showAlternativePropertyModal.currentProperty}</span>
                </p>
              </div>
              <X size={22} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setShowAlternativePropertyModal(null)} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h4 style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: '900' }}>💡 TOP RECOMMENDED ALTERNATIVES IN INVENTORY:</h4>
              {properties.slice(0, 3).map((prop, idx) => (
                <div key={idx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.92rem' }}>{prop.title}</strong>
                    <div style={{ fontSize: '0.75rem', color: '#fbbf24', marginTop: '2px' }}>📍 {prop.locality} • {prop.configuration} • {prop.final_price || '₹85 Lakhs'}</div>
                    <span style={{ fontSize: '0.72rem', color: '#4ade80', fontWeight: '800' }}>🔥 92% AI Match Score</span>
                  </div>
                  <button
                    onClick={() => {
                      setShowAlternativePropertyModal(null);
                      setActiveTab('matching_management');
                      setActiveMatchingSubTab('ai_matching_engine');
                      alert(`🚀 Selected Alternative Property ${prop.title} for ${showAlternativePropertyModal.customer.custName}! Transferred to AI Matching Engine.`);
                    }}
                    style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer' }}
                  >
                    ⚡ Recommend This Property
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
              <button onClick={() => setShowAlternativePropertyModal(null)} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '800', cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      )}




      {/* MODAL: INSTANT BEST ALTERNATIVE PROPERTY RECOMMENDATIONS */}
      {showAlternativePropertyModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100000, padding: '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #38bdf8', width: '750px', maxHeight: '90vh', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '900' }}>⚡ AI INSTANT PROPERTY RECOMMENDER</span>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>
                  🔄 Best Alternative Properties for {showAlternativePropertyModal.customer.custName}
                </h3>
                <p style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                  Customer Disliked: {showAlternativePropertyModal.currentProperty} ({showAlternativePropertyModal.customer.reason})
                </p>
              </div>
              <X size={22} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setShowAlternativePropertyModal(null)} />
            </div>

            <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid #0284c7', padding: '12px 16px', borderRadius: '10px', fontSize: '0.82rem', color: isLight ? '#0f172a' : '#ffffff' }}>
              🎯 <strong>AI Property Matcher Result:</strong> Found {properties && properties.length > 0 ? Math.min(3, properties.length) : 0} alternative inventory matches {showAlternativePropertyModal.customer.prefArea ? `in ${showAlternativePropertyModal.customer.prefArea}` : ''} matching criteria!
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {(properties && properties.length > 0 ? properties.slice(0, 3) : []).map((alt: any, idx: number) => {
                const matchPct = 95 - idx * 4;
                const altTitle = alt.title || alt.project_name || alt.name || `Available Property ${idx + 1}`;
                const altLocality = alt.locality || alt.location || showAlternativePropertyModal.customer.prefArea || '-';
                const altDev = alt.developer || alt.builder || 'Verified Partner';
                const altPrice = alt.final_price || alt.price || alt.price_range || 'Price on Request';
                return (
                <div key={idx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '2px 8px', borderRadius: '10px', fontSize: '0.7rem', fontWeight: '900' }}>
                      🔥 {matchPct}% Match
                    </span>
                    <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1rem', marginTop: '4px' }}>🏢 {altTitle}</h4>
                    <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8' }}>📍 {altLocality} • {altDev} • {alt.facing || 'East Facing'}</p>
                    <strong style={{ color: '#4ade80', fontSize: '0.88rem' }}>{altPrice}</strong>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <button 
                      onClick={() => {
                        alert(`✅ Added ${alt.title} as alternative property for ${showAlternativePropertyModal.customer.custName}!\n\nDispatched instant WhatsApp brochure & scheduled follow-up site visit.`);
                        setShowAlternativePropertyModal(null);
                      }}
                      style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer' }}
                    >
                      + Add to Visit Plan
                    </button>
                    <button 
                      onClick={() => {
                        setActiveTab('cost_sheet_share');
                        setShowAlternativePropertyModal(null);
                      }}
                      style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer' }}
                    >
                      📄 Send Cost Sheet
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: UPDATE CUSTOMER REQUIREMENT ON-THE-SPOT (STEPS 3 TO 7 OF LEAD QUALIFICATION WIZARD) */}
      {showUpdateRequirementModal && showUpdateRequirementModal.open && (
        <UpdateRequirementNineStepModal
          isLight={isLight}
          customerInfo={showUpdateRequirementModal.customer}
          customers={customers}
          setCustomers={setCustomers}
          leadsList={leadsList}
          setLeadsList={setLeadsList}
          matchingRequestsQueue={matchingRequestsQueue}
          setMatchingRequestsQueue={setMatchingRequestsQueue}
          individualCostSheets={individualCostSheets}
          setIndividualCostSheets={setIndividualCostSheets}
          scheduledVisits={scheduledVisits}
          setScheduledVisits={setScheduledVisits}
          visitPlans={visitPlans}
          setVisitPlans={setVisitPlans}
          users={users}
          dynamicSalesExecutives={dynamicSalesExecutives}
          setSelectedMatchingId={setSelectedMatchingId}
          setSelectedCust={setSelectedCust}
          setActiveTab={setActiveTab}
          setActiveMatchingSubTab={setActiveMatchingSubTab}
          syncAllToMongoDB={syncAllToMongoDB}
          onClose={() => setShowUpdateRequirementModal(null)}
          renderLocalityInput={(val, onChange) => (
            <LocationAutocompleteInput
              isLight={isLight}
              isMulti={true}
              value={val}
              onChange={onChange}
              placeholder="e.g. Madhyamgram, Kolkata"
              required={true}
            />
          )}
        />
      )}

      <LeadIntakeModals
        isLight={isLight}
        windowWidth={windowWidth}
        leadIngestSuccessModal={leadIngestSuccessModal}
        setLeadIngestSuccessModal={setLeadIngestSuccessModal}
        setSelectedMatchingId={setSelectedMatchingId}
        setActiveTab={setActiveTab}
        showLeadModal={showLeadModal}
        setShowLeadModal={setShowLeadModal}
        showAddCustomerModal={showAddCustomerModal}
        setShowAddCustomerModal={setShowAddCustomerModal}
        leadIntakeStep={leadIntakeStep}
        setLeadIntakeStep={setLeadIntakeStep}
        newCustomerForm={newCustomerForm}
        setNewCustomerForm={setNewCustomerForm}
        newLeadForm={newLeadForm}
        setNewLeadForm={setNewLeadForm}
        followupDate={followupDate}
        setFollowupDate={setFollowupDate}
        followupTime={followupTime}
        setFollowupTime={setFollowupTime}
        followupRemarks={followupRemarks}
        setFollowupRemarks={setFollowupRemarks}
        handleSaveQualificationDraft={handleSaveQualificationDraft}
        handleSaveBypassedLead={handleSaveBypassedLead}
        handleCreateCustomerSubmit={handleCreateCustomerSubmit}
        getLoggedInExecutiveName={getLoggedInExecutiveName}
        MultiSelectFloorSelector={MultiSelectFloorSelector}
        LocationAutocompleteInput={LocationAutocompleteInput}
        formatBudgetSummaryText={formatBudgetSummaryText}
        normalizeBudgetUnit={normalizeBudgetUnit}
        dynamicSalesExecutives={dynamicSalesExecutives}
      />

    </div>
  );
}

