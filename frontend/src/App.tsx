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
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from './utils/dateFormat';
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
import { LeadManagementView, LeadIntakeModals, NotInterestedModal, NotInterestedModalState, useLeadManagement, sanitizeLeadRecords, getLocalTodayDateStr, matchesLeadInboxTab } from './components/LeadManagementView';
import { MatchingManagementView, useMatchingManagement, ShiftToMatchingModal, calculatePropertyMatchScore } from './components/MatchingManagementView';
const PropertySourcingRequestsView = React.lazy(() => import('./components/PropertySourcingRequestsView').then(m => ({ default: m.PropertySourcingRequestsView })));
import { ReportModals, useCrmReport } from './components/CrmReportView';
const CrmReportView = React.lazy(() => import('./components/CrmReportView').then(m => ({ default: m.CrmReportView })));
const WebsitePortalView = React.lazy(() => import('./components/WebsitePortalView').then(m => ({ default: m.WebsitePortalView })));
import { MultiSelectFloorSelector } from './components/MultiSelectFloorSelector';
import { LocationAutocompleteInput } from './components/LocationAutocompleteInput';
import { SearchablePropertySelect } from './components/SearchablePropertySelect';
import { MainDashboardView } from './components/MainDashboardView';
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
    <div ref={menuRef} style={{ position: 'relative', flex: isMobile ? '1 1 auto' : 'none', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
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
          minWidth: '220px',
          maxWidth: 'calc(100vw - 24px)'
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
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'yesterday' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_quarter' | 'this_year'>('all');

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
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDBVoid(overrideData),
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix)
  });
  const [activeProjectSubTab, setActiveProjectSubTab] = useState<'property_master' | 'live_inventory_board' | 'map_radius' | 'price_security' | 'deal_pipeline_tracker' | 'add_property_master' | 'developer_master_vault'>('property_master');
  const [propertyStatusFilter, setPropertyStatusFilter] = useState<'ALL' | 'AVAILABLE'>('ALL');
  const [billingStatusFilter, setBillingStatusFilter] = useState<'ALL' | 'PAID_SETTLED' | 'UNPAID_PENDING'>('ALL');
  const [visitDonePriorityFilter, setVisitDonePriorityFilter] = useState<'ALL' | 'HOT' | 'MEDIUM' | 'COLD'>('ALL');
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
  const [showNotInterestedModal, setShowNotInterestedModal] = useState<NotInterestedModalState | null>(null);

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
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDBVoid(overrideData),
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
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDBVoid(overrideData)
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
    liveStep2Duplicate,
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
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDBVoid(overrideData),
    downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => downloadFormattedCSV(rows, filenamePrefix)
  });

  // System Call Alerts & Follow-Up Notifications Store (100% Live & Dynamic)
  const [showNotificationDrawer, setShowNotificationDrawer] = useState<boolean>(false);
  const callAlertsWrapperRef = useRef<HTMLDivElement | null>(null);
  const [alignAlertLeft, setAlignAlertLeft] = useState<boolean>(true);
  const [alertFilterTab, setAlertFilterTab] = useState<'ALL' | 'OVERDUE' | 'TODAY' | 'FOLLOWUP' | 'LEAD' | 'VISIT'>('ALL');
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>(() => {
    try {
      const saved = sessionStorage.getItem('srm_dismissed_call_alerts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [alertClockTick, setAlertClockTick] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setAlertClockTick(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!showNotificationDrawer || !callAlertsWrapperRef.current) return;
    const updateAlignment = () => {
      if (!callAlertsWrapperRef.current) return;
      const rect = callAlertsWrapperRef.current.getBoundingClientRect();
      const contentLeft = isMobile ? 0 : 280;
      setAlignAlertLeft(rect.right - contentLeft < 430);
    };
    updateAlignment();
    window.addEventListener('resize', updateAlignment);
    return () => window.removeEventListener('resize', updateAlignment);
  }, [showNotificationDrawer, windowWidth, isMobile]);

  const persistDismissedAlert = React.useCallback((idsToAdd: string[]) => {
    setDismissedAlertIds(prev => {
      const next = Array.from(new Set([...prev, ...idsToAdd]));
      try {
        sessionStorage.setItem('srm_dismissed_call_alerts', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const [systemNotifications, setSystemNotifications] = useState<any[]>([]);

  const parseAlertDateTime = (rawDate: any, rawTime: any, todayStr: string) => {
    const dRaw = String(rawDate || '').trim();
    const tRaw = String(rawTime || '').trim();
    let dateStr = '';
    let timePart = '';

    if (dRaw.includes('T')) {
      const parts = dRaw.split('T');
      dateStr = parts[0].slice(0, 10);
      timePart = (parts[1] || '').slice(0, 5);
    } else if (/^\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2}/.test(dRaw)) {
      const parts = dRaw.split(/\s+/);
      dateStr = parts[0];
      timePart = parts[1].slice(0, 5);
    } else if (/^\d{4}-\d{2}-\d{2}/.test(dRaw)) {
      dateStr = dRaw.slice(0, 10);
    } else {
      dateStr = dRaw;
    }

    // Avoid duplicating time if rawDate already contained it
    if (!timePart && tRaw) {
      timePart = tRaw;
    }

    // Format HH:mm (24h) cleanly into readable 12h format (e.g. 17:00 -> 5:00 PM)
    let displayTime = timePart;
    let sortHour = 11;
    let sortMin = 0;
    const m24 = String(timePart).match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (m24) {
      let hh = parseInt(m24[1], 10);
      const mm = parseInt(m24[2], 10);
      const ampm = (m24[3] || '').toUpperCase();
      if (ampm === 'PM' && hh < 12) hh += 12;
      if (ampm === 'AM' && hh === 12) hh = 0;
      sortHour = hh;
      sortMin = mm;
      const period = hh >= 12 ? 'PM' : 'AM';
      const h12 = hh % 12 === 0 ? 12 : hh % 12;
      displayTime = `${h12}:${String(mm).padStart(2, '0')} ${period}`;
    }

    const nowDate = new Date(alertClockTick);
    const pad = (n: number) => String(n).padStart(2, '0');
    const nowTimeHHMM = `${pad(nowDate.getHours())}:${pad(nowDate.getMinutes())}`;
    const itemHHMM = `${pad(sortHour)}:${pad(sortMin)}`;

    const isValidIso = /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
    const isOverdue = isValidIso
      ? (dateStr < todayStr || (dateStr === todayStr && Boolean(timePart) && itemHHMM < nowTimeHHMM))
      : false;
    const isToday = isValidIso && dateStr === todayStr;

    const displayDate = isValidIso
      ? formatDateDDMMYYYY(dateStr, dateStr)
      : formatDateDDMMYYYY(dateStr, dateStr);

    const sortTs = isValidIso
      ? new Date(`${dateStr}T${pad(sortHour)}:${pad(sortMin)}:00`).getTime()
      : Number.MAX_SAFE_INTEGER;

    return { dateStr, displayDate, displayTime, isOverdue, isToday, sortTs };
  };

  const uniqueNotifications = useMemo<any[]>(() => {
    const dismissedSet = new Set(dismissedAlertIds);
    const todayStr = getLocalTodayDateStr();
    const list: any[] = [];

    // Helper: unified Cost Sheet vs Site Visit follow-up classification (matches CostSheetSharingView & VisitManagementView)
    const isCsFollowupRecord = (fol: any): boolean => {
      if (!fol) return false;
      return (
        fol.followup_category === 'COST_SHEET' ||
        String(fol.visitScheduleId || '').trim() === 'N/A (Cost Sheet)' ||
        (!fol.followup_category && String(fol.id || '').toUpperCase().startsWith('FOL-CS-'))
      );
    };

    // 1. Explicit persisted system notifications
    (systemNotifications || []).forEach((n: any) => {
      if (!n || n.id === 'NOTIF-SEED-1' || n.customer_name === 'Bishwajit Pandey') return;
      if (dismissedSet.has(n.id)) return;
      const dt = parseAlertDateTime(n.scheduled_date, n.scheduled_time, todayStr);
      list.push({
        ...n,
        sourceType: n.sourceType || 'SYSTEM',
        sourceLabel: n.sourceLabel || 'ALERT',
        storageLocation: n.storageLocation || 'CRM Follow-Up Record',
        displayDate: dt.displayDate || n.scheduled_date || '',
        displayTime: dt.displayTime || '',
        isOverdue: dt.isOverdue,
        isToday: dt.isToday,
        sortTs: dt.sortTs
      });
    });

    // 2. Live Follow-ups (Cost Sheet Sharing → Need to Followup & Visit Management → Need to Followup)
    (followups || []).forEach((fol: any) => {
      if (!fol) return;
      const st = String(fol.status || 'PENDING').toUpperCase();
      if (['COMPLETED', 'DONE', 'CANCELLED', 'CLOSED', 'NOT_INTERESTED'].includes(st)) return;
      const dt = parseAlertDateTime(fol.followupDate, fol.followupTime, todayStr);
      if (!dt.dateStr || dt.dateStr > todayStr) return;
      const id = `NOTIF-FOL-${fol.id}`;
      if (dismissedSet.has(id)) return;
      const isCsFol = isCsFollowupRecord(fol);
      list.push({
        id,
        sourceType: 'FOLLOWUP',
        followupId: fol.id,
        isCsFollowup: isCsFol,
        sourceLabel: isCsFol ? 'COST SHEET FOLLOW-UP' : 'VISIT FOLLOW-UP',
        storageLocation: isCsFol ? 'Cost Sheet Sharing → Need to Followup' : 'Visit Management → Need to Followup',
        searchKey: String(fol.id || fol.customerMobile || fol.customerNumber || fol.customerName || '').trim(),
        type: 'FOLLOWUP_ALERT',
        title: dt.isOverdue ? 'OVERDUE Follow-up Call' : 'Follow-up Due Today',
        customer_name: fol.customerName || 'Customer',
        customer_number: fol.customerNumber || '',
        mobile: fol.customerMobile || '',
        scheduled_date: dt.dateStr,
        displayDate: dt.displayDate,
        displayTime: dt.displayTime,
        message: fol.remarks || fol.notes || `${fol.propertyTitle || 'Property'} follow-up scheduled`,
        priority: dt.isOverdue ? 'HIGH' : 'MEDIUM',
        isOverdue: dt.isOverdue,
        isToday: dt.isToday,
        is_read: false,
        sortTs: dt.sortTs
      });
    });

    // 3. Live Lead Callbacks / No Response Alerts
    const customerNumberSet = new Set<string>();
    const customerMobileSet = new Set<string>();
    (customers || []).forEach((c: any) => {
      if (!c) return;
      const cn = String(c.customer_number || '').trim().toLowerCase();
      const cm = String(c.mobile || c.phone || '').replace(/\D/g, '');
      if (cn) customerNumberSet.add(cn);
      if (cm.length >= 10) customerMobileSet.add(cm.slice(-10));
    });

    (leadsList || []).forEach((l: any) => {
      if (!l) return;
      const st = String(l.call_disposition || l.lead_status || l.status || '').toUpperCase();
      const rawLeadStatus = String(l.lead_status || '').toUpperCase();
      if (['NOT_INTERESTED', 'CONVERTED', 'COMPLETED', 'CLOSED', 'LOST', 'JUNK'].includes(st)) return;
      const folSt = String(l.followup_status || '').toUpperCase();
      if (folSt === 'COMPLETED' || folSt === 'DONE') return;
      const rawDate = l.next_followup || '';
      if (!rawDate) return;
      const dt = parseAlertDateTime(rawDate, l.next_followup_time, todayStr);
      if (!dt.dateStr || dt.dateStr > todayStr) return;
      const id = `NOTIF-LEAD-${l.lead_number || l.id}`;
      if (dismissedSet.has(id)) return;

      const lCn = String(l.customer_number || '').trim().toLowerCase();
      const lMobDigits = String(l.mobile || l.phone || '').replace(/\D/g, '');
      const lMob10 = lMobDigits.length >= 10 ? lMobDigits.slice(-10) : lMobDigits;
      const matchedCust = (customers || []).find((c: any) => {
        if (!c) return false;
        const cCn = String(c.customer_number || '').trim().toLowerCase();
        const cMobDigits = String(c.mobile || c.phone || '').replace(/\D/g, '');
        const cMob10 = cMobDigits.length >= 10 ? cMobDigits.slice(-10) : cMobDigits;
        return (lCn && cCn && cCn === lCn) || (lMob10.length >= 7 && cMob10 && cMob10 === lMob10);
      });
      const movedOutOfLeadVault =
        rawLeadStatus === 'MATCHING_DONE' ||
        rawLeadStatus === 'COST_SHEET_CREATED' ||
        rawLeadStatus === 'VISIT_PLANNED' ||
        rawLeadStatus === 'VISIT_COMPLETED' ||
        rawLeadStatus === 'BOOKING_PROCESS' ||
        (rawLeadStatus === 'MATCHING_PENDING' && Boolean(l.matching_id || (lCn && customerNumberSet.has(lCn)) || (lMob10.length >= 7 && customerMobileSet.has(lMob10))));
      if (movedOutOfLeadVault) return;

      const isNoResp = matchesLeadInboxTab(l, 'no_response', todayStr);
      let targetLeadTab = 'all';
      let targetLeadTabLabel = 'All Leads';
      if (isNoResp) {
        targetLeadTab = 'no_response';
        targetLeadTabLabel = 'No Response';
      } else if (matchesLeadInboxTab(l, 'call_back_later', todayStr)) {
        targetLeadTab = 'call_back_later';
        targetLeadTabLabel = 'Call Back Later';
      } else if (matchesLeadInboxTab(l, 'pending_call', todayStr)) {
        targetLeadTab = 'pending_call';
        targetLeadTabLabel = 'Pending Call';
      } else if (matchesLeadInboxTab(l, 'overdue_followups', todayStr)) {
        targetLeadTab = 'overdue_followups';
        targetLeadTabLabel = 'Overdue Follow-ups';
      } else if (matchesLeadInboxTab(l, 'today_followups', todayStr)) {
        targetLeadTab = 'today_followups';
        targetLeadTabLabel = "Today's Follow-ups";
      }

      list.push({
        id,
        sourceType: 'LEAD',
        leadId: l.id,
        leadNumber: l.lead_number,
        isNoResponse: isNoResp,
        movedOutOfLeadVault,
        matchedCustomerRecord: matchedCust || null,
        targetLeadTab,
        sourceLabel: isNoResp ? 'NO RESPONSE LEAD' : 'LEAD CALLBACK',
        storageLocation: movedOutOfLeadVault
          ? 'Moved past Lead Vault — Click View Records for live stage'
          : `Lead Management → ${targetLeadTabLabel}`,
        searchKey: String(l.lead_number || l.mobile || l.phone || l.customer_name || l.name || '').trim(),
        type: 'LEAD_ALERT',
        title: isNoResp
          ? (dt.isOverdue ? 'OVERDUE Retry Call (No Response)' : 'Retry Call Due Today')
          : (dt.isOverdue ? 'OVERDUE Lead Callback' : 'Lead Callback Due Today'),
        customer_name: l.customer_name || l.name || 'Lead',
        customer_number: l.customer_number || '',
        mobile: l.mobile || l.phone || '',
        scheduled_date: dt.dateStr,
        displayDate: dt.displayDate,
        displayTime: dt.displayTime,
        message: l.notes || `${l.requirement || l.preferred_locality || 'Property enquiry'}`,
        priority: dt.isOverdue ? 'HIGH' : 'MEDIUM',
        isOverdue: dt.isOverdue,
        isToday: dt.isToday,
        is_read: false,
        sortTs: dt.sortTs
      });
    });

    // 4. Live Customer Follow-Up Alerts
    (customers || []).forEach((c: any) => {
      if (!c || !c.next_followup) return;
      const folSt = String(c.followup_status || '').toUpperCase();
      if (folSt === 'COMPLETED' || folSt === 'DONE' || folSt === 'CLOSED') return;
      const dt = parseAlertDateTime(c.next_followup, c.next_followup_time, todayStr);
      if (!dt.dateStr || dt.dateStr > todayStr) return;
      const id = `NOTIF-CUS-${c.id || c.customer_number}`;
      if (dismissedSet.has(id)) return;
      list.push({
        id,
        sourceType: 'CUSTOMER',
        customerRecord: c,
        sourceLabel: 'CUSTOMER FOLLOW-UP',
        storageLocation: 'Customer Management → Customer 360 Profile',
        searchKey: String(c.customer_number || c.mobile || c.full_name || c.name || '').trim(),
        type: 'CALL_ALERT',
        title: dt.isOverdue ? 'OVERDUE Customer Follow-up' : 'Customer Follow-up Due Today',
        customer_name: c.full_name || c.name || 'Registered Customer',
        customer_number: c.customer_number || '',
        mobile: c.mobile || c.alternate_mobile || '',
        scheduled_date: dt.dateStr,
        displayDate: dt.displayDate,
        displayTime: dt.displayTime,
        message: `${c.configuration || 'Requirement'} in ${c.preferred_location || c.city || 'Kolkata'}${c.budget_max ? ` • Budget: ₹${Number(c.budget_max).toLocaleString('en-IN')}` : ''}`,
        priority: dt.isOverdue ? 'HIGH' : 'MEDIUM',
        isOverdue: dt.isOverdue,
        isToday: dt.isToday,
        is_read: false,
        sortTs: dt.sortTs
      });
    });

    // 5. Live Scheduled Site Visits Due Today / Overdue
    (scheduledVisits || []).forEach((v: any) => {
      if (!v) return;
      const vDate = v.scheduledDate || v.visit_date || v.date;
      if (!vDate) return;
      const vStatus = String(v.status || '').toUpperCase();
      if (['COMPLETED', 'VISIT_DONE', 'CANCELLED', 'NOT_INTERESTED'].includes(vStatus)) return;
      const dt = parseAlertDateTime(vDate, v.scheduledTime || v.visit_time, todayStr);
      if (!dt.dateStr || dt.dateStr > todayStr) return;
      const visitCode = v.site_visit_code || v.visitId || v.visitScheduleId || v.id || '';
      const id = `NOTIF-SV-${v.id || v.visitId || v.visitScheduleId || v.site_visit_code}`;
      if (dismissedSet.has(id)) return;
      const visitSubTab = (vStatus === 'SENT_TO_FOLLOWUP' || vStatus === 'FOLLOWUP')
        ? 'need_to_followup'
        : (vStatus === 'OTP_VERIFIED' || v.otpVerified)
          ? 'visit_otp_checkin'
          : 'visit_scheduler';
      const visitStorageLoc = visitSubTab === 'need_to_followup'
        ? 'Visit Management → Need to Followup'
        : visitSubTab === 'visit_otp_checkin'
          ? 'Visit Management → OTP Verification & Check-In'
          : 'Visit Management → Single Site Visit Scheduler';
      list.push({
        id,
        sourceType: 'VISIT',
        site_visit_code: visitCode,
        visitSubTab,
        sourceLabel: 'SITE VISIT',
        storageLocation: visitStorageLoc,
        searchKey: String(visitCode || v.mobile || v.customerMobile || v.customerName || v.customer_name || '').trim(),
        type: 'SITE_VISIT',
        title: dt.isOverdue ? 'OVERDUE Site Visit Confirmation' : 'Site Visit Confirmation Due Today',
        customer_name: v.customerName || v.customer_name || 'Site Visitor',
        customer_number: v.customerNumber || v.customer_number || '',
        mobile: v.mobile || v.customerMobile || '',
        scheduled_date: dt.dateStr,
        displayDate: dt.displayDate,
        displayTime: dt.displayTime,
        message: `Site visit for ${v.propertyTitle || v.project_name || (v.stops && v.stops[0]?.propertyTitle) || 'Property'}`,
        priority: 'HIGH',
        isOverdue: dt.isOverdue,
        isToday: dt.isToday,
        is_read: false,
        sortTs: dt.sortTs
      });
    });

    // Deduplicate by alert ID (or mobile+sourceType) and sort most urgent / overdue first
    const deduped = Array.from(
      list.reduce((map, item) => {
        const mobDigits = String(item.mobile || '').replace(/\D/g, '').slice(-10);
        const key = item.sourceType === 'FOLLOWUP' || item.sourceType === 'VISIT'
          ? item.id
          : (mobDigits.length >= 10 ? `${item.sourceType}-${mobDigits}` : item.id);
        const prev = map.get(key);
        if (!prev || item.sortTs < prev.sortTs) {
          map.set(key, item);
        }
        return map;
      }, new Map<string, any>()).values()
    );

    return deduped.sort((a: any, b: any) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      return (a.sortTs || 0) - (b.sortTs || 0);
    });
  }, [systemNotifications, followups, leadsList, customers, scheduledVisits, dismissedAlertIds, alertClockTick]);

  const overdueAlertCount = useMemo(() => uniqueNotifications.filter(n => n.isOverdue).length, [uniqueNotifications]);
  const todayAlertCount = useMemo(() => uniqueNotifications.filter(n => n.isToday && !n.isOverdue).length, [uniqueNotifications]);
  const filteredAlerts = useMemo(() => {
    if (alertFilterTab === 'ALL') return uniqueNotifications;
    if (alertFilterTab === 'OVERDUE') return uniqueNotifications.filter(n => n.isOverdue);
    if (alertFilterTab === 'TODAY') return uniqueNotifications.filter(n => n.isToday && !n.isOverdue);
    return uniqueNotifications.filter(n => n.sourceType === alertFilterTab);
  }, [uniqueNotifications, alertFilterTab]);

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
    getFollowups: () => followups,
    generateNextCustomerCode,
    getLoggedInExecutiveName,
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDBVoid(overrideData),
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
    syncAllToMongoDB: (overrideData?: any) => syncAllToMongoDBVoid(overrideData),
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
  const lastWriteSyncAtRef = React.useRef<number>(0);

  const syncAllToMongoDB = React.useCallback(async (overrideData?: any) => {
    activeSyncCountRef.current += 1;
    lastWriteSyncAtRef.current = Date.now();
    try {
      // SAFEGUARD: Only sync when explicit updates are provided by a user action
      if (!overrideData || typeof overrideData !== 'object' || Object.keys(overrideData).length === 0) {
        console.warn('⚠️ syncAllToMongoDB called with no explicit changes. Sync skipped to preserve database integrity.');
        return;
      }

      const apiUrl = getBackendApiUrl('/api/v1/crm/sync');
      const payload: any = {};

      if (overrideData.upsert_property && typeof overrideData.upsert_property === 'object') {
        payload.upsert_property = sanitizePropertyRecords([overrideData.upsert_property])[0];
      }
      if (overrideData.upsert_lead && typeof overrideData.upsert_lead === 'object') {
        payload.upsert_lead = overrideData.upsert_lead;
      }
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
        return { ok: true };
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
        return { ok: false, error: `Server returned HTTP ${syncRes.status}: ${errTxt || syncRes.statusText}` };
      }
      const syncJson = await syncRes.json().catch(() => null);
      if (syncJson && syncJson.status === 'ERROR') {
        return { ok: false, error: syncJson.message || 'Database sync rejected by server' };
      }
      console.log('⚡ Explicit user change successfully committed to MongoDB Atlas!');
      return { ok: true };
    } catch (err: any) {
      console.warn('MongoDB Live Sync Warning:', err);
      return { ok: false, error: err?.message || 'Network error while syncing to MongoDB Atlas' };
    } finally {
      lastWriteSyncAtRef.current = Date.now();
      activeSyncCountRef.current = Math.max(0, activeSyncCountRef.current - 1);
    }
  }, []);

  const syncAllToMongoDBVoid = React.useCallback(async (overrideData?: any): Promise<void> => {
    await syncAllToMongoDB(overrideData);
  }, [syncAllToMongoDB]);

  const upsertSingleRecord = React.useCallback(async (
    endpoint: string,
    record: any
  ): Promise<{ ok: boolean; error?: string }> => {
    activeSyncCountRef.current += 1;
    lastWriteSyncAtRef.current = Date.now();
    try {
      const apiUrl = getBackendApiUrl(endpoint);
      const res = await fetch(apiUrl, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      });
      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        console.warn('Single Record Sync Warning:', res.status, errTxt);
        return { ok: false, error: `HTTP ${res.status}: ${errTxt || res.statusText}` };
      }
      return { ok: true };
    } catch (err: any) {
      console.warn('Single Record Sync Error:', err);
      return { ok: false, error: err?.message || 'Network error' };
    } finally {
      lastWriteSyncAtRef.current = Date.now();
      activeSyncCountRef.current = Math.max(0, activeSyncCountRef.current - 1);
    }
  }, []);

  const handleCompleteAlert = React.useCallback((notif: any) => {
    if (!notif) return;
    if (notif.sourceType === 'SYSTEM') {
      setSystemNotifications(prev => {
        const next = prev.filter(n => n.id !== notif.id);
        syncAllToMongoDB({ notifications: next });
        return next;
      });
      return;
    }
    if (notif.sourceType === 'FOLLOWUP' && notif.followupId) {
      setFollowups(prev => {
        const next = prev.map(f =>
          f.id === notif.followupId
            ? { ...f, status: 'COMPLETED', updated_at: new Date().toISOString() }
            : f
        );
        syncAllToMongoDB({ followups: next });
        return next;
      });
      return;
    }
    if (notif.sourceType === 'LEAD') {
      setLeadsList(prev => {
        const next = prev.map(l =>
          (notif.leadId && l.id === notif.leadId) || (notif.leadNumber && l.lead_number === notif.leadNumber)
            ? { ...l, next_followup: '', next_followup_time: '', followup_status: 'COMPLETED', updated_at: new Date().toISOString() }
            : l
        );
        syncAllToMongoDB({ leads: next });
        return next;
      });
      return;
    }
    if (notif.sourceType === 'CUSTOMER') {
      const targetNum = notif.customer_number;
      const targetId = notif.customerRecord?.id;
      setCustomers(prev => {
        const next = prev.map(c =>
          (targetId && c.id === targetId) || (targetNum && c.customer_number === targetNum)
            ? { ...c, next_followup: '', next_followup_time: '', followup_status: 'COMPLETED', updated_at: new Date().toISOString() }
            : c
        );
        syncAllToMongoDB({ customers: next });
        return next;
      });
      return;
    }
    // Site visit alerts are dismissed cleanly without falsely marking an unvisited site as completed
    persistDismissedAlert([notif.id]);
  }, [syncAllToMongoDB, persistDismissedAlert]);

  const handleOpenAlertRecord = React.useCallback((notif: any, liveMatch?: any) => {
    setShowNotificationDrawer(false);
    setIsSearchFocused(false);
    if (!notif) return;

    // Directly jump to the exact live location computed by Universal Search's ranking engine (1 click!)
    if (liveMatch && typeof liveMatch.action === 'function') {
      liveMatch.action();
      if (typeof window !== 'undefined' && window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    // Fallback: open Universal Search pre-filled with the best lookup key
    const mobDigits = String(notif.mobile || '').replace(/\D/g, '');
    const custNo = String(notif.customer_number || '').trim();
    const custName = String(notif.customer_name || '').trim();
    const isGenericName = /^(customer|lead|site visitor|registered customer|website inquirer)$/i.test(custName);
    const fallbackDocId = String(notif.followupId || notif.site_visit_code || notif.leadNumber || notif.searchKey || '').trim();

    const lookupKey =
      mobDigits.length >= 10
        ? mobDigits.slice(-10)
        : custNo
          ? custNo
          : (custName && !isGenericName)
            ? custName
            : fallbackDocId;

    setSearchCategoryFilter('ALL');
    setSearchQuery(lookupKey);
    setIsSearchFocused(true);

    if (typeof window !== 'undefined' && window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [setShowNotificationDrawer, setSearchCategoryFilter, setSearchQuery, setIsSearchFocused]);

  const handleSetVerifiedDevProjectsList: React.Dispatch<React.SetStateAction<any[]>> = React.useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(verifiedDevProjectsRef.current) : updater;
    verifiedDevProjectsRef.current = next;
    setVerifiedDevProjectsList(next);
    syncAllToMongoDB({ verified_dev_projects: next });
  }, [syncAllToMongoDB]);

  // Load live records from MongoDB Atlas Cluster on launch (only when authenticated; public pay route uses scoped endpoint)
  useEffect(() => {
    if (!isLoggedIn) return;

    const loadFromMongoDB = async (forceRefresh: boolean = false) => {
      try {
        let res: Response | null = null;
        if (!forceRefresh && prefetchedSyncPromiseRef.current) {
          const prefetched = prefetchedSyncPromiseRef.current;
          prefetchedSyncPromiseRef.current = null;
          res = await prefetched;
        }
        if (!res || !res.ok) {
          const apiUrl = getBackendApiUrl(`/api/v1/crm/sync?${forceRefresh ? 'force=true&' : ''}_t=${Date.now()}`);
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
                const cleanDevs = mData.developers;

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

    let lastPullAt = Date.now();
    let lastBuildCheckAt = Date.now();
    let isPulling = false;

    const safePullLatestFromMongoDB = async (forceRefresh: boolean = false) => {
      if (isPulling) return;
      if (!forceRefresh && (activeSyncCountRef.current > 0 || (Date.now() - lastWriteSyncAtRef.current) < 6000)) {
        return;
      }
      isPulling = true;
      try {
        lastPullAt = Date.now();
        await loadFromMongoDB(forceRefresh);
      } finally {
        isPulling = false;
      }
    };

    const checkForNewFrontendBuild = async () => {
      if (typeof window === 'undefined' || typeof document === 'undefined') return;
      // Only auto-reload if running a production Vite bundle (/assets/index-*.js)
      const currentScripts = Array.from(document.querySelectorAll('script[src]'))
        .map(s => s.getAttribute('src') || '')
        .filter(src => /\/assets\/index-[^"']+\.js/.test(src));
      if (currentScripts.length === 0) return;
      const currentMainBundle = currentScripts[0];
      try {
        lastBuildCheckAt = Date.now();
        const resp = await fetch(`/index.html?_t=${Date.now()}`, { cache: 'no-store' });
        if (!resp.ok) return;
        const html = await resp.text();
        const m = html.match(/\/assets\/index-[^"']+\.js/);
        if (m && m[0] && m[0] !== currentMainBundle) {
          window.location.reload();
        }
      } catch (_e) {}
    };

    loadFromMongoDB();

    const handleTabReturn = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastBuildCheckAt >= 60_000) {
        checkForNewFrontendBuild();
      }
      if (now - lastPullAt >= 15_000) {
        safePullLatestFromMongoDB();
      }
    };

    const pollInterval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastPullAt >= 55_000) {
          safePullLatestFromMongoDB();
        }
        if (now - lastBuildCheckAt >= 180_000) {
          checkForNewFrontendBuild();
        }
      }
    }, 60_000);

    const handleForceSyncEvent = () => {
      safePullLatestFromMongoDB(true);
    };

    window.addEventListener('focus', handleTabReturn);
    document.addEventListener('visibilitychange', handleTabReturn);
    window.addEventListener('srm-force-sync', handleForceSyncEvent);

    return () => {
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', handleTabReturn);
      document.removeEventListener('visibilitychange', handleTabReturn);
      window.removeEventListener('srm-force-sync', handleForceSyncEvent);
    };
  }, [isLoggedIn]);

  // Note: All writes to MongoDB Atlas are dispatched explicitly on user actions (Create/Update/Delete)

  // Shared helper to identify Visit Done records (matches VisitManagementView.tsx)
  const isVisitDoneRecord = (v: any): boolean => {
    if (!v) return false;
    const st = String(v.status || '').toUpperCase().trim();
    const vst = String(v.visit_status || '').toUpperCase().trim();
    if (
      st === 'RETURNED_TO_COST_SHEET' || st === 'SHIFTED_TO_MATCHING' || st === 'CANCELLED' || st === 'BOOKED' ||
      vst === 'RETURNED_TO_COST_SHEET' || vst === 'SHIFTED_TO_MATCHING' || vst === 'CANCELLED' || vst === 'BOOKED' ||
      v.bookingStatus === 'BOOKED'
    ) {
      return false;
    }
    return Boolean(
      v.sent_to_visit_done === true ||
      st === 'SENT_TO_VISIT_DONE' ||
      vst === 'SENT_TO_VISIT_DONE'
    );
  };

  // DYNAMIC UNIVERSAL SEARCH ENGINE MATCHES ACROSS ALL CRM DATA VAULTS
  // Shared by both Universal Search dropdown and Call Alerts "View Records" so both always agree 100%
  const computeUniversalSearchMatches = React.useCallback((rawQuery: string) => {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return [];
    const qDigits = q.replace(/\D/g, '');

    const matchesQuery = (...vals: any[]): boolean => {
      for (const v of vals) {
        if (v === null || v === undefined) continue;
        const s = String(v).toLowerCase();
        if (s.includes(q)) return true;
        if (qDigits.length >= 6) {
          const vDigits = s.replace(/\D/g, '');
          if (vDigits && (vDigits.includes(qDigits) || (vDigits.length >= 10 && qDigits.length >= 10 && vDigits.slice(-10) === qDigits.slice(-10)))) {
            return true;
          }
        }
      }
      return false;
    };

    const results: Array<{
      id: string;
      category: 'Property' | 'Customer' | 'Lead' | 'Match' | 'Cost Sheet' | 'Visit' | 'Agreement' | 'Booking' | 'Billing' | 'Project' | 'Sourcing' | 'Recycle Bin' | 'Follow-up';
      pageLocation: string;
      title: string;
      subtitle: string;
      badge: string;
      badgeColor: string;
      icon: string;
      action: () => void;
    }> = [];

    // 1. PROPERTIES
    (properties || []).forEach((p: any) => {
      const code = (p.property_code || p.code || p.id || '').toString();
      const projId = (p.project_id || '').toString();
      const title = (p.title || p.property_title || p.name || '').toString();
      const locality = (p.locality || '').toString();
      const developer = (p.developer || p.developer_name || p.project_name || p.builder || '').toString();
      const devMobile = (p.developer_mobile || '').toString();
      const config = (p.configuration || '').toString();
      const price = (p.final_price || p.base_price || '').toString();
      const status = (p.status || 'AVAILABLE').toString();

      if (matchesQuery(code, projId, title, locality, developer, devMobile, config, price, status)) {
        results.push({
          id: code,
          category: 'Property',
          pageLocation: 'Project Management → Master Property Stock',
          icon: '🏢',
          title: title || code,
          subtitle: `${code}${projId ? ` • ${projId}` : ''} • ${locality || 'N/A'} • ${developer || config || 'Residential'}`,
          badge: status,
          badgeColor: status.toUpperCase() === 'SOLD' ? '#ef4444' : '#10b981',
          action: () => {
            setActiveTab('project_management');
            setActiveProjectSubTab('property_master');
            if (typeof setSelectedProperty === 'function') setSelectedProperty(p);
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 1B. DEVELOPERS & PROJECTS (DEVELOPER MASTER VAULT)
    (developers || []).forEach((d: any) => {
      const devId = (d.id || '').toString();
      const devName = (d.name || '').toString();
      const devMob = (d.mobile || d.altMobile || '').toString();
      const projs = Array.isArray(d.projects) ? d.projects : [];

      if (projs.length > 0) {
        projs.forEach((proj: any) => {
          const pCode = (proj.project_id || proj.code || proj.id || '').toString();
          const pTitle = (proj.title || proj.project_name || '').toString();
          const pLoc = (proj.locality || '').toString();
          if (matchesQuery(devId, devName, devMob, pCode, pTitle, pLoc, proj.developer_mobile)) {
            results.push({
              id: pCode || devId,
              category: 'Project',
              pageLocation: 'Project Management → Developer Master Vault',
              icon: '🏗️',
              title: pTitle || devName,
              subtitle: `${pCode || devId} • Builder: ${devName} • 📞 ${devMob || 'N/A'}`,
              badge: proj.otp_verified ? 'OTP VERIFIED' : 'PROJECT',
              badgeColor: '#0284c7',
              action: () => {
                setActiveTab('project_management');
                setActiveProjectSubTab('developer_master_vault');
                setIsSearchFocused(false);
              }
            });
          }
        });
      } else if (matchesQuery(devId, devName, devMob)) {
        results.push({
          id: devId,
          category: 'Project',
          pageLocation: 'Project Management → Developer Master Vault',
          icon: '🏗️',
          title: devName || devId,
          subtitle: `${devId} • 📞 ${devMob || 'N/A'}`,
          badge: 'DEVELOPER',
          badgeColor: '#0284c7',
          action: () => {
            setActiveTab('project_management');
            setActiveProjectSubTab('developer_master_vault');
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

      if (matchesQuery(num, name, mobile, email, loc, stage, c.matchingId, c.notes)) {
        results.push({
          id: num,
          category: 'Customer',
          pageLocation: 'Customer Management → Customer 360 Profile',
          icon: '👤',
          title: name || num,
          subtitle: `${num} • 📞 ${mobile || 'N/A'} • 📍 ${loc || 'N/A'}`,
          badge: stage,
          badgeColor: '#38bdf8',
          action: () => {
            setSearchQuery('');
            setCustSearchQuery('');
            setActiveTab('customer_management');
            setActiveCustomerSubTab('customer_360_profile');
            setSelectedCust(c);
            if (typeof setSelectedCustomer360 === 'function') setSelectedCustomer360(c);
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 3. LEADS
    (leadsList || []).forEach((l: any) => {
      const id = (l.lead_number || l.lead_id || l.id || '').toString();
      const custNo = (l.customer_number || '').toString();
      const name = (l.customer_name || l.name || '').toString();
      const mobile = (l.mobile || l.phone || '').toString();
      const req = (l.requirement || l.preferred_locality || l.preferredArea || l.budget || '').toString();
      const status = (l.call_disposition || l.lead_status || l.status || 'NEW LEAD').toString();
      const stUp = status.toUpperCase();
      const leadPageLocation = stUp === 'NOT_INTERESTED'
        ? 'Lead Management → Not Interested'
        : stUp === 'NO_RESPONSE'
          ? 'Lead Management → No Response'
          : (stUp === 'CALL_BACK_LATER' || stUp === 'CALLBACK')
            ? 'Lead Management → Call Back Later'
            : stUp === 'PENDING_CALL'
              ? 'Lead Management → Pending Call'
              : 'Lead Management → All Leads';

      if (matchesQuery(id, custNo, name, mobile, req, status, l.notes, l.email, l.source, l.assigned_employee_name)) {
        results.push({
          id: id,
          category: 'Lead',
          pageLocation: leadPageLocation,
          icon: '🎯',
          title: name || id,
          subtitle: `${id}${custNo ? ` • ${custNo}` : ''} • 📞 ${mobile || 'N/A'}`,
          badge: status,
          badgeColor: status.includes('HOT') ? '#ef4444' : '#f59e0b',
          action: () => {
            const todayStrLocal = getLocalTodayDateStr();
            const targetLeadTab = matchesLeadInboxTab(l, 'not_interested', todayStrLocal)
              ? 'not_interested'
              : matchesLeadInboxTab(l, 'no_response', todayStrLocal)
                ? 'no_response'
                : matchesLeadInboxTab(l, 'call_back_later', todayStrLocal)
                  ? 'call_back_later'
                  : matchesLeadInboxTab(l, 'pending_call', todayStrLocal)
                    ? 'pending_call'
                    : 'all';
            setActiveTab('lead_management');
            setActiveLeadSubTab('lead_ingestion');
            setLeadViewMode('inbox');
            setLeadSourceFilter('ALL');
            setLeadPriorityFilter('ALL');
            setLeadStatusFilter('ALL');
            setLeadInboxTab(targetLeadTab);
            setSearchQuery(id || mobile || name);
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 4. MATCHES (cross-reference live Cost Sheet & Visit so pageLocation always shows where data actually lives)
    (matchingRequestsQueue || []).forEach((m: any) => {
      const id = (m.matchingId || m.requestId || m.id || '').toString();
      const custNo = (m.customerNumber || m.customerId || '').toString();
      const custName = (m.customerName || '').toString();
      const mobile = (m.mobile || m.phone || m.customerMobile || '').toString();
      const cleanMob = mobile.replace(/\D/g, '');
      const pCode = (m.propertyCode || m.propCode || '').toString();
      const linkedCsId = (m.costSheetId || '').toString().trim();
      const status = (m.status || 'MATCHED').toString();
      const stUp = status.toUpperCase();

      const linkedCs = (individualCostSheets || []).find((cs: any) => {
        const csId = String(cs.costSheetId || cs.id || '').trim();
        const csCustNo = String(cs.customerId || cs.customerNumber || '').trim();
        const csMob = String(cs.mobile || cs.customerSnapshot?.mobile || '').replace(/\D/g, '');
        if (linkedCsId && csId && csId.toLowerCase() === linkedCsId.toLowerCase()) return true;
        if (custNo && csCustNo && csCustNo.toLowerCase() === custNo.toLowerCase()) return true;
        if (cleanMob.length >= 10 && csMob.length >= 10 && csMob.slice(-10) === cleanMob.slice(-10)) return true;
        return false;
      });
      const linkedCsSt = String(linkedCs?.status || '').toUpperCase();

      const linkedVisit = ([...(scheduledVisits || []), ...(visitPlans || [])]).find((v: any) => {
        const vCustNo = String(v.customerNumber || v.customerId || '').trim();
        const vMob = String(v.mobile || v.customerMobile || '').replace(/\D/g, '');
        const vCsId = String(v.costSheetId || '').trim();
        if (linkedCsId && vCsId && vCsId.toLowerCase() === linkedCsId.toLowerCase()) return true;
        if (custNo && vCustNo && vCustNo.toLowerCase() === custNo.toLowerCase()) return true;
        if (cleanMob.length >= 10 && vMob.length >= 10 && vMob.slice(-10) === cleanMob.slice(-10)) return true;
        return false;
      });
      const linkedVisitSt = String(linkedVisit?.status || '').toUpperCase();

      const isShiftedToVisit = Boolean(linkedVisit) || linkedCsSt === 'CONVERTED_TO_VISIT';
      const isShiftedToCsFollowup = !isShiftedToVisit && linkedCsSt === 'SENT_TO_FOLLOWUP';
      const isShiftedToCs = !isShiftedToVisit && !isShiftedToCsFollowup && (
        Boolean(linkedCs && linkedCsSt !== 'SHIFTED_TO_MATCHING' && linkedCsSt !== 'NOT_INTERESTED' && linkedCsSt !== 'CANCELLED') ||
        Boolean(linkedCsId) ||
        stUp === 'COST_SHEET_CREATED' ||
        stUp === 'CONVERTED'
      );

      let matchPageLocation = 'Matching Management → AI Matching Engine';
      let matchNav = () => {
        setActiveTab('matching_management');
        setActiveMatchingSubTab('ai_matching_engine');
      };

      if (isShiftedToVisit) {
        if (linkedVisitSt === 'SENT_TO_FOLLOWUP' || linkedVisitSt === 'FOLLOWUP') {
          matchPageLocation = 'Visit Management → Need to Followup';
          matchNav = () => { setActiveTab('visit_management'); setActiveVisitSubTab('need_to_followup'); };
        } else if (linkedVisitSt === 'COMPLETED' || linkedVisitSt === 'VISIT_DONE' || linkedVisitSt === 'OTP_VERIFIED' || linkedVisit?.otpVerified) {
          matchPageLocation = 'Visit Management → OTP Verification & Check-In';
          matchNav = () => { setActiveTab('visit_management'); setActiveVisitSubTab('visit_otp_checkin'); };
        } else {
          matchPageLocation = 'Visit Management → Scheduled Site Visits';
          matchNav = () => { setActiveTab('visit_management'); setActiveVisitSubTab('visit_scheduler'); };
        }
      } else if (isShiftedToCsFollowup) {
        matchPageLocation = 'Cost Sheet Sharing → Need to Followup';
        matchNav = () => { setActiveTab('cost_sheet_share'); setActiveCostSheetShareSubTab('need_to_followup'); };
      } else if (linkedCsSt === 'NOT_INTERESTED') {
        matchPageLocation = 'Lead Management → Not Interested';
        matchNav = () => { setActiveTab('lead_management'); setActiveLeadSubTab('lead_ingestion'); };
      } else if (linkedCsSt === 'CANCELLED') {
        matchPageLocation = 'Cost Sheet Sharing → Cancelled';
        matchNav = () => { setActiveTab('cost_sheet_share'); setActiveCostSheetShareSubTab('individual_cost_sheets'); };
      } else if (isShiftedToCs) {
        matchPageLocation = 'Cost Sheet Sharing → Master Cost Sheets';
        matchNav = () => { setActiveTab('cost_sheet_share'); setActiveCostSheetShareSubTab('individual_cost_sheets'); };
      }

      if (matchesQuery(id, custNo, custName, mobile, pCode, status, linkedCsId, m.notes, m.preferredArea, m.preferredLocality, m.propertyTitle)) {
        results.push({
          id: id,
          category: 'Match',
          pageLocation: matchPageLocation,
          icon: '⚡',
          title: custName ? `${custName} (${id})` : `Match #${id}`,
          subtitle: `👤 ${custName || 'Customer'} • 📞 ${mobile || 'N/A'} ➔ 🏢 ${pCode || linkedCsId || 'Properties'}`,
          badge: isShiftedToCsFollowup ? 'SENT_TO_FOLLOWUP' : status,
          badgeColor: isShiftedToCsFollowup ? '#f59e0b' : '#a855f7',
          action: () => {
            matchNav();
            if (matchPageLocation === 'Matching Management → AI Matching Engine') {
              setMatchingSearchQuery(custName || mobile || id);
            } else if (matchPageLocation === 'Lead Management → Not Interested') {
              setLeadViewMode('inbox');
              setLeadSourceFilter('ALL');
              setLeadPriorityFilter('ALL');
              setLeadStatusFilter('ALL');
              setLeadInboxTab('not_interested');
              setSearchQuery(mobile || custName || id);
            } else if (matchPageLocation === 'Visit Management → Need to Followup') {
              setSearchQuery(mobile || custName || linkedCsId || id);
            } else if (matchPageLocation === 'Cost Sheet Sharing → Need to Followup') {
              setSearchQuery(mobile || custName || linkedCsId || id);
            } else {
              setSearchQuery(linkedCsId || mobile || custName || id);
            }
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 5. COST SHEETS
    (individualCostSheets || []).forEach((cs: any) => {
      const id = (cs.costSheetId || cs.id || '').toString();
      const cust = (cs.customerName || cs.clientName || cs.customerSnapshot?.customerName || '').toString();
      const mobile = (cs.mobile || cs.customerSnapshot?.mobile || '').toString();
      const pCode = (cs.propertyCode || cs.propertySnapshot?.propertyCode || '').toString();
      const propTitle = (cs.propertySnapshot?.propertyTitle || cs.propertyTitle || '').toString();
      const total = (cs.grandTotal || cs.totalAmount || '').toString();
      const status = (cs.status || 'OFFICIAL').toString();
      const stUp = status.toUpperCase();

      const csPageLocation = stUp === 'CONVERTED_TO_VISIT'
        ? 'Visit Management → Scheduled Site Visits'
        : stUp === 'SENT_TO_FOLLOWUP'
          ? 'Cost Sheet Sharing → Need to Followup'
          : stUp === 'SHIFTED_TO_MATCHING'
            ? 'Matching Management → AI Matching Engine'
            : stUp === 'NOT_INTERESTED'
              ? 'Lead Management → Not Interested'
              : stUp === 'CANCELLED'
                ? 'Cost Sheet Sharing → Cancelled'
                : 'Cost Sheet Sharing → Master Cost Sheets';

      if (matchesQuery(id, cust, mobile, pCode, propTitle, total, status, cs.customerId, cs.customerNumber, cs.matchingId, cs.requestId, cs.notes, cs.remarks)) {
        results.push({
          id: id,
          category: 'Cost Sheet',
          pageLocation: csPageLocation,
          icon: '📄',
          title: cust ? `${cust} • ${id}` : `Cost Sheet #${id}`,
          subtitle: `📞 ${mobile || 'N/A'} • 🏢 ${propTitle || pCode || 'Property'}`,
          badge: status,
          badgeColor: '#ec4899',
          action: () => {
            if (stUp === 'CONVERTED_TO_VISIT') {
              setActiveTab('visit_management');
              setActiveVisitSubTab('visit_scheduler');
              setSearchQuery(mobile || cust || id);
            } else if (stUp === 'SHIFTED_TO_MATCHING') {
              setActiveTab('matching_management');
              setActiveMatchingSubTab('ai_matching_engine');
              setMatchingSearchQuery(cust || mobile || id);
            } else if (stUp === 'NOT_INTERESTED') {
              setActiveTab('lead_management');
              setActiveLeadSubTab('lead_ingestion');
              setLeadViewMode('inbox');
              setLeadSourceFilter('ALL');
              setLeadPriorityFilter('ALL');
              setLeadStatusFilter('ALL');
              setLeadInboxTab('not_interested');
              setSearchQuery(mobile || cust || id);
            } else if (stUp === 'SENT_TO_FOLLOWUP') {
              setActiveTab('cost_sheet_share');
              setActiveCostSheetShareSubTab('need_to_followup');
              setSearchQuery(mobile || cust || id);
            } else {
              setActiveTab('cost_sheet_share');
              setActiveCostSheetShareSubTab('individual_cost_sheets');
              setSearchQuery(id || mobile || cust);
            }
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 6. VISITS
    ([...(scheduledVisits || []), ...(visitPlans || [])]).forEach((v: any) => {
      const id = (v.visitId || v.visitPlanId || v.visitScheduleId || v.id || '').toString();
      const cust = (v.customerName || '').toString();
      const mobile = (v.mobile || v.customerMobile || '').toString();
      const pCode = (v.propertyCode || (v.stops && v.stops[0]?.propertyCode) || '').toString();
      const prop = (v.propertyTitle || (v.stops && v.stops[0]?.propertyTitle) || '').toString();
      const date = (v.visitDate || '').toString();
      const status = (v.status || 'SCHEDULED').toString();
      const stUp = status.toUpperCase();

      const isDone = isVisitDoneRecord(v);
      const visitPageLocation = stUp === 'SENT_TO_FOLLOWUP' || stUp === 'FOLLOWUP'
        ? 'Visit Management → Need to Followup'
        : stUp === 'NOT_INTERESTED'
          ? 'Lead Management → Not Interested'
          : isDone
            ? 'Visit Management → Visit Done'
            : (stUp === 'OTP_VERIFIED' || v.otpVerified)
              ? 'Visit Management → OTP Verification & Check-In'
              : 'Visit Management → Scheduled Site Visits';

      if (matchesQuery(id, cust, mobile, pCode, prop, date, status, v.costSheetId, v.customerNumber, v.customerId, v.notes, v.remarks)) {
        results.push({
          id: id,
          category: 'Visit',
          pageLocation: visitPageLocation,
          icon: '📅',
          title: cust ? `${cust} • ${id}` : `Site Visit #${id}`,
          subtitle: `📞 ${mobile || 'N/A'} • 🗓️ ${date || 'Scheduled'} • 🏢 ${prop || pCode || 'Site'}`,
          badge: status,
          badgeColor: '#06b6d4',
          action: () => {
            if (stUp === 'NOT_INTERESTED') {
              setActiveTab('lead_management');
              setActiveLeadSubTab('lead_ingestion');
              setLeadViewMode('inbox');
              setLeadSourceFilter('ALL');
              setLeadPriorityFilter('ALL');
              setLeadStatusFilter('ALL');
              setLeadInboxTab('not_interested');
              setSearchQuery(mobile || cust || id);
            } else if (stUp === 'SENT_TO_FOLLOWUP' || stUp === 'FOLLOWUP') {
              setActiveTab('visit_management');
              setActiveVisitSubTab('need_to_followup');
              setSearchQuery(mobile || cust || id);
            } else if (isDone) {
              setActiveTab('visit_management');
              setActiveVisitSubTab('visit_done');
              setSearchQuery(id || mobile || cust);
            } else if (stUp === 'OTP_VERIFIED' || v.otpVerified) {
              setActiveTab('visit_management');
              setActiveVisitSubTab('visit_otp_checkin');
              setSearchQuery(id || mobile || cust);
            } else {
              setActiveTab('visit_management');
              setActiveVisitSubTab('visit_scheduler');
              setSearchQuery(id || mobile || cust);
            }
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 6B. FOLLOW-UPS (COST SHEET & VISIT MANAGEMENT)
    (followups || []).forEach((fol: any) => {
      if (!fol) return;
      const id = String(fol.id || '').trim();
      if (!id) return;
      const isCsFol =
        fol.followup_category === 'COST_SHEET' ||
        String(fol.visitScheduleId || '').trim() === 'N/A (Cost Sheet)' ||
        (!fol.followup_category && id.toUpperCase().startsWith('FOL-CS-'));
      const cust = String(fol.customerName || '').trim();
      const custNo = String(fol.customerNumber || '').trim();
      const mobile = String(fol.customerMobile || '').trim();
      const prop = String(fol.propertyTitle || '').trim();
      const pCode = String(fol.propertyCode || '').trim();
      const csIdsStr = Array.isArray(fol.costSheetIds) && fol.costSheetIds.length > 0
        ? fol.costSheetIds.join(', ')
        : String(fol.costSheetId || '');
      const visitId = String(fol.visitScheduleId || '').trim();
      const status = String(fol.status || 'PENDING').trim();
      const notes = String(fol.remarks || fol.notes || '').trim();

      if (matchesQuery(id, fol.linkedVisitFollowupId, cust, custNo, mobile, prop, pCode, csIdsStr, visitId, status, notes)) {
        results.push({
          id,
          category: 'Follow-up',
          pageLocation: isCsFol ? 'Cost Sheet Sharing → Need to Followup' : 'Visit Management → Need to Followup',
          icon: '📌',
          title: cust ? `${cust} • ${id}` : `Follow-up #${id}`,
          subtitle: `📞 ${mobile || 'N/A'} • ${csIdsStr || visitId || prop || 'Follow-up'} • 📅 ${fol.followupDate || ''}`,
          badge: status,
          badgeColor: '#f59e0b',
          action: () => {
            setSearchQuery(id);
            if (isCsFol) {
              setActiveTab('cost_sheet_share');
              setActiveCostSheetShareSubTab('need_to_followup');
            } else {
              setActiveTab('visit_management');
              setActiveVisitSubTab('need_to_followup');
            }
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 7. AGREEMENTS
    (agreements || []).forEach((ag: any) => {
      const id = (ag.agreement_code || ag.agreementId || ag.id || '').toString();
      const cust = (ag.customerName || ag.client_name || ag.customer_name || '').toString();
      const mobile = (ag.mobile || ag.customerMobile || '').toString();
      const code = (ag.propertyCode || ag.property_code || '').toString();
      const status = (ag.status || 'EXECUTED').toString();

      if (matchesQuery(id, cust, mobile, code, status, ag.customerNumber, ag.customer_number, ag.propertyTitle, ag.property_title)) {
        results.push({
          id: id,
          category: 'Agreement',
          pageLocation: 'Agreement Management',
          icon: '📜',
          title: cust ? `${cust} • ${id}` : `Agreement #${id}`,
          subtitle: `📞 ${mobile || 'N/A'} • 🏢 ${code || 'N/A'}`,
          badge: status,
          badgeColor: '#6366f1',
          action: () => {
            setActiveTab('agreement_management');
            setSearchQuery(id || mobile || cust);
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 8. BOOKINGS
    (bookings || []).forEach((b: any) => {
      const id = (b.booking_code || b.bookingId || b.id || '').toString();
      const cust = (b.customer_name || b.customerName || b.buyerName || '').toString();
      const mobile = (b.customer_mobile || b.mobile || '').toString();
      const pCode = (b.property_code || b.propertyCode || '').toString();
      const unit = (b.flat_no || b.unitNo || b.flatNo || '').toString();
      const status = (b.status || 'CONFIRMED').toString();

      if (matchesQuery(id, cust, mobile, pCode, unit, status, b.customer_number, b.customerNumber, b.property_title, b.propertyTitle)) {
        results.push({
          id: id,
          category: 'Booking',
          pageLocation: 'Booking Management',
          icon: '🎟️',
          title: cust ? `${cust} • ${id}` : `Booking #${id}`,
          subtitle: `📞 ${mobile || 'N/A'} • 🏢 ${pCode || 'Unit'} ${unit}`,
          badge: status,
          badgeColor: '#8b5cf6',
          action: () => {
            setActiveTab('booking_management');
            setSearchQuery(id || mobile || cust);
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 9. BILLING / INVOICES
    (invoices || []).forEach((inv: any) => {
      const id = (inv.invoice_number || inv.invoiceNumber || inv.id || '').toString();
      const cust = (inv.customer_name || inv.customerName || inv.developer_name || inv.clientName || '').toString();
      const mobile = (inv.customer_mobile || inv.developer_mobile || inv.mobile || '').toString();
      const amt = (inv.total_invoice_amount || inv.totalAmount || inv.amount || '').toString();
      const status = (inv.payment_status || inv.status || 'UNPAID_PENDING').toString();
      const prop = (inv.property_title || inv.property_code || '').toString();
      const payRef = (inv.payment_ref || '').toString();

      if (matchesQuery(id, cust, mobile, amt, status, prop, payRef, inv.customer_number, inv.property_code)) {
        results.push({
          id: id,
          category: 'Billing',
          pageLocation: 'Billing Management',
          icon: '💳',
          title: cust ? `${cust} • ${id}` : `Invoice #${id}`,
          subtitle: `📞 ${mobile || 'N/A'} • 💰 ₹${amt}${prop ? ` • 🏢 ${prop}` : ''}`,
          badge: status,
          badgeColor: '#14b8a6',
          action: () => {
            setActiveTab('billing_management');
            setSearchQuery(id || mobile || cust);
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 10. PROPERTY SOURCING REQUESTS
    (sourcingRequests || []).forEach((sr: any) => {
      const id = (sr.requestId || sr.id || '').toString();
      const cust = (sr.customerName || sr.name || '').toString();
      const mobile = (sr.mobile || sr.phone || '').toString();
      const loc = (sr.preferredLocality || sr.locality || '').toString();
      const status = (sr.status || 'OPEN').toString();

      if (matchesQuery(id, cust, mobile, loc, status, sr.customerNumber, sr.propertyTitle, sr.notes)) {
        results.push({
          id: id,
          category: 'Sourcing',
          pageLocation: 'Property Sourcing Requests',
          icon: '📋',
          title: cust ? `${cust} • ${id}` : `Sourcing #${id}`,
          subtitle: `📞 ${mobile || 'N/A'} • 📍 ${loc || 'N/A'}`,
          badge: status,
          badgeColor: '#f97316',
          action: () => {
            setActiveTab('property_sourcing');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // 11. RECYCLE BIN
    (recycledItems || []).forEach((r: any) => {
      const orig = r.originalData || {};
      const id = (orig.property_code || orig.code || orig.lead_number || orig.customer_number || r.id || '').toString();
      const title = (r.title || orig.title || orig.name || orig.customer_name || id).toString();
      const mobile = (orig.mobile || orig.phone || orig.developer_mobile || '').toString();
      const cat = (r.category || r.type || 'Item').toString();

      if (matchesQuery(id, title, mobile, cat, r.id)) {
        results.push({
          id: id || r.id,
          category: 'Recycle Bin',
          pageLocation: 'Recycle Bin (Deleted Items)',
          icon: '🗑️',
          title: title,
          subtitle: `${cat} • ${id}${mobile ? ` • 📞 ${mobile}` : ''}`,
          badge: 'DELETED',
          badgeColor: '#ef4444',
          action: () => {
            setActiveTab('recycle_bin');
            setIsSearchFocused(false);
          }
        });
      }
    });

    // If user didn't search a specific document prefix, show each customer ONLY in their current live stage
    const isSpecificDocQuery = /^(cost-sheet-|fol-|srm-(mat|inv|agr|bkg|vs|lead|cus|prop|proj|dev)-)/i.test(q);
    if (isSpecificDocQuery) {
      return results;
    }

    const getStageRank = (r: (typeof results)[number]): number => {
      const b = String(r.badge || '').toUpperCase();
      if (r.category === 'Booking') return 80;
      if (r.category === 'Billing') return 70;
      if (r.category === 'Agreement') return 60;
      if (r.category === 'Follow-up') return 58;
      if (r.category === 'Visit') {
        if (b === 'NOT_INTERESTED') return 22;
        if (b === 'SENT_TO_FOLLOWUP' || b === 'FOLLOWUP') return 57;
        return 55;
      }
      if (r.category === 'Cost Sheet') {
        if (b === 'CONVERTED_TO_VISIT' || b === 'NOT_INTERESTED' || b === 'CANCELLED' || b === 'SHIFTED_TO_MATCHING') return 5;
        if (b === 'SENT_TO_FOLLOWUP') return 50;
        return 48;
      }
      if (r.category === 'Sourcing') {
        if (b === 'SENT_TO_MATCHING' || b === 'COMPLETED' || b === 'CANCELLED') return 6;
        return 46;
      }
      if (r.category === 'Match') {
        if (
          r.pageLocation !== 'Matching Management → AI Matching Engine' ||
          b === 'COST_SHEET_CREATED' ||
          b === 'CONVERTED' ||
          b === 'CANCELLED' ||
          b === 'NOT_INTERESTED'
        ) return 4;
        return 45;
      }
      if (r.category === 'Lead') return b === 'NOT_INTERESTED' ? 25 : 20;
      if (r.category === 'Customer') return 10;
      if (r.category === 'Recycle Bin') return 1;
      return 0;
    };

    const extractCustomerKey = (r: (typeof results)[number]): string => {
      const mobMatch = String(r.subtitle || '').match(/📞\s*([+\d\s-]{7,})/);
      if (mobMatch) {
        const digits = mobMatch[1].replace(/\D/g, '');
        if (digits.length >= 10) return `mob:${digits.slice(-10)}`;
        if (digits.length >= 7) return `mob:${digits}`;
      }
      const rawName = String(r.title || '').split('•')[0].split('(')[0].trim().toLowerCase();
      if (rawName && !rawName.startsWith('cost sheet #') && !rawName.startsWith('site visit #') && !rawName.startsWith('match #')) {
        return `name:${rawName}`;
      }
      return `id:${r.category}:${r.id}`;
    };

    const nonCustomerResults: typeof results = [];
    const bestByCustomer = new Map<string, { item: (typeof results)[number]; rank: number }>();

    results.forEach((r) => {
      if (r.category === 'Property' || r.category === 'Project') {
        nonCustomerResults.push(r);
        return;
      }
      const key = extractCustomerKey(r);
      const rank = getStageRank(r);
      const existing = bestByCustomer.get(key);
      if (!existing || rank > existing.rank) {
        bestByCustomer.set(key, { item: r, rank });
      }
    });

    return [
      ...nonCustomerResults,
      ...Array.from(bestByCustomer.values())
        .sort((a, b) => b.rank - a.rank)
        .map(v => v.item)
    ];
  }, [properties, developers, customers, leadsList, matchingRequestsQueue, individualCostSheets, scheduledVisits, visitPlans, followups, agreements, bookings, invoices, sourcingRequests, recycledItems]);

  const universalSearchResults = useMemo(
    () => computeUniversalSearchMatches(searchQuery),
    [computeUniversalSearchMatches, searchQuery]
  );

  // Resolve the EXACT live storage location & one-click navigation action for every Call Alert
  // using the same Universal Search ranking engine (Booking > Billing > Agreement > Follow-up > Visit > Cost Sheet > Match > Lead > Customer)
  const alertLiveMatchMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeUniversalSearchMatches>[number]>();
    (uniqueNotifications || []).forEach((notif: any) => {
      if (!notif || !notif.id) return;
      const mobDigits = String(notif.mobile || '').replace(/\D/g, '');
      const custNo = String(notif.customer_number || '').trim();
      const custName = String(notif.customer_name || '').trim();
      const isGenericName = /^(customer|lead|site visitor|registered customer|website inquirer)$/i.test(custName);
      const docId = String(notif.followupId || notif.site_visit_code || notif.leadNumber || notif.searchKey || '').trim();

      const lookupKey =
        mobDigits.length >= 10
          ? mobDigits.slice(-10)
          : custNo
            ? custNo
            : (custName && !isGenericName)
              ? custName
              : docId;

      if (!lookupKey) return;
      const matches = computeUniversalSearchMatches(lookupKey).filter(
        r => r.category !== 'Property' && r.category !== 'Project'
      );

      // For a Lead alert: if the customer is already active in a live downstream stage (Booking/Billing/Agreement/Follow-up/Visit/Cost Sheet/Sourcing/Match),
      // point directly to that active stage; otherwise point to their exact Lead Management tab.
      if (notif.sourceType === 'LEAD') {
        const activeDownstream = matches[0] && ['Booking', 'Billing', 'Agreement', 'Follow-up', 'Visit', 'Cost Sheet', 'Sourcing', 'Match'].includes(matches[0].category)
          ? matches[0]
          : null;
        if (activeDownstream) {
          map.set(notif.id, activeDownstream);
          return;
        }
        if (!notif.movedOutOfLeadVault) {
          const leadKey = String(notif.leadNumber || notif.leadId || '').trim().toLowerCase();
          const leadMob = mobDigits.length >= 10 ? mobDigits.slice(-10) : mobDigits;
          const matchedLead = (leadsList || []).find((l: any) => {
            if (!l) return false;
            const lCode = String(l.lead_number || l.lead_id || l.id || '').trim().toLowerCase();
            const lMobDigits = String(l.mobile || l.phone || '').replace(/\D/g, '');
            const lMob = lMobDigits.length >= 10 ? lMobDigits.slice(-10) : lMobDigits;
            return (leadKey && lCode && lCode === leadKey) || (leadMob.length >= 7 && lMob && lMob === leadMob);
          });
          if (matchedLead) {
            const id = String(matchedLead.lead_number || matchedLead.lead_id || matchedLead.id || '');
            const status = String(matchedLead.call_disposition || matchedLead.lead_status || matchedLead.status || 'ACTIVE');
            const targetTab = notif.targetLeadTab || 'all';
            const tabLabel = targetTab === 'no_response' ? 'No Response'
              : targetTab === 'call_back_later' ? 'Call Back Later'
              : targetTab === 'pending_call' ? 'Pending Call'
              : targetTab === 'overdue_followups' ? 'Overdue Follow-ups'
              : targetTab === 'today_followups' ? "Today's Follow-ups"
              : 'All Leads';
            map.set(notif.id, {
              id,
              category: 'Lead',
              pageLocation: `Lead Management → ${tabLabel}`,
              icon: '🎯',
              title: String(matchedLead.customer_name || matchedLead.name || notif.customer_name || id),
              subtitle: `${id} • 📞 ${matchedLead.mobile || matchedLead.phone || notif.mobile || 'N/A'}`,
              badge: status,
              badgeColor: status.toUpperCase().includes('HOT') ? '#ef4444' : '#f59e0b',
              action: () => {
                setActiveTab('lead_management');
                setActiveLeadSubTab('lead_ingestion');
                setLeadViewMode('inbox');
                setLeadSourceFilter('ALL');
                setLeadPriorityFilter('ALL');
                setLeadStatusFilter('ALL');
                setLeadInboxTab(targetTab as any);
                setSearchQuery(id || String(matchedLead.mobile || matchedLead.phone || notif.customer_name || ''));
                setIsSearchFocused(false);
              }
            });
            return;
          }
        }
      }

      // For an explicit Follow-up or Site Visit alert, prefer that exact document when present
      if (notif.sourceType === 'FOLLOWUP' && notif.followupId) {
        const folIdLower = String(notif.followupId).trim().toLowerCase();
        const folCandidates = computeUniversalSearchMatches(String(notif.followupId)).filter(r => r.category === 'Follow-up');
        const exactFol = folCandidates.find(r => String(r.id).trim().toLowerCase() === folIdLower) || folCandidates[0];
        if (exactFol && (!matches[0] || !['Booking', 'Billing', 'Agreement'].includes(matches[0].category))) {
          map.set(notif.id, exactFol);
          return;
        }
      }
      if (notif.sourceType === 'VISIT' && notif.site_visit_code) {
        const visitIdLower = String(notif.site_visit_code).trim().toLowerCase();
        const visitCandidates = computeUniversalSearchMatches(String(notif.site_visit_code)).filter(r => r.category === 'Visit');
        const exactVisit = visitCandidates.find(r => String(r.id).trim().toLowerCase() === visitIdLower) || visitCandidates[0];
        if (exactVisit && (!matches[0] || !['Booking', 'Billing', 'Agreement', 'Follow-up'].includes(matches[0].category))) {
          map.set(notif.id, exactVisit);
          return;
        }
      }

      if (matches.length > 0) {
        map.set(notif.id, matches[0]);
      }
    });
    return map;
  }, [uniqueNotifications, computeUniversalSearchMatches, leadsList]);

  const filteredUniversalResults = useMemo(() => {
    if (searchCategoryFilter === 'ALL') return universalSearchResults;
    if (searchCategoryFilter === 'Need to Followup' || searchCategoryFilter === 'Follow-up') {
      return universalSearchResults.filter(r => r.category === 'Follow-up' || r.pageLocation.includes('Need to Followup'));
    }
    return universalSearchResults.filter(r => r.category === searchCategoryFilter);
  }, [universalSearchResults, searchCategoryFilter]);

  const searchCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: universalSearchResults.length };
    universalSearchResults.forEach(r => {
      counts[r.category] = (counts[r.category] || 0) + 1;
      if (r.category === 'Follow-up' || r.pageLocation.includes('Need to Followup')) {
        counts['Need to Followup'] = (counts['Need to Followup'] || 0) + 1;
      }
    });
    return counts;
  }, [universalSearchResults]);

  // VISIT SATISFACTION, REQUIREMENT UPDATE & ALTERNATIVE PROPERTY RECOMMENDATION STATES
  const [showUpdateRequirementModal, setShowUpdateRequirementModal] = useState<{ open: boolean; customer: any } | null>(null);
  const [showAlternativePropertyModal, setShowAlternativePropertyModal] = useState<{ open: boolean; customer: any; currentProperty: any } | null>(null);

  const [billingInvoiceCategory, setBillingInvoiceCategory] = useState<string>('CUSTOMER');
  const [bankDetails, setBankDetails] = useState<any[]>([]);

  // Forms
  const [newUserForm, setNewUserForm] = useState<any>({ username: '', full_name: '', email: '', password: '', mobile: '', role: 'SALES_EXEC', branch_name: 'Head Office (Kolkata)', department: 'Sales Operations', team_name: 'Corporate Leadership Squad', manager_name: 'Avishek Das (Super Admin)' });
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
      branch_name: t.branch_name || 'Head Office (Kolkata)',
      department: t.department || 'Sales Operations',
      leader_name: t.leader_name || 'Avishek Das (Super Admin)',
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
    const nowStr = formatDateTimeDDMMYYYY(new Date());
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
    const targetInvNo = (urlParams.get('inv') || urlParams.get('pay_inv') || '').trim();
    const rawAmtParam = urlParams.get('amt');
    const parsedAmt = rawAmtParam ? parseFloat(String(rawAmtParam).replace(/[^0-9.]/g, '')) : NaN;
    const requestedAmount = !isNaN(parsedAmt) && parsedAmt > 0 ? parsedAmt : undefined;
    const matchedInv = targetInvNo ? invoices.find(i => i.invoice_number === targetInvNo) : undefined;

    return (
      <React.Suspense fallback={<div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Payment Portal...</div>}>
        <PublicInvoiceCheckoutView
          invoiceNumber={targetInvNo}
          requestedAmount={requestedAmount}
          initialInvoice={matchedInv}
          bankDetails={bankDetails}
          apiBaseUrl={getBackendApiUrl('')}
          onPaymentProofSubmitted={(submittedInvNo, refData) => {
            setInvoices(prev => prev.map(i =>
              i.invoice_number === submittedInvNo
                ? {
                    ...i,
                    payment_status: 'VERIFICATION_PENDING',
                    payment_mode: refData.payment_mode,
                    payment_ref: refData.payment_ref,
                    payer_name: refData.payer_name,
                    payer_upi_id: refData.payer_upi_id,
                    payment_submitted_at: refData.payment_submitted_at
                  }
                : i
            ));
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
    <div style={{ display: 'flex', minHeight: '100vh', width: '100%', maxWidth: '100vw', overflowX: 'clip', background: isLight ? '#f8fafc' : '#0b0f19', color: isLight ? '#0f172a' : '#f1f5f9', transition: 'background 0.3s ease, color 0.3s ease' }}>
      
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
        <div style={{ padding: '16px 20px', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <img 
              src="/swaramayi-logo.png" 
              alt="Swaramayi Real Estate Logo" 
              style={{ height: '48px', objectFit: 'contain', background: '#ffffff', padding: '4px 8px', borderRadius: '10px', boxShadow: '0 2px 10px rgba(0,0,0,0.3)', flexShrink: 0 }} 
            />
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0, lineHeight: '1.2' }}>SWARAMAYI CRM</h1>
              <p style={{ fontSize: '0.68rem', color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '800', margin: 0 }}>REAL ESTATE MARKETING</p>
            </div>
          </div>
          {isMobile && (
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              title="Close Menu"
              aria-label="Close Menu"
              style={{
                background: isLight ? '#f1f5f9' : '#1e293b',
                color: isLight ? '#0f172a' : '#ffffff',
                border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                borderRadius: '8px',
                width: '34px',
                height: '34px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              <X size={18} />
            </button>
          )}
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
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, width: '100%', maxWidth: '100%', overflowX: 'clip' }}>
        
        {/* TOP CONTROL HEADER */}
        <header style={{ position: 'sticky', top: 0, zIndex: 900, width: '100%', maxWidth: '100%', boxSizing: 'border-box', background: isLight ? '#ffffff' : '#0f172a', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: isMobile ? '8px 12px' : '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: isMobile ? '8px' : '12px', flexWrap: 'wrap' }}>
          {isMobile && (
            <button 
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
              style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
              title="Toggle Mobile Navigation Menu"
            >
              <Menu size={20} />
            </button>
          )}
          <div style={{ position: 'relative', flex: isMobile ? '1 1 0%' : '1 1 320px', minWidth: 0, maxWidth: isMobile ? '100%' : '520px' }}>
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
                  } else if (q.startsWith('FOL-CS-')) {
                    setActiveTab('cost_sheet_share');
                    setActiveCostSheetShareSubTab('need_to_followup');
                  } else if (q.startsWith('FOL-')) {
                    setActiveTab('visit_management');
                    setActiveVisitSubTab('need_to_followup');
                  } else if (q.startsWith('VD-') || q.startsWith('VISIT-DONE')) {
                    setActiveTab('visit_management');
                    setActiveVisitSubTab('visit_done');
                  } else if (q.startsWith('SRM-VS-') || q.startsWith('VIS-')) {
                    const isDone = [...(scheduledVisits || []), ...(visitPlans || [])].some((v: any) => {
                      if (!isVisitDoneRecord(v)) return false;
                      const csAsVs = typeof v?.costSheetId === 'string' && v.costSheetId.toUpperCase().startsWith('COST-SHEET-')
                        ? v.costSheetId.toUpperCase().replace('COST-SHEET-', 'SRM-VS-')
                        : '';
                      const ids = [v?.visitId, v?.visitPlanId, v?.visitScheduleId, v?.id, csAsVs]
                        .filter(Boolean)
                        .map((x: any) => String(x).trim().toUpperCase());
                      return ids.some((vid) => vid.includes(q));
                    });
                    setActiveTab('visit_management');
                    setActiveVisitSubTab(isDone ? 'visit_done' : 'visit_scheduler');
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
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '8px', background: isLight ? '#ffffff' : '#0f172a', border: '1px solid #0284c7', borderRadius: '12px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5), 0 8px 10px -6px rgba(0,0,0,0.5)', zIndex: 99999, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: 'min(520px, calc(100vh - 120px))' }}>
                  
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
                        {['ALL', 'Need to Followup', 'Property', 'Project', 'Customer', 'Lead', 'Match', 'Cost Sheet', 'Visit', 'Agreement', 'Booking', 'Billing', 'Sourcing', 'Recycle Bin'].map(cat => {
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
                                background: isActive ? '#0284c7' : (cat === 'Need to Followup' ? 'rgba(245, 158, 11, 0.18)' : (isLight ? '#ffffff' : '#0f172a')),
                                color: isActive ? '#ffffff' : (cat === 'Need to Followup' ? '#fbbf24' : (isLight ? '#475569' : '#94a3b8')),
                                fontSize: '0.72rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              {cat === 'ALL' ? '🌐 All' : cat === 'Need to Followup' ? '📌 Need to Followup' : cat} ({count})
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
                              <span style={{ fontSize: '0.7rem', fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8', marginTop: '3px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                📂 Stored in: {res.pageLocation}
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

          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '6px' : '8px', width: isMobile ? '100%' : 'auto', maxWidth: '100%', minWidth: 0, justifyContent: isMobile ? 'space-between' : 'flex-end', flexWrap: 'wrap' }}>

            {/* 🔔 LIVE DYNAMIC FOLLOW-UP CALL ALERTS NOTIFICATION BELL */}
            <div ref={callAlertsWrapperRef} style={{ position: 'relative', flex: isMobile ? '1 1 auto' : 'none', minWidth: 0, display: 'flex' }}>
              <button
                type="button"
                onClick={() => setShowNotificationDrawer(!showNotificationDrawer)}
                style={{
                  width: isMobile ? '100%' : 'auto',
                  justifyContent: 'center',
                  background: overdueAlertCount > 0 ? 'rgba(239, 68, 68, 0.2)' : (uniqueNotifications.length > 0 ? 'rgba(245, 158, 11, 0.18)' : (isLight ? '#f1f5f9' : '#1e293b')),
                  color: overdueAlertCount > 0 ? '#ef4444' : (uniqueNotifications.length > 0 ? '#f59e0b' : (isLight ? '#0284c7' : '#38bdf8')),
                  border: overdueAlertCount > 0 ? '1px solid #ef4444' : (uniqueNotifications.length > 0 ? '1px solid #f59e0b' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155')),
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
                title={`${overdueAlertCount} Overdue • ${todayAlertCount} Due Today`}
              >
                <PhoneCall size={14} color={overdueAlertCount > 0 ? '#ef4444' : (uniqueNotifications.length > 0 ? '#f59e0b' : '#38bdf8')} />
                <span>{isMobile ? 'Alerts' : 'Call Alerts'}</span>
                {uniqueNotifications.length > 0 && (
                  <span style={{ background: overdueAlertCount > 0 ? '#ef4444' : '#f59e0b', color: '#ffffff', fontSize: '0.68rem', fontWeight: '900', padding: '1px 6px', borderRadius: '10px', marginLeft: '2px' }}>
                    {uniqueNotifications.length}
                  </span>
                )}
              </button>

              {/* DROPDOWN MENU */}
              {showNotificationDrawer && (
                <div style={{ position: 'absolute', left: alignAlertLeft ? 0 : 'auto', right: alignAlertLeft ? 'auto' : 0, top: '42px', width: isMobile ? 'min(340px, calc(100vw - 24px))' : 'min(420px, calc(100vw - 320px))', maxHeight: 'calc(100vh - 140px)', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.4)', zIndex: 1000, padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '8px', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <PhoneCall size={16} color="#38bdf8" />
                      <h4 style={{ fontSize: '0.88rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                        LIVE CALL ALERTS
                      </h4>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.68rem', fontWeight: '800' }}>
                      {overdueAlertCount > 0 && (
                        <span style={{ background: 'rgba(239,68,68,0.18)', color: '#ef4444', padding: '2px 7px', borderRadius: '10px' }}>
                          {overdueAlertCount} Overdue
                        </span>
                      )}
                      {todayAlertCount > 0 && (
                        <span style={{ background: 'rgba(245,158,11,0.18)', color: '#f59e0b', padding: '2px 7px', borderRadius: '10px' }}>
                          {todayAlertCount} Today
                        </span>
                      )}
                      {uniqueNotifications.length === 0 && (
                        <span style={{ color: '#22c55e' }}>0 Active</span>
                      )}
                    </div>
                  </div>

                  {/* DYNAMIC FILTER TABS */}
                  {uniqueNotifications.length > 0 && (
                    <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '2px' }}>
                      {([
                        { key: 'ALL', label: `All (${uniqueNotifications.length})` },
                        { key: 'OVERDUE', label: `Overdue (${overdueAlertCount})` },
                        { key: 'TODAY', label: `Today (${todayAlertCount})` },
                        { key: 'FOLLOWUP', label: `Follow-ups (${uniqueNotifications.filter(n => n.sourceType === 'FOLLOWUP').length})` },
                        { key: 'LEAD', label: `Leads (${uniqueNotifications.filter(n => n.sourceType === 'LEAD').length})` },
                        { key: 'VISIT', label: `Visits (${uniqueNotifications.filter(n => n.sourceType === 'VISIT').length})` }
                      ] as const).map(tab => {
                        const isActive = alertFilterTab === tab.key;
                        if (tab.key !== 'ALL' && tab.label.endsWith('(0)')) return null;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setAlertFilterTab(tab.key)}
                            style={{
                              padding: '3px 8px',
                              borderRadius: '12px',
                              border: isActive ? '1px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                              background: isActive ? '#0284c7' : (isLight ? '#f8fafc' : '#0f172a'),
                              color: isActive ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                              fontSize: '0.68rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div style={{ flex: '1 1 auto', minHeight: 0, maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {filteredAlerts.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '20px', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.8rem' }}>
                        🎉 No active call alerts in this view!
                      </div>
                    ) : (
                      filteredAlerts.map(notif => {
                        const liveMatch = alertLiveMatchMap.get(notif.id);
                        const displayStoredLocation = liveMatch?.pageLocation || notif.storageLocation;
                        const recordId = notif.leadNumber || notif.followupId || notif.site_visit_code || liveMatch?.id || notif.customer_number || '';
                        return (
                        <div key={notif.id} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: notif.isOverdue ? '1px solid #ef4444' : '1px solid #0284c7', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                              <span style={{ fontSize: '0.62rem', fontWeight: '900', color: notif.isOverdue ? '#f87171' : '#fbbf24', letterSpacing: '0.4px' }}>
                                {notif.sourceLabel}{liveMatch?.badge ? ` • ${liveMatch.badge}` : ''}
                              </span>
                              <strong style={{ fontSize: '0.78rem', color: notif.isOverdue ? '#f87171' : '#38bdf8' }}>
                                {notif.isOverdue ? '⚠️ ' : '📞 '}{notif.title}
                              </strong>
                            </div>
                            <span style={{ fontSize: '0.66rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap', flexShrink: 0 }}>
                              📅 {notif.displayDate || formatDateDDMMYYYY(notif.scheduled_date, notif.scheduled_date || '')}{notif.displayTime ? ` • ${notif.displayTime}` : ''}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700' }}>
                            👤 {notif.customer_name}{notif.mobile ? <> — <a href={`tel:${notif.mobile}`} style={{ color: '#38bdf8', textDecoration: 'none' }}>{notif.mobile}</a></> : ''}
                          </div>
                          {notif.message && (
                            <div style={{ fontSize: '0.71rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic' }}>
                              "{notif.message}"
                            </div>
                          )}
                          {displayStoredLocation && (
                            <div style={{ fontSize: '0.67rem', color: isLight ? '#0369a1' : '#7dd3fc', fontWeight: '700', background: isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.14)', border: isLight ? '1px solid #bae6fd' : '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '4px', padding: '3px 6px' }}>
                              📂 Stored in: {displayStoredLocation}{recordId ? ` (${recordId})` : ''}
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: '6px', marginTop: '3px' }}>
                            {notif.mobile && (
                              <a
                                href={`tel:${notif.mobile}`}
                                style={{ background: '#16a34a', color: '#ffffff', textDecoration: 'none', padding: '4px 9px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}
                              >
                                📞 Call
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenAlertRecord(notif, liveMatch)}
                              style={{ flex: 1, background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer' }}
                              title={displayStoredLocation ? `Open directly in ${displayStoredLocation}` : 'Open record'}
                            >
                              View Record
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCompleteAlert(notif)}
                              style={{ background: 'rgba(34, 197, 94, 0.16)', color: '#22c55e', border: '1px solid #22c55e', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer', flexShrink: 0 }}
                              title="Mark this follow-up alert as Done"
                            >
                              ✓ Done
                            </button>
                          </div>
                        </div>
                        );
                      })
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '8px', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const dynamicIds = uniqueNotifications.map(n => n.id);
                        persistDismissedAlert(dynamicIds);
                        if (systemNotifications.length > 0) {
                          setSystemNotifications([]);
                          syncAllToMongoDB({ notifications: [] });
                        }
                      }}
                      style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer' }}
                    >
                      Dismiss All Alerts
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
            <MainDashboardView
              isLight={isLight}
              windowWidth={windowWidth}
              isMobile={isMobile}
              currentRole={currentRole}
              dateFilter={dateFilter}
              setDateFilter={setDateFilter}
              branchFilter={branchFilter}
              setBranchFilter={setBranchFilter}
              teamFilter={teamFilter}
              setTeamFilter={setTeamFilter}
              salespersonFilter={salespersonFilter}
              setSalespersonFilter={setSalespersonFilter}
              followupSubTab={followupSubTab}
              setFollowupSubTab={setFollowupSubTab}
              customers={customers}
              leadsList={leadsList}
              properties={properties}
              developers={developers}
              bookings={bookings}
              invoices={invoices}
              siteVisits={siteVisits}
              visitPlans={visitPlans}
              scheduledVisits={scheduledVisits}
              followups={followups}
              recycledItems={recycledItems}
              branches={branches}
              teams={teams}
              users={users}
              dynamicSalesExecutives={dynamicSalesExecutives}
              matchingRequestsQueue={matchingRequestsQueue}
              individualCostSheets={individualCostSheets}
              costSheetShares={costSheetShares}
              handleOpenLeadModal={handleOpenLeadModal}
              openDrillDown={openDrillDown}
              dedupeCustomerList={dedupeCustomerList}
              setActiveTab={setActiveTab}
              setActiveProjectSubTab={setActiveProjectSubTab}
              setActiveCustomerSubTab={setActiveCustomerSubTab}
              setActiveMatchingSubTab={setActiveMatchingSubTab}
              setActiveLeadSubTab={setActiveLeadSubTab}
              setLeadInboxTab={setLeadInboxTab}
              setLeadPriorityFilter={setLeadPriorityFilter}
              setLeadStatusFilter={setLeadStatusFilter}
              setActiveVisitSubTab={setActiveVisitSubTab}
              setVisitDonePriorityFilter={setVisitDonePriorityFilter}
              setPropertyStatusFilter={setPropertyStatusFilter}
              setBillingStatusFilter={setBillingStatusFilter}
            />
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              propertyStatusFilter={propertyStatusFilter}
              setPropertyStatusFilter={setPropertyStatusFilter}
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
              verifiedDevProjectsList={verifiedDevProjectsList}
              setVerifiedDevProjectsList={handleSetVerifiedDevProjectsList}
              detectLocalityFromCoords={detectLocalityFromCoords}
              generateNextPropertyCode={generateNextPropertyCode}
              generateNextAgreementCode={generateNextAgreementCode}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              matchesSearchQuery={matchesSearchQuery}
              activeRadius={activeRadius}
              setActiveRadius={setActiveRadius}
              calculateIndividualCostSheet={calculateIndividualCostSheet}
              formatIndianRupees={formatIndianRupees}
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              matchingRequestsQueue={matchingRequestsQueue}
              setMatchingRequestsQueue={setMatchingRequestsQueue}
              setActiveMatchingSubTab={setActiveMatchingSubTab}
              individualCostSheets={individualCostSheets}
              costSheetShares={costSheetShares}
              scheduledVisits={scheduledVisits}
              onRecycleItem={handleRecycleItem}
              recycledItems={recycledItems}
              setRecycledItems={setRecycledItems}
              syncAllToMongoDB={syncAllToMongoDBVoid}
              bankDetails={bankDetails}
              setBankDetails={setBankDetails}
              setShowUpdateRequirementModal={setShowUpdateRequirementModal}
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
              upsertSingleRecord={upsertSingleRecord}
              selectedMatchingId={selectedMatchingId}
              setSelectedMatchingId={setSelectedMatchingId}
              customers={customers}
              properties={properties}
              setSelectedCust={setSelectedCust}
              setShowShiftToMatchingModal={setShowShiftToMatchingModal}
              setShowNotInterestedModal={setShowNotInterestedModal}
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
              visitDonePriorityFilter={visitDonePriorityFilter}
              setVisitDonePriorityFilter={setVisitDonePriorityFilter}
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
              developers={developers}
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
              setShowNotInterestedModal={setShowNotInterestedModal}
              handleReturnVisitToCostSheet={handleReturnVisitToCostSheet}
              bookings={bookings}
              setBookings={setBookings}
              setScheduledVisits={setScheduledVisits}
              setVisitPlans={setVisitPlans}
              setProperties={setProperties}
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              billingStatusFilter={billingStatusFilter}
              setBillingStatusFilter={setBillingStatusFilter}
              invoices={invoices}
              setInvoices={setInvoices}
              bookings={bookings}
              setBookings={setBookings}
              setActiveTab={setActiveTab}
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              syncAllToMongoDB={syncAllToMongoDBVoid}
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
              leadsList={leadsList}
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
        syncAllToMongoDB={syncAllToMongoDBVoid}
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
        developers={developers}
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
        syncAllToMongoDB={syncAllToMongoDBVoid}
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
          syncAllToMongoDB={syncAllToMongoDBVoid}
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
        liveStep2Duplicate={liveStep2Duplicate}
      />

      <NotInterestedModal
        modal={showNotInterestedModal}
        onClose={() => setShowNotInterestedModal(null)}
        isLight={isLight}
        leadsList={leadsList}
        setLeadsList={setLeadsList}
        customers={customers}
        setCustomers={setCustomers}
        individualCostSheets={individualCostSheets}
        setIndividualCostSheets={setIndividualCostSheets}
        scheduledVisits={scheduledVisits}
        setScheduledVisits={setScheduledVisits}
        visitPlans={visitPlans}
        setVisitPlans={setVisitPlans}
        syncAllToMongoDB={syncAllToMongoDBVoid}
        setActiveTab={setActiveTab}
        setLeadInboxTab={setLeadInboxTab}
      />

    </div>
  );
}

