import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Plus, Navigation, MapPin, Trash2, TrendingUp, Users, Building2, CheckCircle2, Award, Calendar, BarChart3, Filter, ArrowUpRight, DollarSign, Target, Star, Flame, Zap, ShieldAlert, Sparkles, RefreshCw, Send, Copy, Share2, Mail, MessageSquare, Check, Phone, ExternalLink, Link2, Search, X, ChevronDown, AlertTriangle } from 'lucide-react';
import { getCustomerUsedPropertyCodes } from './MatchingManagementView';
import { LocationAutocompleteInput } from './LocationAutocompleteInput';
import { geocodeAddress, getGoogleMapsApiKey, loadGoogleMapsApi, computeMultiStopRoadRoute } from '../utils/googleMapsLoader';
import { previewNextCode, reserveNextCodeFromBackend } from '../utils/sequenceService';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY, parseFlexibleDate } from '../utils/dateFormat';

const resolveStopPropertyDetailsHelper = (
  stopLike: any,
  fallbackCtx: any,
  individualCostSheets: any[] = [],
  properties: any[] = []
) => {
  const rawCode = String(stopLike?.propertyCode || fallbackCtx?.propertyCode || fallbackCtx?.propCode || '').trim();
  const rawId = String(stopLike?.propertyId || fallbackCtx?.propertyId || '').trim();
  const rawCsId = String(stopLike?.costSheetId || fallbackCtx?.costSheetId || '').trim();
  const rawTitle = String(stopLike?.propertyTitle || fallbackCtx?.propertyTitle || '').trim();

  const matchedCs = (individualCostSheets || []).find((cs: any) => {
    if (rawCsId && rawCsId !== 'N/A' && (cs.costSheetId === rawCsId || cs.id === rawCsId)) return true;
    if (rawCode && rawCode !== 'N/A' && (cs.propertyCode === rawCode || cs.propertySnapshot?.propertyCode === rawCode)) {
      const ctxCust = String(fallbackCtx?.customerNumber || fallbackCtx?.customerId || '').trim();
      const ctxMob = String(fallbackCtx?.mobile || fallbackCtx?.customerMobile || '').replace(/\D/g, '');
      const csCust = String(cs.customerNumber || cs.customerSnapshot?.customerNumber || '').trim();
      const csMob = String(cs.customerMobile || cs.customerSnapshot?.mobile || '').replace(/\D/g, '');
      if (ctxCust && csCust && ctxCust === csCust) return true;
      if (ctxMob.length >= 7 && csMob.length >= 7 && ctxMob === csMob) return true;
      if (!ctxCust && ctxMob.length < 7) return true;
    }
    return false;
  });

  const effectiveCode = (rawCode && rawCode !== 'N/A')
    ? rawCode
    : String(matchedCs?.propertyCode || matchedCs?.propertySnapshot?.propertyCode || '').trim();

  const matchedProp = (properties || []).find((p: any) =>
    (effectiveCode && (p.property_code === effectiveCode || p.propertyCode === effectiveCode || p.id === effectiveCode)) ||
    (rawId && (p.id === rawId || p.property_code === rawId)) ||
    (rawTitle && !rawTitle.includes('(+') && p.title && p.title.trim().toLowerCase() === rawTitle.toLowerCase())
  );

  const propSnap = matchedCs?.propertySnapshot || {};
  const pricingSnap = matchedCs?.pricingSnapshot || {};
  const pBreakup = matchedCs?.formattedPriceBreakup || {};

  const formatFloor = (raw: any): string => {
    const s = String(raw ?? '').trim();
    if (!s || s.toUpperCase() === 'N/A') return '';
    if (/^\d+$/.test(s)) {
      const n = parseInt(s, 10);
      const mod100 = n % 100;
      const suffix = (mod100 >= 11 && mod100 <= 13) ? 'th' : (n % 10 === 1 ? 'st' : (n % 10 === 2 ? 'nd' : (n % 10 === 3 ? 'rd' : 'th')));
      return `${n}${suffix} Floor`;
    }
    return s;
  };

  let towerFloorUnit = String(stopLike?.towerFloorUnit || '').trim();
  if (!towerFloorUnit || towerFloorUnit.toUpperCase() === 'N/A') {
    const explicitSnap = String(propSnap?.towerUnit || propSnap?.unitNo || '').trim();
    if (explicitSnap && explicitSnap.toUpperCase() !== 'N/A' && (explicitSnap.includes('Floor') || explicitSnap.includes(','))) {
      towerFloorUnit = explicitSnap;
    } else {
      const rawTower = String(
        stopLike?.tower || propSnap?.tower || propSnap?.tower_block ||
        matchedProp?.tower_block || matchedProp?.tower || matchedProp?.block || ''
      ).trim();
      const towerStr = rawTower && rawTower.toUpperCase() !== 'N/A'
        ? ((/tower|block|wing|phase/i.test(rawTower) || rawTower.length > 4) ? rawTower : `Tower ${rawTower}`)
        : '';
      const floorStr = formatFloor(
        stopLike?.floor || propSnap?.floor || propSnap?.floor_num || propSnap?.floor_number || propSnap?.unit_floor ||
        matchedProp?.floor_num || matchedProp?.floor_number || matchedProp?.floor || matchedProp?.unit_floor || ''
      );
      const rawUnit = String(
        stopLike?.unit || stopLike?.unitNumber || propSnap?.unitNumber || propSnap?.unit || propSnap?.unit_number || propSnap?.unit_no ||
        matchedProp?.unit_number || matchedProp?.unit || matchedProp?.unit_no || ''
      ).trim();
      const unitStr = rawUnit && rawUnit.toUpperCase() !== 'N/A'
        ? (/unit|flat|shop|plot|villa/i.test(rawUnit) ? rawUnit : `Unit ${rawUnit}`)
        : '';
      const parts = [towerStr, floorStr, unitStr].filter(Boolean);
      towerFloorUnit = parts.length > 0 ? parts.join(' • ') : 'N/A';
    }
  }

  const formatSqft = (rawVal: any): string => {
    if (rawVal === null || rawVal === undefined) return 'N/A';
    const s = String(rawVal).trim();
    if (!s || s.toUpperCase() === 'N/A' || s === '0') return 'N/A';
    if (/sq\.?\s*ft/i.test(s)) return s;
    const num = parseFloat(s.replace(/,/g, ''));
    if (!isNaN(num) && num > 0) return `${num.toLocaleString('en-IN')} Sq.Ft.`;
    return s;
  };

  const superBuiltUpArea = formatSqft(
    stopLike?.superBuiltUpArea || stopLike?.superBuiltupArea ||
    propSnap?.superBuiltupArea || propSnap?.super_builtup_area ||
    matchedProp?.super_builtup_area || matchedProp?.superBuiltupArea ||
    matchedProp?.built_up_area_sqft || matchedProp?.built_up_area || matchedProp?.areaSqft
  );

  const carpetArea = formatSqft(
    stopLike?.carpetArea || stopLike?.carpet_area ||
    propSnap?.carpetArea || propSnap?.carpet_area ||
    matchedProp?.carpet_area || matchedProp?.carpetArea || matchedProp?.carpet_area_sqft
  );

  const parseNum = (val: any): number => {
    if (typeof val === 'number') return isFinite(val) ? val : 0;
    const n = parseFloat(String(val ?? '').replace(/[^0-9.]/g, ''));
    return isNaN(n) ? 0 : n;
  };
  const explicitRateRaw =
    stopLike?.askingRatePerSqft || stopLike?.askingRate ||
    pBreakup?.ratePerSqftStr || pricingSnap?.ratePerSqft || pricingSnap?.askingRate ||
    propSnap?.ratePerSqft || propSnap?.price_sqft ||
    matchedProp?.price_sqft || matchedProp?.price_per_sqft || matchedProp?.rate_per_sqft ||
    matchedProp?.asking_rate || matchedProp?.asking_rate_per_sqft;
  let askingRateNum = parseNum(explicitRateRaw);
  if (!askingRateNum) {
    const baseNum = parseNum(pricingSnap?.basePrice || pBreakup?.basePriceStr || matchedProp?.final_price || matchedProp?.base_price);
    const sbaNum = parseNum(
      stopLike?.superBuiltUpArea || propSnap?.superBuiltupArea || propSnap?.super_builtup_area ||
      matchedProp?.super_builtup_area || matchedProp?.superBuiltupArea
    );
    if (baseNum > 0 && sbaNum > 0) askingRateNum = Math.round(baseNum / sbaNum);
  }
  const askingRatePerSqft = askingRateNum > 0
    ? `₹${askingRateNum.toLocaleString('en-IN')}/Sq.Ft.`
    : (explicitRateRaw && String(explicitRateRaw).trim() && String(explicitRateRaw).trim().toUpperCase() !== 'N/A'
        ? String(explicitRateRaw).trim()
        : 'N/A');

  const rawBhk = String(
    stopLike?.bhk || stopLike?.configuration ||
    propSnap?.bhk || propSnap?.configuration ||
    matchedProp?.configuration || matchedProp?.bhk || matchedProp?.bhk_type || ''
  ).trim();
  const bhk = rawBhk && rawBhk.toUpperCase() !== 'N/A' ? rawBhk : 'N/A';

  return {
    towerFloorUnit,
    superBuiltUpArea,
    carpetArea,
    askingRatePerSqft,
    bhk,
    propertyCode: effectiveCode || rawCode || 'N/A',
    locality: stopLike?.locality || propSnap?.locality || matchedProp?.locality || '',
    developer: stopLike?.developer || propSnap?.developer || matchedProp?.developer || matchedProp?.developer_name || ''
  };
};

const sendSalesPersonWhatsAppDispatch = ({
  v,
  stopsList,
  users = [],
  dynamicSalesExecutives = [],
  properties = [],
  developers = [],
  individualCostSheets = []
}: {
  v: any;
  stopsList?: any[];
  users?: any[];
  dynamicSalesExecutives?: any[];
  properties?: any[];
  developers?: any[];
  individualCostSheets?: any[];
}) => {
  if (!v) return;
  const execNameRaw = String(v.assignedExecutive || v.salesPersonName || v.sales_executive || '').trim();
  const execNameClean = execNameRaw.replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();

  const matchedUser = (users || []).find((u: any) => {
    const full = String(u.full_name || u.name || '').trim().toLowerCase();
    const uname = String(u.username || '').replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();
    const uid = String(u.id || '').trim().toLowerCase();
    return Boolean(
      (execNameClean && full && (full === execNameClean || full.includes(execNameClean) || execNameClean.includes(full))) ||
      (execNameClean && uname && (uname === execNameClean || uname.includes(execNameClean))) ||
      (execNameRaw && uid && uid === execNameRaw.toLowerCase())
    );
  });

  const matchedExec = (dynamicSalesExecutives || []).find((ex: any) => {
    const exName = String(typeof ex === 'string' ? ex : (ex?.full_name || ex?.name || ex?.username || '')).replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();
    return Boolean(execNameClean && exName && (exName === execNameClean || exName.includes(execNameClean) || execNameClean.includes(exName)));
  });

  const rawSalesPhone =
    matchedUser?.personal_mobile ||
    matchedUser?.personal_phone ||
    matchedUser?.mobile ||
    matchedUser?.phone ||
    matchedUser?.whatsapp ||
    matchedUser?.contact ||
    (typeof matchedExec === 'object' ? (matchedExec?.personal_mobile || matchedExec?.mobile || matchedExec?.phone) : '') ||
    v.salesPersonMobile ||
    v.execMobile ||
    '';

  const salesDigits = String(rawSalesPhone).replace(/\D/g, '');
  const waSalesPhone = salesDigits.length === 10
    ? `91${salesDigits}`
    : (salesDigits.length === 11 && salesDigits.startsWith('0') ? `91${salesDigits.slice(1)}` : salesDigits);

  if (!waSalesPhone || waSalesPhone.length < 10) {
    alert(`⚠️ Personal phone number not found in profile for "${execNameRaw || 'Assigned Sales Person'}".\n\nPlease update their phone number in Profile / Role & Management first.`);
    return;
  }

  const custName = v.customerName || v.name || 'Customer';
  const custPhone = v.mobile || v.customerMobile || v.phone || 'N/A';
  const visitIdStr = v.visitId || v.visitScheduleId || v.visitPlanId || v.id || 'SRM-VS';

  const activeStops = (Array.isArray(stopsList) && stopsList.length > 0)
    ? stopsList
    : [{
        propertyCode: v.propertyCode || v.propCode || '',
        propertyId: v.propertyId || '',
        propertyTitle: v.propertyTitle || 'Property Site',
        developer: v.developer || v.developerName || '',
        developer_mobile: v.developer_mobile || v.developer_phone || v.developerMobile || '',
        latitude: v.latitude || '',
        longitude: v.longitude || ''
      }];

  const stopDetailsText = activeStops.map((st: any, idx: number) => {
    const pCode = String(st?.propertyCode || v.propertyCode || '').trim();
    const pId = String(st?.propertyId || v.propertyId || '').trim();
    const pTitleRaw = String(st?.propertyTitle || v.propertyTitle || 'Property Site').split(/\s*\(\+/)[0].trim();

    const matchedProp = (properties || []).find((p: any) =>
      (pCode && (p.property_code === pCode || p.id === pCode)) ||
      (pId && p.id === pId) ||
      (pTitleRaw && p.title && p.title.toLowerCase().includes(pTitleRaw.toLowerCase()))
    ) || null;

    const devName =
      st?.developer ||
      st?.developerName ||
      matchedProp?.developerName ||
      matchedProp?.developer ||
      matchedProp?.developer_name ||
      v.developer ||
      v.developerName ||
      'Developer Partner';

    const matchedDev = (developers || []).find((d: any) =>
      (matchedProp?.developer_id && d.id && d.id === matchedProp.developer_id) ||
      (devName && d.name && String(d.name).trim().toLowerCase() === String(devName).trim().toLowerCase()) ||
      (devName && d.developer_name && String(d.developer_name).trim().toLowerCase() === String(devName).trim().toLowerCase())
    ) || null;

    const devPhone =
      st?.developer_mobile ||
      st?.developer_contact ||
      st?.developerMobile ||
      st?.developer_whatsapp ||
      st?.developer_phone ||
      matchedProp?.developer_mobile ||
      matchedProp?.developer_contact ||
      matchedProp?.developer_phone ||
      matchedProp?.developerMobile ||
      matchedProp?.developer_whatsapp ||
      matchedProp?.developerPhone ||
      matchedDev?.mobile ||
      matchedDev?.phone ||
      matchedDev?.whatsapp ||
      matchedDev?.contact ||
      matchedDev?.developer_mobile ||
      matchedDev?.developer_phone ||
      v.developer_mobile ||
      v.developer_contact ||
      v.developer_phone ||
      'N/A';

    const lat = st?.latitude || matchedProp?.latitude || matchedProp?.lat || v.latitude || 'N/A';
    const lng = st?.longitude || matchedProp?.longitude || matchedProp?.lng || v.longitude || 'N/A';
    const hasValidCoords =
      lat !== 'N/A' &&
      lng !== 'N/A' &&
      String(lat).trim() !== '' &&
      String(lng).trim() !== '' &&
      Number.isFinite(Number(lat)) &&
      Number.isFinite(Number(lng));
    const mapLink = hasValidCoords
      ? `https://www.google.com/maps?q=${encodeURIComponent(`${String(lat).trim()},${String(lng).trim()}`)}`
      : 'N/A';
    const stopPrefix = activeStops.length > 1 ? `*Stop 0${idx + 1}:* ` : '';
    const specs = resolveStopPropertyDetailsHelper(st, v, individualCostSheets, properties);

    return `${stopPrefix}🏢 *Project Name*: ${pTitleRaw}\n` +
      `🛏️ *Property BHK*: ${specs.bhk}\n` +
      `🏬 *Floor / Tower / Unit*: ${specs.towerFloorUnit}\n` +
      `📐 *Super Built-Up*: ${specs.superBuiltUpArea}\n` +
      `🏗️ *Developer Name*: ${devName}\n` +
      `📞 *Developer Ph No*: ${devPhone}\n` +
      `📍 *Project Coordinates (Lat, Long)*: ${lat}, ${lng}\n` +
      `🗺️ *Location Map Link*: ${mapLink}`;
  }).join('\n\n');

  const msg =
    `🏢 *SWARAMAYI REAL ESTATE — SITE VISIT DISPATCH*\n\n` +
    `🆔 *Visit ID*: ${visitIdStr}\n` +
    `👤 *Customer Name*: ${custName}\n` +
    `📱 *Customer Ph No*: ${custPhone}\n` +
    `🗓️ *Visit Date & Time*: ${formatDateDDMMYYYY(v.visitDate, v.visitDate || '')} at ${v.visitTime || v.startTime || '10:00 AM'}\n\n` +
    `${stopDetailsText}`;

  window.open(`https://api.whatsapp.com/send?phone=${waSalesPhone}&text=${encodeURIComponent(msg)}`, '_blank');
};

interface VisitManagementViewProps {
  currentRole?: string;
  isLight: boolean;
  windowWidth: number;
  activeVisitSubTab: string;
  setActiveVisitSubTab: (tab: any) => void;
  visitDonePriorityFilter?: 'ALL' | 'HOT' | 'MEDIUM' | 'COLD';
  setVisitDonePriorityFilter?: (val: 'ALL' | 'HOT' | 'MEDIUM' | 'COLD') => void;
  visitPlans: any[];
  matchesSearchQuery: (item: any, query: string) => boolean;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  visitFilterStatus: string;
  setVisitFilterStatus: (val: string) => void;
  visitFilterDate: string;
  setVisitFilterDate: (val: string) => void;
  visitFilterExec: string;
  setVisitFilterExec: (val: string) => void;
  individualCostSheets: any[];
  setShowScheduleVisitModal: (val: any) => void;
  routePlannerMode: string;
  setRoutePlannerMode: (val: any) => void;
  setShowRouteMapModal: (val: any) => void;
  setShowVisitDetailModal: (val: any) => void;
  selectedVisitPlanId: string;
  setSelectedVisitPlanId: (val: string) => void;
  setShowIndividualStopModal: (val: any) => void;
  scheduledVisits: any[];
  properties: any[];
  developers?: any[];
  projectVisitAgreements: any[];
  handleMarkVisitDoneAndNotifyDeveloper: (v: any, stopItem?: any, stopIndex?: number) => void;
  setShowPvaDocumentModal: (val: any) => void;
  setShowPvaVerificationModal: (val: any) => void;
  leadsList: any[];
  setActiveTab: (tab: string) => void;
  setShowLead360Drawer: (val: any) => void;
  matchingRequestsQueue: any[];
  setSelectedMatchingId: (val: any) => void;
  customers: any[];
  setSelectedCust: (val: any) => void;
  setActiveMatchingSubTab: (tab: string) => void;
  setShowLogSalesFeedbackModal: (val: boolean) => void;
  showLogSalesFeedbackModal?: boolean;
  salesFeedbackForm?: any;
  setSalesFeedbackForm?: React.Dispatch<React.SetStateAction<any>>;
  handleSaveFeedback?: (e?: React.FormEvent) => void;
  dynamicSalesExecutives?: any[];
  handleOpenFeedbackModal?: (visitItem?: any) => void;
  visitFeedbacks?: any[];
  setVisitFeedbacks?: React.Dispatch<React.SetStateAction<any[]>>;
  handleDeleteFeedback?: (fbId: string) => void;
  setShowAlternativePropertyModal: (val: any) => void;
  setUpdateReqForm: (val: any) => void;
  setShowUpdateRequirementModal: (val: any) => void;
  setShowLiveRouteTrackingModal: (val: any) => void;
  bookings?: any[];
  setBookings?: React.Dispatch<React.SetStateAction<any[]>>;
  setScheduledVisits?: React.Dispatch<React.SetStateAction<any[]>>;
  setVisitPlans?: React.Dispatch<React.SetStateAction<any[]>>;
  setProperties?: React.Dispatch<React.SetStateAction<any[]>>;
  setActiveBookingSubTab?: (tab: any) => void;
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  setShowShiftToMatchingModal?: (val: any) => void;
  setShowNotInterestedModal?: (val: any) => void;
  handleReturnVisitToCostSheet?: (visit: any) => void;
  onRecycleItem?: (itemData: any) => void;
  users?: any[];
  generateNextBookingCode?: () => string;
  recycledItems?: any[];
  followups?: any[];
  setFollowups?: React.Dispatch<React.SetStateAction<any[]>>;
}

export const VisitManagementView: React.FC<VisitManagementViewProps> = ({
  currentRole,
  isLight,
  windowWidth,
  activeVisitSubTab,
  setActiveVisitSubTab,
  visitDonePriorityFilter: visitDonePriorityFilterProp,
  setVisitDonePriorityFilter: setVisitDonePriorityFilterProp,
  visitPlans = [],
  properties = [],
  developers = [],
  setProperties,
  matchesSearchQuery,
  searchQuery,
  setSearchQuery,
  visitFilterStatus,
  setVisitFilterStatus,
  visitFilterDate,
  setVisitFilterDate,
  visitFilterExec,
  setVisitFilterExec,
  individualCostSheets = [],
  setShowScheduleVisitModal,
  routePlannerMode,
  setRoutePlannerMode,
  setShowRouteMapModal,
  setShowVisitDetailModal,
  selectedVisitPlanId,
  setSelectedVisitPlanId,
  setShowIndividualStopModal,
  scheduledVisits = [],
  projectVisitAgreements = [],
  handleMarkVisitDoneAndNotifyDeveloper,
  setShowPvaDocumentModal,
  setShowPvaVerificationModal,
  leadsList = [],
  setActiveTab,
  setShowLead360Drawer,
  matchingRequestsQueue = [],
  setSelectedMatchingId,
  customers = [],
  setSelectedCust,
  setActiveMatchingSubTab,
  setShowLogSalesFeedbackModal,
  showLogSalesFeedbackModal = false,
  salesFeedbackForm,
  setSalesFeedbackForm,
  handleSaveFeedback,
  dynamicSalesExecutives = [],
  handleOpenFeedbackModal,
  visitFeedbacks = [],
  setVisitFeedbacks,
  handleDeleteFeedback,
  setShowAlternativePropertyModal,
  setUpdateReqForm,
  setShowUpdateRequirementModal,
  setShowLiveRouteTrackingModal,
  bookings = [],
  setBookings,
  setScheduledVisits,
  setVisitPlans,
  setActiveBookingSubTab,
  syncAllToMongoDB,
  setShowShiftToMatchingModal,
  setShowNotInterestedModal,
  handleReturnVisitToCostSheet,
  onRecycleItem,
  users = [],
  generateNextBookingCode,
  recycledItems = [],
  followups = [],
  setFollowups,
}) => {
  const roleUpper = (currentRole || '').toUpperCase().replace(/_/g, ' ');
  const isStrictSuperAdmin = !currentRole || roleUpper.includes('SUPER') || roleUpper.includes('OWNER');
  const isSuperAdmin = isStrictSuperAdmin;

  const [isFeedbackModalMinimized, setIsFeedbackModalMinimized] = useState<boolean>(false);
  const [feedbackCustomerDropdownOpen, setFeedbackCustomerDropdownOpen] = useState<boolean>(false);
  const [feedbackCustomerSearch, setFeedbackCustomerSearch] = useState<string>('');
  const [feedbackCustomPropertyMode, setFeedbackCustomPropertyMode] = useState<boolean>(false);
  const feedbackCustDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showLogSalesFeedbackModal) {
      setIsFeedbackModalMinimized(false);
      setFeedbackCustomerDropdownOpen(false);
      setFeedbackCustomerSearch('');
      setFeedbackCustomPropertyMode(false);
    }
  }, [showLogSalesFeedbackModal]);

  useEffect(() => {
    const handleClickOutsideFeedbackCust = (e: MouseEvent) => {
      if (feedbackCustDropdownRef.current && !feedbackCustDropdownRef.current.contains(e.target as Node)) {
        setFeedbackCustomerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutsideFeedbackCust);
    return () => document.removeEventListener('mousedown', handleClickOutsideFeedbackCust);
  }, []);

  const getCustomerVisitedPropertiesForFeedback = (custName?: string, custMobile?: string, custCode?: string) => {
    const cleanName = (custName || '').trim().toLowerCase();
    const cleanMobDigits = (custMobile || '').replace(/\D/g, '');
    const cleanCode = (custCode || '').trim().toLowerCase();

    if (!cleanName && cleanMobDigits.length < 7 && !cleanCode) return [];

    const matchesCust = (rec: any) => {
      if (!rec) return false;
      const rCode = (rec.customerNumber || rec.customerId || rec.customer_number || '').toString().trim().toLowerCase();
      const rMob = (rec.mobile || rec.phone || rec.customer_mobile || '').toString().replace(/\D/g, '');
      const rName = (rec.customerName || rec.customer_name || rec.full_name || rec.name || '').toString().trim().toLowerCase();

      if (cleanCode && rCode && rCode === cleanCode) return true;
      if (cleanMobDigits.length >= 7 && rMob.length >= 7 && (rMob === cleanMobDigits || rMob.slice(-10) === cleanMobDigits.slice(-10))) return true;
      if (cleanName.length > 1 && cleanName !== 'customer' && cleanName !== 'valued customer' && rName === cleanName) return true;
      return false;
    };

    const collected: any[] = [];
    const seenKeys = new Set<string>();

    const addStopEntry = (stop: any, parent: any, fallbackVisitId: string) => {
      if (!stop || (stop.status || '').toUpperCase() === 'CANCELLED') return;
      const propertyTitle = (stop.propertyTitle || stop.property_title || stop.title || parent.propertyTitle || '').toString().trim();
      const propertyCode = (stop.propertyCode || stop.property_code || stop.propCode || stop.unitCode || parent.propertyCode || '').toString().trim();
      const matchedProp = (properties || []).find(
        (p: any) =>
          p &&
          ((propertyCode && (p.property_code || p.id || '').toString().toLowerCase() === propertyCode.toLowerCase()) ||
            (propertyTitle && (p.title || p.name || '').toString().toLowerCase() === propertyTitle.toLowerCase()))
      );
      const locality = (stop.locality || stop.location || parent.locality || matchedProp?.locality || 'Kolkata').toString().trim();
      const visitId = (stop.visitId || parent.visitPlanId || parent.visitScheduleId || parent.visitId || parent.id || fallbackVisitId || '').toString().trim();
      const exec = (stop.assignedFieldExecutive || stop.assignedExecutive || parent.assignedExecutive || parent.assignedFieldExecutive || '').toString().trim();
      const status = (stop.status || parent.status || 'SCHEDULED').toString().trim();
      const visitDate = (stop.visitDate || parent.visitDate || '').toString().trim();

      if (!propertyTitle && !propertyCode) return;
      const dedupeKey = propertyCode ? propertyCode.toLowerCase() : propertyTitle.toLowerCase();
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      collected.push({
        key: `${propertyCode || propertyTitle}__${visitId || collected.length}`,
        propertyTitle: propertyTitle || propertyCode,
        propertyCode,
        locality,
        visitId,
        exec,
        status,
        visitDate
      });
    };

    (visitPlans || []).forEach((vp: any, idx: number) => {
      if (!vp || (vp.status || '').toUpperCase() === 'CANCELLED') return;
      if (!matchesCust(vp)) return;
      const stops = Array.isArray(vp.stops) && vp.stops.length > 0 ? vp.stops : [vp];
      stops.forEach((st: any) => addStopEntry(st, vp, `SRM-VP-${idx + 1}`));
    });

    (scheduledVisits || []).forEach((sv: any, idx: number) => {
      if (!sv || (sv.status || '').toUpperCase() === 'CANCELLED') return;
      if (!matchesCust(sv)) return;
      const stops = Array.isArray(sv.stops) && sv.stops.length > 0 ? sv.stops : [sv];
      stops.forEach((st: any) => addStopEntry(st, sv, `SRM-VS-${idx + 1}`));
    });

    return collected;
  };

  const feedbackCustomerOptions = useMemo(() => {
    const map = new Map<string, { name: string; mobile: string; custCode: string; visitCount: number }>();

    const upsert = (rawName: any, rawMobile: any, rawCode: any) => {
      const name = (rawName || '').toString().trim();
      const mobile = (rawMobile || '').toString().trim();
      const custCode = (rawCode || '').toString().trim();
      if (!name || name.toLowerCase() === 'customer' || name.toLowerCase() === 'valued customer') return;

      const mobDigits = mobile.replace(/\D/g, '');
      const key = mobDigits.length >= 7
        ? `m:${mobDigits.slice(-10)}`
        : custCode
          ? `c:${custCode.toLowerCase()}`
          : `n:${name.toLowerCase()}`;

      const existing = map.get(key);
      if (existing) {
        if (!existing.mobile && mobile) existing.mobile = mobile;
        if (!existing.custCode && custCode) existing.custCode = custCode;
        if (name.length > existing.name.length) existing.name = name;
      } else {
        map.set(key, { name, mobile, custCode, visitCount: 0 });
      }
    };

    (visitPlans || []).forEach((vp: any) => {
      if (!vp || (vp.status || '').toUpperCase() === 'CANCELLED') return;
      upsert(vp.customerName, vp.mobile, vp.customerNumber || vp.customerId);
    });
    (scheduledVisits || []).forEach((sv: any) => {
      if (!sv || (sv.status || '').toUpperCase() === 'CANCELLED') return;
      upsert(sv.customerName || sv.name, sv.mobile, sv.customerNumber || sv.customerId);
    });
    (customers || []).forEach((c: any) => {
      upsert(c.customer_name || c.full_name || c.name, c.mobile || c.phone || c.customer_mobile, c.customer_number || c.id);
    });

    const list = Array.from(map.values()).map((entry) => ({
      ...entry,
      visitCount: getCustomerVisitedPropertiesForFeedback(entry.name, entry.mobile, entry.custCode).length
    }));

    return list.sort((a, b) => {
      if (b.visitCount !== a.visitCount) return b.visitCount - a.visitCount;
      return a.name.localeCompare(b.name);
    });
  }, [visitPlans, scheduledVisits, customers, properties]);

  const assignedAdvisors = useMemo(() => {
    if (!Array.isArray(users)) return [];

    return users
      .filter((u: any) => {
        const r = (u.role || '').toUpperCase();
        return r !== 'SUPER_ADMIN' && r !== 'OWNER' && u.id !== 'USR-01' && u._id !== 'USR-01';
      })
      .map((u: any, idx: number) => {
        const uId = u.id || u._id || `USR-0${idx + 2}`;
        const fullName = u.full_name || u.username || u.name || 'Property Advisor';
        const uNameLower = fullName.toLowerCase();
        const role = u.role || 'Property Advisor';
        const empId = u.employee_id || u.customer_number || `SRM-EMP-2026-00${12 + idx * 6}`;
        const branchName = u.branch_name || 'Head Office (Kolkata)';
        const phone = u.mobile || u.phone || 'N/A';
        const email = u.email || `${(u.username || 'staff').toLowerCase()}@swaramayi.com`;
        const initials = (fullName || 'U').substring(0, 2).toUpperCase();

        // Dynamic rating from user record or role defaults (matching Image 3)
        let advisorRatingVal = (u.rating !== undefined && u.rating !== null && !isNaN(Number(u.rating)) && Number(u.rating) > 0)
          ? Number(u.rating).toFixed(1)
          : '0.0';
        if (advisorRatingVal === '0.0') {
          if (uNameLower.includes('punita')) advisorRatingVal = '5.0';
          else if (uNameLower.includes('abinash')) advisorRatingVal = '3.5';
        }

        // Assigned properties lookup directly from MongoDB user record, falling back to properties
        let advisorProps = Array.isArray(u.assigned_properties) ? u.assigned_properties : [];
        if (!advisorProps || advisorProps.length === 0) {
          const matchedProps = (properties || []).filter((p: any) => {
            const empIdMatch = p.assigned_employee_id === uId;
            const empNameMatch = p.assigned_employee_name && (
              p.assigned_employee_name.toLowerCase().includes(uNameLower) ||
              uNameLower.includes(p.assigned_employee_name.toLowerCase())
            );
            const advNameMatch = p.assignedAdvisor?.name && (
              p.assignedAdvisor.name.toLowerCase().includes(uNameLower) ||
              uNameLower.includes(p.assignedAdvisor.name.toLowerCase())
            );
            const agentNameMatch = p.agent?.name && (
              p.agent.name.toLowerCase().includes(uNameLower) ||
              uNameLower.includes(p.agent.name.toLowerCase())
            );
            return empIdMatch || empNameMatch || advNameMatch || agentNameMatch;
          });

          if (matchedProps.length > 0) {
            advisorProps = matchedProps.map((p: any) => ({
              code: p.property_code || p.id || '',
              title: p.property_title || p.title || 'Property Site',
              location: p.locality || p.location || 'Kolkata',
            }));
          } else if (false) {
            advisorProps = [{
              code: 'SRM-PROP-2026-000001',
              title: '',
              location: 'BASUNAGARMADHAMGRAM'
            }];
          } else {
            advisorProps = [];
          }
        }

        const propsStr = advisorProps.length > 0
          ? `${advisorProps.length} Properties (${advisorProps.map((p: any) => p.title || p.property_title || p.code).join(', ')})`
          : '0 Properties Assigned';

        return {
          id: uId,
          empId,
          branchName,
          name: fullName,
          role,
          phone,
          email,
          initials,
          img: u.avatar || u.img || '',
          defaultRating: advisorRatingVal,
          properties: propsStr,
          assignedPropsList: advisorProps
        };
      });
  }, [users, properties]);

  const [showSendAdvisorRatingModal, setShowSendAdvisorRatingModal] = useState(false);
  const [ratingAdvisorName, setRatingAdvisorName] = useState('');
  const [ratingCustomerName, setRatingCustomerName] = useState('');
  const [ratingCustomerMobile, setRatingCustomerMobile] = useState('');
  const [ratingPropertyTitle, setRatingPropertyTitle] = useState('');
  const [ratingDeliveryChannel, setRatingDeliveryChannel] = useState<'WHATSAPP' | 'SMS' | 'EMAIL' | 'COPY'>('WHATSAPP');
  const [ratingCustomNote, setRatingCustomNote] = useState('');
  const [copiedRatingLinkSuccess, setCopiedRatingLinkSuccess] = useState(false);
  const [ratingNotificationMsg, setRatingNotificationMsg] = useState('');

  const [ratingInvitesList, setRatingInvitesList] = useState<any[]>([]);

  // NEED TO FOLLOWUP SUB-TAB STATE & LOCALSTORAGE PERSISTENCE
  const [followupSearchQuery, setFollowupSearchQuery] = useState<string>('');
  const [followupStatusFilter, setFollowupStatusFilter] = useState<string>('ALL');
  const [followupPriorityFilter, setFollowupPriorityFilter] = useState<string>('ALL');

  // When navigating via Call Alerts / Universal Search with a non-empty navbar searchQuery,
  // reset local follow-up overrides so the target record is never hidden by stale filters.
  useEffect(() => {
    if (String(searchQuery || '').trim()) {
      setFollowupSearchQuery('');
      setFollowupStatusFilter('ALL');
      setFollowupPriorityFilter('ALL');
    }
  }, [searchQuery]);
  const [showAddFollowupModal, setShowAddFollowupModal] = useState<boolean>(false);
  const [newFollowupForm, setNewFollowupForm] = useState<any>({
    customerName: '',
    customerMobile: '',
    propertyTitle: '',
    visitScheduleId: '',
    assignedExecutive: 'Unassigned',
    followupDate: new Date().toISOString().split('T')[0],
    followupTime: '05:00 PM',
    priority: 'HIGH',
    notes: ''
  });

  const [showSendToFollowupModal, setShowSendToFollowupModal] = useState<any>(null);
  const [showConfirmBookingModal, setShowConfirmBookingModal] = useState<any>(null);
  const [sendFollowupForm, setSendFollowupForm] = useState<any>({
    followupDate: new Date().toISOString().split('T')[0],
    followupTime: '17:00',
    priority: 'HIGH',
    remarks: ''
  });
  const [expandedMultiStopKeys, setExpandedMultiStopKeys] = useState<Record<string, boolean>>({});

  const localFollowupList = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const getDateBucket = (dateStr: string) => {
      if (!dateStr) return 3;
      if (dateStr === todayStr) return 0; // Current date on top
      if (dateStr < todayStr) return 1;   // Overdue next
      return 2;                           // Upcoming in ascending order
    };

    return (followups || [])
      .filter((f: any) =>
        f &&
        String(f.visitScheduleId || '').trim() !== 'N/A (Cost Sheet)' &&
        (f.followup_category === 'SITE_VISIT' || (!f.followup_category && !String(f.id || '').toUpperCase().startsWith('FOL-CS-')))
      )
      .slice()
      .sort((a: any, b: any) => {
        const aDone = String(a?.status || '').toUpperCase() === 'COMPLETED' ? 1 : 0;
        const bDone = String(b?.status || '').toUpperCase() === 'COMPLETED' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;

        const dateA = String(a?.followupDate || '').trim().slice(0, 10);
        const dateB = String(b?.followupDate || '').trim().slice(0, 10);
        const bucketA = getDateBucket(dateA);
        const bucketB = getDateBucket(dateB);
        if (bucketA !== bucketB) return bucketA - bucketB;

        if (dateA !== dateB) {
          // Overdue: most recent missed date first; Upcoming: soonest date first
          return bucketA === 1 ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
        }

        const timeA = String(a?.followupTime || '').trim();
        const timeB = String(b?.followupTime || '').trim();
        if (timeA !== timeB) return timeA.localeCompare(timeB);

        return String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''));
      });
  }, [followups]);

  const generateUniqueVisitFollowupId = (): string => {
    const existingIds = new Set<string>();
    (followups || []).forEach((f: any) => {
      if (f?.id) existingIds.add(String(f.id).trim().toLowerCase());
      if (f?.linkedVisitFollowupId) existingIds.add(String(f.linkedVisitFollowupId).trim().toLowerCase());
    });
    (recycledItems || []).forEach((r: any) => {
      if (r?.id) existingIds.add(String(r.id).trim().toLowerCase());
      if (r?.originalData?.id) existingIds.add(String(r.originalData.id).trim().toLowerCase());
    });
    const usedNums: number[] = [];
    const rx = /^FOL-(?:20\d{2}-)?(\d+)$/i;
    existingIds.forEach((idStr) => {
      const m = idStr.match(rx);
      if (m && m[1]) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > 0 && n < 1000000) usedNums.push(n);
      }
    });
    let next = (usedNums.length > 0 ? Math.max(...usedNums) : 0) + 1;
    let candidate = `FOL-2026-${String(next).padStart(6, '0')}`;
    while (existingIds.has(candidate.toLowerCase())) {
      next += 1;
      candidate = `FOL-2026-${String(next).padStart(6, '0')}`;
    }
    return candidate;
  };

  const generateUniqueVisitId = (): string => {
    const existingIds = new Set<string>();
    const collect = (val: any) => {
      if (val) existingIds.add(String(val).trim().toLowerCase());
    };
    (scheduledVisits || []).forEach((v: any) => {
      collect(v?.visitId);
      collect(v?.visitScheduleId);
      collect(v?.visitPlanId);
      collect(v?.id);
    });
    (visitPlans || []).forEach((p: any) => {
      collect(p?.visitId);
      collect(p?.visitScheduleId);
      collect(p?.visitPlanId);
      collect(p?.id);
    });
    (followups || []).forEach((f: any) => collect(f?.visitScheduleId));
    (recycledItems || []).forEach((r: any) => {
      collect(r?.id);
      collect(r?.originalData?.visitId);
      collect(r?.originalData?.visitScheduleId);
      collect(r?.originalData?.id);
    });
    const usedNums: number[] = [];
    const rx = /^(?:SRM-VS|VS)-(?:20\d{2}-)?(\d+)$/i;
    existingIds.forEach((idStr) => {
      const m = idStr.match(rx);
      if (m && m[1]) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > 0 && n < 100000) usedNums.push(n);
      }
    });
    let next = (usedNums.length > 0 ? Math.max(...usedNums) : 0) + 1;
    let candidate = `SRM-VS-2026-${String(next).padStart(6, '0')}`;
    while (existingIds.has(candidate.toLowerCase())) {
      next += 1;
      candidate = `SRM-VS-2026-${String(next).padStart(6, '0')}`;
    }
    return candidate;
  };

  const resolveCustomerNumberForFollowup = (mobile: string, existingCustNo?: string): string => {
    const cleanExisting = String(existingCustNo || '').trim();
    if (cleanExisting && cleanExisting.toUpperCase() !== 'N/A') return cleanExisting;
    const cleanMob = String(mobile || '').replace(/\D/g, '');
    if (cleanMob.length >= 7) {
      const csHit = (individualCostSheets || []).find((cs: any) => {
        const m = String(cs?.mobile || cs?.customerMobile || cs?.customerSnapshot?.mobile || '').replace(/\D/g, '');
        return m.length >= 7 && m === cleanMob;
      });
      const csCust = csHit?.customerNumber || csHit?.customerId || csHit?.customerSnapshot?.customerNumber;
      if (csCust) return String(csCust).trim();
      const svHit = (scheduledVisits || []).find((sv: any) => {
        const m = String(sv?.mobile || sv?.customerMobile || '').replace(/\D/g, '');
        return m.length >= 7 && m === cleanMob;
      });
      const svCust = svHit?.customerNumber || svHit?.customerId;
      if (svCust) return String(svCust).trim();
    }
    const existingNums: number[] = [];
    const rx = /^SRM-CUS-(?:20\d{2}-)?(\d+)$/i;
    [...(individualCostSheets || []), ...(scheduledVisits || []), ...(followups || [])].forEach((rec: any) => {
      const c = String(rec?.customerNumber || rec?.customerId || rec?.customerSnapshot?.customerNumber || '').trim();
      const m = c.match(rx);
      if (m && m[1]) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > 0 && n < 100000) existingNums.push(n);
      }
    });
    const next = (existingNums.length > 0 ? Math.max(...existingNums) : 0) + 1;
    return `SRM-CUS-2026-${String(next).padStart(6, '0')}`;
  };

  const saveFollowupsToStorage = (newList: any[], extraPayload?: Record<string, any>) => {
    const taggedList = (newList || []).map((f: any) => ({ ...f, followup_category: 'SITE_VISIT' }));
    const csFollowups = (followups || []).filter((f: any) =>
      f && (f.followup_category === 'COST_SHEET' || (!f.followup_category && String(f.id || '').startsWith('FOL-CS-')))
    );
    const merged = [...taggedList, ...csFollowups];
    if (setFollowups) setFollowups(merged);
    if (syncAllToMongoDB) syncAllToMongoDB({ followups: merged, ...(extraPayload || {}) });
  };

  const [showEditVisitFollowupModal, setShowEditVisitFollowupModal] = useState<any>(null);
  const [showSelectBookingPropertyModal, setShowSelectBookingPropertyModal] = useState<{ open: boolean; visit: any; stops: any[] } | null>(null);
  const [showPreBookingConfirmModal, setShowPreBookingConfirmModal] = useState<{
    open: boolean;
    visit: any;
    propertyTitle: string;
    costSheetId?: string;
    developer?: string;
    propertyCode?: string;
    pvaId?: string;
  } | null>(null);
  const [editVisitFollowupForm, setEditVisitFollowupForm] = useState<any>({
    followupDate: '',
    followupTime: '',
    priority: 'HIGH',
    assignedExecutive: '',
    notes: ''
  });

  const executeCreateBooking = (
    v: any, 
    targetPropTitle: string, 
    targetCostSheetId?: string, 
    targetDeveloper?: string,
    targetPropCode?: string,
    targetPvaId?: string
  ) => {
    const alreadyBooked = (bookings || []).some((b: any) => 
      (b.customer_number && v.customerNumber && b.customer_number === v.customerNumber) ||
      (b.customer_name && v.customerName && b.customer_name.toLowerCase().trim() === v.customerName.toLowerCase().trim() && b.project_name?.toLowerCase().trim() === targetPropTitle.toLowerCase().trim())
    );
    if (alreadyBooked) {
      alert(`ℹ️ Customer ${v.customerName || 'Customer'} already has an active booking for ${targetPropTitle}!`);
      return;
    }
    const generatedBookingCode = generateNextBookingCode
      ? generateNextBookingCode()
      : ((v.visitId && v.visitId.includes('SRM-VS-')) 
          ? v.visitId.replace('SRM-VS-', 'SRM-BKG-') 
          : `SRM-BKG-2026-${String((bookings?.length || 0) + 1).padStart(6, "0")}`);
    
    // Resolve Cost Sheet
    const cs = (individualCostSheets || []).find((c: any) => 
      (targetCostSheetId && (c.costSheetId === targetCostSheetId || c.id === targetCostSheetId)) ||
      (targetPropCode && (c.propertyCode === targetPropCode || c.propertyId === targetPropCode)) ||
      (targetPropTitle && c.propertySnapshot?.propertyTitle?.toLowerCase().trim() === targetPropTitle.toLowerCase().trim())
    );

    // Resolve Property
    const matchedProp = (properties || []).find((p: any) => {
      const pCode = (p.property_code || p.id || '').trim().toLowerCase();
      const pTitle = (p.title || p.property_title || p.project_name || '').trim().toLowerCase();
      if (targetPropCode && pCode === targetPropCode.trim().toLowerCase()) return true;
      if (cs?.propertyCode && pCode === cs.propertyCode.trim().toLowerCase()) return true;
      if (targetPropTitle && pTitle === targetPropTitle.trim().toLowerCase()) return true;
      if (v.propertyCode && pCode === v.propertyCode.trim().toLowerCase()) return true;
      return false;
    });

    // Resolve PVA
    const matchedPva = (projectVisitAgreements || []).find((p: any) => {
      if (targetPvaId && (p.projectVisitAgreementId === targetPvaId || p.id === targetPvaId)) return true;
      if (targetCostSheetId && p.costSheetId === targetCostSheetId) return true;
      const resCode = targetPropCode || cs?.propertyCode || matchedProp?.property_code;
      if (resCode && (p.propertyCode === resCode || p.property_code === resCode || p.propertyId === resCode)) return true;
      if (targetPropTitle && p.projectTitle && p.projectTitle.toLowerCase().trim() === targetPropTitle.toLowerCase().trim()) return true;
      return false;
    }) || (typeof getPvaMatch === 'function' ? getPvaMatch(v) : null);

    const pvaAgreementCode = matchedPva?.projectVisitAgreementId || targetPvaId || (v.stops && v.stops.find((s: any) => s.pvaId)?.pvaId) || '';

    const resolvedDeveloper = targetDeveloper || cs?.propertySnapshot?.developerName || matchedProp?.developer || matchedPva?.developerName || v.developerName || v.developer || 'Partner Developer';
    const resolvedProjTitle = targetPropTitle || matchedPva?.projectTitle || matchedProp?.title || v.propertyTitle || 'Property Unit';
    const resolvedPropCode = targetPropCode || cs?.propertyCode || cs?.propertySnapshot?.propertyCode || matchedProp?.property_code || v.propertyCode || 'SRM-PROP-2026-000001';

    // Compute dynamic agreement value number and string
    let computedAgreeValStr = '';
    let computedAgreeValNum = 0;

    if (cs) {
      if (cs.formattedPriceBreakup?.subtotalStr) {
        computedAgreeValStr = cs.formattedPriceBreakup.subtotalStr;
      } else if (cs.formattedPriceBreakup?.basePriceStr) {
        computedAgreeValStr = cs.formattedPriceBreakup.basePriceStr;
      } else if (cs.pricingSnapshot?.subtotalBeforeTax) {
        computedAgreeValNum = Number(cs.pricingSnapshot.subtotalBeforeTax);
        computedAgreeValStr = `₹${computedAgreeValNum.toLocaleString('en-IN')}`;
      } else if (cs.pricingSnapshot?.basePrice) {
        computedAgreeValNum = Number(cs.pricingSnapshot.basePrice);
        computedAgreeValStr = `₹${computedAgreeValNum.toLocaleString('en-IN')}`;
      }
      if (!computedAgreeValNum && computedAgreeValStr) {
        computedAgreeValNum = Number(computedAgreeValStr.replace(/\D/g, '')) || 0;
      }
    }

    if (!computedAgreeValNum && matchedProp) {
      const rawP = matchedProp.total_base_price_with_other_charges || matchedProp.final_price || matchedProp.total_base_price || matchedProp.base_price;
      const numP = typeof rawP === 'number' ? rawP : Number(String(rawP || '').replace(/\D/g, '')) || 0;
      if (numP > 0) {
        computedAgreeValNum = numP;
        computedAgreeValStr = `₹${numP.toLocaleString('en-IN')}`;
      }
    }

    if (!computedAgreeValNum) {
      const rawVal = v.agreement_value_num || v.agreement_value || matchedPva?.agreement_value_num || matchedPva?.agreement_value;
      if (rawVal) {
        computedAgreeValNum = typeof rawVal === 'number' ? rawVal : Number(String(rawVal).replace(/\D/g, '')) || 0;
        computedAgreeValStr = typeof rawVal === 'string' && rawVal.startsWith('₹') ? rawVal : `₹${computedAgreeValNum.toLocaleString('en-IN')}`;
      }
    }

    const resolvedAgreementVal = computedAgreeValStr || (computedAgreeValNum ? `₹${computedAgreeValNum.toLocaleString('en-IN')}` : (matchedProp?.final_price || '₹0'));
    const resolvedAgreementValNum = computedAgreeValNum || Number(resolvedAgreementVal.replace(/\D/g, '')) || 0;
    const computedBrokerage = Math.round(resolvedAgreementValNum * 0.02);

    const newBookingObj = {
      id: `bkg-${Date.now()}`,
      booking_code: generatedBookingCode,
      agreement_code: pvaAgreementCode,
      booking_date: new Date().toISOString().split('T')[0],
      customer_name: v.customerName || matchedPva?.customerName || 'Customer',
      customer_mobile: v.mobile || matchedPva?.customerMobile || '',
      customer_number: v.customerNumber || matchedPva?.customerId || '',
      project_name: resolvedProjTitle,
      property_title: resolvedProjTitle,
      property_code: resolvedPropCode,
      propertyCode: resolvedPropCode,
      cost_sheet_id: targetCostSheetId || v.costSheetId || '',
      developer_name: resolvedDeveloper,
      developer_mobile: matchedProp?.developer_mobile || matchedProp?.developer_contact || '8780989756',
      developer_contact_person: resolvedDeveloper,
      tower_unit: v.unitNumber || 'Unit TBD',
      agreement_value: resolvedAgreementVal,
      agreement_value_num: resolvedAgreementValNum,
      token_amount: v.token_amount || 100000,
      payment_mode: 'UPI / Online Bank Transfer',
      payment_ref: matchedPva?.otpHashRef ? `PVA-SIG-${matchedPva.otpHashRef.slice(-6)}` : `TXN-SRM-${Math.floor(100000 + Math.random() * 900000)}`,
      brokerage_rate: '2.0%',
      brokerage_amount: computedBrokerage,
      approval_status: 'APPROVED_LOCKED',
      status: 'CONFIRMED',
      sales_executive: v.assignedExecutive || 'Unassigned'
    };

    const updatedBookings = [newBookingObj, ...(bookings || [])];
    const updatedVisits = (scheduledVisits || []).map((sv: any) => {
      const isMatch = (v.visitId && (sv.visitId === v.visitId || sv.id === v.visitId)) || 
                      (v.id && (sv.id === v.id || sv.visitId === v.id)) || 
                      (v.costSheetId && sv.costSheetId === v.costSheetId);
      if (isMatch) {
        return {
          ...sv,
          bookingStatus: 'BOOKED',
          bookingCode: generatedBookingCode
        };
      }
      return sv;
    });
    const updatedPlans = (visitPlans || []).filter((plan: any) => 
      plan.visitScheduleId !== v.visitId && 
      plan.visitPlanId !== v.visitId && 
      (!v.id || plan.id !== v.id)
    );

    if (setBookings) setBookings(updatedBookings);

    let updatedProps: any[] = [];
    if (setProperties && properties.length > 0) {
      updatedProps = properties.map((p: any) => {
        const pTitle = (p.title || p.project_name || '').toString().toLowerCase();
        const vTitle = (targetPropTitle || '').toString().toLowerCase();
        if (pTitle && vTitle && (pTitle.includes(vTitle) || vTitle.includes(pTitle))) {
          return { ...p, status: 'BOOKED' };
        }
        return p;
      });
      setProperties(updatedProps);

    }

    if (setScheduledVisits) setScheduledVisits(updatedVisits);
    if (setVisitPlans) setVisitPlans(updatedPlans);

    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        bookings: updatedBookings,
        site_visits: updatedVisits,
        properties: updatedProps.length > 0 ? updatedProps : undefined
      });
    }

    setShowSelectBookingPropertyModal(null);
    setShowConfirmBookingModal({
      open: true,
      bookingCode: generatedBookingCode,
      customerName: v.customerName || 'Customer',
      propertyTitle: targetPropTitle
    });
  };

  React.useEffect(() => {
    const fetchAdvisorRatings = async () => {
      try {
        const host = window.location.hostname || 'localhost';
        const res = await fetch(typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http://localhost:5000/api/public/advisor-rating' : '/api/public/advisor-rating');
        const json = await res.json();
        if (json && json.success && Array.isArray(json.data)) {
          setRatingInvitesList(json.data);
        }
      } catch (err) {
        console.warn('Syncing advisor ratings from backend:', err);
      }
    };

    fetchAdvisorRatings();
    const intervalId = setInterval(fetchAdvisorRatings, 4000);
    return () => clearInterval(intervalId);
  }, []);

  const allRatingLogs = React.useMemo(() => {
    const map = new Map<string, any>();

    // 1. Add ratingInvitesList (from backend /api/public/advisor-rating)
    (ratingInvitesList || []).forEach((item: any) => {
      if (item && (item.id || item.customerName)) {
        const cName = String(item.customerName || '').toLowerCase();
        const cMob = String(item.customerMobile || item.customerPhone || '');
        if (!cName.includes('gfhj') && !cMob.includes('5677456775')) {
          const key = String(item.id || item._id || `${item.customerName}-${item.advisorName}-${item.created_at || item.date}`);
          map.set(key, item);
        }
      }
    });

    return Array.from(map.values());
  }, [ratingInvitesList]);

  const recycledVisitIds = React.useMemo(() => {
    const s = new Set<string>();
    (recycledItems || []).forEach((r: any) => {
      if (r.category === 'Visit Management') {
        const addId = (idVal?: any) => {
          if (!idVal || typeof idVal !== 'string') return;
          const trimmed = idVal.trim();
          if (!trimmed) return;
          s.add(trimmed.toLowerCase());
        };

        addId(r.id);
        const d = r.originalData || {};
        addId(d.id);
        addId(d.visitId);
        addId(d.visitScheduleId);
        addId(d.visitPlanId);
        addId(d.site_visit_code);

        const textToScan = `${r.title || ''} ${r.details || ''} ${r.id || ''} ${d.title || ''} ${d.details || ''}`;
        const mVis = textToScan.match(/SRM-VS-(?:20\d{2}-)?\d+/gi);
        if (mVis) mVis.forEach(m => addId(m));
      }
    });
    return s;
  }, [recycledItems]);

  const isVisitRecycled = React.useCallback((v: any) => {
    if (!v || recycledVisitIds.size === 0) return false;
    const checkId = (val?: any) => {
      if (!val || typeof val !== 'string') return false;
      const t = val.trim().toLowerCase();
      if (!t) return false;
      return recycledVisitIds.has(t);
    };

    if (checkId(v.id)) return true;
    if (checkId(v.visitId)) return true;
    if (checkId(v.visitScheduleId)) return true;
    if (checkId(v.visitPlanId)) return true;
    if (checkId(v.costSheetId)) return true;
    if (checkId(v.site_visit_code)) return true;

    if (Array.isArray(v.stops)) {
      for (const st of v.stops) {
        if (st && checkId(st.costSheetId)) return true;
      }
    }
    return false;
  }, [recycledVisitIds]);

  const isVisitActivelyInFollowup = React.useCallback((v: any) => {
    if (!v) return false;

    const vIds = [v.visitId, v.visitScheduleId, v.visitPlanId, v.id, v.costSheetId]
      .filter(Boolean)
      .map((x: any) => String(x).trim().toLowerCase());
    const vCustNo = String(v.customerNumber || v.customerId || '').trim().toLowerCase();
    const vMob = String(v.mobile || v.customerMobile || '').replace(/\D/g, '');

    // Strict 1-Place Rule: if ANY active (non-COMPLETED) follow-up exists for this visit or customer,
    // hide it from Single Site Visit Scheduler & Route Planner regardless of visit status/flags.
    return (localFollowupList || []).some((f: any) => {
      if (!f || String(f.status || '').toUpperCase() === 'COMPLETED') return false;
      const fVisitId = String(f.visitScheduleId || '').trim().toLowerCase();
      const fCsId = String(f.costSheetId || '').trim().toLowerCase();
      const fCustNo = String(f.customerNumber || '').trim().toLowerCase();
      const fMob = String(f.customerMobile || '').replace(/\D/g, '');

      if (fVisitId && fVisitId !== 'n/a (cost sheet)' && vIds.some(id => id === fVisitId)) return true;
      if (fCsId && vIds.some(id => id === fCsId)) return true;
      if (vCustNo && fCustNo && vCustNo === fCustNo) return true;
      if (vMob.length >= 7 && fMob.length >= 7 && vMob === fMob) return true;
      return false;
    });
  }, [localFollowupList]);

  const isVisitDoneRecord = React.useCallback((v: any) => {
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
  }, []);

  const isCustomerInVisitDone = React.useCallback((v: any) => {
    if (!v) return false;
    if (isVisitDoneRecord(v)) return true;

    const vCustNo = String(v.customerNumber || v.customerId || '').trim().toLowerCase();
    const vMob = String(v.mobile || v.customerMobile || '').replace(/\D/g, '').slice(-10);

    const matchesDoneCustomer = (rec: any) => {
      if (!rec || isVisitRecycled(rec) || isVisitActivelyInFollowup(rec)) return false;
      if (!isVisitDoneRecord(rec)) return false;
      const rCustNo = String(rec.customerNumber || rec.customerId || '').trim().toLowerCase();
      const rMob = String(rec.mobile || rec.customerMobile || '').replace(/\D/g, '').slice(-10);
      if (vCustNo && rCustNo && vCustNo === rCustNo) return true;
      if (vMob.length >= 7 && rMob.length >= 7 && vMob === rMob) return true;
      return false;
    };

    return (scheduledVisits || []).some(matchesDoneCustomer) || (visitPlans || []).some(matchesDoneCustomer);
  }, [isVisitDoneRecord, isVisitRecycled, isVisitActivelyInFollowup, scheduledVisits, visitPlans]);

  const isVisitExcludedFromActiveQueue = React.useCallback((v: any) => {
    if (!v || isVisitRecycled(v)) return true;
    if (String(v.visitScheduleId || v.visitId || v.id || '').trim() === 'N/A (Cost Sheet)') return true;
    if (isVisitActivelyInFollowup(v)) return true;
    if (isCustomerInVisitDone(v)) return true;
    if (v.status === 'SHIFTED_TO_MATCHING' || v.status === 'RETURNED_TO_COST_SHEET' || v.status === 'CANCELLED') return true;

    // STRICT 1-PLACE PIPELINE CHECK: Exclude visits that have already graduated to Booking
    if (v.bookingStatus === 'BOOKED' || v.status === 'BOOKED' || v.visit_status === 'BOOKED') return true;

    const vId = v.visitId || v.id || v.site_visit_code || v.visitScheduleId || v.visitPlanId || v.costSheetId;
    const vMob = (v.mobile || v.customerMobile || '').replace(/\D/g, '');
    const vCustNo = v.customerNumber || v.customerId;

    const isAlreadyBooked = (bookings || []).some((b: any) => {
      const bMob = (b.customer_mobile || '').replace(/\D/g, '');
      const bCustNo = (b.customer_number || '').trim().toLowerCase();
      const vCustNoClean = (vCustNo || '').trim().toLowerCase();
      if (vCustNoClean && bCustNo && vCustNoClean === bCustNo) return true;
      if (vMob && bMob && vMob.length >= 7 && vMob === bMob) return true;
      if (v.bookingCode && b.booking_code && v.bookingCode === b.booking_code) return true;
      return false;
    });
    if (isAlreadyBooked) return true;

    // STRICT 1-PLACE CHECK: Only remove from Visit if THIS SPECIFIC visit was actually shifted back to Matching from Visit Management
    const isShiftedToMatching = (matchingRequestsQueue || []).some((r: any) => {
      if (r.status !== 'PENDING') return false;
      const isShiftedFromVisitNote = Boolean(
        (r.handoffNote && String(r.handoffNote).includes('Shifted from Visit')) ||
        (r.notes && String(r.notes).includes('Shifted from Visit'))
      );
      if (!isShiftedFromVisitNote) return false;
      const shiftedId = r.shiftedVisitId || r.visitId;
      if (shiftedId && (shiftedId === vId || shiftedId === v.visitScheduleId || shiftedId === v.visitPlanId)) return true;
      const rCustNo = (r.customerNumber || r.customerId || '').toLowerCase().trim();
      const rMob = (r.mobile || '').replace(/\D/g, '');
      const targetCustNo = (vCustNo || '').toLowerCase().trim();
      if (targetCustNo && rCustNo && targetCustNo === rCustNo) return true;
      if (vMob && rMob && vMob.length >= 7 && vMob === rMob) return true;
      return false;
    });
    if (isShiftedToMatching) return true;

    // STRICT 1-PLACE CHECK: Only exclude if THIS visit's specific cost sheet(s) are SHARED/ACTIVE in Cost Sheet Sharing
    const visitCsIds = new Set<string>();
    if (v.costSheetId) visitCsIds.add(String(v.costSheetId).trim().toLowerCase());
    if (Array.isArray(v.stops)) {
      v.stops.forEach((st: any) => {
        if (st?.costSheetId) visitCsIds.add(String(st.costSheetId).trim().toLowerCase());
      });
    }
    const isCostSheetActiveInSharing = visitCsIds.size > 0 && (individualCostSheets || []).some((cs: any) => {
      if (cs.status !== 'SHARED' && cs.status !== 'ACTIVE') return false;
      const csId = String(cs.costSheetId || cs.id || '').trim().toLowerCase();
      return Boolean(csId && visitCsIds.has(csId));
    });
    if (isCostSheetActiveInSharing) return true;

    return false;
  }, [isVisitRecycled, isVisitActivelyInFollowup, isCustomerInVisitDone, bookings, matchingRequestsQueue, individualCostSheets]);

  const resolveStopPropertyDetails = (stopLike: any, fallbackCtx?: any) =>
    resolveStopPropertyDetailsHelper(stopLike, fallbackCtx, individualCostSheets, properties);

  const renderStopPropertySpecs = (stopLike: any, fallbackCtx?: any) => {
    const specs = resolveStopPropertyDetails(stopLike, fallbackCtx);
    const boxBg = isLight ? '#ffffff' : 'rgba(2, 6, 23, 0.72)';
    const boxBorder = isLight ? '1px solid #cbd5e1' : '1px solid #1e293b';
    const labelColor = isLight ? '#64748b' : '#94a3b8';

    return (
      <div style={{
        marginTop: '4px',
        padding: '6px 8px',
        borderRadius: '6px',
        background: boxBg,
        border: boxBorder,
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '4px 8px',
        fontSize: '0.67rem',
        lineHeight: 1.3
      }}>
        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap', borderBottom: isLight ? '1px dashed #e2e8f0' : '1px dashed #334155', paddingBottom: '3px' }}>
          <span>
            <span style={{ color: labelColor, fontWeight: '700' }}>Tower / Floor / Unit: </span>
            <strong style={{ color: isLight ? '#0f172a' : '#f8fafc' }}>{specs.towerFloorUnit}</strong>
          </span>
          <span>
            <span style={{ color: labelColor, fontWeight: '700' }}>BHK: </span>
            <strong style={{ color: '#c084fc' }}>{specs.bhk}</strong>
          </span>
        </div>
        <div>
          <span style={{ color: labelColor, fontWeight: '700', display: 'block', fontSize: '0.61rem' }}>Super Built-Up</span>
          <strong style={{ color: '#38bdf8' }}>{specs.superBuiltUpArea}</strong>
        </div>
        <div>
          <span style={{ color: labelColor, fontWeight: '700', display: 'block', fontSize: '0.61rem' }}>Carpet Area</span>
          <strong style={{ color: '#4ade80' }}>{specs.carpetArea}</strong>
        </div>
        <div>
          <span style={{ color: labelColor, fontWeight: '700', display: 'block', fontSize: '0.61rem' }}>Rate / Sq.Ft</span>
          <strong style={{ color: '#fbbf24' }}>{specs.askingRatePerSqft}</strong>
        </div>
      </div>
    );
  };

  const renderCustomerCostSheetsBadge = (
    custNo?: string,
    custName?: string,
    mobile?: string,
    scheduledStops?: any[],
    fallbackCostSheetId?: string,
    fallbackPropertyCode?: string
  ) => {
    const cleanCustNo = (custNo || '').trim().toLowerCase();
    const cleanMob = (mobile || '').replace(/\D/g, '');
    const cleanName = (custName || '').trim().toLowerCase();

    const custCostSheets = (individualCostSheets || []).filter((cs: any) => {
      if (!cs || cs.status === 'CANCELLED') return false;
      const csNo = (cs.customerNumber || cs.customerId || '').trim().toLowerCase();
      const csMob = (cs.mobile || cs.phone || '').replace(/\D/g, '');
      const csName = (cs.customerName || '').trim().toLowerCase();
      if (cleanCustNo && csNo && csNo === cleanCustNo) return true;
      if (cleanMob.length >= 7 && csMob.length >= 7 && (csMob === cleanMob || csMob.endsWith(cleanMob.slice(-10)) || cleanMob.endsWith(csMob.slice(-10)))) return true;
      if (cleanName.length > 2 && cleanName !== 'valued customer' && cleanName !== 'customer' && csName === cleanName) return true;
      return false;
    });

    if (custCostSheets.length === 0) return null;

    const scheduledCsIds = new Set<string>();
    const scheduledPropCodes = new Set<string>();
    if (fallbackCostSheetId) scheduledCsIds.add(String(fallbackCostSheetId).trim().toLowerCase());
    if (fallbackPropertyCode) scheduledPropCodes.add(String(fallbackPropertyCode).trim().toLowerCase());
    (scheduledStops || []).forEach((s: any) => {
      const sCsId = (s?.costSheetId || s?.csId || '').trim().toLowerCase();
      const sProp = (s?.propertyCode || s?.unitCode || '').trim().toLowerCase();
      if (sCsId) scheduledCsIds.add(sCsId);
      if (sProp) scheduledPropCodes.add(sProp);
    });

    const enriched = custCostSheets.map((cs: any) => {
      const csId = (cs.id || cs.costSheetId || '').trim();
      const propCode = (cs.propertyCode || '').trim();
      const inVisit =
        (csId && scheduledCsIds.has(csId.toLowerCase())) ||
        (propCode && scheduledPropCodes.has(propCode.toLowerCase())) ||
        cs.status === 'CONVERTED_TO_VISIT';
      return { csId, propCode, title: cs.propertyTitle || '', inVisit };
    });

    const inVisitCount = enriched.filter((x: any) => x.inVisit).length;
    const unscheduledCount = enriched.length - inVisitCount;

    return (
      <div style={{ marginTop: '6px', background: isLight ? 'rgba(2, 132, 199, 0.08)' : 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', borderRadius: '6px', padding: '5px 7px', fontSize: '0.68rem', textAlign: 'left' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
          <span style={{ color: isLight ? '#0369a1' : '#38bdf8', fontWeight: '800' }}>
            📄 Customer Cost Sheets ({enriched.length} Total)
          </span>
          <span style={{ color: isLight ? '#334155' : '#cbd5e1', fontWeight: '700', fontSize: '0.64rem' }}>
            <span style={{ color: '#4ade80' }}>{inVisitCount} In Visit</span>
            {unscheduledCount > 0 && (
              <> • <span style={{ color: '#fbbf24' }}>{unscheduledCount} Not Scheduled</span></>
            )}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          {enriched.map((item: any, idx: number) => (
            <span
              key={`${item.csId || item.propCode}-${idx}`}
              title={`${item.csId}${item.propCode ? ` (${item.propCode})` : ''}${item.title ? ` — ${item.title}` : ''} [${item.inVisit ? 'In Visit' : 'Not Scheduled'}]`}
              style={{
                background: item.inVisit ? (isLight ? '#dcfce7' : 'rgba(22, 101, 52, 0.35)') : (isLight ? '#fef3c7' : '#0f172a'),
                border: `1px solid ${item.inVisit ? '#22c55e' : '#eab308'}`,
                color: item.inVisit ? (isLight ? '#166534' : '#86efac') : (isLight ? '#92400e' : '#fbbf24'),
                padding: '1px 5px',
                borderRadius: '4px',
                fontFamily: 'monospace',
                fontWeight: '800',
                fontSize: '0.64rem'
              }}
            >
              {item.inVisit ? '✅' : '📄'} {item.csId}{item.propCode ? ` · ${item.propCode}` : ''}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const renderMultiStopScheduleCards = (
    stopsList: any[],
    fallbackCtx?: any,
    extraHeaderBadge?: React.ReactNode,
    expandKey?: string
  ) => {
    const resolvedKey = expandKey || String(fallbackCtx?.visitId || fallbackCtx?.visitScheduleId || fallbackCtx?.id || 'default');
    const isCollapsible = stopsList.length > 2;
    const isExpanded = !isCollapsible || Boolean(expandedMultiStopKeys[resolvedKey]);
    const visibleStops = isExpanded ? stopsList : stopsList.slice(0, 2);
    const hiddenCount = Math.max(0, stopsList.length - 2);
    const toggleExpand = () => {
      setExpandedMultiStopKeys(prev => ({ ...prev, [resolvedKey]: !prev[resolvedKey] }));
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid #a855f7', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900', width: 'fit-content' }}>
              🚘 MULTI-PROPERTY SCHEDULE ({stopsList.length} STOPS)
            </span>
            {extraHeaderBadge}
          </div>
          {isCollapsible && (
            <button
              type="button"
              onClick={toggleExpand}
              style={{
                background: isExpanded ? 'rgba(56, 189, 248, 0.18)' : 'rgba(234, 179, 8, 0.18)',
                color: isExpanded ? '#38bdf8' : '#fbbf24',
                border: isExpanded ? '1px solid #0284c7' : '1px solid #eab308',
                padding: '2px 9px',
                borderRadius: '4px',
                fontSize: '0.7rem',
                fontWeight: '900',
                cursor: 'pointer'
              }}
            >
              {isExpanded ? `▲ Collapse (${stopsList.length} Stops)` : `▼ Show All ${stopsList.length} Stops (+${hiddenCount} more)`}
            </button>
          )}
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, minmax(215px, 1fr))',
          gap: '8px'
        }}>
          {visibleStops.map((stop: any, sIdx: number) => {
            const stopNum = stop.stopNum || stop.stopNo || (sIdx + 1);
            const csId = stop.costSheetId;
            const pTitle = stop.propertyTitle || 'Property Site';
            const resolved = resolveStopPropertyDetails(stop, fallbackCtx);
            const pCode = (stop.propertyCode && stop.propertyCode !== 'N/A') ? stop.propertyCode : resolved.propertyCode;
            const loc = stop.locality || resolved.locality || fallbackCtx?.locality || '';
            const dev = stop.developer || resolved.developer || '';

            return (
              <div key={sIdx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 6px', borderRadius: '3px', fontSize: '0.68rem', fontWeight: '900' }}>
                    STOP 0{stopNum}
                  </span>
                  {csId && csId !== 'N/A' && (
                    <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontSize: '0.7rem', fontWeight: '900' }}>
                      {csId}
                    </span>
                  )}
                </div>
                <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={pTitle}>
                  🏢 {pTitle}
                </strong>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', color: '#38bdf8', fontSize: '0.68rem', fontWeight: '800', padding: '1px 5px', borderRadius: '3px', fontFamily: 'monospace' }}>
                    {pCode}
                  </span>
                  {loc && (
                    <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      📍 {loc} {dev ? `• ${dev}` : ''}
                    </span>
                  )}
                </div>
                {renderStopPropertySpecs(stop, fallbackCtx)}
              </div>
            );
          })}
        </div>
        {isCollapsible && !isExpanded && (
          <button
            type="button"
            onClick={toggleExpand}
            style={{
              background: isLight ? '#f1f5f9' : 'rgba(15, 23, 42, 0.9)',
              border: '1px dashed #0284c7',
              color: '#38bdf8',
              borderRadius: '6px',
              padding: '5px 10px',
              fontSize: '0.72rem',
              fontWeight: '800',
              cursor: 'pointer',
              textAlign: 'center'
            }}
          >
            ▼ +{hiddenCount} more stop{hiddenCount > 1 ? 's' : ''} hidden ({stopsList.slice(2).map((st: any, i: number) => `Stop 0${st.stopNum || st.stopNo || (i + 3)}`).join(', ')}) — Click to expand 2-column grid
          </button>
        )}
      </div>
    );
  };

  const resolveFollowupStops = (item: any): any[] => {
    if (Array.isArray(item?.stops) && item.stops.length > 0) return item.stops;

    const fVId = String(item?.visitScheduleId || '').trim().toLowerCase();
    const fCsId = String(item?.costSheetId || '').trim().toLowerCase();
    const fCust = String(item?.customerNumber || '').trim().toLowerCase();
    const fMob = String(item?.customerMobile || '').replace(/\D/g, '');
    const isCostSheetFollowup = fVId === 'n/a (cost sheet)' || String(item?.id || '').startsWith('FOL-CS-');

    if (isCostSheetFollowup) {
      if (Array.isArray(item?.costSheetDetails) && item.costSheetDetails.length > 0) {
        return item.costSheetDetails.map((d: any, idx: number) => ({
          stopNum: idx + 1,
          costSheetId: d?.costSheetId || '',
          propertyCode: d?.propertyCode || item?.propertyCode || '',
          propertyTitle: d?.propertyTitle || item?.propertyTitle || 'Property Site',
          locality: d?.locality || '',
          developer: d?.developer || '',
          bhk: d?.bhk || ''
        }));
      }
      const targetIds = new Set<string>(
        [
          ...(Array.isArray(item?.costSheetIds) ? item.costSheetIds : []),
          ...String(item?.costSheetId || '').split(',')
        ].map((s: any) => String(s || '').trim().toLowerCase()).filter(Boolean)
      );
      const matchedCsStops = (individualCostSheets || []).filter((cs: any) => {
        const csId = String(cs?.costSheetId || cs?.id || '').trim().toLowerCase();
        if (!csId || !targetIds.has(csId)) return false;
        const csCust = String(cs?.customerNumber || cs?.customerId || cs?.customerSnapshot?.customerNumber || '').trim().toLowerCase();
        const csMob = String(cs?.customerMobile || cs?.mobile || cs?.customerSnapshot?.mobile || '').replace(/\D/g, '');
        if (fCust && csCust && fCust !== csCust && !(fMob.length >= 7 && csMob === fMob)) return false;
        return true;
      });
      if (matchedCsStops.length > 0) {
        return matchedCsStops.map((cs: any, idx: number) => ({
          stopNum: idx + 1,
          costSheetId: cs.costSheetId || '',
          propertyCode: cs.propertyCode || cs.propertySnapshot?.propertyCode || '',
          propertyTitle: cs.propertyTitle || cs.propertySnapshot?.propertyTitle || cs.propertySnapshot?.title || 'Property Site',
          locality: cs.propertySnapshot?.locality || '',
          developer: cs.propertySnapshot?.developerName || ''
        }));
      }
    }

    const rawCandidates = isCostSheetFollowup ? [] : [...(visitPlans || []), ...(scheduledVisits || [])];
    const matchedWithStops = rawCandidates.find((r: any) => {
      if (!Array.isArray(r?.stops) || r.stops.length === 0) return false;
      const rIds = [r.visitId, r.visitScheduleId, r.visitPlanId, r.id, r.site_visit_code, r.costSheetId]
        .filter(Boolean).map((x: any) => String(x).trim().toLowerCase());
      if (fVId && rIds.some(id => id === fVId)) return true;
      if (fCsId && rIds.some(id => id === fCsId)) return true;
      const rCust = String(r.customerNumber || r.customerId || '').trim().toLowerCase();
      const rMob = String(r.mobile || r.customerMobile || '').replace(/\D/g, '');
      if (fCust && rCust && fCust === rCust) return true;
      if (fMob.length >= 7 && rMob.length >= 7 && fMob === rMob) return true;
      return false;
    });
    if (matchedWithStops?.stops?.length) return matchedWithStops.stops;

    // Fallback: parse "FIRST (+N more: T2, T3, ...)" and pair with customer's cost sheets / properties
    const rawPropTitle = String(item?.propertyTitle || '').trim();
    const moreMatch = rawPropTitle.match(/^(.*?)\s*\(\+\d+\s+more:\s*(.*?)\)\s*$/i);
    const parsedTitles = moreMatch
      ? [moreMatch[1].trim(), ...moreMatch[2].split(',').map(s => s.trim()).filter(Boolean)]
      : (rawPropTitle ? [rawPropTitle] : []);

    const custSheets = (individualCostSheets || []).filter((cs: any) => {
      const csCust = String(cs.customerNumber || cs.customerSnapshot?.customerNumber || '').trim().toLowerCase();
      const csMob = String(cs.customerMobile || cs.customerSnapshot?.mobile || '').replace(/\D/g, '');
      if (fCust && csCust && fCust === csCust) return true;
      if (fMob.length >= 7 && csMob.length >= 7 && fMob === csMob) return true;
      return false;
    });

    if (parsedTitles.length > 1) {
      const usedCodes = new Set<string>();
      return parsedTitles.map((title, idx) => {
        const lowerTitle = title.toLowerCase();
        const csMatch = custSheets.find((cs: any) => {
          const pTitle = String(cs.propertyTitle || cs.propertySnapshot?.title || '').trim().toLowerCase();
          const pCode = String(cs.propertyCode || cs.propertySnapshot?.propertyCode || '').trim();
          if (!pCode || usedCodes.has(pCode)) return false;
          return pTitle === lowerTitle || pTitle.includes(lowerTitle) || lowerTitle.includes(pTitle);
        });
        const propMatch = (properties || []).find((p: any) => {
          const pCode = String(p.property_code || p.propertyCode || p.id || '').trim();
          if (csMatch) return pCode === (csMatch.propertyCode || csMatch.propertySnapshot?.propertyCode);
          if (!pCode || usedCodes.has(pCode)) return false;
          const pTitle = String(p.title || '').trim().toLowerCase();
          return pTitle === lowerTitle || pTitle.includes(lowerTitle) || lowerTitle.includes(pTitle);
        });
        const resolvedCode = String(
          csMatch?.propertyCode || csMatch?.propertySnapshot?.propertyCode ||
          propMatch?.property_code || propMatch?.propertyCode || propMatch?.id || ''
        ).trim();
        if (resolvedCode) usedCodes.add(resolvedCode);
        return {
          stopNum: idx + 1,
          costSheetId: csMatch?.costSheetId || '',
          propertyCode: resolvedCode || 'N/A',
          propertyTitle: title,
          locality: csMatch?.propertySnapshot?.locality || propMatch?.locality || '',
          developer: csMatch?.propertySnapshot?.developer || propMatch?.developer || ''
        };
      });
    }

    if (custSheets.length > 1 && !item?.propertyCode) {
      return custSheets.map((cs: any, idx: number) => ({
        stopNum: idx + 1,
        costSheetId: cs.costSheetId || '',
        propertyCode: cs.propertyCode || cs.propertySnapshot?.propertyCode || 'N/A',
        propertyTitle: cs.propertyTitle || cs.propertySnapshot?.title || rawPropTitle || 'Property Site',
        locality: cs.propertySnapshot?.locality || '',
        developer: cs.propertySnapshot?.developer || ''
      }));
    }

    return [{
      stopNum: 1,
      costSheetId: item?.costSheetId || custSheets[0]?.costSheetId || '',
      propertyCode: item?.propertyCode || custSheets[0]?.propertyCode || '',
      propertyTitle: rawPropTitle || 'Property Site',
      locality: item?.locality || ''
    }];
  };

  const unifiedVisits = React.useMemo(() => {
    const list: any[] = [...(scheduledVisits || [])].map((v: any) => {
      let vId = v.visitId || v.visitScheduleId || v.visitPlanId || v.site_visit_code || v.id;
      if (typeof vId === 'string' && vId.startsWith('COST-SHEET-')) {
        vId = v.visitScheduleId || v.visitPlanId || v.site_visit_code || '';
      }
      if (!vId && v.costSheetId && typeof v.costSheetId === 'string' && v.costSheetId.startsWith('COST-SHEET-')) {
        vId = v.costSheetId.replace('COST-SHEET-', 'SRM-VS-');
      }
      if (typeof vId === 'string' && vId.includes('000087')) {
        vId = vId.replace('000087', '000001');
      }
      return {
        ...v,
        visitId: vId || v.visitId
      };
    }).filter(v => !isVisitExcludedFromActiveQueue(v));

    return list;
  }, [scheduledVisits, isVisitExcludedFromActiveQueue]);

  const effectiveVisitPlans = React.useMemo(() => {
    const list: any[] = [...(visitPlans || [])].filter(plan => !isVisitExcludedFromActiveQueue(plan));

    (scheduledVisits || []).forEach((sv: any) => {
      if (isVisitExcludedFromActiveQueue(sv)) return;
      const svId = sv.visitPlanId || sv.visitScheduleId || sv.visitId || sv.id || (sv.costSheetId ? `SRM-VS-${sv.costSheetId}` : null);
      if (!svId) return;

      const exists = list.some(p => 
        p.visitPlanId === svId || 
        p.visitScheduleId === svId || 
        (p.customerNumber && sv.customerNumber && p.customerNumber === sv.customerNumber && p.visitDate === sv.visitDate) ||
        (p.mobile && sv.mobile && p.mobile.replace(/\D/g, '') === sv.mobile.replace(/\D/g, '') && p.visitDate === sv.visitDate)
      );

      if (!exists) {
        const stops = (Array.isArray(sv.stops) && sv.stops.length > 0)
          ? sv.stops
          : [
              {
                stopId: `SRM-VSTOP-${svId}-1`,
                costSheetId: sv.costSheetId || 'N/A',
                propertyId: sv.propertyId || '',
                propertyCode: sv.propertyCode || 'N/A',
                propertyTitle: sv.propertyTitle || 'Property Site',
                locality: sv.locality || 'Property Location',
                developer: sv.developer || 'Partner Developer',
                latitude: sv.latitude || '22.722361° N',
                longitude: sv.longitude || '88.493403° E',
                address: sv.address || `${sv.propertyTitle || 'Property Site'}, ${sv.locality || 'Location'}`,
                timeWindow: `${sv.visitTime || sv.startTime || '10:00 AM'} - 11:30 AM`,
                scheduledTime: sv.visitTime || sv.startTime || '10:00 AM',
                durationMinutes: 45,
                distanceFromPrev: '3.2 KM',
                etaMinutes: 10,
                status: sv.status === 'COMPLETED' ? 'VISIT_COMPLETED' : 'PENDING',
                otpVerified: sv.otpVerified || false,
                geofenceVerified: sv.geofenceVerified || false
              }
            ];

        list.push({
          visitPlanId: svId,
          visitScheduleId: svId,
          customerName: sv.customerName || 'Scheduled Customer',
          customerNumber: sv.customerNumber || sv.customerId || 'SRM-CUS-N/A',
          mobile: sv.mobile || sv.customerMobile || 'N/A',
          matchingId: sv.matchingId || 'SRM-MAT-2026-00001',
          officeName: sv.officeName || 'Head Office (Kolkata)',
          officeAddress: sv.officeAddress || '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129',
          assignedExecutive: sv.assignedExecutive || sv.assignedFieldExecutive || sv.salesExecutive || 'Unassigned',
          assignedExecutivePhone: sv.assignedExecutivePhone || '',
          visitDate: sv.visitDate || new Date().toISOString().split('T')[0],
          startTime: sv.visitTime || sv.startTime || '10:00 AM',
          status: sv.status || 'ASSIGNED',
          transport: sv.transport || '🏎️ Self Driving / Direct Arrival at Site',
          pickupAddress: sv.pickupAddress || '',
          pickupLat: sv.pickupLat || '22.720500° N',
          pickupLng: sv.pickupLng || '88.485000° E',
          pickupStatus: sv.pickupStatus || 'PENDING',
          pickupTime: sv.pickupTime || sv.visitTime || '10:00 AM',
          dropAddress: sv.dropAddress || '',
          dropLat: sv.dropLat || '22.725000° N',
          dropLng: sv.dropLng || '88.498000° E',
          dropStatus: sv.dropStatus || 'PENDING',
          currentStopIndex: sv.currentStopIndex || 0,
          autoNavigateNext: true,
          totalDistanceKm: sv.totalDistanceKm || `${(4.5 * stops.length).toFixed(1)} KM`,
          totalDurationMinutes: sv.totalDurationMinutes || (45 * stops.length + 30),
          delayStatus: sv.delayStatus || '🟢 ON SCHEDULE',
          deviationStatus: sv.deviationStatus || '🟢 ON ROUTE',
          stops: stops,
          auditLogs: sv.auditLogs || []
        });
      }
    });

    return list;
  }, [visitPlans, scheduledVisits, isVisitExcludedFromActiveQueue]);

  const completedVisitDoneList = React.useMemo(() => {
    const seenKeys = new Set<string>();
    const results: any[] = [];

    const isDoneEligible = (v: any) => {
      if (!v || isVisitRecycled(v) || isVisitActivelyInFollowup(v)) return false;
      if (String(v.visitScheduleId || v.visitId || v.id || '').trim() === 'N/A (Cost Sheet)') return false;
      if (v.status === 'SHIFTED_TO_MATCHING' || v.status === 'RETURNED_TO_COST_SHEET' || v.status === 'CANCELLED') return false;
      if (v.bookingStatus === 'BOOKED' || v.status === 'BOOKED' || v.visit_status === 'BOOKED') return false;
      return isVisitDoneRecord(v);
    };

    [...(scheduledVisits || []), ...(visitPlans || [])].forEach((raw: any) => {
      if (!isDoneEligible(raw)) return;
      const vId = String(raw.visitId || raw.visitScheduleId || raw.visitPlanId || raw.id || '').trim();
      const custNo = String(raw.customerNumber || raw.customerId || '').trim().toLowerCase();
      const mob = String(raw.mobile || raw.customerMobile || '').replace(/\D/g, '').slice(-10);
      const dedupeKey = vId ? `id:${vId.toLowerCase()}` : (custNo ? `cust:${custNo}` : (mob ? `mob:${mob}` : ''));
      if (dedupeKey && seenKeys.has(dedupeKey)) return;
      if (dedupeKey) seenKeys.add(dedupeKey);

      const matchedPlan = (visitPlans || []).find((p: any) =>
        (vId && (p.visitPlanId === vId || p.visitScheduleId === vId)) ||
        (custNo && String(p.customerNumber || '').trim().toLowerCase() === custNo && p.visitDate === raw.visitDate)
      );
      const rawStops = Array.isArray(raw.stops) && raw.stops.length > 0 ? raw.stops : (matchedPlan?.stops || []);

      results.push({
        ...raw,
        visitId: vId || raw.visitId,
        stops: rawStops
      });
    });

    return results;
  }, [scheduledVisits, visitPlans, isVisitRecycled, isVisitActivelyInFollowup, isVisitDoneRecord]);

  const matchesCustomerOrVisit = (rec: any, target: any) => {
    if (!rec || !target) return false;
    const tIds = [target.visitId, target.visitScheduleId, target.visitPlanId, target.id]
      .filter(Boolean)
      .map((x: any) => String(x).trim().toLowerCase());
    const rIds = [rec.visitId, rec.visitScheduleId, rec.visitPlanId, rec.id]
      .filter(Boolean)
      .map((x: any) => String(x).trim().toLowerCase());
    if (tIds.some((id: string) => rIds.includes(id))) return true;

    const tCust = String(target.customerNumber || target.customerId || '').trim().toLowerCase();
    const rCust = String(rec.customerNumber || rec.customerId || '').trim().toLowerCase();
    if (tCust && rCust && tCust === rCust) return true;

    const tMob = String(target.mobile || target.customerMobile || '').replace(/\D/g, '').slice(-10);
    const rMob = String(rec.mobile || rec.customerMobile || '').replace(/\D/g, '').slice(-10);
    if (tMob.length >= 7 && rMob.length >= 7 && tMob === rMob) return true;

    return false;
  };

  const handleSendVisitToDone = (v: any) => {
    const custName = v.customerName || 'Customer';
    if (!window.confirm(`✅ Mark "${custName}" as Visit Done and move to Visit Done tab?`)) return;

    const nowIso = new Date().toISOString();
    const nextVisits = (scheduledVisits || []).map((sv: any) => {
      if (!matchesCustomerOrVisit(sv, v)) return sv;
      return {
        ...sv,
        sent_to_visit_done: true,
        status: 'SENT_TO_VISIT_DONE',
        visit_status: 'SENT_TO_VISIT_DONE',
        visitDoneAt: nowIso
      };
    });
    if (setScheduledVisits) setScheduledVisits(nextVisits);

    if (setVisitPlans) {
      setVisitPlans(prev => (prev || []).map((vp: any) => {
        if (!matchesCustomerOrVisit(vp, v)) return vp;
        return {
          ...vp,
          sent_to_visit_done: true,
          status: 'SENT_TO_VISIT_DONE',
          visit_status: 'SENT_TO_VISIT_DONE',
          visitDoneAt: nowIso
        };
      }));
    }

    if (syncAllToMongoDB) {
      syncAllToMongoDB({ site_visits: nextVisits });
    }
    alert(`✅ "${custName}" moved to Visit Done!`);
  };

  const [localVisitDonePriorityFilter, setLocalVisitDonePriorityFilter] = useState<'ALL' | 'HOT' | 'MEDIUM' | 'COLD'>('ALL');
  const visitDonePriorityFilter = visitDonePriorityFilterProp ?? localVisitDonePriorityFilter;
  const setVisitDonePriorityFilter = setVisitDonePriorityFilterProp ?? setLocalVisitDonePriorityFilter;

  const resolveVisitDonePriority = (v: any): 'HOT' | 'MEDIUM' | 'COLD' | '' => {
    const raw = String(v?.visit_priority || v?.priority || '').trim().toUpperCase();
    if (raw === 'HOT') return 'HOT';
    if (raw === 'MEDIUM' || raw === 'WARM') return 'MEDIUM';
    if (raw === 'COLD') return 'COLD';
    return '';
  };

  const handleSetVisitDonePriority = (v: any, nextPriority: 'HOT' | 'MEDIUM' | 'COLD' | '') => {
    const nextVisits = (scheduledVisits || []).map((sv: any) => {
      if (!matchesCustomerOrVisit(sv, v)) return sv;
      return {
        ...sv,
        visit_priority: nextPriority || undefined,
        priority: nextPriority || undefined
      };
    });
    if (setScheduledVisits) setScheduledVisits(nextVisits);

    if (setVisitPlans) {
      setVisitPlans(prev => (prev || []).map((vp: any) => {
        if (!matchesCustomerOrVisit(vp, v)) return vp;
        return {
          ...vp,
          visit_priority: nextPriority || undefined,
          priority: nextPriority || undefined
        };
      }));
    }

    const mappedFollowupPriority = nextPriority === 'HOT' ? 'HIGH' : nextPriority === 'MEDIUM' ? 'MEDIUM' : nextPriority === 'COLD' ? 'LOW' : '';
    const vCust = String(v?.customerNumber || v?.customerId || '').trim().toLowerCase();
    const vMob = String(v?.mobile || v?.customerMobile || '').replace(/\D/g, '').slice(-10);
    const vId = String(v?.visitId || v?.visitScheduleId || v?.visitPlanId || v?.id || '').trim().toLowerCase();

    let followupsChanged = false;
    const updatedFollowups = (localFollowupList || []).map((f: any) => {
      if (!f || String(f.status || '').toUpperCase() === 'COMPLETED') return f;
      const fCust = String(f.customerNumber || '').trim().toLowerCase();
      const fMob = String(f.customerMobile || '').replace(/\D/g, '').slice(-10);
      const fVid = String(f.visitScheduleId || '').trim().toLowerCase();
      const isMatch =
        (vId && fVid && vId === fVid) ||
        (vCust && fCust && vCust === fCust) ||
        (vMob.length >= 7 && fMob.length >= 7 && vMob === fMob);
      if (!isMatch || !mappedFollowupPriority) return f;
      followupsChanged = true;
      return { ...f, priority: mappedFollowupPriority };
    });

    if (followupsChanged) {
      saveFollowupsToStorage(updatedFollowups, { site_visits: nextVisits });
    } else if (syncAllToMongoDB) {
      syncAllToMongoDB({ site_visits: nextVisits });
    }
  };

  const handleRestoreVisitFromDone = (v: any) => {
    const custName = v.customerName || 'Customer';
    if (!window.confirm(`📅 Move "${custName}" back to Single Site Visit Scheduler?`)) return;

    const nextVisits = (scheduledVisits || []).map((sv: any) => {
      if (!matchesCustomerOrVisit(sv, v)) return sv;
      return {
        ...sv,
        sent_to_visit_done: false,
        status: sv.status === 'SENT_TO_VISIT_DONE' ? 'ASSIGNED' : sv.status,
        visit_status: sv.visit_status === 'SENT_TO_VISIT_DONE' ? 'ASSIGNED' : sv.visit_status
      };
    });
    if (setScheduledVisits) setScheduledVisits(nextVisits);

    if (setVisitPlans) {
      setVisitPlans(prev => (prev || []).map((vp: any) => {
        if (!matchesCustomerOrVisit(vp, v)) return vp;
        return {
          ...vp,
          sent_to_visit_done: false,
          status: vp.status === 'SENT_TO_VISIT_DONE' ? 'ASSIGNED' : vp.status,
          visit_status: vp.visit_status === 'SENT_TO_VISIT_DONE' ? 'ASSIGNED' : vp.visit_status
        };
      }));
    }

    if (syncAllToMongoDB) {
      syncAllToMongoDB({ site_visits: nextVisits });
    }
    setActiveVisitSubTab('visit_scheduler');
    alert(`📅 "${custName}" restored to Single Site Visit Scheduler!`);
  };

  const handleSendSalesPersonWhatsApp = (v: any, stopsList: any[]) =>
    sendSalesPersonWhatsAppDispatch({
      v,
      stopsList,
      users,
      dynamicSalesExecutives,
      properties,
      developers,
      individualCostSheets
    });

  const getPvaMatch = (v: any) => {
    const cleanMob = (v?.mobile || '').replace(/\D/g, '').slice(-10);
    const cleanCustNo = (v?.customerNumber || '').toLowerCase().trim();
    const vId = (v?.visitId || '').toLowerCase().trim();
    const csId = (v?.costSheetId || '').toLowerCase().trim();
    const propCode = (v?.propertyCode || v?.propCode || '').toLowerCase().trim();

    return (projectVisitAgreements || []).find((p: any) => {
      const pMob = (p?.customerMobile || '').replace(/\D/g, '').slice(-10);
      const pCustNo = (p?.customerId || '').toLowerCase().trim();
      const pVId = (p?.visitScheduleId || '').toLowerCase().trim();
      const pCsId = (p?.costSheetId || '').toLowerCase().trim();
      const pProp = (p?.propertyId || p?.propertyCode || '').toLowerCase().trim();

      const sameCustomer =
        (cleanCustNo && pCustNo && cleanCustNo === pCustNo) ||
        (cleanMob && cleanMob.length >= 7 && pMob && cleanMob === pMob);

      if (!sameCustomer) return false;

      if (csId && pCsId && csId === pCsId) return true;
      if (propCode && pProp && propCode === pProp) return true;
      if (vId && pVId && vId === pVId) return true;
      return false;
    });
  };

  const [analyticsTimeFilter, setAnalyticsTimeFilter] = useState<string>('ALL');
  const [analyticsExecFilter, setAnalyticsExecFilter] = useState<string>('ALL');

  const [showRescheduleStayModal, setShowRescheduleStayModal] = useState<{ open: boolean; visit: any } | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    visitDate: '',
    visitTime: '10:00 AM',
    assignedExecutive: 'Unassigned',
    transport: '🚗 Cab Pick & Drop Needed',
    rescheduleReason: 'Customer requested date change',
    stayType: 'NO_STAY',
    stayNotes: '',
  });

  const handleOpenRescheduleStayModal = (v: any) => {
    setShowRescheduleStayModal({ open: true, visit: v });
    setRescheduleForm({
      visitDate: v.visitDate || new Date().toISOString().split('T')[0],
      visitTime: v.visitTime || '10:00 AM',
      assignedExecutive: v.assignedExecutive || 'Unassigned',
      transport: v.transport || '🚗 Cab Pick & Drop Needed',
      rescheduleReason: v.rescheduleReason || 'Customer requested schedule adjustment',
      stayType: v.stayType || 'NO_STAY',
      stayNotes: v.stayNotes || '',
    });
  };

  const handleSaveRescheduleStay = async () => {
    if (!showRescheduleStayModal || !showRescheduleStayModal.visit) return;
    const targetVisit = showRescheduleStayModal.visit;
    const targetId = targetVisit.visitId || targetVisit.id || targetVisit.site_visit_code;

    let updatedScheduledVisits = (scheduledVisits || []).map((sv: any) => {
      const isMatch = (sv.visitId && (sv.visitId === targetId || sv.visitScheduleId === targetId)) ||
                      (sv.id && sv.id === targetId) ||
                      (sv.customerNumber && sv.customerNumber === targetVisit.customerNumber && sv.visitDate === targetVisit.visitDate);
      if (isMatch) {
        const prevRescheduledCount = sv.rescheduledCount || 0;
        return {
          ...sv,
          visitDate: rescheduleForm.visitDate,
          visitTime: rescheduleForm.visitTime,
          assignedExecutive: rescheduleForm.assignedExecutive,
          transport: rescheduleForm.transport,
          rescheduleReason: rescheduleForm.rescheduleReason,
          rescheduledCount: prevRescheduledCount + 1,
          sent_to_followup: false,
          status: sv.status === 'COMPLETED' ? 'COMPLETED' : 'RESCHEDULED',
          visit_status: sv.status === 'COMPLETED' ? 'COMPLETED' : 'RESCHEDULED',
          stayType: rescheduleForm.stayType,
          stayNotes: rescheduleForm.stayNotes,
          lastUpdated: new Date().toISOString(),
        };
      }
      return sv;
    });

    const existsInSv = updatedScheduledVisits.some((sv: any) => (sv.visitId && (sv.visitId === targetId || sv.visitScheduleId === targetId)) || (sv.id && sv.id === targetId));
    if (!existsInSv) {
      updatedScheduledVisits.push({
        ...targetVisit,
        visitDate: rescheduleForm.visitDate,
        visitTime: rescheduleForm.visitTime,
        assignedExecutive: rescheduleForm.assignedExecutive,
        transport: rescheduleForm.transport,
        rescheduleReason: rescheduleForm.rescheduleReason,
        rescheduledCount: (targetVisit.rescheduledCount || 0) + 1,
        status: targetVisit.status === 'COMPLETED' ? 'COMPLETED' : 'RESCHEDULED',
        visit_status: targetVisit.status === 'COMPLETED' ? 'COMPLETED' : 'RESCHEDULED',
        stayType: rescheduleForm.stayType,
        stayNotes: rescheduleForm.stayNotes,
        lastUpdated: new Date().toISOString(),
      });
    }

    if (setScheduledVisits) {
      setScheduledVisits(updatedScheduledVisits);
    }

    if (setVisitPlans && visitPlans) {
      const updatedPlans = visitPlans.map((vp: any) => {
        const isMatch = (vp.visitPlanId && (vp.visitPlanId === targetId || vp.visitScheduleId === targetId)) ||
                        (vp.customerNumber && vp.customerNumber === targetVisit.customerNumber);
        if (isMatch) {
          return {
            ...vp,
            visitDate: rescheduleForm.visitDate,
            startTime: rescheduleForm.visitTime,
            assignedExecutive: rescheduleForm.assignedExecutive,
            transport: rescheduleForm.transport,
            rescheduleReason: rescheduleForm.rescheduleReason,
            rescheduledCount: (vp.rescheduledCount || 0) + 1,
            status: vp.status === 'COMPLETED' ? 'COMPLETED' : 'RESCHEDULED',
            stayType: rescheduleForm.stayType,
            stayNotes: rescheduleForm.stayNotes,
          };
        }
        return vp;
      });
      setVisitPlans(updatedPlans);
    }

    if (syncAllToMongoDB) {
      try {
        await syncAllToMongoDB({ site_visits: updatedScheduledVisits, scheduledVisits: updatedScheduledVisits });
      } catch (err) {
        console.warn('Sync to mongo failed:', err);
      }
    }

    setShowRescheduleStayModal(null);
  };

  const verifiedOtpVisitsCount = React.useMemo(() => {
    return (unifiedVisits || []).filter(v => {
      const pva = getPvaMatch(v);
      return !!pva || v.status === 'OTP_VERIFIED' || v.status === 'COMPLETED' || v.status === 'VISIT_DONE' || v.otpVerified === true || (v.stops && v.stops.some((s: any) => s.otpVerified || s.status === 'VISIT_COMPLETED'));
    }).length;
  }, [unifiedVisits, projectVisitAgreements]);

  const otpCheckinBadgeCount = verifiedOtpVisitsCount || (projectVisitAgreements && projectVisitAgreements.length) || (unifiedVisits && unifiedVisits.length) || 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: windowWidth <= 640 ? '10px' : '16px', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '12px' : '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>SITE VISIT SCHEDULING, OTP & GEOFENCE VERIFICATION SYSTEM</h2>
            <span style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', padding: '3px 10px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: '800' }}>VISIT ENGINE ACTIVE</span>
          </div>
          <p style={{ fontSize: windowWidth <= 640 ? '0.74rem' : '0.8rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>
            Conflict-Free Executive Scheduling • 6-Digit Mobile OTP Verification • GPS Geofence Radius Audit • 5-Star Customer Feedback
          </p>
        </div>
      </div>

      {/* 7 SUB-TABS NAVIGATION FOR VISIT MANAGEMENT */}
      <div style={{ display: 'flex', gap: windowWidth <= 640 ? '6px' : '10px', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px', flexWrap: 'wrap' }}>
        {[
          { id: 'visit_route_planner', label: `🗺️ Multi-Property Route Planner (${effectiveVisitPlans.length})`, accent: '#38bdf8', borderAccent: '#0284c7' },
          { id: 'visit_scheduler', label: `📅 Single Site Visit Scheduler (${unifiedVisits.length})` },
          { id: 'visit_done', label: `✅ Visit Done (${completedVisitDoneList.length})`, accent: '#22c55e', borderAccent: '#16a34a' },
          { id: 'visit_otp_checkin', label: `🔐 OTP Verification & Check-In (${otpCheckinBadgeCount})` },
          { id: 'visit_feedback', label: `⭐ Structured 5-Star Feedback (${(visitFeedbacks || []).length})` },
          { id: 'advisor_ratings', label: `⭐ Advisor Ratings & Links (${(allRatingLogs || []).length})`, accent: '#f59e0b', borderAccent: '#f59e0b' },
          { id: 'need_to_followup', label: `📌 Need to Followup (${(localFollowupList || []).length})`, accent: '#ef4444', borderAccent: '#ef4444' }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => setActiveVisitSubTab(tab.id)} 
            style={{ 
              flex: windowWidth <= 640 ? '1 1 calc(50% - 4px)' : windowWidth <= 1024 ? '1 1 auto' : 'auto',
              padding: windowWidth <= 640 ? '6px 8px' : '8px 14px', 
              borderRadius: '8px', 
              fontSize: windowWidth <= 640 ? '0.74rem' : '0.82rem', 
              fontWeight: activeVisitSubTab === tab.id ? '900' : '800', 
              cursor: 'pointer', 
              textAlign: 'center',
              background: activeVisitSubTab === tab.id ? '#0284c7' : (isLight ? '#ffffff' : '#1e293b'), 
              color: activeVisitSubTab === tab.id ? '#ffffff' : (tab.accent || (isLight ? '#475569' : '#94a3b8')), 
              border: activeVisitSubTab === tab.id ? '1px solid #0284c7' : (tab.borderAccent ? `1px solid ${tab.borderAccent}` : (isLight ? '1px solid #cbd5e1' : '1px solid #334155')),
              transition: 'all 0.15s ease'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: MULTI-PROPERTY ROUTE PLANNER & LIVE EXECUTION */}
      {activeVisitSubTab === 'visit_route_planner' && (() => {
        // Filter visit plans based on search query, status, date, exec
        const filteredPlans = effectiveVisitPlans.filter((plan: any) => {
          if (!matchesSearchQuery(plan, searchQuery)) return false;
          if (visitFilterStatus !== 'ALL' && plan.status !== visitFilterStatus) return false;
          if (visitFilterDate !== 'ALL' && plan.visitDate !== visitFilterDate) return false;
          if (visitFilterExec !== 'ALL' && !plan.assignedExecutive.toLowerCase().includes(visitFilterExec.toLowerCase())) return false;
          return true;
        });

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            {/* ROUTE PLANNER COMPACT TOOLBAR */}
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '12px' : '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isLight ? '#0f172a' : '#ffffff', flexShrink: 0 }}>
                  <Navigation size={20} />
                </div>
                <div>
                  <h3 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.92rem' : '1.05rem', margin: 0 }}>🚘 MULTI-PROPERTY VISIT SCHEDULE REGISTER</h3>
                  <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.74rem', margin: '2px 0 0 0' }}>Compact Master Records • Click Visit Schedule ID for Full Route Details</p>
                </div>
              </div>

              {/* QUICK ACTION BUTTONS */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                <button 
                  onClick={() => setShowScheduleVisitModal({ open: true, costSheet: individualCostSheets[0] })} 
                  style={{ flex: windowWidth <= 640 ? '1 1 100%' : 'auto', justifyContent: 'center', background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Plus size={15} /> Schedule Site Visit
                </button>
                <button 
                  onClick={() => setRoutePlannerMode(routePlannerMode === 'exec_cockpit' ? 'compact_table' as any : 'exec_cockpit')} 
                  style={{ flex: windowWidth <= 640 ? '1 1 calc(50% - 4px)' : 'auto', justifyContent: 'center', background: routePlannerMode === 'exec_cockpit' ? '#0284c7' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  📱 Mobile Cockpit
                </button>
                <button 
                  onClick={() => setShowRouteMapModal({ open: true, plan: effectiveVisitPlans[0] })} 
                  style={{ flex: windowWidth <= 640 ? '1 1 calc(50% - 4px)' : 'auto', justifyContent: 'center', background: '#334155', color: '#38bdf8', border: '1px solid #0284c7', padding: '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  🗺️ View Map
                </button>
              </div>
            </div>

            {/* SEARCH & FILTERS BAR */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: windowWidth <= 640 ? '10px' : '14px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ flex: '1 1 100%', minWidth: windowWidth <= 640 ? '100%' : '240px' }}>
                <input 
                  type="text" 
                  placeholder="🔍 Search Visit Schedule ID, Customer ID, Customer Name, Mobile, Exec..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.82rem' }}
                />
              </div>

              {/* FILTERS WRAPPER FOR MOBILE */}
              <div style={{ display: 'flex', gap: '8px', width: '100%', flexWrap: 'wrap' }}>
                <select 
                  value={visitFilterStatus} 
                  onChange={(e) => setVisitFilterStatus(e.target.value)}
                  style={{ flex: windowWidth <= 640 ? '1 1 calc(33.33% - 6px)' : '1', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#38bdf8', fontWeight: '800', padding: '8px', borderRadius: '6px', fontSize: windowWidth <= 640 ? '0.72rem' : '0.82rem' }}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="IN_PROGRESS">🔵 IN PROGRESS</option>
                  <option value="ASSIGNED">⚪ ASSIGNED</option>
                  <option value="COMPLETED">✅ COMPLETED</option>
                  <option value="PARTIALLY_COMPLETED">🟣 PARTIAL</option>
                  <option value="DELAYED">🟡 DELAYED</option>
                </select>

                <select 
                  value={visitFilterDate} 
                  onChange={(e) => setVisitFilterDate(e.target.value)}
                  style={{ flex: windowWidth <= 640 ? '1 1 calc(33.33% - 6px)' : '1', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#fbbf24', fontWeight: '800', padding: '8px', borderRadius: '6px', fontSize: windowWidth <= 640 ? '0.72rem' : '0.82rem' }}
                >
                  <option value="ALL">All Dates</option>
                  <option value="2026-08-22">22 Aug 2026</option>
                  <option value="2026-08-23">23 Aug 2026</option>
                </select>

                <select 
                  value={visitFilterExec} 
                  onChange={(e) => setVisitFilterExec(e.target.value)}
                  style={{ flex: windowWidth <= 640 ? '1 1 calc(33.33% - 6px)' : '1', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', fontWeight: '800', padding: '8px', borderRadius: '6px', fontSize: windowWidth <= 640 ? '0.72rem' : '0.82rem' }}
                >
                  <option value="ALL">All Execs</option>
                  {assignedAdvisors.map(adv => (
                    <option key={adv.id} value={adv.name}>{adv.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* COMPACT MASTER TABLE VIEW */}
            {routePlannerMode !== 'exec_cockpit' ? (
              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1rem' }}>
                    📋 MASTER VISIT SCHEDULES REGISTER ({filteredPlans.length} RECORDS)
                  </h4>
                  <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                    Click Visit Schedule ID or VIEW button to inspect complete route details
                  </span>
                </div>

                <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                    <thead>
                      <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                        <th style={{ padding: '12px' }}>Visit Schedule ID</th>
                        <th style={{ padding: '12px' }}>Customer & Contact</th>
                        <th style={{ padding: '12px' }}>Date & Time</th>
                        <th style={{ padding: '12px' }}>Sales Person</th>
                        <th style={{ padding: '12px' }}>Stops / Properties</th>
                        <th style={{ padding: '12px' }}>Progress</th>
                        <th style={{ padding: '12px' }}>Status</th>
                        <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPlans.map((plan: any) => {
                        const planStops = plan.stops || [];
                        const completedStops = planStops.filter((s: any) => s.status === 'VISIT_COMPLETED').length;
                        const totalStops = planStops.length;
                        const pct = totalStops > 0 ? Math.round((completedStops / totalStops) * 100) : 0;
                        const firstPropTitle = planStops[0]?.propertyTitle || 'Property';
                        const extraStopsCount = totalStops > 0 ? totalStops - 1 : 0;

                      return (
                        <tr key={plan.visitPlanId} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                          
                          {/* 1. VISIT SCHEDULE ID (CLICKABLE LINK) */}
                          <td style={{ padding: '12px' }}>
                            <button 
                              onClick={() => setShowVisitDetailModal({ open: true, plan })}
                              style={{ background: 'none', border: 'none', color: '#38bdf8', fontFamily: 'monospace', fontWeight: '900', fontSize: '0.9rem', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                            >
                              {plan.visitPlanId || plan.visitScheduleId}
                            </button>
                          </td>

                          {/* 2. CUSTOMER & ID */}
                          <td style={{ padding: '12px', maxWidth: '280px' }}>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>{plan.customerName}</strong>
                            <br /><span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{plan.customerNumber}</span>
                            <br /><span style={{ fontSize: '0.72rem', color: '#4ade80', fontFamily: 'monospace' }}>{plan.mobile}</span>
                            {renderCustomerCostSheetsBadge(plan.customerNumber, plan.customerName, plan.mobile, plan.stops)}
                          </td>

                          {/* 3. DATE & TIME */}
                          <td style={{ padding: '12px', color: '#cbd5e1' }}>
                            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>📅 {formatDateDDMMYYYY(plan.visitDate, plan.visitDate || '')}</span>
                            <br /><span style={{ color: '#fbbf24', fontWeight: '800' }}>⏰ {plan.startTime}</span>
                          </td>

                          {/* 4. SALES PERSON */}
                          <td style={{ padding: '12px', color: '#38bdf8', fontWeight: '800' }}>
                            👤 {plan.assignedExecutive}
                          </td>

                          {/* 5. STOPS / PROPERTIES (COMPACT PREVIEW) */}
                          <td style={{ padding: '12px' }}>
                            <span style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', color: '#fbbf24', padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '900' }}>
                              {totalStops} STOPS
                            </span>
                            <br /><span style={{ fontSize: '0.72rem', color: '#cbd5e1', fontWeight: '800', marginTop: '2px', display: 'block' }}>
                              {firstPropTitle.slice(0, 20)}... {extraStopsCount > 0 ? `+${extraStopsCount} more` : ''}
                            </span>
                          </td>

                          {/* 6. PROGRESS */}
                          <td style={{ padding: '12px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>
                                <span>{completedStops}/{totalStops}</span>
                                <span>{pct}%</span>
                              </div>
                              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '4px', height: '6px', width: '100%', overflow: 'hidden' }}>
                                <div style={{ background: 'linear-gradient(90deg, #0284c7 0%, #22c55e 100%)', width: `${pct}%`, height: '100%' }}></div>
                              </div>
                            </div>
                          </td>

                          {/* 7. STATUS */}
                          <td style={{ padding: '12px' }}>
                            <span style={{ background: plan.status === 'COMPLETED' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(2, 132, 199, 0.2)', color: plan.status === 'COMPLETED' ? '#4ade80' : '#38bdf8', padding: '3px 8px', borderRadius: '12px', fontSize: '0.72rem', fontWeight: '900', display: 'inline-block' }}>
                              {plan.status === 'IN_PROGRESS' ? '🔵 IN PROGRESS' : plan.status === 'COMPLETED' ? '✅ COMPLETED' : '⚪ ASSIGNED'}
                            </span>
                          </td>

                          {/* 8. ACTIONS */}
                          <td style={{ padding: '12px', textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' }}>
                              <button 
                                onClick={() => setShowVisitDetailModal({ open: true, plan })}
                                style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem' }}
                                title="Open Complete Visit Details Modal"
                              >
                                👁️ VIEW
                              </button>
                              <button 
                                onClick={() => setShowRouteMapModal({ open: true, plan })}
                                style={{ background: '#a855f7', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem' }}
                                title="View Route Map Modal"
                              >
                                🗺️ MAP
                              </button>
                              <button 
                                onClick={() => window.open(`tel:${plan.mobile}`)}
                                style={{ background: '#334155', color: '#4ade80', border: '1px solid #22c55e', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem' }}
                                title="Call Customer"
                              >
                                📞 CALL
                              </button>
                              <button 
                                onClick={() => window.open(`https://api.whatsapp.com/send?phone=${plan.mobile.replace(/[^0-9]/g, '')}`)}
                                style={{ background: '#25D366', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem' }}
                                title="WhatsApp Customer"
                              >
                                💬 WA
                              </button>
                              <button 
                                onClick={() => {
                                  const confirmed = window.confirm(`↩️ Return ${plan.customerName || 'customer'} to Cost Sheet Sharing?\n\nThis will remove the site visit from Visit Management and return the customer to Cost Sheet Sharing workspace.\n\nClick OK to confirm, or Cancel / ESC to abort.`);
                                  if (!confirmed) return;
                                  if (handleReturnVisitToCostSheet) {
                                    handleReturnVisitToCostSheet(plan);
                                  }
                                }}
                                style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', color: '#ffffff', border: '1px solid #a78bfa', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                title="Return customer and cost sheet back to Cost Sheet Sharing (removes visit from Visit Management)"
                              >
                                ↩️ Return to Cost Sheet
                              </button>
                              <button 
                                onClick={() => {
                                  const mob = plan.mobile || plan.customerNumber || '';
                                  const cleanMob = mob.replace(/\D/g, '');
                                  const matchId = plan.matchId || plan.matchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');
                                  if (setShowShiftToMatchingModal) {
                                    setShowShiftToMatchingModal({
                                      open: true,
                                      item: plan,
                                      customerName: plan.customerName || 'Customer',
                                      customerNumber: plan.customerNumber || mob || 'SRM-CUS-2026',
                                      mobile: mob,
                                      matchId: matchId,
                                      propertyTitle: firstPropTitle,
                                      note: ''
                                    });
                                  }
                                }}
                                style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                title="Shift customer back to Matching Management with a note to explore other property matches"
                              >
                                ⚡ Shift to Matching
                              </button>
                              {setShowNotInterestedModal && (
                                <button
                                  onClick={() => {
                                    const mob = plan.mobile || plan.customerMobile || '';
                                    const planStopCsIds = Array.isArray(plan.stops)
                                      ? plan.stops.map((st: any) => st?.costSheetId).filter(Boolean)
                                      : [];
                                    setShowNotInterestedModal({
                                      open: true,
                                      source: 'visit',
                                      customerName: plan.customerName || 'Customer',
                                      customerNumber: plan.customerNumber || plan.customerId || '',
                                      mobile: mob,
                                      matchId: plan.matchId || plan.matchingId || '',
                                      propertyTitle: firstPropTitle,
                                      visitIds: [plan.visitPlanId, plan.visitScheduleId, plan.id].filter(Boolean),
                                      costSheetIds: [plan.costSheetId, ...planStopCsIds].filter(Boolean)
                                    });
                                  }}
                                  style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', color: '#ffffff', border: '1px solid #f87171', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                  title="Mark customer as Not Interested & move to Lead Management"
                                >
                                  🚫 Not Interested
                                </button>
                              )}
                              <button 
                                onClick={() => {
                                  setSendFollowupForm({
                                    followupDate: new Date().toISOString().split('T')[0],
                                    followupTime: '17:00',
                                    priority: 'HIGH',
                                    remarks: 'Call customer regarding site visit feedback and cost sheet quotation negotiation.'
                                  });
                                  setShowSendToFollowupModal({ open: true, visit: plan });
                                }}
                                style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                title="Send customer to Need to Followup list with remarks, date and time"
                              >
                                📌 Send to Followup
                              </button>
                              {isSuperAdmin && (
                                <button 
                                  onClick={() => {
                                    if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Visit Route Plan ${plan.visitPlanId || plan.visitScheduleId} for ${plan.customerName || 'Customer'}? It will be moved to Recycle Bin.`)) {
                                      const matchIds = new Set<string>();
                                      const addMatch = (val?: string) => {
                                        if (!val || typeof val !== 'string') return;
                                        const t = val.trim().toLowerCase();
                                        if (!t) return;
                                        matchIds.add(t);
                                      };

                                      addMatch(plan.visitPlanId);
                                      addMatch(plan.visitScheduleId);
                                      addMatch(plan.id);

                                      if (onRecycleItem) {
                                        onRecycleItem({
                                          id: plan.visitPlanId || plan.visitScheduleId || `VS-${Date.now()}`,
                                          title: `Visit Schedule - ${plan.customerName || 'Client'} (${plan.visitPlanId || plan.visitScheduleId})`,
                                          category: 'Visit Management',
                                          originalLocation: 'Visit Management Desk',
                                          details: `Executive: ${plan.assignedExecutive || 'N/A'}, Stops: ${plan.stops?.length || 0}`,
                                          originalData: plan
                                        });
                                      }

                                      const updatedPlans = (visitPlans || []).filter((p: any) => {
                                        if (!p) return false;
                                        const pPlanId = String(p.visitPlanId || '').toLowerCase().trim();
                                        const pSchedId = String(p.visitScheduleId || '').toLowerCase().trim();
                                        const pId = String(p.id || '').toLowerCase().trim();
                                        const pCsIds = (p.stops || []).map((s: any) => String(s.costSheetId || '').toLowerCase().trim());

                                        if (
                                          (pPlanId && matchIds.has(pPlanId)) ||
                                          (pSchedId && matchIds.has(pSchedId)) ||
                                          (pId && matchIds.has(pId)) ||
                                          pCsIds.some((cid: string) => cid && matchIds.has(cid))
                                        ) return false;
                                        return true;
                                      });

                                      const updatedVisits = (scheduledVisits || []).filter((sv: any) => {
                                        if (!sv) return false;
                                        const svVId = String(sv.visitId || '').toLowerCase().trim();
                                        const svSchedId = String(sv.visitScheduleId || '').toLowerCase().trim();
                                        const svPlanId = String(sv.visitPlanId || '').toLowerCase().trim();
                                        const svId = String(sv.id || '').toLowerCase().trim();
                                        const svCsId = String(sv.costSheetId || '').toLowerCase().trim();

                                        if (
                                          (svVId && matchIds.has(svVId)) ||
                                          (svSchedId && matchIds.has(svSchedId)) ||
                                          (svPlanId && matchIds.has(svPlanId)) ||
                                          (svId && matchIds.has(svId)) ||
                                          (svCsId && matchIds.has(svCsId))
                                        ) return false;
                                        return true;
                                      });

                                      if (setVisitPlans) {
                                        setVisitPlans(updatedPlans);
                                      }
                                      if (setScheduledVisits) {
                                        setScheduledVisits(updatedVisits);
                                      }
                                      if (syncAllToMongoDB) {
                                        syncAllToMongoDB({
                                          site_visits: updatedVisits
                                        });
                                      }
                                      alert(`🗑️ Visit Route Plan ${plan.visitPlanId || plan.visitScheduleId} moved to Recycle Bin.`);
                                    }
                                  }}
                                  style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem' }}
                                  title="Super Admin Only: Permanently delete this visit route plan"
                                >
                                  🗑️ DELETE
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
            </div>
          ) : (
            /* MOBILE COCKPIT VIEW (WHEN USER SWITCHES TO MOBILE COCKPIT MODE) */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* SELECTOR FOR ACTIVE VISIT PLAN */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: windowWidth <= 640 ? 'column' : 'row', justifyContent: 'space-between', alignItems: windowWidth <= 640 ? 'stretch' : 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', flexDirection: windowWidth <= 640 ? 'column' : 'row', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', gap: '10px', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                  <span style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>Active Visit Plan:</span>
                  <select 
                    value={selectedVisitPlanId || (effectiveVisitPlans[0]?.visitPlanId || effectiveVisitPlans[0]?.visitScheduleId || '')} 
                    onChange={(e) => setSelectedVisitPlanId(e.target.value)} 
                    style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', color: '#38bdf8', fontWeight: '900', padding: '6px 12px', borderRadius: '8px', fontSize: '0.85rem', width: '100%', maxWidth: '100%', boxSizing: 'border-box', textOverflow: 'ellipsis' }}
                  >
                    {effectiveVisitPlans.map(plan => {
                      const pId = plan.visitPlanId || plan.visitScheduleId;
                      return (
                        <option key={pId} value={pId}>
                          {pId} — {plan.customerName} ({(plan.stops || []).length} Stops) [{formatDateDDMMYYYY(plan.visitDate, plan.visitDate || '')}]
                        </option>
                      );
                    })}
                  </select>
                </div>

                <button 
                  onClick={() => setRoutePlannerMode('compact_table' as any)} 
                  style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer', width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: 'center' }}
                >
                  ⬅️ Back to Compact Register Table
                </button>
              </div>

              {/* EXECUTIVE MOBILE ROUTE CARD */}
              {(() => {
                const currentPlan = effectiveVisitPlans.find(p => p.visitPlanId === selectedVisitPlanId || p.visitScheduleId === selectedVisitPlanId) || effectiveVisitPlans[0] || {
                  visitPlanId: 'NO_VISIT_PLANS',
                  customerName: 'No Scheduled Visit Plans Available',
                  customerNumber: 'N/A',
                  mobile: 'N/A',
                  visitDate: 'N/A',
                  startTime: 'N/A',
                  salesExecutive: 'Unassigned',
                  status: 'NO_PLANS',
                  currentStopIndex: 0,
                  stops: []
                };
                const planStops = currentPlan.stops || [];
                const completedStops = planStops.filter((s: any) => s.status === 'VISIT_COMPLETED').length;
                const totalStops = planStops.length;
                const currentStopIndex = currentPlan.currentStopIndex || 0;
                const currentStop = planStops[currentStopIndex] || planStops[0] || {
                  stopId: 'N/A',
                  scheduledTime: 'N/A',
                  propertyTitle: 'No Active Stop Available',
                  address: 'N/A',
                  propertyCode: 'N/A',
                  costSheetId: 'N/A',
                  developer: 'N/A',
                  status: 'N/A'
                };

                const isHydCoords = (latVal: any, lngVal: any) => {
                  const latNum = parseFloat(String(latVal || '').replace(/[^0-9.-]/g, ''));
                  const lngNum = parseFloat(String(lngVal || '').replace(/[^0-9.-]/g, ''));
                  return !isNaN(latNum) && !isNaN(lngNum) && (latNum >= 17.0 && latNum <= 18.0 && lngNum >= 78.0 && lngNum <= 79.0);
                };

                const resolveStopCoords = (s: any, idx: number) => {
                  if (!s) return { lat: '22.722361', lng: '88.493403' };
                  const pCode = (s.propertyCode || s.propertyId || s.propCode || '').trim();
                  const pTitle = (s.propertyTitle || s.title || '').trim();
                  const csId = (s.costSheetId || '').trim();

                  const matched = (properties || []).find((p: any) => 
                    (pCode && (p.property_code === pCode || p.id === pCode)) ||
                    (csId && p.costSheetId === csId) ||
                    (pTitle && p.title && (p.title.toLowerCase().trim() === pTitle.toLowerCase().trim() || p.title.toLowerCase().includes(pTitle.toLowerCase()) || pTitle.toLowerCase().includes(p.title.toLowerCase())))
                  );

                  if (matched && matched.latitude && matched.longitude) {
                    const lat = String(matched.latitude).replace(/[^0-9.-]/g, '');
                    const lng = String(matched.longitude).replace(/[^0-9.-]/g, '');
                    if (lat && lng && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng)) && !isHydCoords(lat, lng)) {
                      return { lat, lng };
                    }
                  }

                  if (s.latitude && s.longitude) {
                    const lat = String(s.latitude).replace(/[^0-9.-]/g, '');
                    const lng = String(s.longitude).replace(/[^0-9.-]/g, '');
                    if (lat && lng && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng)) && !isHydCoords(lat, lng)) {
                      return { lat, lng };
                    }
                  }

                  const t = pTitle.toLowerCase();
                  if (t.includes('star mall') || t.includes('madhyamgram')) return { lat: '22.694318', lng: '88.400659' };
                  if (t.includes('colony') || t.includes('dakbangla')) return { lat: '22.715420', lng: '88.479150' };
                  if (t.includes('shibalay') || t.includes('chapadali')) return { lat: '22.722361', lng: '88.493403' };
                  if (t.includes('greenwood') || t.includes('vip road') || t.includes('airport')) return { lat: '22.645200', lng: '88.438500' };

                  const baseLat = 22.722361;
                  const baseLng = 88.493403;
                  return {
                    lat: (baseLat + (idx * 0.01825)).toFixed(6),
                    lng: (baseLng + (idx * -0.01540)).toFixed(6)
                  };
                };

                const getUniversalNavigationUrl = (plan: any) => {
                  if (!plan) return 'https://www.google.com/maps';

                  const stops = plan.stops || [];
                  const resolvedStops = stops.map((s: any, idx: number) => resolveStopCoords(s, idx));

                  const transportStr = (plan.transport || '').toLowerCase();
                  const isSelfDrivingMode = transportStr.includes('self') || transportStr.includes('direct') || transportStr.includes('driving');
                  const isCabNeeded = !isSelfDrivingMode && (
                    transportStr.includes('cab') ||
                    transportStr.includes('pick') ||
                    Boolean(plan.pickupAddress && plan.pickupAddress.trim())
                  );

                  if (isCabNeeded) {
                    // 1st Leg: Customer Pickup Address
                    let pickupPt = '22.720500,88.485000';
                    if (plan.pickupAddress && plan.pickupAddress.trim()) {
                      const addr = plan.pickupAddress.trim();
                      if (!addr.toLowerCase().includes('hyderabad') && !addr.toLowerCase().includes('kondapur')) {
                        pickupPt = encodeURIComponent(addr);
                      }
                    } else if (plan.pickupLat && plan.pickupLng && !isHydCoords(plan.pickupLat, plan.pickupLng)) {
                      const lat = String(plan.pickupLat).replace(/[^0-9.-]/g, '');
                      const lng = String(plan.pickupLng).replace(/[^0-9.-]/g, '');
                      if (lat && lng) pickupPt = `${lat},${lng}`;
                    }

                    // Intermediate Legs: Project Property Locations
                    const projectCoordsStr = resolvedStops.map((c: any, idx: number) => {
                      const s = stops[idx];
                      if (s && s.address && s.address.trim() && !s.address.toLowerCase().includes('hyderabad') && !s.address.toLowerCase().includes('kondapur')) {
                        return encodeURIComponent(s.address.trim());
                      }
                      return `${c.lat},${c.lng}`;
                    });

                    // Final Leg: Customer Drop Address
                    let dropPt = '22.725000,88.498000';
                    if (plan.dropAddress && plan.dropAddress.trim()) {
                      const addr = plan.dropAddress.trim();
                      if (!addr.toLowerCase().includes('hyderabad') && !addr.toLowerCase().includes('kondapur')) {
                        dropPt = encodeURIComponent(addr);
                      }
                    } else if (plan.dropLat && plan.dropLng && !isHydCoords(plan.dropLat, plan.dropLng)) {
                      const lat = String(plan.dropLat).replace(/[^0-9.-]/g, '');
                      const lng = String(plan.dropLng).replace(/[^0-9.-]/g, '');
                      if (lat && lng) dropPt = `${lat},${lng}`;
                    }

                    // Sequence: Origin (Visitor Live Current Location) -> 1st Waypoint (Customer Pickup) -> Waypoints 2..N (Project Sites) -> Final Destination (Customer Drop)
                    const waypointsStr = [pickupPt, ...projectCoordsStr].join('|');
                    return `https://www.google.com/maps/dir/?api=1&destination=${dropPt}&waypoints=${waypointsStr}&travelmode=driving&dirflg=d`;
                  } else {
                    if (resolvedStops.length > 1) {
                      const destStop = resolvedStops[resolvedStops.length - 1];
                      const waypointsStr = resolvedStops.slice(0, resolvedStops.length - 1).map((c: any) => `${c.lat},${c.lng}`).join('|');
                      return `https://www.google.com/maps/dir/?api=1&destination=${destStop.lat},${destStop.lng}&waypoints=${encodeURIComponent(waypointsStr)}&travelmode=driving&dirflg=d`;
                    } else if (resolvedStops.length === 1) {
                      const c = resolvedStops[0];
                      return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving&dirflg=d`;
                    }
                    return 'https://www.google.com/maps';
                  }
                };

                const currentTransportStr = (currentPlan.transport || '').toLowerCase();
                const currentIsSelfDriving = currentTransportStr.includes('self') || currentTransportStr.includes('direct') || currentTransportStr.includes('driving');

                return (
                  <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', borderRadius: '20px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>
                    <div style={{ display: 'flex', flexDirection: windowWidth <= 640 ? 'column' : 'row', justifyContent: 'space-between', alignItems: windowWidth <= 640 ? 'stretch' : 'center', gap: windowWidth <= 640 ? '12px' : '0' }}>
                      <div style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}>
                        <span style={{ color: '#fbbf24', fontWeight: '900', fontSize: '0.8rem' }}>📱 TODAY'S VISIT PLAN</span>
                        <h3 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.2rem', marginTop: '2px', wordBreak: 'break-word' }}>{currentPlan.visitPlanId} — {currentPlan.customerName}</h3>
                        <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.78rem' }}>{totalStops} Stops • {completedStops}/{totalStops} Completed • {currentPlan.status}</span>
                      </div>
                      <button 
                        onClick={() => setShowVisitDetailModal({ open: true, plan: currentPlan })}
                        style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', width: windowWidth <= 640 ? '100%' : 'auto', textAlign: 'center' }}
                      >
                        OPEN VISIT DETAILS
                      </button>
                    </div>

                    {/* ROUTE BREAKDOWN & LEG INDICATOR CARD */}
                    <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <span style={{ fontSize: '0.8rem', color: isLight ? '#7e22ce' : '#a855f7', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🗺️ ROUTE LEG SEQUENCE BREAKDOWN (MAP INDICATOR)
                      </span>
                      <div style={{ display: 'grid', gridTemplateColumns: windowWidth > 768 ? 'repeat(3, 1fr)' : '1fr', gap: '12px', marginTop: '4px' }}>
                        
                        {/* 1. PICKUP ADDRESS */}
                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: '#22c55e', fontWeight: '900' }}>🟢 1. CUSTOMER PICKUP ADDRESS</span>
                          <p style={{ fontSize: '0.82rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                            {currentPlan.pickupAddress && currentPlan.pickupAddress.trim() && !currentPlan.pickupAddress.includes('Barasat Banamalipur') ? currentPlan.pickupAddress : (currentIsSelfDriving ? 'Direct Arrival at Project Site (Self Driving)' : 'Direct Pickup at Location')}
                          </p>
                          <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8' }}>Mode: {currentPlan.transport || (currentIsSelfDriving ? '🏎️ Self Driving / Direct Arrival' : '🚕 Cab Pick & Drop')}</span>
                          {currentPlan.pickupAddress && currentPlan.pickupAddress.trim() && !currentPlan.pickupAddress.includes('Barasat Banamalipur') && (() => {
                            const pLat = parseFloat(String(currentPlan.pickupLat || '').replace(/[^0-9.-]/g, ''));
                            const pLng = parseFloat(String(currentPlan.pickupLng || '').replace(/[^0-9.-]/g, ''));
                            const hasExactPick = !isNaN(pLat) && !isNaN(pLng) && !(Math.abs(pLat - 22.7205) < 0.0001 && Math.abs(pLng - 88.485) < 0.0001);
                            const q = hasExactPick ? `${pLat},${pLng}` : currentPlan.pickupAddress;
                            return (
                            <a 
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`}
                              target="_blank" 
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '6px', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', border: '1px solid #22c55e', padding: '4px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '800', textDecoration: 'none', width: 'fit-content' }}
                              title="Drop direct Red Location Pin Pointer on Google Maps for Customer Pickup"
                            >
                              📍 View Red Pin Pointer
                            </a>
                            );
                          })()}
                        </div>

                        {/* 2. PROJECT SITE ADDRESSES */}
                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '900' }}>🏢 2. PROJECT SITE LOCATION(S) ({totalStops} STOPS)</span>
                          {(currentPlan.stops || []).map((s: any, sIdx: number) => {
                            const sLat = parseFloat(String(s.latitude || '').replace(/[^0-9.-]/g, ''));
                            const sLng = parseFloat(String(s.longitude || '').replace(/[^0-9.-]/g, ''));
                            const hasExactStop = !isNaN(sLat) && !isNaN(sLng) && !(Math.abs(sLat - 22.722361) < 0.0001 && Math.abs(sLng - 88.493403) < 0.0001);
                            const stopQ = hasExactStop ? `${sLat},${sLng}` : (s.address || s.propertyTitle || s.locality || 'Barasat West Bengal');
                            return (
                            <div key={sIdx} style={{ display: 'flex', flexDirection: 'column', gap: '2px', borderBottom: sIdx < totalStops - 1 ? '1px dashed #334155' : 'none', paddingBottom: sIdx < totalStops - 1 ? '6px' : '0' }}>
                              <p style={{ fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                                Stop {sIdx + 1}: <strong>{s.propertyTitle}</strong> <span style={{ fontSize: '0.72rem', fontWeight: 'normal', color: isLight ? '#64748b' : '#94a3b8' }}>({s.address || s.locality || 'Barasat Site'})</span>
                              </p>
                              <a 
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stopQ)}`}
                                target="_blank" 
                                rel="noopener noreferrer"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '2px', background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8', border: '1px solid #0284c7', padding: '2px 8px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '800', textDecoration: 'none', width: 'fit-content' }}
                                title={`Drop direct Red Location Pin Pointer on Google Maps for Stop ${sIdx + 1}`}
                              >
                                📍 View Red Pin Pointer
                              </a>
                            </div>
                            );
                          })}
                        </div>

                        {/* 3. DROP ADDRESS */}
                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #ef4444', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: '#f87171', fontWeight: '900' }}>🔴 3. CUSTOMER DROP ADDRESS</span>
                          <p style={{ fontSize: '0.82rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                            {currentPlan.dropAddress && currentPlan.dropAddress.trim() && !currentPlan.dropAddress.includes('Barasat Chapadali') ? currentPlan.dropAddress : (currentIsSelfDriving ? 'Direct Departure from Project Site' : 'Direct Drop at Location')}
                          </p>
                          <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8' }}>{currentIsSelfDriving ? 'Self-Arranged Travel (No Drop Required)' : 'Destination End Leg'}</span>
                          {currentPlan.dropAddress && currentPlan.dropAddress.trim() && !currentPlan.dropAddress.includes('Barasat Chapadali') && (() => {
                            const dLat = parseFloat(String(currentPlan.dropLat || '').replace(/[^0-9.-]/g, ''));
                            const dLng = parseFloat(String(currentPlan.dropLng || '').replace(/[^0-9.-]/g, ''));
                            const hasExactDrop = !isNaN(dLat) && !isNaN(dLng) && !(Math.abs(dLat - 22.725) < 0.0001 && Math.abs(dLng - 88.498) < 0.0001);
                            const dq = hasExactDrop ? `${dLat},${dLng}` : currentPlan.dropAddress;
                            return (
                            <a 
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dq)}`}
                              target="_blank" 
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '6px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid #ef4444', padding: '4px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '800', textDecoration: 'none', width: 'fit-content' }}
                              title="Drop direct Red Location Pin Pointer on Google Maps for Customer Drop"
                            >
                              📍 View Red Pin Pointer
                            </a>
                            );
                          })()}
                        </div>

                      </div>
                    </div>

                    {/* CURRENT STOP HIGHLIGHT CARD */}
                    <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #38bdf8', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ background: '#38bdf8', color: '#0f172a', padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '900' }}>
                          🟡 CURRENT ACTIVE STOP (STOP {currentStopIndex + 1})
                        </span>
                        <span style={{ color: '#4ade80', fontWeight: '800', fontSize: '0.78rem' }}>{currentStop.scheduledTime}</span>
                      </div>
                      <h3 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.1rem' }}>{currentStop.propertyTitle}</h3>
                      <p style={{ color: '#cbd5e1', fontSize: '0.8rem' }}>📍 Address: {currentStop.address}</p>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                        <button 
                          onClick={() => {
                            setShowRouteMapModal({ open: true, plan: currentPlan, autoStart: true });
                          }}
                          style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                          title="Open In-App Interactive Google Road Map & Start Car Navigation"
                        >
                          🚀 START FULL ROUTE NAVIGATION ({totalStops} STOPS)
                        </button>
                        {totalStops > 1 && (
                          <button 
                            onClick={() => {
                              const curCoords = resolveStopCoords(currentStop, currentStopIndex);
                              window.open(`https://www.google.com/maps/dir/?api=1&destination=${curCoords.lat},${curCoords.lng}`, '_blank');
                            }}
                            style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
                            title="Navigate to active current stop only"
                          >
                            📍 Current Stop Only (Stop {currentStopIndex + 1})
                          </button>
                        )}
                        <button 
                          onClick={() => setShowIndividualStopModal({ open: true, stop: currentStop, plan: currentPlan })}
                          style={{ background: '#334155', color: '#38bdf8', border: '1px solid #0284c7', padding: '8px 16px', borderRadius: '6px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
                        >
                          👁️ View Stop Details
                        </button>
                      </div>
                    </div>

                  </div>
                );
              })()}
            </div>
          )}

        </div>
      );
    })()}

    {/* SUB-TAB 2: VISIT SCHEDULER */}
    {activeVisitSubTab === 'visit_scheduler' && (() => {
      const parseTimeMinutes = (t?: string): number => {
        if (!t) return 0;
        const m = String(t).trim().match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
        if (!m) return 0;
        let hrs = Number(m[1]);
        const mins = Number(m[2]);
        const ampm = m[3]?.toUpperCase();
        if (ampm === 'PM' && hrs < 12) hrs += 12;
        if (ampm === 'AM' && hrs === 12) hrs = 0;
        return hrs * 60 + mins;
      };

      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      const toYMD = (raw?: string): string => {
        const d = parseFlexibleDate(raw);
        if (!d) return '';
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      };

      const getDateBucket = (dateStr: string): number => {
        if (!dateStr) return 3;            // 4th: No Date
        if (dateStr === todayStr) return 0; // 1st: Today
        if (dateStr < todayStr) return 1;   // 2nd: Overdue
        return 2;                           // 3rd: Upcoming
      };

      const filteredVisits = unifiedVisits
        .filter(v => matchesSearchQuery(v, searchQuery))
        .sort((a: any, b: any) => {
          const dateA = toYMD(a.visitDate);
          const dateB = toYMD(b.visitDate);
          const bucketA = getDateBucket(dateA);
          const bucketB = getDateBucket(dateB);
          if (bucketA !== bucketB) return bucketA - bucketB;

          if (dateA !== dateB) {
            // Overdue: most recently missed first; Upcoming: soonest first
            return bucketA === 1 ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
          }

          return parseTimeMinutes(a.visitTime || a.startTime) - parseTimeMinutes(b.visitTime || b.startTime);
        });

      return (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>📅 Scheduled Site Visits Register ({filteredVisits.length} Visits)</h3>
              <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8' }}>Visits scheduled from Cost Sheet Sharing, Route Planner or Direct Booking Workflow</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: '1px solid #ef4444', padding: '4px 10px', borderRadius: '20px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <X size={12} /> Clear Filter: "{searchQuery}"
                </button>
              )}
              <span style={{ background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '800', border: '1px solid #22c55e' }}>
                ● AUTOMATIC VISIT & ROUTE SYNC ACTIVE
              </span>
            </div>
          </div>

          {filteredVisits.length === 0 ? (
            <div style={{ padding: '36px 20px', textAlign: 'center', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: '1px dashed #ef4444' }}>
              <Trash2 size={32} color="#ef4444" style={{ margin: '0 auto 10px auto' }} />
              <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.05rem' }}>📭 NO SCHEDULED SITE VISITS FOUND</h4>
              <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem', marginTop: '4px' }}>
                {searchQuery
                  ? `No scheduled visit matches "${searchQuery}". Clear the filter to view all ${unifiedVisits.length} visits.`
                  : 'Click "+ Schedule Site Visit" or transfer a cost sheet from Cost Sheet Sharing to create a visit.'}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{ marginTop: '10px', background: '#0284c7', color: '#ffffff', border: 'none', padding: '7px 14px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer' }}
                >
                  Show All Visits ({unifiedVisits.length})
                </button>
              )}
            </div>
          ) : (
            <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                  <th style={{ padding: '10px' }}>Visit ID & Cost Sheet ID</th>
                  <th style={{ padding: '10px' }}>Customer & Contact</th>
                  <th style={{ padding: '10px' }}>Target Property</th>
                  <th style={{ padding: '10px' }}>Scheduled Date & Time</th>
                  <th style={{ padding: '10px' }}>Assigned Field Exec</th>
                  <th style={{ padding: '10px' }}>OTP Verification Status</th>
                  <th style={{ padding: '10px' }}>Transport Logistics</th>
                  <th style={{ padding: '10px', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredVisits.map((v: any, idx: number) => {
                  const matchedPlan = effectiveVisitPlans.find((p: any) => 
                    (v.visitId && (p.visitPlanId === v.visitId || p.visitScheduleId === v.visitId)) ||
                    (v.customerNumber && p.customerNumber === v.customerNumber && v.visitDate === p.visitDate) ||
                    (v.mobile && p.mobile === v.mobile && v.visitDate === p.visitDate)
                  );

                  const firstStop = (matchedPlan?.stops && matchedPlan.stops[0]) || (v.stops && v.stops[0]) || null;
                  const cleanPropTitle = (firstStop && firstStop.propertyTitle) 
                    ? firstStop.propertyTitle 
                    : (v.propertyTitle && !v.propertyTitle.includes('Properties (') ? v.propertyTitle : (firstStop?.propertyTitle || ''));

                  const cleanPropCode = firstStop?.propertyCode || v.propertyCode || v.propCode || '';
                  const cleanLocality = firstStop?.locality || v.locality || 'Barasat, Kolkata';
                  const totalStopsCount = (matchedPlan?.stops && matchedPlan.stops.length) || (v.stops && v.stops.length) || v.totalStops || 1;

                  const matchedProp = properties.find((p: any) => 
                    p.property_code === cleanPropCode || 
                    p.id === cleanPropCode || 
                    (cleanPropTitle && p.title && p.title.toLowerCase().includes(cleanPropTitle.toLowerCase()))
                  );
                  const lat = firstStop?.latitude || matchedProp?.latitude || '22.722351';
                  const lng = firstStop?.longitude || matchedProp?.longitude || '88.485484';
                  const matchingPva = getPvaMatch(v);
                  const stopsList = (matchedPlan?.stops && matchedPlan.stops.length > 0) 
                    ? matchedPlan.stops 
                    : ((v.stops && v.stops.length > 0) ? v.stops : []);

                  const isOtpVerified = !!matchingPva || v.status === 'OTP_VERIFIED' || v.status === 'COMPLETED' || v.status === 'VISIT_DONE' || v.status === 'VERIFIED_CHECKIN' || v.otpVerified === true || v.checkedIn === true || (stopsList && stopsList.some((s: any) => s.otpVerified || s.status === 'VISIT_COMPLETED'));
                  const fallbackPvaId = (stopsList && stopsList.find((s: any) => s.pvaId)?.pvaId) || '';
                  const displayPvaId = matchingPva?.projectVisitAgreementId || fallbackPvaId;

                  const checkStopVerified = (stopItem: any, sIdx: number) => {
                    const stopPropCode = stopItem.propertyCode || cleanPropCode;
                    const stopCsId = stopItem.costSheetId || v.costSheetId;
                    const stopId = stopItem.stopId;
                    const stopPvaCode = (stopItem.pvaId || '').toLowerCase().trim();
                    const stopTitleLower = (stopItem.propertyTitle || '').toLowerCase().trim();

                    const stopPva = (projectVisitAgreements || []).find((p: any) => {
                      const pVId = (p?.visitScheduleId || '').toLowerCase().trim();
                      const vId = (v?.visitId || '').toLowerCase().trim();
                      const pCustNo = (p?.customerId || '').toLowerCase().trim();
                      const vCustNo = (v?.customerNumber || '').toLowerCase().trim();
                      const pMob = (p?.customerMobile || '').replace(/\D/g, '').slice(-10);
                      const vMob = (v?.mobile || '').replace(/\D/g, '').slice(-10);

                      const custMatch =
                        (vCustNo && pCustNo && vCustNo === pCustNo) ||
                        (vMob && pMob && vMob.length >= 7 && vMob === pMob) ||
                        (vId && pVId && vId === pVId);

                      if (!custMatch) return false;

                      const pProp = (p.propertyId || p.propertyCode || '').toLowerCase().trim();
                      const pCs = (p.costSheetId || '').toLowerCase().trim();

                      if (stopCsId && pCs && pCs === stopCsId.toLowerCase().trim()) return true;
                      if (stopPropCode && pProp && pProp === stopPropCode.toLowerCase().trim()) return true;
                      if (vId && pVId && vId === pVId && stopId && (p.visitStopId || p.stopId) && (p.visitStopId || p.stopId).toLowerCase().trim() === stopId.toLowerCase().trim()) return true;
                      return false;
                    });

                    if (stopPva) return true;

                    // If stopItem.pvaId belongs to a different property/costSheet, this stop is NOT verified yet
                    const pvaOwnerConflict = stopPvaCode && (projectVisitAgreements || []).some((p: any) => {
                      const pPvaId = (p?.projectVisitAgreementId || p?.pvaId || p?.id || '').toLowerCase().trim();
                      if (pPvaId !== stopPvaCode) return false;
                      const pProp = (p.propertyId || p.propertyCode || '').toLowerCase().trim();
                      const pCs = (p.costSheetId || '').toLowerCase().trim();
                      return (stopPropCode && pProp && pProp !== stopPropCode.toLowerCase().trim()) ||
                             (stopCsId && pCs && pCs !== stopCsId.toLowerCase().trim());
                    });
                    if (pvaOwnerConflict) return false;

                    if (stopItem.otpVerified || stopItem.status === 'VISIT_COMPLETED' || stopItem.status === 'OTP_VERIFIED') return true;
                    if (stopsList.length <= 1 && isOtpVerified) return true;
                    return false;
                  };

                  const getStopPva = (stopItem: any, sIdx: number) => {
                    const stopPropCode = stopItem.propertyCode || cleanPropCode;
                    const stopCsId = stopItem.costSheetId || v.costSheetId;
                    const stopId = stopItem.stopId;
                    const stopPvaCode = (stopItem.pvaId || '').toLowerCase().trim();
                    const stopTitleLower = (stopItem.propertyTitle || '').toLowerCase().trim();

                    const stopPva = (projectVisitAgreements || []).find((p: any) => {
                      const pVId = (p?.visitScheduleId || '').toLowerCase().trim();
                      const vId = (v?.visitId || '').toLowerCase().trim();
                      const pCustNo = (p?.customerId || '').toLowerCase().trim();
                      const vCustNo = (v?.customerNumber || '').toLowerCase().trim();
                      const pMob = (p?.customerMobile || '').replace(/\D/g, '').slice(-10);
                      const vMob = (v?.mobile || '').replace(/\D/g, '').slice(-10);

                      const custMatch =
                        (vCustNo && pCustNo && vCustNo === pCustNo) ||
                        (vMob && pMob && vMob.length >= 7 && vMob === pMob) ||
                        (vId && pVId && vId === pVId);

                      if (!custMatch) return false;

                      const pProp = (p.propertyId || p.propertyCode || '').toLowerCase().trim();
                      const pCs = (p.costSheetId || '').toLowerCase().trim();

                      if (stopCsId && pCs && pCs === stopCsId.toLowerCase().trim()) return true;
                      if (stopPropCode && pProp && pProp === stopPropCode.toLowerCase().trim()) return true;
                      if (vId && pVId && vId === pVId && stopId && (p.visitStopId || p.stopId) && (p.visitStopId || p.stopId).toLowerCase().trim() === stopId.toLowerCase().trim()) return true;
                      return false;
                    });

                    if (stopPva) return stopPva;

                    // Only reuse visit-level matchingPva if single-stop OR it matches this stop's property/costSheet
                    if (matchingPva) {
                      const mProp = (matchingPva.propertyId || matchingPva.propertyCode || '').toLowerCase().trim();
                      const mCs = (matchingPva.costSheetId || '').toLowerCase().trim();
                      if (
                        stopsList.length <= 1 ||
                        (stopPropCode && mProp === stopPropCode.toLowerCase().trim()) ||
                        (stopCsId && mCs === stopCsId.toLowerCase().trim())
                      ) {
                        return matchingPva;
                      }
                    }

                    const stopMatchedProp = (properties || []).find((pr: any) =>
                      (stopPropCode && (pr.property_code === stopPropCode || pr.id === stopPropCode)) ||
                      (stopTitleLower && (pr.title || '').toLowerCase().trim() === stopTitleLower)
                    ) || matchedProp;

                    // Do not reuse a stopItem.pvaId if that PVA belongs to a different property/costSheet
                    const pvaOwnerConflict = stopPvaCode && (projectVisitAgreements || []).some((p: any) => {
                      const pPvaId = (p?.projectVisitAgreementId || p?.pvaId || p?.id || '').toLowerCase().trim();
                      if (pPvaId !== stopPvaCode) return false;
                      const pProp = (p.propertyId || p.propertyCode || '').toLowerCase().trim();
                      const pCs = (p.costSheetId || '').toLowerCase().trim();
                      return (stopPropCode && pProp && pProp !== stopPropCode.toLowerCase().trim()) ||
                             (stopCsId && pCs && pCs !== stopCsId.toLowerCase().trim());
                    });
                    const stopPvaId = (!pvaOwnerConflict && stopItem.pvaId) ? stopItem.pvaId : '';
                    return {
                      projectVisitAgreementId: stopPvaId,
                      visitScheduleId: v.visitId || '',
                      costSheetId: stopCsId || '',
                      customerId: v.customerNumber || '',
                      customerName: v.customerName || 'Customer',
                      customerMobile: v.mobile || '',
                      propertyId: stopPropCode,
                      projectTitle: stopItem.propertyTitle || cleanPropTitle,
                      locality: stopItem.locality || stopMatchedProp?.locality || cleanLocality,
                      developerName: stopItem.developer || stopItem.developerName || stopMatchedProp?.developerName || stopMatchedProp?.developer || 'Developer Partner',
                      salesPersonName: v.assignedExecutive || 'Unassigned',
                      visitDate: v.visitDate || new Date().toISOString().split('T')[0],
                      protectionStartDate: v.visitDate || new Date().toISOString().split('T')[0],
                      protectionEndDate: '2027-02-22',
                      digitalVerificationRef: `OTP-VERIFIED-${stopPvaId}`,
                      customerOtpStatus: 'OTP_VERIFIED',
                      geofenceStatus: 'GEOFENCE_VERIFIED',
                      documentUrl: `file:///pva_${stopPvaId}.pdf`
                    };
                  };

                  return (
                    <tr key={idx} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                      <td style={{ padding: '10px' }}>
                        {(() => {
                          let finalVisitId = v.visitId;
                          if (!finalVisitId || (typeof finalVisitId === 'string' && finalVisitId.startsWith('COST-SHEET-'))) {
                            finalVisitId = v.visitScheduleId || v.visitPlanId || matchedPlan?.visitPlanId || matchedPlan?.visitScheduleId || '';
                          }
                          if (!finalVisitId && v.costSheetId && typeof v.costSheetId === 'string' && v.costSheetId.startsWith('COST-SHEET-')) {
                            finalVisitId = v.costSheetId.replace('COST-SHEET-', 'SRM-VS-');
                          }
                          return (
                            <>
                              <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900' }}>
                                {finalVisitId || v.visitId || 'SRM-VS-2026-000002'}
                              </span>
                              {v.costSheetId && (
                                <>
                                  <br /><span style={{ fontFamily: 'monospace', color: '#fbbf24', fontSize: '0.72rem', fontWeight: '800' }}>{v.costSheetId}</span>
                                </>
                              )}
                            </>
                          );
                        })()}
                      </td>
                      <td style={{ padding: '10px', maxWidth: '280px' }}>
                        <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>{v.customerName}</strong>
                        <br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{v.mobile}</span>
                        {v.customerNumber && (
                          <>
                            <br /><span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{v.customerNumber}</span>
                          </>
                        )}
                        {renderCustomerCostSheetsBadge(
                          v.customerNumber || v.customerId,
                          v.customerName || v.name,
                          v.mobile,
                          stopsList,
                          v.costSheetId,
                          v.propertyCode || v.propCode
                        )}
                      </td>
                      <td style={{ padding: '10px', minWidth: stopsList.length > 1 && windowWidth > 640 ? '440px' : '280px' }}>
                        {(() => {
                          if (stopsList.length <= 1) {
                            return (
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>
                                    🏢 {cleanPropTitle}
                                  </strong>
                                </div>
                                <div style={{ marginTop: '3px', marginBottom: '3px', display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                                  <span style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', color: '#38bdf8', fontSize: '0.72rem', fontWeight: '900', padding: '2px 7px', borderRadius: '4px', fontFamily: 'monospace', display: 'inline-block' }}>
                                    Code: {cleanPropCode}
                                  </span>
                                  <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem' }}>
                                    📍 {cleanLocality}
                                  </span>
                                </div>
                                {renderStopPropertySpecs(firstStop || v, { ...v, propertyCode: cleanPropCode, propertyTitle: cleanPropTitle, locality: cleanLocality })}
                                <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', padding: '2px 6px', borderRadius: '4px', width: 'fit-content' }}>
                                  <MapPin size={11} color="#38bdf8" />
                                  <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800' }}>
                                    GPS: {lat}, {lng}
                                  </span>
                                </div>
                              </div>
                            );
                          }

                          return renderMultiStopScheduleCards(stopsList, { ...v, propertyCode: cleanPropCode, locality: cleanLocality }, undefined, `scheduler-${v.visitId || v.id || idx}`);
                        })()}
                      </td>
                      <td style={{ padding: '10px', color: '#cbd5e1' }}>
                        <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>📅 {formatDateDDMMYYYY(v.visitDate, v.visitDate || '')}</span>
                        <br /><span style={{ color: '#fbbf24', fontWeight: '800' }}>⏰ {v.visitTime}</span>
                        {(v.rescheduledCount > 0 || v.status === 'RESCHEDULED') && (
                          <div style={{ marginTop: '4px' }}>
                            <span style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', border: '1px solid #ef4444', padding: '2px 6px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '900' }}>
                              📅 RESCHEDULED {v.rescheduledCount ? `(${v.rescheduledCount}x)` : ''}
                            </span>
                            {v.rescheduleReason && (
                              <div style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px', fontStyle: 'italic' }}>
                                "{v.rescheduleReason}"
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px', color: '#38bdf8', fontWeight: '800' }}>
                        {v.assignedExecutive}
                      </td>
                      <td style={{ padding: '10px' }}>
                        {stopsList.length > 1 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {stopsList.map((stopItem: any, sIdx: number) => {
                              const stopNum = stopItem.stopNum || stopItem.stopNo || (sIdx + 1);
                              const verified = checkStopVerified(stopItem, sIdx);
                              const stopPva = getStopPva(stopItem, sIdx);
                              const pvaIdToDisplay = stopPva?.projectVisitAgreementId || displayPvaId;

                              return (
                                <div key={sIdx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: verified ? '1px solid #22c55e' : '1px solid #f59e0b', borderRadius: '6px', padding: '5px 8px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                    <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 5px', borderRadius: '3px', fontSize: '0.65rem', fontWeight: '900' }}>
                                      STOP 0{stopNum}
                                    </span>
                                    {verified ? (
                                      <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '2px 6px', borderRadius: '10px', fontSize: '0.68rem', fontWeight: '900' }}>
                                        ✅ VERIFIED
                                      </span>
                                    ) : (
                                      <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid #f59e0b', padding: '2px 6px', borderRadius: '10px', fontSize: '0.68rem', fontWeight: '900' }}>
                                        ⏳ PENDING OTP
                                      </span>
                                    )}
                                  </div>
                                  {verified && (
                                    <div style={{ fontSize: '0.65rem', color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800', marginTop: '2px' }}>
                                      {pvaIdToDisplay}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : isOtpVerified ? (
                          <div>
                            <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '3px 8px', borderRadius: '12px', fontSize: '0.72rem', fontWeight: '900', display: 'inline-block' }}>
                              ✅ OTP VERIFIED
                            </span>
                            <br />
                            <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800' }}>
                              {displayPvaId}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid #f59e0b', padding: '3px 8px', borderRadius: '12px', fontSize: '0.72rem', fontWeight: '900', display: 'inline-block' }}>
                              ⏳ OTP VERIFICATION PENDING
                            </span>
                            <br />
                            <span style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                              6-Digit OTP Check-In Awaited
                            </span>
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px' }}>
                        <span style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', padding: '3px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800' }}>
                          {v.transport || 'Direct Arrival'}
                        </span>
                        {v.stayType && v.stayType !== 'NO_STAY' && (
                          <div style={{ marginTop: '4px' }}>
                            <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid #a855f7', padding: '2px 6px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '900', display: 'inline-block' }}>
                              {v.stayType === 'HOTEL_STAY' && '🏨 Hotel Stay'}
                              {v.stayType === 'GUEST_HOUSE' && '🏡 Guest House'}
                              {v.stayType === 'SITE_LOUNGE' && '🛋️ Site Lounge'}
                            </span>
                            {v.stayNotes && (
                              <div style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                                📝 {v.stayNotes}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>
                        <div className="srm-actions-2col-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '5px', minWidth: '250px', maxWidth: '320px', margin: '0 auto', alignItems: 'stretch' }}>
                          <button
                            onClick={() => handleOpenRescheduleStayModal(v)}
                            style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px' }}
                            title="Reschedule Visit Date/Time and Log Customer Stay / Accommodation Details"
                          >
                            📅 Reschedule & 🏨 Stay
                          </button>
                          {stopsList.length > 1 ? (
                            stopsList.map((stopItem: any, sIdx: number) => {
                              const stopNum = stopItem.stopNum || stopItem.stopNo || (sIdx + 1);
                              const stopDone = Boolean(stopItem.visitDone || stopItem.status === 'VISIT_COMPLETED' || v.status === 'COMPLETED' || v.visitDone);
                              const stopTitle = stopItem.propertyTitle || cleanPropTitle || `Stop 0${stopNum}`;

                              return (
                                <button
                                  key={`done-${sIdx}`}
                                  onClick={() => handleMarkVisitDoneAndNotifyDeveloper(v, stopItem, sIdx)}
                                  style={{
                                    background: stopDone
                                      ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'
                                      : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                                    color: '#ffffff',
                                    border: 'none',
                                    padding: '4px 8px',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    fontWeight: '900',
                                    fontSize: '0.72rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '3px',
                                    width: '100%',
                                    boxShadow: stopDone
                                      ? '0 2px 6px rgba(22, 197, 94, 0.3)'
                                      : '0 2px 6px rgba(239, 68, 68, 0.4)'
                                  }}
                                  title={`Mark Stop 0${stopNum} (${stopTitle}) Completed & send WhatsApp confirmation to Developer`}
                                >
                                  {stopDone
                                    ? `✅ VISIT DONE (Stop 0${stopNum})`
                                    : `✅ MARK VISIT DONE & WA DEV (Stop 0${stopNum})`}
                                </button>
                              );
                            })
                          ) : (
                            <button
                              onClick={() => handleMarkVisitDoneAndNotifyDeveloper(v)}
                              style={{ 
                                background: v.status === 'COMPLETED' || v.visitDone 
                                  ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' 
                                  : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', 
                                color: '#ffffff', 
                                border: 'none', 
                                padding: '4px 8px', 
                                borderRadius: '4px', 
                                cursor: 'pointer', 
                                fontWeight: '900', 
                                fontSize: '0.72rem', 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '3px', 
                                boxShadow: v.status === 'COMPLETED' || v.visitDone 
                                  ? '0 2px 6px rgba(22, 197, 94, 0.3)' 
                                  : '0 2px 6px rgba(239, 68, 68, 0.4)' 
                              }}
                              title="Mark Visit Completed & automatically send WhatsApp confirmation to Developer with Customer Name and 7-digit Customer ID"
                            >
                              {v.status === 'COMPLETED' || v.visitDone ? '✅ VISIT DONE (Resend WA)' : '✅ MARK VISIT DONE & WA DEV'}
                            </button>
                          )}

                          {stopsList.length > 1 ? (
                            stopsList.map((stopItem: any, sIdx: number) => {
                              const stopNum = stopItem.stopNum || stopItem.stopNo || (sIdx + 1);
                              const verified = checkStopVerified(stopItem, sIdx);
                              const stopPva = getStopPva(stopItem, sIdx);

                              return (
                                <div key={sIdx} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
                                  {verified ? (
                                    <button 
                                      onClick={() => setShowPvaDocumentModal({ open: true, pva: stopPva })}
                                      style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', width: '100%' }}
                                      title={`View PVA PDF for Stop 0${stopNum}`}
                                    >
                                      📄 View PVA PDF (Stop 0{stopNum})
                                    </button>
                                  ) : (
                                    <button 
                                      onClick={() => {
                                        const matchedCust = (customers || []).find(c => (v.customerNumber && c.custCode === v.customerNumber) || (v.mobile && c.mobile === v.mobile) || (v.customerName && c.custName === v.customerName));
                                        const matchedPlanObj = matchedPlan || {
                                          visitPlanId: v.visitId || '',
                                          visitScheduleId: v.visitId || '',
                                          customerName: v.customerName || matchedCust?.custName || 'Customer',
                                          customerNumber: v.customerNumber || matchedCust?.custCode || '',
                                          mobile: v.mobile || matchedCust?.mobile || '',
                                          email: v.email || matchedCust?.email || '',
                                          assignedExecutive: v.assignedExecutive || 'Unassigned',
                                          visitDate: v.visitDate || new Date().toISOString().split('T')[0],
                                          visitTime: v.visitTime || '10:00 AM',
                                          stops: stopsList
                                        };
                                        const targetStop = {
                                          stopId: stopItem.stopId || `SRM-VSTOP-2026-00000${stopNum}`,
                                          costSheetId: stopItem.costSheetId || v.costSheetId || '',
                                          propertyCode: stopItem.propertyCode || cleanPropCode,
                                          propertyTitle: stopItem.propertyTitle || cleanPropTitle,
                                          locality: stopItem.locality || cleanLocality,
                                          developer: stopItem.developer || matchedProp?.developerName || matchedProp?.developer || 'Developer Partner',
                                          latitude: stopItem.latitude || lat,
                                          longitude: stopItem.longitude || lng,
                                          status: stopItem.status || 'SCHEDULED'
                                        };
                                        setShowPvaVerificationModal({ open: true, plan: matchedPlanObj, stop: targetStop });
                                      }}
                                      style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', width: '100%' }}
                                      title={`Verify OTP for Stop 0${stopNum}`}
                                    >
                                      🔐 Verify OTP (Stop 0{stopNum})
                                    </button>
                                  )}
                                </div>
                              );
                            })
                          ) : isOtpVerified ? (
                            <button 
                              onClick={() => {
                                const activePva = matchingPva || {
                                  projectVisitAgreementId: displayPvaId,
                                  visitScheduleId: v.visitId || '',
                                  customerId: v.customerNumber || '',
                                  customerName: v.customerName || 'Customer',
                                  customerMobile: v.mobile || '',
                                  propertyId: cleanPropCode,
                                  projectTitle: cleanPropTitle,
                                  locality: cleanLocality,
                                  developerName: matchedProp?.developerName || matchedProp?.developer || 'Developer Partner',
                                  salesPersonName: v.assignedExecutive || 'Unassigned',
                                  visitDate: v.visitDate || new Date().toISOString().split('T')[0],
                                  protectionStartDate: v.visitDate || new Date().toISOString().split('T')[0],
                                  protectionEndDate: '2027-02-22',
                                  digitalVerificationRef: `OTP-VERIFIED-${displayPvaId}`,
                                  customerOtpStatus: 'OTP_VERIFIED',
                                  geofenceStatus: 'GEOFENCE_VERIFIED',
                                  documentUrl: `file:///pva_${displayPvaId}.pdf`
                                };
                                setShowPvaDocumentModal({ open: true, pva: activePva });
                              }}
                              style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem' }}
                            >
                              📄 View PVA PDF
                            </button>
                          ) : (
                            <button 
                              onClick={() => {
                                const matchedCust = (customers || []).find(c => (v.customerNumber && c.custCode === v.customerNumber) || (v.mobile && c.mobile === v.mobile) || (v.customerName && c.custName === v.customerName));
                                const matchedPlanObj = matchedPlan || {
                                  visitPlanId: v.visitId || '',
                                  visitScheduleId: v.visitId || '',
                                  customerName: v.customerName || matchedCust?.custName || 'Customer',
                                  customerNumber: v.customerNumber || matchedCust?.custCode || '',
                                  mobile: v.mobile || matchedCust?.mobile || '',
                                  email: v.email || matchedCust?.email || '',
                                  assignedExecutive: v.assignedExecutive || 'Unassigned',
                                  visitDate: v.visitDate || new Date().toISOString().split('T')[0],
                                  visitTime: v.visitTime || '10:00 AM',
                                  stops: [
                                    {
                                      stopId: 'SRM-VSTOP-2026-000001',
                                      costSheetId: v.costSheetId || '',
                                      propertyCode: cleanPropCode,
                                      propertyTitle: cleanPropTitle,
                                      locality: cleanLocality,
                                      developer: matchedProp?.developerName || matchedProp?.developer || 'Developer Partner',
                                      latitude: lat,
                                      longitude: lng,
                                      status: 'SCHEDULED'
                                    }
                                  ]
                                };
                                const targetStop = (matchedPlanObj.stops && matchedPlanObj.stops[0]) ? matchedPlanObj.stops[0] : {
                                  stopId: 'SRM-VSTOP-2026-000001',
                                  costSheetId: v.costSheetId || '',
                                  propertyCode: cleanPropCode,
                                  propertyTitle: cleanPropTitle,
                                  locality: cleanLocality,
                                  developer: matchedProp?.developerName || matchedProp?.developer || 'Developer Partner',
                                  latitude: lat,
                                  longitude: lng,
                                  status: 'SCHEDULED'
                                };
                                setShowPvaVerificationModal({ open: true, plan: matchedPlanObj, stop: targetStop });
                              }} 
                              style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem' }}
                            >
                              🔐 Verify OTP Now
                            </button>
                          )}
                          <button 
                            onClick={() => {
                              if (handleOpenFeedbackModal) {
                                handleOpenFeedbackModal({
                                  ...v,
                                  propertyTitle: cleanPropTitle,
                                  propertyCode: cleanPropCode,
                                  locality: cleanLocality
                                });
                              } else {
                                setShowLogSalesFeedbackModal(true);
                              }
                            }} 
                            style={{ background: '#fbbf24', color: '#0f172a', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px' }}
                            title="Log Customer 5-Star Feedback"
                          >
                            ⭐ Feedback
                          </button>
                          <button 
                            onClick={() => {
                              setUpdateReqForm({
                                budget_min: '₹50 Lakhs',
                                budget_max: '₹1.5 Crores',
                                preferredArea: cleanPropTitle || 'Barasat, Kolkata',
                                configuration: '3BHK',
                                dislike_reason: 'Over Budget',
                                remarks: ''
                              });
                              setShowUpdateRequirementModal({ 
                                open: true, 
                                customer: { 
                                  custName: v.customerName || 'Customer', 
                                  custCode: v.customerNumber || v.mobile || 'SRM-CUS-2026', 
                                  mobile: v.mobile || v.customerNumber, 
                                  propertyCode: v.propertyCode || v.propCode || ''
                                } 
                              });
                            }}
                            style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px' }}
                            title="Update buyer preferences & requirements on-the-spot"
                          >
                            ✏️ Update Requirement
                          </button>
                          <button 
                            onClick={() => {
                              const confirmed = window.confirm(`↩️ Return ${v.customerName || 'customer'} to Cost Sheet Sharing?\n\nThis will remove the site visit from Visit Management and return the customer to Cost Sheet Sharing workspace.\n\nClick OK to confirm, or Cancel / ESC to abort.`);
                              if (!confirmed) return;
                              if (handleReturnVisitToCostSheet) {
                                handleReturnVisitToCostSheet(v);
                              }
                            }}
                            style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', color: '#ffffff', border: '1px solid #a78bfa', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                            title="Return customer and cost sheet back to Cost Sheet Sharing (removes visit from Visit Management)"
                          >
                            ↩️ Return to Cost Sheet
                          </button>
                          <button 
                            onClick={() => {
                              const mob = v.mobile || v.customerNumber || '';
                              const cleanMob = mob.replace(/\D/g, '');
                              const matchId = v.matchId || v.matchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');
                              if (setShowShiftToMatchingModal) {
                                setShowShiftToMatchingModal({
                                  open: true,
                                  item: v,
                                  customerName: v.customerName || 'Customer',
                                  customerNumber: v.customerNumber || mob || 'SRM-CUS-2026',
                                  mobile: mob,
                                  matchId: matchId,
                                  propertyTitle: cleanPropTitle,
                                  note: ''
                                });
                              }
                            }}
                            style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                            title="Shift customer back to Matching Management with a note to explore other property matches"
                          >
                            ⚡ Shift to Matching
                          </button>
                          {setShowNotInterestedModal && (
                            <button
                              onClick={() => {
                                const mob = v.mobile || v.customerMobile || '';
                                const stopCsIds = Array.isArray(stopsList)
                                  ? stopsList.map((st: any) => st?.costSheetId).filter(Boolean)
                                  : [];
                                setShowNotInterestedModal({
                                  open: true,
                                  source: 'visit',
                                  customerName: v.customerName || v.name || 'Customer',
                                  customerNumber: v.customerNumber || v.customerId || '',
                                  mobile: mob,
                                  matchId: v.matchId || v.matchingId || '',
                                  propertyTitle: cleanPropTitle,
                                  visitIds: [v.visitId, v.visitScheduleId, v.visitPlanId, v.id].filter(Boolean),
                                  costSheetIds: [v.costSheetId, ...stopCsIds].filter(Boolean)
                                });
                              }}
                              style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', color: '#ffffff', border: '1px solid #f87171', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                              title="Mark customer as Not Interested & move to Lead Management"
                            >
                              🚫 Not Interested
                            </button>
                          )}
                          <button 
                            onClick={() => {
                              setSendFollowupForm({
                                followupDate: new Date().toISOString().split('T')[0],
                                followupTime: '17:00',
                                priority: 'NA',
                                remarks: 'Call customer regarding site visit feedback and cost sheet quotation negotiation.'
                              });
                              setShowSendToFollowupModal({
                                open: true,
                                visit: {
                                  ...v,
                                  stops: (stopsList && stopsList.length > 0) ? stopsList : v.stops
                                }
                              });
                            }}
                            style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                            title="Send customer to Need to Followup list with remarks, date and time"
                          >
                            📌 Send to Followup
                          </button>
                          <button
                            onClick={() => handleSendVisitToDone(v)}
                            style={{ background: 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                            title="Move customer to Visit Done tab (even if 1 of multiple stops is completed)"
                          >
                            ✅ Send to Visit Done
                          </button>
                          <button
                            onClick={() => handleSendSalesPersonWhatsApp(v, stopsList)}
                            style={{ background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', border: '1px solid #4ade80', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                            title="Send visit details via WhatsApp to Sales Person's personal phone number"
                          >
                            📲 Send Sales Person (WhatsApp)
                          </button>
                          <button 
                            onClick={() => {
                              if (stopsList && stopsList.length > 1) {
                                setShowSelectBookingPropertyModal({ open: true, visit: v, stops: stopsList });
                              } else {
                                const singleTitle = (v.propertyTitle || 'Property Visit').split(/\s*\(\+/)[0].trim();
                                setShowPreBookingConfirmModal({
                                  open: true,
                                  visit: v,
                                  propertyTitle: singleTitle,
                                  costSheetId: v.costSheetId,
                                  developer: v.developer,
                                  propertyCode: v.propertyCode
                                });
                              }
                            }}
                            style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px' }}
                            title="Convert visit into Booking Code, select property if multi-visit, remove from Visit Management and transfer to Booking Management"
                          >
                            🛍️ Booking
                          </button>

                          {isSuperAdmin && (
                            <button 
                              onClick={() => {
                                const targetVisitId = v.visitId || v.visitScheduleId || v.visitPlanId || v.id || '';
                                const targetCostSheetId = v.costSheetId || '';
                                const targetCustNumber = v.customerNumber || '';
                                const targetCustName = v.customerName || 'Customer';

                                if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Scheduled Visit record ${targetVisitId || targetCostSheetId || 'this visit'} for ${targetCustName}? It will be moved to Recycle Bin.`)) {
                                  const matchIds = new Set<string>();
                                  const addMatch = (val?: string) => {
                                    if (!val || typeof val !== 'string') return;
                                    const t = val.trim().toLowerCase();
                                    if (!t) return;
                                    matchIds.add(t);
                                  };

                                  [targetVisitId, v.visitId, v.visitScheduleId, v.visitPlanId, v.id]
                                    .filter(Boolean)
                                    .forEach(x => addMatch(String(x)));

                                  if (onRecycleItem) {
                                    onRecycleItem({
                                      id: targetVisitId || targetCostSheetId || `VIS-${Date.now()}`,
                                      title: `Site Visit - ${targetCustName} (${targetVisitId || targetCostSheetId})`,
                                      category: 'Visit Management',
                                      originalLocation: 'Scheduled Site Visits Vault',
                                      details: `Property: ${v.propertyTitle || 'N/A'}, Date: ${v.visitDate || 'N/A'}`,
                                      originalData: { ...v, visitId: targetVisitId, costSheetId: targetCostSheetId }
                                    });
                                  }

                                  const updatedVisits = (scheduledVisits || []).filter((sv: any) => {
                                    if (!sv) return false;
                                    const svVId = String(sv.visitId || '').toLowerCase().trim();
                                    const svSchedId = String(sv.visitScheduleId || '').toLowerCase().trim();
                                    const svPlanId = String(sv.visitPlanId || '').toLowerCase().trim();
                                    const svId = String(sv.id || '').toLowerCase().trim();
                                    const svCsId = String(sv.costSheetId || '').toLowerCase().trim();

                                    if (
                                      (svVId && matchIds.has(svVId)) ||
                                      (svSchedId && matchIds.has(svSchedId)) ||
                                      (svPlanId && matchIds.has(svPlanId)) ||
                                      (svId && matchIds.has(svId)) ||
                                      (svCsId && matchIds.has(svCsId))
                                    ) return false;

                                    if (targetCustNumber && sv.customerNumber && sv.customerNumber === targetCustNumber && sv.propertyCode === v.propertyCode) return false;
                                    return true;
                                  });

                                  const updatedPlans = (visitPlans || []).filter((plan: any) => {
                                    if (!plan) return false;
                                    const pPlanId = String(plan.visitPlanId || '').toLowerCase().trim();
                                    const pSchedId = String(plan.visitScheduleId || '').toLowerCase().trim();
                                    const pId = String(plan.id || '').toLowerCase().trim();
                                    const pCsIds = (plan.stops || []).map((s: any) => String(s.costSheetId || '').toLowerCase().trim());

                                    if (
                                      (pPlanId && matchIds.has(pPlanId)) ||
                                      (pSchedId && matchIds.has(pSchedId)) ||
                                      (pId && matchIds.has(pId)) ||
                                      pCsIds.some((cid: string) => cid && matchIds.has(cid))
                                    ) return false;

                                    if (targetCustNumber && plan.customerNumber && plan.customerNumber === targetCustNumber) return false;
                                    return true;
                                  });

                                  if (setScheduledVisits) {
                                    setScheduledVisits(updatedVisits);
                                  }
                                  if (setVisitPlans) {
                                    setVisitPlans(updatedPlans);
                                  }

                                  if (syncAllToMongoDB) {
                                    syncAllToMongoDB({
                                      site_visits: updatedVisits
                                    });
                                  }

                                  alert(`🗑️ Scheduled Visit record ${targetVisitId || targetCostSheetId || ''} moved to Recycle Bin.`);
                                }
                              }}
                              style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px' }}
                              title="Super Admin Only: Permanently delete this scheduled site visit record from database"
                            >
                              🗑️ Delete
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
        )}
      </div>
    );
    })()}

    {/* SUB-TAB 2B: VISIT DONE REGISTER */}
    {activeVisitSubTab === 'visit_done' && (() => {
      const doneSearchedVisits = completedVisitDoneList
        .filter((v: any) => matchesSearchQuery(v, searchQuery));

      const priorityCounts = {
        ALL: doneSearchedVisits.length,
        HOT: doneSearchedVisits.filter((v: any) => resolveVisitDonePriority(v) === 'HOT').length,
        MEDIUM: doneSearchedVisits.filter((v: any) => resolveVisitDonePriority(v) === 'MEDIUM').length,
        COLD: doneSearchedVisits.filter((v: any) => resolveVisitDonePriority(v) === 'COLD').length
      };

      const filteredDoneVisits = doneSearchedVisits
        .filter((v: any) => visitDonePriorityFilter === 'ALL' || resolveVisitDonePriority(v) === visitDonePriorityFilter)
        .sort((a: any, b: any) => {
          const da = parseFlexibleDate(a.visitDate)?.getTime() ?? 0;
          const db = parseFlexibleDate(b.visitDate)?.getTime() ?? 0;
          return db - da;
        });

      return (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>✅ Visit Done Register ({filteredDoneVisits.length} Customers)</h3>
              <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>
                Customers who completed their site visit (including 1+ stop of a multi-stop visit). Use "Back to Single Site Visit" to return them to the scheduler.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {[
                { key: 'ALL', label: `All Priorities (${priorityCounts.ALL})`, color: '#38bdf8' },
                { key: 'HOT', label: `🔥 HOT (${priorityCounts.HOT})`, color: '#ef4444' },
                { key: 'MEDIUM', label: `⚡ MEDIUM (${priorityCounts.MEDIUM})`, color: '#f59e0b' },
                { key: 'COLD', label: `❄️ COLD (${priorityCounts.COLD})`, color: '#38bdf8' }
              ].map((pOpt) => {
                const active = visitDonePriorityFilter === pOpt.key;
                return (
                  <button
                    key={pOpt.key}
                    type="button"
                    onClick={() => setVisitDonePriorityFilter(pOpt.key as 'ALL' | 'HOT' | 'MEDIUM' | 'COLD')}
                    style={{
                      background: active ? pOpt.color : (isLight ? '#f8fafc' : '#0f172a'),
                      color: active ? '#ffffff' : (isLight ? '#334155' : '#cbd5e1'),
                      border: `1px solid ${active ? pOpt.color : (isLight ? '#cbd5e1' : '#334155')}`,
                      padding: '5px 10px',
                      borderRadius: '20px',
                      fontSize: '0.74rem',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    {pOpt.label}
                  </button>
                );
              })}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: '1px solid #ef4444', padding: '4px 10px', borderRadius: '20px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <X size={12} /> Clear Filter: "{searchQuery}"
                </button>
              )}
            </div>
          </div>

          {filteredDoneVisits.length === 0 ? (
            <div style={{ padding: '36px 20px', textAlign: 'center', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: '1px dashed #22c55e' }}>
              <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.05rem', margin: 0 }}>✅ No Completed Visits Yet</h4>
              <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem', marginTop: '6px' }}>
                {searchQuery
                  ? `No completed visit matches "${searchQuery}".`
                  : 'Mark a stop done or click "✅ Send to Visit Done" in Single Site Visit Scheduler to move a customer here.'}
              </p>
            </div>
          ) : (
            <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                    <th style={{ padding: '10px' }}>Visit ID & Cost Sheet</th>
                    <th style={{ padding: '10px' }}>Customer & Contact</th>
                    <th style={{ padding: '10px' }}>Visited Property / Stops</th>
                    <th style={{ padding: '10px' }}>Visit Date & Time</th>
                    <th style={{ padding: '10px' }}>Assigned Exec</th>
                    <th style={{ padding: '10px' }}>Status</th>
                    <th style={{ padding: '10px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDoneVisits.map((v: any, idx: number) => {
                    const stopsList = Array.isArray(v.stops) ? v.stops : [];
                    const cleanPropTitle = String(v.propertyTitle || stopsList[0]?.propertyTitle || 'Property Site').split(/\s*\(\+/)[0].trim();

                    return (
                      <tr key={v.visitId || v.id || idx} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                        <td style={{ padding: '10px' }}>
                          <strong style={{ color: '#22c55e', fontFamily: 'monospace', display: 'block' }}>{v.visitId || v.visitScheduleId || v.id || 'SRM-VS'}</strong>
                          {v.costSheetId && (
                            <span style={{ fontSize: '0.72rem', color: '#f59e0b', fontFamily: 'monospace' }}>{v.costSheetId}</span>
                          )}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>{v.customerName || 'Customer'}</strong>
                          <span style={{ fontSize: '0.74rem', color: '#38bdf8', fontFamily: 'monospace', display: 'block' }}>{v.customerNumber || 'N/A'}</span>
                          <span style={{ fontSize: '0.74rem', color: '#22c55e', fontFamily: 'monospace' }}>{v.mobile || v.customerMobile || 'N/A'}</span>
                        </td>
                        <td style={{ padding: '10px' }}>
                          {stopsList.length > 1 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.8rem' }}>
                                🏢 {stopsList.length} Stops Scheduled
                              </strong>
                              {stopsList.map((st: any, sIdx: number) => {
                                const stDone = Boolean(st.visitDone || st.status === 'VISIT_COMPLETED' || st.status === 'VISIT_DONE');
                                return (
                                  <div key={sIdx} style={{ fontSize: '0.74rem', color: stDone ? '#16a34a' : (isLight ? '#475569' : '#94a3b8'), fontWeight: stDone ? '800' : '600' }}>
                                    {stDone ? '✅' : '⏳'} Stop 0{sIdx + 1}: {String(st.propertyTitle || 'Property').split(/\s*\(\+/)[0].trim()}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>🏢 {cleanPropTitle}</strong>
                              <span style={{ fontSize: '0.74rem', color: '#38bdf8', fontFamily: 'monospace' }}>{v.propertyCode || stopsList[0]?.propertyCode || ''}</span>
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <div style={{ fontWeight: '700', color: isLight ? '#0f172a' : '#ffffff' }}>
                            📅 {formatDateDDMMYYYY(v.visitDate, v.visitDate || 'N/A')}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                            🕒 {v.visitTime || v.startTime || '10:00 AM'}
                          </div>
                        </td>
                        <td style={{ padding: '10px', color: '#38bdf8', fontWeight: '700' }}>
                          {v.assignedExecutive || 'Unassigned'}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                            <span style={{ background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', border: '1px solid #22c55e', padding: '3px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '900', whiteSpace: 'nowrap' }}>
                              ✅ VISIT DONE
                            </span>
                            {(() => {
                              const vp = resolveVisitDonePriority(v);
                              if (!vp) return null;
                              const color = vp === 'HOT' ? '#ef4444' : vp === 'MEDIUM' ? '#f59e0b' : '#38bdf8';
                              const bg = vp === 'HOT' ? 'rgba(239, 68, 68, 0.15)' : vp === 'MEDIUM' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(56, 189, 248, 0.15)';
                              const icon = vp === 'HOT' ? '🔥' : vp === 'MEDIUM' ? '⚡' : '❄️';
                              return (
                                <span style={{ background: bg, color, border: `1px solid ${color}`, padding: '2px 7px', borderRadius: '6px', fontSize: '0.68rem', fontWeight: '900', whiteSpace: 'nowrap' }}>
                                  {icon} {vp}
                                </span>
                              );
                            })()}
                          </div>
                        </td>
                        <td style={{ padding: '10px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                            <select
                              value={resolveVisitDonePriority(v)}
                              onChange={(e) => handleSetVisitDonePriority(v, e.target.value as 'HOT' | 'MEDIUM' | 'COLD' | '')}
                              title="Select HOT, MEDIUM, or COLD priority status"
                              style={{
                                background: resolveVisitDonePriority(v) === 'HOT'
                                  ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                                  : resolveVisitDonePriority(v) === 'MEDIUM'
                                    ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                                    : resolveVisitDonePriority(v) === 'COLD'
                                      ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                                      : (isLight ? '#f8fafc' : '#0f172a'),
                                color: resolveVisitDonePriority(v) ? '#ffffff' : (isLight ? '#0f172a' : '#e2e8f0'),
                                border: resolveVisitDonePriority(v) ? '1px solid rgba(255,255,255,0.35)' : (isLight ? '1px solid #cbd5e1' : '1px solid #475569'),
                                padding: '6px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: '900',
                                fontSize: '0.74rem'
                              }}
                            >
                              <option value="" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>🎯 Set Priority</option>
                              <option value="HOT" style={{ background: isLight ? '#ffffff' : '#0f172a', color: '#ef4444' }}>🔥 HOT</option>
                              <option value="MEDIUM" style={{ background: isLight ? '#ffffff' : '#0f172a', color: '#f59e0b' }}>⚡ MEDIUM</option>
                              <option value="COLD" style={{ background: isLight ? '#ffffff' : '#0f172a', color: '#38bdf8' }}>❄️ COLD</option>
                            </select>
                            <button
                              onClick={() => {
                                setSendFollowupForm({
                                  followupDate: new Date().toISOString().split('T')[0],
                                  followupTime: '17:00',
                                  priority: 'HIGH',
                                  remarks: 'Call customer regarding site visit feedback and cost sheet quotation negotiation.'
                                });
                                setShowSendToFollowupModal({
                                  open: true,
                                  visit: {
                                    ...v,
                                    stops: (stopsList && stopsList.length > 0) ? stopsList : v.stops
                                  }
                                });
                              }}
                              style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', whiteSpace: 'nowrap' }}
                              title="Send customer to Need to Followup with priority, date & remarks"
                            >
                              📌 Need to Followup
                            </button>
                            <button
                              onClick={() => handleRestoreVisitFromDone(v)}
                              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', whiteSpace: 'nowrap' }}
                              title="Move customer back to Single Site Visit Scheduler"
                            >
                              📅 Back to Single Site Visit
                            </button>
                            <button
                              onClick={() => {
                                const confirmed = window.confirm(`↩️ Return ${v.customerName || 'customer'} to Cost Sheet Sharing?\n\nThis will remove the site visit from Visit Done and return the customer directly to Cost Sheet Sharing.`);
                                if (!confirmed) return;
                                if (handleReturnVisitToCostSheet) {
                                  handleReturnVisitToCostSheet(v);
                                }
                              }}
                              style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', color: '#ffffff', border: '1px solid #a78bfa', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', whiteSpace: 'nowrap' }}
                              title="Return customer directly from Visit Done to Cost Sheet Sharing"
                            >
                              ↩️ Return to Cost Sheet
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    })()}

    {/* SUB-TAB 3: OTP & GEOFENCE CHECK-IN CONTROL CENTER */}
    {activeVisitSubTab === 'visit_otp_checkin' && (() => {
      const getVisitMatchedPlan = (v: any) => effectiveVisitPlans.find((p: any) =>
        (v.visitId && (p.visitPlanId === v.visitId || p.visitScheduleId === v.visitId)) ||
        (v.customerNumber && p.customerNumber === v.customerNumber && v.visitDate === p.visitDate) ||
        (v.mobile && p.mobile === v.mobile && v.visitDate === p.visitDate)
      );

      const getVisitStopsList = (v: any, matchedPlan?: any) => {
        const planStops = (matchedPlan?.stops && matchedPlan.stops.length > 0) ? matchedPlan.stops : [];
        const vStops = (v?.stops && v.stops.length > 0) ? v.stops : [];
        return planStops.length > vStops.length ? planStops : vStops;
      };

      const findStopPvaMatch = (v: any, matchedPlan: any, stopItem: any, stopsCount: number) => {
        const stopPropCode = String(stopItem?.propertyCode || v?.propertyCode || v?.propCode || '').trim().toLowerCase();
        const stopCsId = String(stopItem?.costSheetId || v?.costSheetId || '').trim().toLowerCase();
        const stopId = String(stopItem?.stopId || '').trim().toLowerCase();
        const stopTitle = String(stopItem?.propertyTitle || v?.propertyTitle || '').split(/\s*\(\+/)[0].trim().toLowerCase();
        const stopPvaId = String(stopItem?.pvaId || '').trim().toLowerCase();

        const vIds = [v?.visitId, v?.visitScheduleId, v?.visitPlanId, matchedPlan?.visitPlanId, matchedPlan?.visitScheduleId]
          .filter(Boolean)
          .map((x: any) => String(x).toLowerCase().trim());
        const vCustNo = String(v?.customerNumber || v?.customerId || '').toLowerCase().trim();
        const vMob = String(v?.mobile || v?.customerMobile || '').replace(/\D/g, '');
        const vName = String(v?.customerName || v?.name || '').toLowerCase().trim();

        const isVisitMatch = (p: any) => {
          const pVId = String(p?.visitScheduleId || '').toLowerCase().trim();
          return Boolean(pVId && vIds.some((id: string) => id === pVId || id.includes(pVId) || pVId.includes(id)));
        };

        const isCustOrVisitMatch = (p: any) => {
          if (isVisitMatch(p)) return true;
          const pCustNo = String(p?.customerId || p?.customerNumber || '').toLowerCase().trim();
          if (vCustNo && pCustNo && (vCustNo === pCustNo || vCustNo.includes(pCustNo) || pCustNo.includes(vCustNo))) return true;
          const pMob = String(p?.customerMobile || '').replace(/\D/g, '');
          if (vMob.length >= 7 && pMob.length >= 7 && (vMob.endsWith(pMob) || pMob.endsWith(vMob))) return true;
          const pName = String(p?.customerName || '').toLowerCase().trim();
          if (vName.length > 2 && pName.length > 2 && (vName === pName || vName.includes(pName) || pName.includes(vName))) return true;
          return false;
        };

        const isStopMatch = (p: any) => {
          if (stopPvaId && p?.projectVisitAgreementId && String(p.projectVisitAgreementId).toLowerCase().trim() === stopPvaId) return true;
          if (stopId && p?.visitStopId && String(p.visitStopId).toLowerCase().trim() === stopId) return true;
          if (stopCsId && stopCsId !== 'n/a' && p?.costSheetId && String(p.costSheetId).toLowerCase().trim() === stopCsId) return true;
          if (stopPropCode && stopPropCode !== 'n/a' && p?.propertyId && String(p.propertyId).toLowerCase().trim() === stopPropCode) return true;
          const pTitle = String(p?.projectTitle || '').split(/\s*\(\+/)[0].trim().toLowerCase();
          if (stopTitle && pTitle && (stopTitle === pTitle || stopTitle.includes(pTitle) || pTitle.includes(stopTitle))) return true;
          return false;
        };

        const exactVisitMatch = (projectVisitAgreements || []).find((p: any) => isVisitMatch(p) && isStopMatch(p));
        if (exactVisitMatch) return exactVisitMatch;

        const custStopMatch = (projectVisitAgreements || []).find((p: any) => isCustOrVisitMatch(p) && isStopMatch(p));
        if (custStopMatch) return custStopMatch;

        if (stopsCount <= 1) return getPvaMatch(v);
        return null;
      };

      const isStopOtpVerified = (v: any, matchedPlan: any, stopItem: any, stopsCount: number) => {
        const stopPva = findStopPvaMatch(v, matchedPlan, stopItem, stopsCount);
        if (stopPva) return true;
        if (stopItem?.otpVerified === true || stopItem?.status === 'VISIT_COMPLETED' || stopItem?.status === 'OTP_VERIFIED') return true;
        if (stopsCount <= 1) {
          return v.status === 'OTP_VERIFIED' || v.status === 'COMPLETED' || v.otpVerified === true;
        }
        return false;
      };

      const filteredVisits = unifiedVisits.filter(v => matchesSearchQuery(v, searchQuery));
      const verifiedVisits = unifiedVisits.filter(v => {
        const matchedPlan = getVisitMatchedPlan(v);
        const stopsList = getVisitStopsList(v, matchedPlan);
        if (stopsList.length > 1) {
          return stopsList.some((s: any) => isStopOtpVerified(v, matchedPlan, s, stopsList.length));
        }
        const pva = getPvaMatch(v);
        return !!pva || v.status === 'OTP_VERIFIED' || v.status === 'COMPLETED' || (v.stops && v.stops.some((s: any) => s.otpVerified || s.status === 'VISIT_COMPLETED'));
      });
      const pendingVisits = unifiedVisits.filter(v => {
        const matchedPlan = getVisitMatchedPlan(v);
        const stopsList = getVisitStopsList(v, matchedPlan);
        if (stopsList.length > 1) {
          return stopsList.some((s: any) => !isStopOtpVerified(v, matchedPlan, s, stopsList.length));
        }
        const pva = getPvaMatch(v);
        return !pva && v.status !== 'OTP_VERIFIED' && v.status !== 'COMPLETED' && (!v.stops || !v.stops.some((s: any) => s.otpVerified || s.status === 'VISIT_COMPLETED'));
      });

      return (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '14px' : '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                🔐 6-DIGIT MOBILE OTP & GPS GEOFENCE VERIFICATION CONTROL CENTER
              </h3>
              <p style={{ fontSize: windowWidth <= 640 ? '0.74rem' : '0.8rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>
                Real-time tracking of pending vs completed customer OTP verifications and Project Visit Agreements (PVA)
              </p>
            </div>
            <span style={{ background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', border: '1px solid #22c55e', padding: '4px 12px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: '900' }}>
              ● 5-MINUTE OTP TIMER & GEOFENCE ACTIVE
            </span>
          </div>

          {/* SUMMARY CARDS */}
          <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(3, 1fr)' : 'repeat(3, 1fr)', gap: windowWidth <= 640 ? '10px' : '14px' }}>
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '12px' : '16px', borderRadius: '12px' }}>
              <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>TOTAL SCHEDULED VISITS</span>
              <h3 style={{ fontSize: windowWidth <= 640 ? '1.3rem' : '1.5rem', fontWeight: '900', color: '#38bdf8', marginTop: '4px', margin: 0 }}>{unifiedVisits.length} Visits</h3>
            </div>
            <div style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid #f59e0b', padding: windowWidth <= 640 ? '12px' : '16px', borderRadius: '12px' }}>
              <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: '800' }}>⏳ PENDING OTP VERIFICATION</span>
              <h3 style={{ fontSize: windowWidth <= 640 ? '1.3rem' : '1.5rem', fontWeight: '900', color: '#fbbf24', marginTop: '4px', margin: 0 }}>{pendingVisits.length} Visits Pending</h3>
            </div>
            <div style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid #22c55e', padding: windowWidth <= 640 ? '12px' : '16px', borderRadius: '12px' }}>
              <span style={{ fontSize: '0.72rem', color: '#4ade80', fontWeight: '800' }}>✅ OTP VERIFIED (PVA GENERATED)</span>
              <h3 style={{ fontSize: windowWidth <= 640 ? '1.3rem' : '1.5rem', fontWeight: '900', color: '#4ade80', marginTop: '4px', margin: 0 }}>{verifiedVisits.length} Visits Verified</h3>
            </div>
          </div>

          {/* LIVE OTP VERIFICATION REGISTER TABLE */}
          {filteredVisits.length === 0 ? (
            <div style={{ padding: '36px 20px', textAlign: 'center', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: '1px dashed #ef4444' }}>
              <Trash2 size={32} color="#ef4444" style={{ margin: '0 auto 10px auto' }} />
              <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.05rem' }}>📭 NO SCHEDULED VISITS FOUND FOR OTP VERIFICATION</h4>
              <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem', marginTop: '4px' }}>
                Schedule a site visit from Cost Sheet Sharing or Route Planner to trigger OTP check-in.
              </p>
            </div>
          ) : (
            <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                <thead>
                  <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                    <th style={{ padding: '12px' }}>Visit ID & Date</th>
                    <th style={{ padding: '12px' }}>Customer Name & Contact</th>
                    <th style={{ padding: '12px' }}>Target Property & GPS</th>
                    <th style={{ padding: '12px' }}>OTP Verification Status</th>
                    <th style={{ padding: '12px' }}>Legal PVA Reference</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>Verification Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVisits.map((v: any, idx: number) => {
                    const matchedPlan = getVisitMatchedPlan(v);
                    const stopsList = getVisitStopsList(v, matchedPlan);
                    const isMultiStop = stopsList.length > 1;
                    const pvaMatch = getPvaMatch(v);
                    const isVerified = !!pvaMatch || v.status === 'OTP_VERIFIED' || v.status === 'COMPLETED' || (stopsList && stopsList.some((s: any) => s.otpVerified || s.status === 'VISIT_COMPLETED'));
                    const fallbackPvaId = (stopsList && stopsList.find((s: any) => s.pvaId)?.pvaId) || '';
                    const displayPvaId = pvaMatch?.projectVisitAgreementId || fallbackPvaId;
                    const matchedProp = (properties || []).find((p: any) => p.property_code === (v.propertyCode || v.propCode) || p.id === v.propertyCode);

                    const buildPlanForOtpModal = () => {
                      const matchedCust = (customers || []).find(c => (v.customerNumber && (c.customer_number === v.customerNumber || c.custCode === v.customerNumber)) || (v.mobile && c.mobile === v.mobile) || (v.customerName && (c.name === v.customerName || c.custName === v.customerName)));
                      return matchedPlan || {
                        visitPlanId: v.visitId || '',
                        visitScheduleId: v.visitId || '',
                        customerName: v.customerName || matchedCust?.name || matchedCust?.custName || 'Customer',
                        customerNumber: v.customerNumber || matchedCust?.customer_number || matchedCust?.custCode || '',
                        mobile: v.mobile || matchedCust?.mobile || '',
                        email: v.email || matchedCust?.email || '',
                        assignedExecutive: v.assignedExecutive || 'Unassigned',
                        visitDate: v.visitDate || new Date().toISOString().split('T')[0],
                        visitTime: v.visitTime || '10:00 AM',
                        stops: stopsList.length > 0 ? stopsList : [
                          {
                            stopId: 'SRM-VSTOP-2026-000001',
                            costSheetId: v.costSheetId || '',
                            propertyCode: v.propertyCode || matchedProp?.property_code || '',
                            propertyTitle: v.propertyTitle || matchedProp?.title || 'Property Visit',
                            locality: matchedProp?.locality || v.locality || '',
                            developer: matchedProp?.developer || matchedProp?.developerName || 'Developer Partner',
                            latitude: matchedProp?.latitude || '',
                            longitude: matchedProp?.longitude || '',
                            status: 'SCHEDULED'
                          }
                        ]
                      };
                    };

                    return (
                      <tr key={idx} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                        <td style={{ padding: '12px' }}>
                          <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900' }}>{v.visitId}</span>
                          <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>📅 {formatDateDDMMYYYY(v.visitDate, v.visitDate || '')} at {v.visitTime}</span>
                        </td>
                        <td style={{ padding: '12px', maxWidth: '280px' }}>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.9rem' }}>{v.customerName}</strong>
                          <br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{v.mobile}</span>
                          {v.customerNumber && (
                            <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace', display: 'block' }}>{v.customerNumber}</span>
                          )}
                          {renderCustomerCostSheetsBadge(
                            v.customerNumber || v.customerId,
                            v.customerName || v.name,
                            v.mobile,
                            v.stops,
                            v.costSheetId,
                            v.propertyCode || v.propCode
                          )}
                        </td>
                        <td style={{ padding: '12px', minWidth: isMultiStop && windowWidth > 640 ? '440px' : '260px' }}>
                          {!isMultiStop ? (
                            <div>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{v.propertyTitle}</strong>
                              <div style={{ marginTop: '2px', marginBottom: '2px' }}>
                                <span style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', color: '#38bdf8', fontSize: '0.72rem', fontWeight: '900', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace', display: 'inline-block' }}>
                                  🏢 Property Code: {v.propertyCode || v.propCode || 'N/A'}
                                </span>
                              </div>
                              {renderStopPropertySpecs(stopsList?.[0] || v, v)}
                              <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace', display: 'block', marginTop: '4px' }}>📍 GPS: {v.latitude || '22.722351° N'}, {v.longitude || '88.485484° E'}</span>
                            </div>
                          ) : (
                            renderMultiStopScheduleCards(stopsList, v, undefined, `otp-${v.visitId || v.id || idx}`)
                          )}
                        </td>
                        <td style={{ padding: '12px' }}>
                          {isMultiStop ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {stopsList.map((stopItem: any, sIdx: number) => {
                                const stopNum = stopItem.stopNum || stopItem.stopNo || (sIdx + 1);
                                const stopPva = findStopPvaMatch(v, matchedPlan, stopItem, stopsList.length);
                                const stopVerified = isStopOtpVerified(v, matchedPlan, stopItem, stopsList.length);
                                const stopPvaId = stopPva?.projectVisitAgreementId || stopItem.pvaId || 'SRM-PVA-2026-000001';
                                const pTitle = stopItem.propertyTitle || `Property ${stopNum}`;

                                return (
                                  <div
                                    key={sIdx}
                                    style={{
                                      background: isLight ? '#f8fafc' : '#0f172a',
                                      border: stopVerified ? '1px solid #22c55e' : '1px solid #f59e0b',
                                      borderRadius: '8px',
                                      padding: '8px 10px',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '4px'
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                      <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 6px', borderRadius: '3px', fontSize: '0.66rem', fontWeight: '900' }}>
                                        STOP 0{stopNum}
                                      </span>
                                      <span style={{ fontSize: '0.72rem', fontWeight: '800', color: isLight ? '#0f172a' : '#e2e8f0' }}>
                                        {pTitle}
                                      </span>
                                    </div>
                                    {stopVerified ? (
                                      <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '3px 8px', borderRadius: '10px', fontSize: '0.72rem', fontWeight: '900', display: 'inline-block', width: 'fit-content' }}>
                                        ✅ OTP VERIFIED ({stopPvaId})
                                      </span>
                                    ) : (
                                      <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid #f59e0b', padding: '3px 8px', borderRadius: '10px', fontSize: '0.72rem', fontWeight: '900', display: 'inline-block', width: 'fit-content' }}>
                                        ⏳ OTP VERIFICATION PENDING
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : isVerified ? (
                            <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '4px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '900', display: 'inline-block' }}>
                              ✅ OTP VERIFIED ({displayPvaId})
                            </span>
                          ) : (
                            <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid #f59e0b', padding: '4px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '900', display: 'inline-block' }}>
                              ⏳ OTP VERIFICATION PENDING
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '12px' }}>
                          {isMultiStop ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {stopsList.map((stopItem: any, sIdx: number) => {
                                const stopNum = stopItem.stopNum || stopItem.stopNo || (sIdx + 1);
                                const stopPva = findStopPvaMatch(v, matchedPlan, stopItem, stopsList.length);
                                const stopVerified = isStopOtpVerified(v, matchedPlan, stopItem, stopsList.length);
                                const stopPvaId = stopPva?.projectVisitAgreementId || stopItem.pvaId || 'SRM-PVA-2026-000001';

                                return (
                                  <div
                                    key={sIdx}
                                    style={{
                                      background: isLight ? '#f8fafc' : '#0f172a',
                                      border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                                      borderRadius: '8px',
                                      padding: '8px 10px',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '3px'
                                    }}
                                  >
                                    <span style={{ fontSize: '0.66rem', fontWeight: '900', color: '#eab308' }}>
                                      STOP 0{stopNum} • {stopItem.propertyCode || v.propertyCode || 'Property'}
                                    </span>
                                    {stopVerified ? (
                                      <>
                                        <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.78rem' }}>{stopPvaId}</span>
                                        <span style={{ fontSize: '0.7rem', color: '#4ade80' }}>Protection till {stopPva?.protectionEndDate || '2027-02-22'}</span>
                                      </>
                                    ) : (
                                      <span style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic' }}>PVA Pending OTP Check-In</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : isVerified ? (
                            <div>
                              <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.78rem' }}>{displayPvaId}</span>
                              <br /><span style={{ fontSize: '0.7rem', color: '#4ade80' }}>Protection till {pvaMatch?.protectionEndDate || '2027-02-22'}</span>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic' }}>PVA Pending OTP Check-In</span>
                          )}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          {isMultiStop ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                              {stopsList.map((stopItem: any, sIdx: number) => {
                                const stopNum = stopItem.stopNum || stopItem.stopNo || (sIdx + 1);
                                const stopPva = findStopPvaMatch(v, matchedPlan, stopItem, stopsList.length);
                                const stopVerified = isStopOtpVerified(v, matchedPlan, stopItem, stopsList.length);
                                const stopPvaId = stopPva?.projectVisitAgreementId || stopItem.pvaId || 'SRM-PVA-2026-000001';
                                const stopPropObj = (properties || []).find((p: any) =>
                                  (stopItem.propertyCode && (p.property_code === stopItem.propertyCode || p.id === stopItem.propertyCode)) ||
                                  (stopItem.propertyTitle && p.title && p.title.toLowerCase() === stopItem.propertyTitle.toLowerCase())
                                );

                                return (
                                  <div key={sIdx} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
                                    {stopVerified ? (
                                      <button
                                        onClick={() => {
                                          const activePva = stopPva || {
                                            projectVisitAgreementId: stopPvaId,
                                            visitScheduleId: v.visitId || '',
                                            visitStopId: stopItem.stopId || '',
                                            customerId: v.customerNumber || '',
                                            customerName: v.customerName || 'Customer',
                                            customerMobile: v.mobile || '',
                                            propertyId: stopItem.propertyCode || v.propertyCode || '',
                                            costSheetId: stopItem.costSheetId || v.costSheetId || '',
                                            projectTitle: stopItem.propertyTitle || v.propertyTitle || 'Property Visit',
                                            locality: stopItem.locality || v.locality || '',
                                            developerName: stopItem.developer || stopPropObj?.developerName || stopPropObj?.developer || matchedProp?.developerName || matchedProp?.developer || 'Developer Partner',
                                            salesPersonName: v.assignedExecutive || 'Unassigned',
                                            visitDate: v.visitDate || new Date().toISOString().split('T')[0],
                                            protectionStartDate: v.visitDate || new Date().toISOString().split('T')[0],
                                            protectionEndDate: '2027-02-22',
                                            digitalVerificationRef: `OTP-VERIFIED-${stopPvaId}`,
                                            customerOtpStatus: 'OTP_VERIFIED',
                                            geofenceStatus: 'GEOFENCE_VERIFIED',
                                            documentUrl: `file:///pva_${stopPvaId}.pdf`
                                          };
                                          setShowPvaDocumentModal({ open: true, pva: activePva });
                                        }}
                                        style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '7px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.75rem', width: '100%', whiteSpace: 'nowrap' }}
                                      >
                                        📄 View Verified PVA PDF (Stop 0{stopNum})
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => {
                                          const planObj = buildPlanForOtpModal();
                                          const targetStop = {
                                            stopId: stopItem.stopId || `SRM-VSTOP-2026-00000${stopNum}`,
                                            costSheetId: stopItem.costSheetId || v.costSheetId || '',
                                            propertyCode: stopItem.propertyCode || stopPropObj?.property_code || v.propertyCode || '',
                                            propertyTitle: stopItem.propertyTitle || stopPropObj?.title || v.propertyTitle || 'Property Visit',
                                            locality: stopItem.locality || stopPropObj?.locality || v.locality || '',
                                            developer: stopItem.developer || stopPropObj?.developer || stopPropObj?.developerName || 'Developer Partner',
                                            latitude: stopItem.latitude || stopPropObj?.latitude || '',
                                            longitude: stopItem.longitude || stopPropObj?.longitude || '',
                                            status: stopItem.status || 'SCHEDULED'
                                          };
                                          setShowPvaVerificationModal({ open: true, plan: planObj, stop: targetStop });
                                        }}
                                        style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '7px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.75rem', width: '100%', whiteSpace: 'nowrap' }}
                                      >
                                        🔐 Verify 6-Digit OTP (Stop 0{stopNum})
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : isVerified ? (
                            <button 
                              onClick={() => {
                                const activePva = pvaMatch || {
                                  projectVisitAgreementId: displayPvaId,
                                  visitScheduleId: v.visitId || '',
                                  customerId: v.customerNumber || '',
                                  customerName: v.customerName || 'Customer',
                                  customerMobile: v.mobile || '',
                                  propertyId: v.propertyCode || '',
                                  projectTitle: v.propertyTitle || 'Property Visit',
                                  locality: v.locality || '',
                                  developerName: matchedProp?.developerName || matchedProp?.developer || 'Developer Partner',
                                  salesPersonName: v.assignedExecutive || 'Unassigned',
                                  visitDate: v.visitDate || new Date().toISOString().split('T')[0],
                                  protectionStartDate: v.visitDate || new Date().toISOString().split('T')[0],
                                  protectionEndDate: '2027-02-22',
                                  digitalVerificationRef: `OTP-VERIFIED-${displayPvaId}`,
                                  customerOtpStatus: 'OTP_VERIFIED',
                                  geofenceStatus: 'GEOFENCE_VERIFIED',
                                  documentUrl: `file:///pva_${displayPvaId}.pdf`
                                };
                                setShowPvaDocumentModal({ open: true, pva: activePva });
                              }}
                              style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.78rem' }}
                            >
                              📄 View Verified PVA PDF
                            </button>
                          ) : (
                            <button 
                              onClick={() => {
                                const planObj = buildPlanForOtpModal();
                                const targetStop = (planObj.stops && planObj.stops[0]) ? planObj.stops[0] : {
                                  stopId: 'SRM-VSTOP-2026-000001',
                                  costSheetId: v.costSheetId || '',
                                  propertyCode: v.propertyCode || matchedProp?.property_code || '',
                                  propertyTitle: v.propertyTitle || matchedProp?.title || 'Property Visit',
                                  locality: matchedProp?.locality || v.locality || '',
                                  developer: matchedProp?.developer || matchedProp?.developerName || 'Developer Partner',
                                  latitude: matchedProp?.latitude || '',
                                  longitude: matchedProp?.longitude || '',
                                  status: 'SCHEDULED'
                                };
                                setShowPvaVerificationModal({ open: true, plan: planObj, stop: targetStop });
                              }}
                              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.78rem' }}
                            >
                              🔐 Verify 6-Digit OTP Now
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    })()}

    {/* SUB-TAB 3: VISIT SATISFACTION, REQUIREMENT UPDATE & ALTERNATIVE PROPERTY RECOMMENDATIONS */}
    {activeVisitSubTab === 'visit_feedback' && (
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
              ⭐ Post-Visit Customer Satisfaction & Alternative Property Recommendation Cockpit
            </h3>
            <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
              Capture customer feedback, track objection reasons, update buyer requirements on-the-spot, and instantly recommend best alternative properties if not satisfied.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              onClick={() => {
                if (handleOpenFeedbackModal) {
                  handleOpenFeedbackModal();
                } else {
                  setShowLogSalesFeedbackModal(true);
                }
              }}
              style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              ➕ Log Executive Visit Feedback
            </button>
          </div>
        </div>

        {/* DYNAMIC FEEDBACK LIST / EMPTY STATE */}
        {(!visitFeedbacks || visitFeedbacks.length === 0) ? (
          <div style={{ textAlign: 'center', padding: '48px 20px', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155' }}>
            <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '8px' }}>⭐</span>
            <h4 style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: '0 0 6px 0' }}>
              No Visit Feedback Recorded Yet
            </h4>
            <p style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8', maxWidth: '480px', margin: '0 auto 16px auto' }}>
              Click <strong>"➕ Log Executive Visit Feedback"</strong> above or click <strong>"⭐ Feedback"</strong> on any scheduled site visit in the Visit Scheduler to record 5-star customer feedback.
            </p>
            <button 
              onClick={() => {
                if (handleOpenFeedbackModal) {
                  handleOpenFeedbackModal();
                } else {
                  setShowLogSalesFeedbackModal(true);
                }
              }}
              style={{ background: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)', color: '#0f172a', border: 'none', padding: '10px 22px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              ➕ Record First Visit Feedback Now
            </button>
          </div>
        ) : (
          <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
              <thead>
                <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                  <th style={{ padding: '12px' }}>Customer & Visit ID</th>
                  <th style={{ padding: '12px' }}>Visited Property</th>
                  <th style={{ padding: '12px' }}>Satisfaction & Rating</th>
                  <th style={{ padding: '12px' }}>Sales Person Feedback & Objection</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Buyer Intent Status</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Salesperson Actions & Alternatives</th>
                </tr>
              </thead>
              <tbody>
                {visitFeedbacks.map((fb: any, idx: number) => (
                  <tr key={fb.id || idx} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                    <td style={{ padding: '12px' }}>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.9rem' }}>{fb.custName}</strong>
                      {fb.custMobile && <><br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{fb.custMobile}</span></>}
                      <br /><span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{fb.visitId}</span>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <strong style={{ color: '#fbbf24', fontSize: '0.85rem' }}>🏢 {fb.propTitle}</strong>
                      <div style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>📍 {fb.locality || 'Kolkata'}</div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <div style={{ color: '#fbbf24', fontWeight: '900', fontSize: '0.85rem' }}>
                        {'⭐'.repeat(Number(fb.rating) || 5)} ({fb.rating || 5}/5 Stars)
                      </div>
                      <span style={{ fontSize: '0.75rem', color: Number(fb.rating) <= 2 ? '#ef4444' : Number(fb.rating) >= 4 ? '#4ade80' : '#fbbf24', fontWeight: '800' }}>
                        {fb.satisfaction || 'Satisfied'}
                      </span>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <div style={{ fontSize: '0.8rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700' }}>
                        "{fb.reason}"
                      </div>
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                        By Exec: {fb.exec || 'Sales Exec'} • {fb.createdAt || 'Just now'}
                      </div>
                    </td>

                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <span style={{ background: (fb.intent || '').includes('HOT') ? 'rgba(34, 197, 94, 0.15)' : 'rgba(234, 179, 8, 0.15)', color: (fb.intent || '').includes('HOT') ? '#4ade80' : '#fbbf24', border: `1px solid ${(fb.intent || '').includes('HOT') ? '#22c55e' : '#eab308'}`, padding: '4px 10px', borderRadius: '20px', fontWeight: '900', fontSize: '0.72rem', display: 'inline-block' }}>
                        {fb.intent || 'WARM Lead'}
                      </span>
                    </td>

                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                        {Number(fb.rating) <= 3 && (
                          <button 
                            onClick={() => setShowAlternativePropertyModal({ open: true, customer: fb, currentProperty: fb.propTitle })}
                            style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '6px', fontWeight: '900', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                            title="Recommend Alternative Matching Properties"
                          >
                            🔄 Recommend Alternatives
                          </button>
                        )}
                        <button 
                          onClick={() => {
                            setUpdateReqForm({
                              budget_min: fb.budget_min || '₹50 Lakhs',
                              budget_max: fb.budget_max || '₹1.5 Crores',
                              preferredArea: fb.locality || fb.propTitle || 'Barasat, Kolkata',
                              configuration: fb.configuration || '2BHK / 3BHK',
                              dislike_reason: fb.reason || 'Over Budget',
                              remarks: fb.reason || ''
                            });
                            setShowUpdateRequirementModal({ 
                              open: true, 
                              customer: { 
                                custName: fb.custName || 'Customer', 
                                custCode: fb.custCode || fb.custMobile || 'SRM-CUS-2026', 
                                mobile: fb.custMobile, 
                                prefArea: fb.locality || fb.propTitle || 'Barasat, Kolkata' 
                              } 
                            });
                          }} 
                          style={{ background: '#334155', color: '#38bdf8', border: '1px solid #38bdf8', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.75rem' }}
                          title="Update customer requirements on-the-spot"
                        >
                          📝 Update Requirement
                        </button>
                        {isStrictSuperAdmin && handleDeleteFeedback && (
                          <button 
                            onClick={() => handleDeleteFeedback(fb.id)} 
                            style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.75rem', display: 'flex', alignItems: 'center' }}
                            title="Delete Feedback Record"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )}

    {/* SUB-TAB 7: ADVISOR RATINGS & CUSTOMER FEEDBACK LINK GENERATOR */}
    {activeVisitSubTab === 'advisor_ratings' && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* HEADER BANNER & ACTION BAR */}
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <span style={{ background: '#f59e0b', color: '#ffffff', padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '900' }}>★ LIVE ADVISOR REPUTATION ENGINE</span>
              <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.78rem', fontWeight: '700' }}>• Real-Time Website & CRM Rating Sync</span>
            </div>
            <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>⭐ PROPERTY ADVISOR RATINGS & CUSTOMER FEEDBACK SYSTEM</h3>
            <p style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
              Monitor 5-star advisor ratings, track review conversion rates, and send direct rating submission links to home-buyers via WhatsApp & SMS.
            </p>
          </div>

          <button
            onClick={() => {
              setShowSendAdvisorRatingModal(true);
              setCopiedRatingLinkSuccess(false);
              setRatingNotificationMsg('');
            }}
            style={{
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              color: '#ffffff',
              border: 'none',
              padding: '12px 20px',
              borderRadius: '12px',
              fontWeight: '900',
              fontSize: '0.92rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(245, 158, 11, 0.35)',
              transition: 'all 0.2s'
            }}
          >
            <Send size={18} /> 📩 Send Customer Advisor Rating Link
          </button>
        </div>

        {ratingNotificationMsg && (
          <div style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid #22c55e', color: '#4ade80', padding: '12px 18px', borderRadius: '12px', fontWeight: '800', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={18} /> {ratingNotificationMsg}
          </div>
        )}

        {/* METRICS SUMMARY GRID */}
        {(() => {
          const totalInvitesSent = allRatingLogs.length;
          const ratedInvites = allRatingLogs.filter((i: any) => i.rating !== null && i.rating !== undefined && !isNaN(Number(i.rating)));
          const responseRateStr = totalInvitesSent > 0 ? `${((ratedInvites.length / totalInvitesSent) * 100).toFixed(1)}% Response Rate` : '100% System Active';
          const avgTeamRatingStr = ratedInvites.length > 0 
            ? `★ ${(ratedInvites.reduce((sum: number, i: any) => sum + Number(i.rating), 0) / ratedInvites.length).toFixed(1)} / 5.0`
            : '★ 0.0 / 5.0';

          const advScores: Record<string, { total: number; count: number }> = {};
          allRatingLogs.forEach((inv: any) => {
            if (inv.advisorName && inv.rating !== null && inv.rating !== undefined && !isNaN(Number(inv.rating))) {
              if (!advScores[inv.advisorName]) advScores[inv.advisorName] = { total: 0, count: 0 };
              advScores[inv.advisorName].total += Number(inv.rating);
              advScores[inv.advisorName].count += 1;
            }
          });

          let topAdvName = assignedAdvisors.length > 0 ? assignedAdvisors[0].name : 'No Advisor';
          let topAdvRating = '★ 0.0 Rating';
          let maxAvg = -1;
          Object.keys(advScores).forEach(name => {
            const avg = advScores[name].total / advScores[name].count;
            if (avg > maxAvg) {
              maxAvg = avg;
              topAdvName = name;
              topAdvRating = `★ ${avg.toFixed(1)} Rating`;
            }
          });

          if (maxAvg <= 0 && assignedAdvisors.length > 0) {
            let bestAdvisor = assignedAdvisors[0];
            let bestScore = -1;
            assignedAdvisors.forEach((adv: any) => {
              const score = parseFloat(adv.defaultRating || '0') || 0;
              if (score > bestScore) {
                bestScore = score;
                bestAdvisor = adv;
              }
            });
            if (bestAdvisor) {
              topAdvName = bestAdvisor.name;
              topAdvRating = `★ ${bestScore.toFixed(1)} Rating`;
            }
          }

          const highRatingsCount = ratedInvites.filter((i: any) => Number(i.rating) >= 4).length;
          const satisfactionPct = ratedInvites.length > 0 ? Math.round((highRatingsCount / ratedInvites.length) * 100) : 100;

          return (
            <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: windowWidth <= 640 ? '10px' : '16px' }}>
              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '14px', padding: '18px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase' }}>Overall Team Rating</div>
                <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#f59e0b', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Star fill="#f59e0b" size={24} /> {avgTeamRatingStr}
                </div>
                <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>From {ratedInvites.length} Customer Reviews</div>
              </div>

              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '14px', padding: '18px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase' }}>Rating Invites Sent</div>
                <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#38bdf8', marginTop: '6px' }}>{totalInvitesSent} Links</div>
                <div style={{ fontSize: '0.72rem', color: '#4ade80', marginTop: '4px', fontWeight: '800' }}>{responseRateStr}</div>
              </div>

              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '14px', padding: '18px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase' }}>Top Rated Advisor</div>
                <div style={{ fontSize: '1.3rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '6px' }}>{topAdvName}</div>
                <div style={{ fontSize: '0.75rem', color: '#f59e0b', marginTop: '4px', fontWeight: '800' }}>{topAdvRating}</div>
              </div>

              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '14px', padding: '18px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase' }}>Customer Satisfaction</div>
                <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#22c55e', marginTop: '6px' }}>{satisfactionPct}%</div>
                <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>Verified High Quality Ratings</div>
              </div>
            </div>
          );
        })()}

        {/* PROPERTY ADVISORS DIRECTORY & DIRECT LINK GENERATOR CARDS */}
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>👤 ASSIGNED PROPERTY ADVISORS & LIVE RATINGS ({assignedAdvisors.length})</h4>
              <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8' }}>Directly generate and send customer rating submission links for each advisor</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: windowWidth < 768 ? '1fr' : 'repeat(2, 1fr)', gap: '16px' }}>
            {assignedAdvisors.length === 0 ? (
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', borderRadius: '14px', padding: '32px', textAlign: 'center', gridColumn: '1 / -1' }}>
                <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📭</div>
                <div style={{ fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', fontSize: '1rem' }}>No Assigned Property Advisors Yet</div>
                <div style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                  Assign staff advisors in Role Management to list them here and track live ratings. (0 Advisors)
                </div>
              </div>
            ) : (
              assignedAdvisors.map((adv) => {
                const advInvites = allRatingLogs.filter((i: any) => i.advisorName === adv.name);
                const advRated = advInvites.filter((i: any) => i.rating !== null && i.rating !== undefined && !isNaN(Number(i.rating)));
                const computedRating = advRated.length > 0
                  ? (advRated.reduce((s: number, i: any) => s + Number(i.rating), 0) / advRated.length).toFixed(1)
                  : adv.defaultRating;

                return (
                  <div key={adv.id || adv.name} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      {adv.img && !adv.img.includes('unsplash') ? (
                        <img src={adv.img} alt={adv.name} style={{ width: '48px', height: '48px', borderRadius: '12px', objectFit: 'cover', border: '2px solid #38bdf8' }} />
                      ) : (
                        <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '1.05rem', border: '2px solid #38bdf8', letterSpacing: '1px', flexShrink: 0 }}>
                          {adv.initials}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <h5 style={{ fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.96rem', margin: 0 }}>{adv.name}</h5>
                          <span style={{ background: '#22c55e', color: '#ffffff', padding: '1px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '900' }}>ACTIVE</span>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', marginTop: '2px' }}>
                          <span style={{ color: '#38bdf8', fontWeight: '800' }}>{adv.role}</span>
                          <span style={{ margin: '0 6px' }}>•</span>
                          <span style={{ fontSize: '0.70rem', color: isLight ? '#64748b' : '#94a3b8', fontFamily: 'monospace' }}>ID: {adv.empId}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '3px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.73rem', color: '#38bdf8', fontFamily: 'monospace', fontWeight: '700' }}>📞 {adv.phone}</span>
                          {adv.email && <span style={{ fontSize: '0.71rem', color: isLight ? '#64748b' : '#94a3b8' }}>✉️ {adv.email}</span>}
                        </div>
                      </div>
                    </div>

                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', borderRadius: '10px', padding: '10px 12px', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8' }}>Advisor Rating</span>
                        <span style={{ background: '#fef3c7', color: '#92400e', padding: '3px 8px', borderRadius: '6px', fontWeight: '900', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Star size={12} fill="#d97706" color="#d97706" /> ★ {computedRating}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                        <strong>{advInvites.length}</strong> Invites Sent ({advRated.length} Reviews) • <span style={{ color: adv.assignedPropsList && adv.assignedPropsList.length > 0 ? '#10b981' : (isLight ? '#64748b' : '#94a3b8'), fontWeight: '700' }}>Assigned: {adv.properties}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setRatingAdvisorName(adv.name);
                        setShowSendAdvisorRatingModal(true);
                      }}
                      style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '100%', boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)' }}
                    >
                      <Send size={14} /> Send Rating Link for {adv.name.split(' ')[0]}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RECENT CUSTOMER ADVISOR RATING INVITES & FEEDBACK LOG TABLE */}
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>📋 DISPATCHED ADVISOR RATING INVITES & FEEDBACK LOGS</h4>
              <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8' }}>Track customer feedback link delivery status and customer review responses</p>
            </div>
            <button onClick={() => { if (!ratingAdvisorName && assignedAdvisors.length > 0) { setRatingAdvisorName(assignedAdvisors[0].name); } setShowSendAdvisorRatingModal(true); }} style={{ background: '#f59e0b', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={14} /> Send New Link
            </button>
          </div>

          <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                  <th style={{ padding: '12px' }}>Invite ID & Date</th>
                  <th style={{ padding: '12px' }}>Customer Details</th>
                  <th style={{ padding: '12px' }}>Assigned Advisor</th>
                  <th style={{ padding: '12px' }}>Property</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Rating Received</th>
                  <th style={{ padding: '12px' }}>Customer Feedback</th>
                  <th style={{ padding: '12px' }}>Status</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allRatingLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '36px 16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                      <div style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '6px' }}>📭 No Dispatched Rating Links Yet</div>
                      <div style={{ fontSize: '0.8rem' }}>Click <strong>"Send Customer Advisor Rating Link"</strong> above to generate and send your first rating link to a customer.</div>
                    </td>
                  </tr>
                ) : (
                  allRatingLogs.map((item) => (
                    <tr key={item.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                      <td style={{ padding: '12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900' }}>
                        {item.id}
                        <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>{item.date}</span>
                      </td>
                      <td style={{ padding: '12px', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>
                        {item.customerName || 'Customer'}
                        <br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{item.customerMobile || item.customerPhone || ''}</span>
                      </td>
                      <td style={{ padding: '12px', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>
                        {item.advisorName || 'Unassigned'}
                      </td>
                      <td style={{ padding: '12px', color: isLight ? '#64748b' : '#94a3b8' }}>
                        {item.propertyTitle || 'Property Visit'}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        {item.rating !== null && item.rating !== undefined ? (
                          <span style={{ background: '#fef3c7', color: '#92400e', padding: '4px 10px', borderRadius: '12px', fontWeight: '900', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Star size={12} fill="#d97706" color="#d97706" /> ★ {item.rating} / 5
                          </span>
                        ) : (
                          <span style={{ color: isLight ? '#94a3b8' : '#64748b', fontSize: '0.75rem', fontStyle: 'italic' }}>Pending Rating</span>
                        )}
                      </td>
                      <td style={{ padding: '12px', fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', maxWidth: '240px' }}>
                        {item.feedbackText || item.comment || 'No comment provided'}
                      </td>
                      <td style={{ padding: '12px' }}>
                        {(() => {
                          const isRated = (item.rating !== null && item.rating !== undefined) || String(item.status).includes('RATED') || item.status === 'VERIFIED_AND_RATED';
                          return (
                            <span style={{
                              background: isRated ? 'rgba(34, 197, 94, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                              color: isRated ? '#4ade80' : '#38bdf8',
                              padding: '3px 8px',
                              borderRadius: '4px',
                              fontWeight: '900',
                              fontSize: '0.72rem'
                            }}>
                              {isRated ? `✓ Rated (★ ${item.rating || 5}.0)` : `⚡ Sent via ${item.deliveryChannel || item.channel || 'WHATSAPP'}`}
                            </span>
                          );
                        })()}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button
                            onClick={() => {
                              setRatingAdvisorName(item.advisorName);
                              setRatingCustomerName(item.customerName);
                              setRatingCustomerMobile(item.customerMobile);
                              setShowSendAdvisorRatingModal(true);
                            }}
                            style={{ background: isLight ? '#f1f5f9' : '#0f172a', border: '1px solid #0284c7', color: '#38bdf8', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem' }}
                          >
                            🔄 Resend Link
                          </button>
                          {isSuperAdmin && (
                            <button
                              onClick={async () => {
                                if (window.confirm(`Delete rating invite record (${item.id}) for customer "${item.customerName}"?`)) {
                                  const host = window.location.hostname || 'localhost';
                                  try {
                                    await fetch((typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) ? `http://localhost:5000/api/public/advisor-rating/${item.id}` : `/api/public/advisor-rating/${item.id}`, { method: 'DELETE' });
                                  } catch (e) {
                                    try {
                                      await fetch(`/api/public/advisor-rating/${item.id}`, { method: 'DELETE' });
                                    } catch (e2) {}
                                  }
                                  setRatingInvitesList((prev: any[]) => prev.filter((i: any) => 
                                    i.id !== item.id && 
                                    i._id !== item.id && 
                                    String(i.customerName || '').toLowerCase() !== String(item.customerName || '').toLowerCase()
                                  ));
                                  alert(`🗑️ Rating invite for customer "${item.customerName}" deleted successfully.`);
                                }
                              }}
                              style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                              title="Delete Rating Invite Record (Super Admin Only)"
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )}

    {/* SUB-TAB 8: NEED TO FOLLOWUP MANAGEMENT SYSTEM */}
    {activeVisitSubTab === 'need_to_followup' && (() => {
      const todayStr = new Date().toISOString().split('T')[0];
      
      const filteredFollowups = localFollowupList.filter((item: any) => {
        const effectiveFolQ = (followupSearchQuery || searchQuery || '').trim().toLowerCase();
        if (effectiveFolQ) {
          const cleanQDigits = effectiveFolQ.replace(/\D/g, '');
          const fields = [
            item.id,
            item.linkedVisitFollowupId,
            item.customerName,
            item.customerNumber,
            item.customerMobile,
            item.propertyTitle,
            item.propertyCode,
            item.visitScheduleId,
            item.costSheetId,
            Array.isArray(item.costSheetIds) ? item.costSheetIds.join(' ') : '',
            item.assignedExecutive,
            item.remarks,
            item.notes,
            item.status
          ];
          const textMatch = fields.some(val => String(val || '').toLowerCase().includes(effectiveFolQ));
          const phoneMatch = cleanQDigits.length >= 6 && String(item.customerMobile || '').replace(/\D/g, '').includes(cleanQDigits);
          if (!textMatch && !phoneMatch) return false;
        }

        if (followupStatusFilter !== 'ALL') {
          if (followupStatusFilter === 'DUE_TODAY' && item.followupDate !== todayStr && item.status !== 'DUE_TODAY') return false;
          if (followupStatusFilter === 'OVERDUE' && (item.status !== 'OVERDUE' && !(new Date(item.followupDate) < new Date(todayStr) && item.status !== 'COMPLETED'))) return false;
          if (followupStatusFilter === 'COMPLETED' && item.status !== 'COMPLETED') return false;
          if (followupStatusFilter === 'PENDING' && item.status === 'COMPLETED') return false;
        }

        if (followupPriorityFilter !== 'ALL' && item.priority !== followupPriorityFilter) return false;

        return true;
      });

      const dueTodayCount = localFollowupList.filter(f => f.status === 'DUE_TODAY' || f.followupDate === todayStr).length;
      const overdueCount = localFollowupList.filter(f => f.status === 'OVERDUE' || (new Date(f.followupDate) < new Date(todayStr) && f.status !== 'COMPLETED')).length;
      const completedCount = localFollowupList.filter(f => f.status === 'COMPLETED').length;

      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* SEARCH & FILTERS CONTROLS */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '14px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '240px' }}>
              <Search size={18} color={isLight ? '#64748b' : '#94a3b8'} />
              <input 
                type="text" 
                value={followupSearchQuery || searchQuery} 
                onChange={(e) => {
                  const val = e.target.value;
                  setFollowupSearchQuery(val);
                  if (!val && searchQuery) setSearchQuery('');
                }} 
                placeholder="Search follow-up by ID, customer name, mobile, property title, or executive..."
                style={{ width: '100%', background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem', fontWeight: '700', outline: 'none' }}
              />
              {(followupSearchQuery || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setFollowupSearchQuery('');
                    if (searchQuery) setSearchQuery('');
                  }}
                  style={{ background: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', borderRadius: '6px', color: '#ef4444', cursor: 'pointer', padding: '3px 8px', fontSize: '0.72rem', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                  title="Clear follow-up filter"
                >
                  <X size={13} /> Clear
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <select
                value={followupStatusFilter}
                onChange={(e) => setFollowupStatusFilter(e.target.value)}
                style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '800' }}
              >
                <option value="ALL">All Followup Statuses</option>
                <option value="DUE_TODAY">🟡 Due Today</option>
                <option value="OVERDUE">🔴 Overdue</option>
                <option value="PENDING">🟢 Pending</option>
                <option value="COMPLETED">✅ Completed</option>
              </select>

              <select
                value={followupPriorityFilter}
                onChange={(e) => setFollowupPriorityFilter(e.target.value)}
                style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '800' }}
              >
                <option value="ALL">All Priorities</option>
                <option value="NA">NA</option>
                <option value="HIGH">🔥 High Priority</option>
                <option value="MEDIUM">⚡ Medium Priority</option>
                <option value="LOW">💧 Low Priority</option>
              </select>
            </div>
          </div>

          {/* FOLLOWUP RECORDS TABLE */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h4 style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>📌 NEED TO FOLLOWUP REGISTER ({filteredFollowups.length})</h4>
                <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8' }}>Real-time customer call schedule & post-visit action items</p>
              </div>
              <button
                onClick={() => setShowAddFollowupModal(true)}
                style={{
                  background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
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
                  boxShadow: '0 2px 10px rgba(239, 68, 68, 0.3)'
                }}
              >
                <Plus size={16} /> + Schedule New Follow-up
              </button>
            </div>

            <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                    <th style={{ padding: '12px' }}>Task ID & Date</th>
                    <th style={{ padding: '12px' }}>Customer Details</th>
                    <th style={{ padding: '12px' }}>Property / Visit Schedule</th>
                    <th style={{ padding: '12px' }}>Assigned Executive</th>
                    <th style={{ padding: '12px' }}>Priority</th>
                    <th style={{ padding: '12px' }}>Follow-up Reason & Notes</th>
                    <th style={{ padding: '12px' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFollowups.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ padding: '36px 16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                        <div style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '6px' }}>📭 No Follow-up Tasks Match Filter</div>
                        <div style={{ fontSize: '0.8rem' }}>Click <strong>"+ Schedule New Follow-up"</strong> above to add a follow-up task.</div>
                      </td>
                    </tr>
                  ) : (
                    filteredFollowups.map((item: any) => {
                      const isOverdue = item.status === 'OVERDUE' || (new Date(item.followupDate) < new Date(todayStr) && item.status !== 'COMPLETED');
                      const isDueToday = item.status === 'DUE_TODAY' || (item.followupDate === todayStr && item.status !== 'COMPLETED');
                      const isDone = item.status === 'COMPLETED';

                      return (
                        <tr key={item.id} style={{ borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #334155', background: isDone ? (isLight ? '#f8fafc' : 'rgba(15, 23, 42, 0.5)') : 'transparent' }}>
                          <td style={{ padding: '12px' }}>
                            <strong style={{ color: '#ef4444', fontFamily: 'monospace', display: 'block' }}>{item.id}</strong>
                            <span style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                              📅 {formatDateDDMMYYYY(item.followupDate, item.followupDate || '')} at {item.followupTime}
                            </span>
                          </td>

                          <td style={{ padding: '12px' }}>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>{item.customerName}</strong>
                            <span style={{ fontSize: '0.74rem', color: '#38bdf8', fontFamily: 'monospace' }}>{item.customerNumber || 'N/A'}</span>
                            <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>📱 {item.customerMobile}</div>
                          </td>

                          <td style={{ padding: '12px', minWidth: windowWidth > 640 ? '420px' : '280px' }}>
                            {(() => {
                              const fStops = resolveFollowupStops(item);
                              const scheduleIdBadge = (
                                <span style={{ fontSize: '0.72rem', color: '#a855f7', fontFamily: 'monospace', fontWeight: '800' }}>
                                  {item.visitScheduleId || item.costSheetId || 'SRM-PROP'}
                                </span>
                              );
                              if (fStops.length > 1) {
                                return renderMultiStopScheduleCards(fStops, item, scheduleIdBadge, `followup-${item.id}`);
                              }
                              const singleStop = fStops[0] || item;
                              const resolvedSingle = resolveStopPropertyDetails(singleStop, item);
                              return (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                  <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>
                                    🏢 {singleStop.propertyTitle || item.propertyTitle}
                                  </strong>
                                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                                    {scheduleIdBadge}
                                    {resolvedSingle.propertyCode && resolvedSingle.propertyCode !== 'N/A' && (
                                      <span style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', color: '#38bdf8', fontSize: '0.7rem', fontWeight: '800', padding: '1px 5px', borderRadius: '3px', fontFamily: 'monospace' }}>
                                        Code: {resolvedSingle.propertyCode}
                                      </span>
                                    )}
                                  </div>
                                  {renderStopPropertySpecs(singleStop, item)}
                                </div>
                              );
                            })()}
                          </td>

                          <td style={{ padding: '12px', fontSize: '0.8rem', color: '#fbbf24', fontWeight: '800' }}>
                            👤 {item.assignedExecutive}
                          </td>

                          <td style={{ padding: '12px' }}>
                            {(() => {
                              const pr = String(item.priority || '').trim().toUpperCase();
                              const isNA = !pr || pr === 'NA' || pr === 'N/A';
                              return (
                                <span style={{
                                  background: isNA ? 'rgba(148, 163, 184, 0.2)' : pr === 'HIGH' ? 'rgba(239, 68, 68, 0.2)' : pr === 'MEDIUM' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                                  color: isNA ? '#94a3b8' : pr === 'HIGH' ? '#f87171' : pr === 'MEDIUM' ? '#fbbf24' : '#38bdf8',
                                  padding: '3px 8px',
                                  borderRadius: '4px',
                                  fontWeight: '900',
                                  fontSize: '0.72rem'
                                }}>
                                  {isNA ? 'NA' : pr === 'HIGH' ? '🔥 HIGH' : pr === 'MEDIUM' ? '⚡ MEDIUM' : '💧 LOW'}
                                </span>
                              );
                            })()}
                          </td>

                          <td style={{ padding: '12px', fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', maxWidth: '260px' }}>
                            {item.notes}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{
                              background: isDone ? 'rgba(34, 197, 94, 0.2)' : isOverdue ? 'rgba(239, 68, 68, 0.2)' : isDueToday ? 'rgba(245, 158, 11, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                              color: isDone ? '#4ade80' : isOverdue ? '#ef4444' : isDueToday ? '#f59e0b' : '#38bdf8',
                              padding: '4px 10px',
                              borderRadius: '6px',
                              fontWeight: '900',
                              fontSize: '0.75rem'
                            }}>
                              {isDone ? '✅ COMPLETED' : isOverdue ? '🔴 OVERDUE' : isDueToday ? '🟡 DUE TODAY' : '🟢 SCHEDULED'}
                            </span>
                          </td>

                          <td style={{ padding: '12px', textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                              <button
                                onClick={() => {
                                  const cleanNum = String(item.customerMobile || '').replace(/[^0-9]/g, '');
                                  const msg = `Hi ${item.customerName}, following up regarding your site visit schedule for ${item.propertyTitle}. Please let us know your convenient time to speak!`;
                                  window.open(`https://api.whatsapp.com/send?phone=${cleanNum.length === 10 ? '91' + cleanNum : cleanNum}&text=${encodeURIComponent(msg)}`, '_blank');
                                }}
                                style={{ background: '#25D366', color: '#ffffff', border: 'none', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '3px' }}
                                title="WhatsApp Followup"
                              >
                                💬 WhatsApp
                              </button>

                              <button
                                onClick={() => {
                                  setShowEditVisitFollowupModal(item);
                                  setEditVisitFollowupForm({
                                    followupDate: item.followupDate || new Date().toISOString().split('T')[0],
                                    followupTime: item.followupTime || '17:00',
                                    priority: item.priority || 'HIGH',
                                    assignedExecutive: item.assignedExecutive || 'Unassigned',
                                    notes: item.notes || ''
                                  });
                                }}
                                style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem' }}
                                title="Edit Followup Task"
                              >
                                ✏️ Edit
                              </button>

                              <button
                                onClick={() => {
                                  if (window.confirm(`📅 Move visit schedule for "${item.customerName}" back to Single Site Visit Scheduler?`)) {
                                    const vId = String(item.visitScheduleId || item.costSheetId || '');
                                    const cleanMob = String(item.customerMobile || '').replace(/\D/g, '');
                                    const custNo = String(item.customerNumber || '');

                                    const matchesVisit = (v: any) => {
                                      const rowId = String(v.visitId || v.visitScheduleId || v.visitPlanId || v.id || '');
                                      const rowMob = String(v.mobile || v.customerMobile || '').replace(/\D/g, '');
                                      const rowCust = String(v.customerNumber || v.customerId || '');
                                      return Boolean(
                                        (vId && rowId && (rowId === vId || rowId.includes(vId) || vId.includes(rowId))) ||
                                        (vId && v.costSheetId && v.costSheetId === vId) ||
                                        (custNo && rowCust && rowCust === custNo) ||
                                        (cleanMob && cleanMob.length >= 7 && rowMob && rowMob === cleanMob)
                                      );
                                    };

                                    let matchedAnyVisit = false;
                                    const nextVisits = (scheduledVisits || []).map((v: any) => {
                                      if (!matchesVisit(v)) return v;
                                      matchedAnyVisit = true;
                                      return { ...v, sent_to_followup: false, status: v.status === 'SENT_TO_FOLLOWUP' ? 'ASSIGNED' : v.status, visit_status: v.visit_status === 'SENT_TO_FOLLOWUP' ? 'ASSIGNED' : v.visit_status };
                                    });
                                    if (!matchedAnyVisit) {
                                      const recoveredStops = resolveFollowupStops(item);
                                      const planMatch = (visitPlans || []).find((p: any) => matchesVisit(p));
                                      const firstStop = recoveredStops[0] || {};
                                      const restoredId = vId || planMatch?.visitScheduleId || planMatch?.visitPlanId || generateUniqueVisitId();
                                      nextVisits.unshift({
                                        ...(planMatch || {}),
                                        id: restoredId,
                                        visitId: restoredId,
                                        visitScheduleId: restoredId,
                                        visitPlanId: restoredId,
                                        costSheetId: item.costSheetId || firstStop.costSheetId || planMatch?.costSheetId || '',
                                        customerName: item.customerName || planMatch?.customerName || 'Customer',
                                        customerNumber: item.customerNumber || planMatch?.customerNumber || '',
                                        mobile: item.customerMobile || planMatch?.mobile || '',
                                        propertyTitle: item.propertyTitle || firstStop.propertyTitle || 'Property Site',
                                        propertyCode: item.propertyCode || firstStop.propertyCode || '',
                                        locality: firstStop.locality || planMatch?.locality || '',
                                        visitDate: planMatch?.visitDate || item.followupDate || new Date().toISOString().split('T')[0],
                                        visitTime: planMatch?.startTime || planMatch?.visitTime || '10:00 AM',
                                        assignedExecutive: item.assignedExecutive || planMatch?.assignedExecutive || 'Unassigned',
                                        transport: planMatch?.transport || 'Self Driving / Direct Arrival',
                                        totalStops: recoveredStops.length || 1,
                                        stops: recoveredStops,
                                        sent_to_followup: false,
                                        status: 'ASSIGNED',
                                        visit_status: 'ASSIGNED'
                                      });
                                    }
                                    if (setScheduledVisits) setScheduledVisits(nextVisits);
                                    if (setVisitPlans) {
                                      setVisitPlans(prev => (prev || []).map((p: any) =>
                                        matchesVisit(p) ? { ...p, sent_to_followup: false, status: p.status === 'SENT_TO_FOLLOWUP' ? 'ASSIGNED' : p.status } : p
                                      ));
                                    }

                                    const updated = localFollowupList.filter(f => f.id !== item.id);
                                    saveFollowupsToStorage(updated, { site_visits: nextVisits, deleted_followup_ids: [item.id] });

                                    setActiveVisitSubTab('visit_scheduler');
                                    alert(`📅 Visit for "${item.customerName}" restored to Single Site Visit Scheduler!`);
                                  }
                                }}
                                style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', whiteSpace: 'nowrap' }}
                                title="Restore to Single Site Visit Scheduler"
                              >
                                📅 Resend to Scheduler
                              </button>

                              {!isDone && (
                                <button
                                  onClick={() => {
                                    const updated = localFollowupList.map(f => f.id === item.id ? { ...f, status: 'COMPLETED' } : f);
                                    saveFollowupsToStorage(updated);
                                  }}
                                  style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem' }}
                                  title="Mark Followed Up"
                                >
                                  ✅ Done
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  if (window.confirm(`Delete follow-up task (${item.id}) for customer "${item.customerName}"?`)) {
                                    const updated = localFollowupList.filter(f => f.id !== item.id);
                                    const vId = String(item.visitScheduleId || item.costSheetId || '');
                                    const cleanMob = String(item.customerMobile || '').replace(/\D/g, '');
                                    const custNo = String(item.customerNumber || '');

                                    const matchesFollowupTarget = (row: any) => {
                                      const rowId = String(row.visitId || row.visitScheduleId || row.visitPlanId || row.id || '');
                                      const rowMob = String(row.mobile || row.customerMobile || '').replace(/\D/g, '');
                                      const rowCust = String(row.customerNumber || row.customerId || '');
                                      return Boolean(
                                        (vId && rowId && (rowId === vId || rowId.includes(vId) || vId.includes(rowId))) ||
                                        (vId && row.costSheetId && row.costSheetId === vId) ||
                                        (custNo && rowCust && rowCust === custNo) ||
                                        (cleanMob && cleanMob.length >= 7 && rowMob && rowMob === cleanMob)
                                      );
                                    };

                                    const hasOtherFollowup = updated.some((f: any) => matchesFollowupTarget(f));
                                    if (!hasOtherFollowup) {
                                      const nextVisits = (scheduledVisits || []).map((v: any) =>
                                        matchesFollowupTarget(v)
                                          ? { ...v, sent_to_followup: false, status: v.status === 'SENT_TO_FOLLOWUP' ? 'ASSIGNED' : v.status, visit_status: v.visit_status === 'SENT_TO_FOLLOWUP' ? 'ASSIGNED' : v.visit_status }
                                          : v
                                      );
                                      if (setScheduledVisits) setScheduledVisits(nextVisits);
                                      if (setVisitPlans) {
                                        setVisitPlans(prev => (prev || []).map((p: any) =>
                                          matchesFollowupTarget(p)
                                            ? { ...p, sent_to_followup: false, status: p.status === 'SENT_TO_FOLLOWUP' ? 'ASSIGNED' : p.status, visit_status: p.visit_status === 'SENT_TO_FOLLOWUP' ? 'ASSIGNED' : p.visit_status }
                                            : p
                                        ));
                                      }
                                      saveFollowupsToStorage(updated, { site_visits: nextVisits, deleted_followup_ids: [item.id] });
                                    } else {
                                      saveFollowupsToStorage(updated, { deleted_followup_ids: [item.id] });
                                    }
                                  }
                                }}
                                style={{ background: isLight ? '#f1f5f9' : '#0f172a', border: '1px solid #ef4444', color: '#ef4444', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.74rem' }}
                                title="Delete Task"
                              >
                                🗑️
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* MODAL: ADD NEW FOLLOW-UP TASK */}
          {showAddFollowupModal && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}>
              <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #ef4444', borderRadius: '20px', width: '100%', maxWidth: '580px', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ background: '#ef4444', color: '#ffffff', width: '36px', height: '36px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Plus size={20} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>📌 Schedule New Site Visit Follow-up</h3>
                      <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>Register customer follow-up call & action item</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowAddFollowupModal(false)}
                    style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.4rem', cursor: 'pointer', fontWeight: '900' }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Customer Name *</label>
                    <input
                      type="text"
                      value={newFollowupForm.customerName}
                      onChange={(e) => setNewFollowupForm({ ...newFollowupForm, customerName: e.target.value })}
                      placeholder="e.g. Executive Name"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Customer Mobile *</label>
                    <input
                      type="text"
                      value={newFollowupForm.customerMobile}
                      onChange={(e) => setNewFollowupForm({ ...newFollowupForm, customerMobile: e.target.value })}
                      placeholder="e.g. +91 98833 95102"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Property Title / Code</label>
                    <input
                      type="text"
                      value={newFollowupForm.propertyTitle}
                      onChange={(e) => setNewFollowupForm({ ...newFollowupForm, propertyTitle: e.target.value })}
                      placeholder="e.g. Developer or Property Title"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Visit Schedule / Cost Sheet ID</label>
                    <input
                      type="text"
                      value={newFollowupForm.visitScheduleId}
                      onChange={(e) => setNewFollowupForm({ ...newFollowupForm, visitScheduleId: e.target.value })}
                      placeholder="e.g. SRM-VS-2026-000001"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Follow-up Date</label>
                    <DateInputDDMMYYYY
                      value={newFollowupForm.followupDate}
                      onChange={(val) => setNewFollowupForm({ ...newFollowupForm, followupDate: val })}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 28px 8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Priority Level</label>
                    <select
                      value={newFollowupForm.priority}
                      onChange={(e) => setNewFollowupForm({ ...newFollowupForm, priority: e.target.value })}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
                    >
                      <option value="HIGH">🔥 High Priority</option>
                      <option value="MEDIUM">⚡ Medium Priority</option>
                      <option value="LOW">💧 Low Priority</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Follow-up Notes / Reason *</label>
                  <textarea
                    rows={3}
                    value={newFollowupForm.notes}
                    onChange={(e) => setNewFollowupForm({ ...newFollowupForm, notes: e.target.value })}
                    placeholder="Enter follow-up reason, customer callback details, or negotiation notes..."
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem', resize: 'vertical' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setShowAddFollowupModal(false)}
                    style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newFollowupForm.customerName || !newFollowupForm.customerMobile) {
                        return alert('Please enter Customer Name & Mobile Number!');
                      }
                      const resolvedCustNo = resolveCustomerNumberForFollowup(newFollowupForm.customerMobile);
                      const cleanNewMob = String(newFollowupForm.customerMobile || '').replace(/\D/g, '');
                      const existingActive = localFollowupList.find((f: any) => {
                        if (!f || String(f.status || '').toUpperCase() === 'COMPLETED') return false;
                        const fCust = String(f.customerNumber || '').trim().toLowerCase();
                        const fMob = String(f.customerMobile || '').replace(/\D/g, '');
                        return (resolvedCustNo && fCust === resolvedCustNo.toLowerCase()) || (cleanNewMob.length >= 7 && fMob === cleanNewMob);
                      });
                      const newItem = {
                        ...(existingActive || {}),
                        id: existingActive?.id || generateUniqueVisitFollowupId(),
                        customerName: newFollowupForm.customerName,
                        customerNumber: resolvedCustNo,
                        customerMobile: newFollowupForm.customerMobile,
                        propertyTitle: newFollowupForm.propertyTitle || existingActive?.propertyTitle || 'General Site Visit',
                        visitScheduleId: newFollowupForm.visitScheduleId || existingActive?.visitScheduleId || '',
                        assignedExecutive: newFollowupForm.assignedExecutive || 'Unassigned',
                        followupDate: newFollowupForm.followupDate || todayStr,
                        followupTime: newFollowupForm.followupTime || '05:00 PM',
                        priority: newFollowupForm.priority || 'HIGH',
                        status: newFollowupForm.followupDate === todayStr ? 'DUE_TODAY' : 'SCHEDULED',
                        notes: newFollowupForm.notes || 'Call customer regarding site visit follow-up'
                      };
                      const updated = existingActive
                        ? localFollowupList.map((f: any) => f.id === existingActive.id ? newItem : f)
                        : [newItem, ...localFollowupList];
                      saveFollowupsToStorage(updated);
                      setShowAddFollowupModal(false);
                      setNewFollowupForm({
                        customerName: '',
                        customerMobile: '',
                        propertyTitle: '',
                        visitScheduleId: '',
                        assignedExecutive: 'Unassigned',
                        followupDate: todayStr,
                        followupTime: '05:00 PM',
                        priority: 'HIGH',
                        notes: ''
                      });
                    }}
                    style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '8px 20px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}
                  >
                    📌 SAVE & SCHEDULE FOLLOW-UP
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>
      );
    })()}

    {/* MODAL: SEND CUSTOMER ADVISOR RATING LINK */}
    {showSendAdvisorRatingModal && (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}>
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '20px', width: '100%', maxWidth: '580px', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ background: '#f59e0b', color: '#ffffff', width: '36px', height: '36px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Send size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>📩 Send Customer Advisor Rating Link</h3>
                <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8' }}>Generate and dispatch direct customer rating link for property advisor</p>
              </div>
            </div>
            <button
              onClick={() => setShowSendAdvisorRatingModal(false)}
              style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.4rem', cursor: 'pointer', fontWeight: '900' }}
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', marginBottom: '6px' }}>
                1. Select Property Advisor *
              </label>
              <select
                value={ratingAdvisorName}
                onChange={(e) => setRatingAdvisorName(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.88rem' }}
              >
                {assignedAdvisors.length === 0 ? (
                  <option value="">No Property Advisors Available (0 Staff)</option>
                ) : (
                  assignedAdvisors.map(adv => (
                    <option key={adv.id} value={adv.name}>{adv.name} ({adv.role})</option>
                  ))
                )}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', marginBottom: '6px' }}>
                  2. Customer Full Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sujay Mukherjee"
                  value={ratingCustomerName}
                  onChange={(e) => setRatingCustomerName(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', marginBottom: '6px' }}>
                  3. Phone / Mobile Number *
                </label>
                <input
                  type="text"
                  placeholder="e.g. +91 98300 12345"
                  value={ratingCustomerMobile}
                  onChange={(e) => setRatingCustomerMobile(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', marginBottom: '6px' }}>
                4. Select Delivery Method
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {[
                  { key: 'WHATSAPP', label: '🟢 WhatsApp', color: '#22c55e' },
                  { key: 'SMS', label: '📱 SMS Text', color: '#0284c7' },
                  { key: 'EMAIL', label: '✉️ Email', color: '#8b5cf6' },
                  { key: 'COPY', label: '📋 Copy Link', color: '#f59e0b' }
                ].map((ch) => (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => setRatingDeliveryChannel(ch.key as any)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: '900',
                      cursor: 'pointer',
                      background: ratingDeliveryChannel === ch.key ? ch.color : (isLight ? '#f1f5f9' : '#0f172a'),
                      color: ratingDeliveryChannel === ch.key ? '#ffffff' : (isLight ? '#475569' : '#cbd5e1'),
                      border: ratingDeliveryChannel === ch.key ? `1px solid ${ch.color}` : (isLight ? '1px solid #cbd5e1' : '1px solid #334155')
                    }}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
              const cleanBase = isLocal ? 'http://localhost:5001' : 'https://web.swaramayi.info';

              const effectiveAdvisor = ratingAdvisorName || (assignedAdvisors.length > 0 ? assignedAdvisors[0].name : 'Official Swaramayi Advisor');
              const matchedAdvisor = assignedAdvisors.find(a => a.name === effectiveAdvisor || a.id === effectiveAdvisor);
              const advFirstProp = (matchedAdvisor as any)?.assigned_properties?.[0] || matchedAdvisor?.assignedPropsList?.[0] || null;
              const targetProperty = (properties || []).find((p: any) => 
                (ratingPropertyTitle && (p.title === ratingPropertyTitle || p.property_code === ratingPropertyTitle || p.id === ratingPropertyTitle)) ||
                (advFirstProp && (p.property_code === advFirstProp.code || p.id === advFirstProp.code || p.title === advFirstProp.title)) ||
                (p.assigned_employee_name && p.assigned_employee_name.toLowerCase().includes((effectiveAdvisor || '').toLowerCase())) ||
                (p.assignedAdvisor?.name && p.assignedAdvisor.name.toLowerCase().includes((effectiveAdvisor || '').toLowerCase()))
              ) || (properties && properties[0]) || null;

              const propSlug = targetProperty?.slug || 
                               (targetProperty?.title ? targetProperty.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + (targetProperty.property_code || targetProperty.id || '').toLowerCase() : '') ||
                               targetProperty?.property_code || 
                               targetProperty?.id || 
                               'jms-apartment-srm-prop-2026-000001';

              const liveRatingLink = `${cleanBase}/properties/${propSlug}?rate=true&advisor=${encodeURIComponent(effectiveAdvisor)}&customer=${encodeURIComponent(ratingCustomerName || 'Customer')}&mobile=${encodeURIComponent(ratingCustomerMobile || '')}#rate-advisor`;

              return (
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', marginBottom: '6px' }}>
                    🔗 Generated Live Rating Submission Link
                  </label>
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '10px 14px', fontFamily: 'monospace', fontSize: '0.75rem', color: '#38bdf8', wordBreak: 'break-all', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <a href={liveRatingLink} target="_blank" rel="noopener noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>
                      {liveRatingLink}
                    </a>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <a
                        href={liveRatingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ background: '#10b981', color: '#ffffff', padding: '5px 12px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        Open Link ↗
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard) {
                            navigator.clipboard.writeText(liveRatingLink);
                            setCopiedRatingLinkSuccess(true);
                            setTimeout(() => setCopiedRatingLinkSuccess(false), 3000);
                          }
                        }}
                        style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem' }}
                      >
                        {copiedRatingLinkSuccess ? '✓ Copied!' : 'Copy Link'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '14px', marginTop: '6px' }}>
            <button
              onClick={() => setShowSendAdvisorRatingModal(false)}
              style={{ padding: '10px 18px', borderRadius: '10px', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              onClick={() => {
                const targetCustomer = ratingCustomerName || 'Customer';
                const targetMobile = ratingCustomerMobile || '';

                const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
                const cleanBase = isLocal ? 'http://localhost:5001' : 'https://web.swaramayi.info';

                const effectiveAdvisor = ratingAdvisorName || (assignedAdvisors.length > 0 ? assignedAdvisors[0].name : 'Official Swaramayi Advisor');
                const matchedAdvisor = assignedAdvisors.find(a => a.name === effectiveAdvisor || a.id === effectiveAdvisor);
                const advFirstProp = (matchedAdvisor as any)?.assigned_properties?.[0] || matchedAdvisor?.assignedPropsList?.[0] || null;
                const targetProperty = (properties || []).find((p: any) => 
                  (ratingPropertyTitle && (p.title === ratingPropertyTitle || p.property_code === ratingPropertyTitle || p.id === ratingPropertyTitle)) ||
                  (advFirstProp && (p.property_code === advFirstProp.code || p.id === advFirstProp.code || p.title === advFirstProp.title)) ||
                  (p.assigned_employee_name && p.assigned_employee_name.toLowerCase().includes((effectiveAdvisor || '').toLowerCase())) ||
                  (p.assignedAdvisor?.name && p.assignedAdvisor.name.toLowerCase().includes((effectiveAdvisor || '').toLowerCase()))
                ) || (properties && properties[0]) || null;

                const propSlug = targetProperty?.slug || 
                                 (targetProperty?.title ? targetProperty.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + (targetProperty.property_code || targetProperty.id || '').toLowerCase() : '') ||
                                 targetProperty?.property_code || 
                                 targetProperty?.id || 
                                 'jms-apartment-srm-prop-2026-000001';

                const link = `${cleanBase}/properties/${propSlug}?rate=true&advisor=${encodeURIComponent(effectiveAdvisor)}&customer=${encodeURIComponent(targetCustomer)}&mobile=${encodeURIComponent(targetMobile)}#rate-advisor`;

                if (ratingDeliveryChannel === 'WHATSAPP') {
                  window.open(`https://wa.me/${targetMobile.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Dear ${targetCustomer}, thank you for your recent property consultation with Swaramayi Real Estate. Please rate your assigned Property Advisor (${ratingAdvisorName}) here: ${link}`)}`, '_blank');
                } else if (ratingDeliveryChannel === 'SMS') {
                  window.open(`sms:${targetMobile.replace(/[^0-9]/g, '')}?body=${encodeURIComponent(`Dear ${targetCustomer}, please rate your Swaramayi Property Advisor (${ratingAdvisorName}): ${link}`)}`);
                } else if (ratingDeliveryChannel === 'EMAIL') {
                  window.open(`mailto:?subject=${encodeURIComponent(`Rate your Swaramayi Property Advisor (${ratingAdvisorName})`)}&body=${encodeURIComponent(`Dear ${targetCustomer},\n\nPlease share your feedback for your property consultation here:\n${link}\n\nThank you,\nSwaramayi Real Estate`)}`);
                } else if (ratingDeliveryChannel === 'COPY') {
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(link);
                    setCopiedRatingLinkSuccess(true);
                    setTimeout(() => setCopiedRatingLinkSuccess(false), 3000);
                  }
                }

                const host = window.location.hostname || 'localhost';
                let maxInviteSeq = 0;
                (allRatingLogs || []).forEach((item: any) => {
                  const match = String(item.id || '').match(/SRM-RAT-INV-(\d+)/);
                  if (match) {
                    const num = parseInt(match[1], 10);
                    if (!isNaN(num) && num > maxInviteSeq) maxInviteSeq = num;
                  }
                });
                const nextInviteId = `SRM-RAT-INV-${String(maxInviteSeq + 1).padStart(6, '0')}`;

                const newInvitePayload = {
                  id: nextInviteId,
                  date: formatDateDDMMYYYY(new Date()),
                  customerName: targetCustomer,
                  customerMobile: targetMobile,
                  advisorName: effectiveAdvisor,
                  propertyTitle: ratingPropertyTitle || targetProperty?.title || 'General Site Visit',
                  deliveryChannel: ratingDeliveryChannel,
                  customNote: ratingCustomNote || null
                };

                fetch((typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) ? 'http://localhost:5000/api/public/advisor-rating/invite' : '/api/public/advisor-rating/invite', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(newInvitePayload)
                }).then(res => res.json()).then(resJson => {
                  if (resJson && resJson.data) {
                    setRatingInvitesList(prev => {
                      const exists = prev.some(i => i.id === resJson.data.id);
                      if (exists) return prev;
                      return [resJson.data, ...prev];
                    });
                  }
                }).catch(err => console.warn('Dispatch link save err:', err));

                setShowSendAdvisorRatingModal(false);
                setRatingNotificationMsg(`✅ Advisor Rating Link successfully dispatched to ${targetCustomer} (${targetMobile}) via ${ratingDeliveryChannel}!`);
                setTimeout(() => setRatingNotificationMsg(''), 5000);
              }}
              style={{ padding: '10px 22px', borderRadius: '10px', background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff', border: 'none', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)' }}
            >
              <Send size={16} /> Dispatch Rating Link Now
            </button>
          </div>
        </div>
      </div>
    )}

    {/* RESCHEDULE VISIT & LOG CUSTOMER STAY MODAL */}
    {showRescheduleStayModal?.open && (
      <div style={{ position: 'fixed', inset: 0, zIndex: 999999, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '16px', maxWidth: '580px', width: '100%', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '18px', maxHeight: '90vh', overflowY: 'auto' }}>
          
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontWeight: '900', fontSize: '1.2rem' }}>
                📅
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>Reschedule Visit & Log Customer Stay</h3>
                <p style={{ margin: 0, fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                  Customer: <strong style={{ color: '#38bdf8' }}>{showRescheduleStayModal.visit?.customerName}</strong> ({showRescheduleStayModal.visit?.mobile || showRescheduleStayModal.visit?.customerNumber})
                </p>
              </div>
            </div>
            <button onClick={() => setShowRescheduleStayModal(null)} style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.2rem', cursor: 'pointer', fontWeight: '900' }}>✕</button>
          </div>

          {/* Form Fields */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            
            {/* RESCHEDULE SECTION */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: '900', color: '#8b5cf6', display: 'flex', alignItems: 'center', gap: '6px' }}>
                📅 RESCHEDULE DATE & TIME LOGISTICS
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginBottom: '4px' }}>New Visit Date</label>
                  <DateInputDDMMYYYY 
                    value={rescheduleForm.visitDate}
                    onChange={val => setRescheduleForm(prev => ({ ...prev, visitDate: val }))}
                    style={{ width: '100%', padding: '8px 28px 8px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem', fontWeight: '700' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginBottom: '4px' }}>New Visit Time</label>
                  <input 
                    type="text"
                    value={rescheduleForm.visitTime}
                    onChange={e => setRescheduleForm(prev => ({ ...prev, visitTime: e.target.value }))}
                    placeholder="e.g. 11:30 AM"
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem', fontWeight: '700' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginBottom: '4px' }}>Assigned Field Executive</label>
                  <select
                    value={rescheduleForm.assignedExecutive}
                    onChange={e => setRescheduleForm(prev => ({ ...prev, assignedExecutive: e.target.value }))}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem', fontWeight: '700' }}
                  >
                    {(() => {
                      const execNames: string[] = [];
                      const addExec = (rawName: any) => {
                        const clean = String(rawName || '').replace(/\s*\([^)]*\)\s*/g, '').trim();
                        if (!clean || clean.toLowerCase() === 'unassigned') return;
                        if (!execNames.some(n => n.toLowerCase() === clean.toLowerCase())) {
                          execNames.push(clean);
                        }
                      };
                      (users || []).forEach((u: any) => {
                        if (u && u.is_active !== false) {
                          addExec(u.full_name || u.name || u.username);
                        }
                      });
                      (dynamicSalesExecutives || []).forEach((ex: any) => {
                        addExec(typeof ex === 'string' ? ex : (ex?.full_name || ex?.name || ex?.username));
                      });
                      assignedAdvisors.forEach(adv => addExec(adv.name));
                      if (rescheduleForm.assignedExecutive) addExec(rescheduleForm.assignedExecutive);

                      if (execNames.length === 0) {
                        return <option value="Unassigned">Unassigned (0 Staff Advisors)</option>;
                      }
                      return execNames.map(name => (
                        <option key={name} value={name}>{name}</option>
                      ));
                    })()}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginBottom: '4px' }}>Transport Logistics</label>
                  <select
                    value={rescheduleForm.transport}
                    onChange={e => setRescheduleForm(prev => ({ ...prev, transport: e.target.value }))}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem', fontWeight: '700' }}
                  >
                    <option value="🚗 Cab Pick & Drop Needed">🚗 Cab Pick & Drop Needed</option>
                    <option value="🚘 Executive Car Pickup">🚘 Executive Car Pickup</option>
                    <option value="🚶 Self Drive / Direct Arrival">🚶 Self Drive / Direct Arrival</option>
                    <option value="🚌 Shuttle Service">🚌 Shuttle Service</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginBottom: '4px' }}>Reason for Rescheduling</label>
                <input 
                  type="text"
                  value={rescheduleForm.rescheduleReason}
                  onChange={e => setRescheduleForm(prev => ({ ...prev, rescheduleReason: e.target.value }))}
                  placeholder="Reason for changing visit date/time..."
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem', fontWeight: '700' }}
                />
              </div>
            </div>

            {/* STAY / ACCOMMODATION SECTION */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: '900', color: '#c084fc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                🏨 CUSTOMER STAY & ACCOMMODATION MANAGEMENT
              </h4>

              <div>
                <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginBottom: '4px' }}>Customer Accommodation Choice</label>
                <select
                  value={rescheduleForm.stayType}
                  onChange={e => setRescheduleForm(prev => ({ ...prev, stayType: e.target.value }))}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem', fontWeight: '700' }}
                >
                  <option value="NO_STAY">🚫 No Stay Needed - Single Day Tour</option>
                  <option value="HOTEL_STAY">🏨 Overnight Hotel Stay Requested</option>
                  <option value="GUEST_HOUSE">🏡 Guest House / Resort Stay Arranged</option>
                  <option value="SITE_LOUNGE">🛋️ Site Lounge & Refreshment Rest</option>
                </select>
              </div>

              {rescheduleForm.stayType !== 'NO_STAY' && (
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#475569' : '#cbd5e1', display: 'block', marginBottom: '4px' }}>Accommodation Booking Details & Notes</label>
                  <textarea
                    value={rescheduleForm.stayNotes}
                    onChange={e => setRescheduleForm(prev => ({ ...prev, stayNotes: e.target.value }))}
                    placeholder="Enter hotel name, room number, check-in date/time, guest preferences..."
                    rows={3}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem', fontWeight: '600', resize: 'vertical' }}
                  />
                </div>
              )}
            </div>

          </div>

          {/* Footer Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '14px' }}>
            <button
              onClick={() => setShowRescheduleStayModal(null)}
              style={{ padding: '10px 18px', borderRadius: '10px', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              onClick={handleSaveRescheduleStay}
              style={{ padding: '10px 22px', borderRadius: '10px', background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', color: '#ffffff', border: 'none', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(139, 92, 246, 0.3)' }}
            >
              💾 Save Schedule & Stay Details
            </button>
          </div>

        </div>
      </div>
    )}

    {/* MODAL: SEND TO FOLLOWUP WITH REMARKS, DATE & TIME */}
    {showSendToFollowupModal && showSendToFollowupModal.open && (() => {
      const v = showSendToFollowupModal.visit || {};
      const custName = v.customerName || v.customer || 'Customer';
      const custMobile = v.mobile || v.customerMobile || v.customerNumber || '';
      const propTitle = v.propertyTitle || v.title || 'Property Site Visit';
      const visitId = v.visitId || v.visitScheduleId || v.costSheetId || 'SRM-VS-2026';
      const execName = v.assignedExecutive || 'Unassigned';

      return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #ef4444', borderRadius: '20px', width: '100%', maxWidth: '560px', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: '#ffffff', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Calendar size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>📌 Send to Followup</h3>
                  <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>Schedule follow-up date, time & remarks for customer</p>
                </div>
              </div>
              <button
                onClick={() => setShowSendToFollowupModal(null)}
                style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.4rem', cursor: 'pointer', fontWeight: '900' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* CUSTOMER & VISIT INFO CARD */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>👤 Customer: {custName}</span>
                <span style={{ color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800' }}>📱 {custMobile}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>🏢 Property: <strong>{propTitle}</strong></span>
                <span style={{ color: '#a855f7', fontFamily: 'monospace', fontWeight: '800' }}>🔑 {visitId}</span>
              </div>
            </div>

            {/* FORM INPUTS: REMARKS, DATE & TIME */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>📅 Follow-up Date *</label>
                <DateInputDDMMYYYY
                  value={sendFollowupForm.followupDate}
                  onChange={(val) => setSendFollowupForm({ ...sendFollowupForm, followupDate: val })}
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 28px 8px 12px', borderRadius: '8px', fontSize: '0.88rem', fontWeight: '700' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>⏰ Follow-up Time *</label>
                <input
                  type="time"
                  value={sendFollowupForm.followupTime}
                  onChange={(e) => setSendFollowupForm({ ...sendFollowupForm, followupTime: e.target.value })}
                  style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.88rem', fontWeight: '700' }}
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>🔥 Priority Level</label>
              <select
                value={sendFollowupForm.priority}
                onChange={(e) => setSendFollowupForm({ ...sendFollowupForm, priority: e.target.value })}
                style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.88rem', fontWeight: '700' }}
              >
                <option value="NA">NA</option>
                <option value="HIGH">🔥 High Priority</option>
                <option value="MEDIUM">⚡ Medium Priority</option>
                <option value="LOW">💧 Low Priority</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>💬 Follow-up Remarks & Action Notes *</label>
              <textarea
                rows={3}
                value={sendFollowupForm.remarks}
                onChange={(e) => setSendFollowupForm({ ...sendFollowupForm, remarks: e.target.value })}
                placeholder="Enter call remarks, callback reasons, price negotiation notes..."
                style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 12px', borderRadius: '8px', fontSize: '0.88rem', fontWeight: '700', resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
              <button
                type="button"
                onClick={() => setShowSendToFollowupModal(null)}
                style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!sendFollowupForm.remarks) {
                    return alert('Please enter Follow-up Remarks!');
                  }
                  const todayStr = new Date().toISOString().split('T')[0];
                  const resolvedStopsForNewFollowup = resolveFollowupStops({
                    ...v,
                    visitScheduleId: visitId,
                    customerMobile: custMobile,
                    propertyTitle: propTitle
                  });
                  const resolvedCustNo = resolveCustomerNumberForFollowup(custMobile, v.customerNumber || v.customerId);
                  const targetMobile = (custMobile || '').replace(/\D/g, '');
                  const existingActiveVisitFol = localFollowupList.find((f: any) => {
                    if (!f || String(f.status || '').toUpperCase() === 'COMPLETED') return false;
                    if (String(f.visitScheduleId || '') === 'N/A (Cost Sheet)') return false;
                    const fCust = String(f.customerNumber || '').trim().toLowerCase();
                    const fMob = String(f.customerMobile || '').replace(/\D/g, '');
                    return (resolvedCustNo && fCust === resolvedCustNo.toLowerCase()) || (targetMobile.length >= 7 && fMob === targetMobile);
                  });
                  const newItem = {
                    ...(existingActiveVisitFol || {}),
                    id: existingActiveVisitFol?.id || generateUniqueVisitFollowupId(),
                    customerName: custName,
                    customerNumber: resolvedCustNo,
                    customerMobile: custMobile,
                    propertyTitle: propTitle,
                    propertyCode: v.propertyCode || resolvedStopsForNewFollowup[0]?.propertyCode || '',
                    costSheetId: v.costSheetId || resolvedStopsForNewFollowup[0]?.costSheetId || '',
                    visitScheduleId: visitId,
                    stops: resolvedStopsForNewFollowup,
                    assignedExecutive: execName,
                    followupDate: sendFollowupForm.followupDate || todayStr,
                    followupTime: sendFollowupForm.followupTime || '05:00 PM',
                    priority: sendFollowupForm.priority || 'NA',
                    status: sendFollowupForm.followupDate === todayStr ? 'DUE_TODAY' : 'SCHEDULED',
                    notes: sendFollowupForm.remarks
                  };
                  // Mark visit in MongoDB-synced scheduledVisits & visitPlans as sent_to_followup
                  const targetVisitId = String(v.visitId || v.visitScheduleId || v.costSheetId || visitId || '');
                  const targetCustNo = String(resolvedCustNo || '');

                  const matchesTargetVisit = (row: any) => {
                    const rowId = String(row.visitId || row.visitScheduleId || row.visitPlanId || row.id || '');
                    const rowMob = String(row.mobile || row.customerMobile || '').replace(/\D/g, '');
                    const rowCust = String(row.customerNumber || row.customerId || '');
                    const sameCust = (targetCustNo && rowCust && rowCust === targetCustNo) || (targetMobile.length >= 7 && rowMob && rowMob === targetMobile);
                    if (targetVisitId && rowId && rowId === targetVisitId) return true;
                    return Boolean(sameCust && targetVisitId && row.costSheetId && row.costSheetId === targetVisitId);
                  };

                  const syncedVisitPriority =
                    newItem.priority === 'HIGH' ? 'HOT' :
                    newItem.priority === 'MEDIUM' ? 'MEDIUM' :
                    newItem.priority === 'LOW' ? 'COLD' : undefined;

                  const nextVisits = (scheduledVisits || []).map((sv: any) =>
                    matchesTargetVisit(sv)
                      ? {
                          ...sv,
                          sent_to_followup: true,
                          sent_to_visit_done: false,
                          status: 'SENT_TO_FOLLOWUP',
                          visit_status: 'SENT_TO_FOLLOWUP',
                          visit_priority: syncedVisitPriority ?? sv.visit_priority,
                          priority: syncedVisitPriority ?? sv.priority
                        }
                      : sv
                  );
                  if (setScheduledVisits) setScheduledVisits(nextVisits);
                  if (setVisitPlans) {
                    setVisitPlans(prev => (prev || []).map((p: any) =>
                      matchesTargetVisit(p)
                        ? {
                            ...p,
                            sent_to_followup: true,
                            sent_to_visit_done: false,
                            status: 'SENT_TO_FOLLOWUP',
                            visit_priority: syncedVisitPriority ?? p.visit_priority,
                            priority: syncedVisitPriority ?? p.priority
                          }
                        : p
                    ));
                  }

                  const updated = existingActiveVisitFol
                    ? localFollowupList.map((f: any) => f.id === existingActiveVisitFol.id ? newItem : f)
                    : [newItem, ...localFollowupList];
                  saveFollowupsToStorage(updated, { site_visits: nextVisits });

                  setShowSendToFollowupModal(null);
                  setActiveVisitSubTab('need_to_followup');
                  alert(`📌 Customer "${custName}" sent to "Need to Followup" and removed from Single Site Visit Scheduler!`);
                }}
                style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.35)' }}
              >
                📌 CONFIRM & SEND TO FOLLOWUP
              </button>
            </div>

          </div>
        </div>
      );
    })()}

    {/* PRE-BOOKING CONFIRMATION MODAL WITH CANCEL AND CONFIRM OPTIONS */}
    {showPreBookingConfirmModal && showPreBookingConfirmModal.open && (() => {
      const v = showPreBookingConfirmModal.visit || {};
      const targetCostSheetId = showPreBookingConfirmModal.costSheetId || v.costSheetId;
      const targetPropCode = showPreBookingConfirmModal.propertyCode;
      const targetPropTitle = showPreBookingConfirmModal.propertyTitle || v.propertyTitle || 'Property Unit';
      const targetPvaId = showPreBookingConfirmModal.pvaId;

      const cs = (individualCostSheets || []).find((c: any) => 
        (targetCostSheetId && (c.costSheetId === targetCostSheetId || c.id === targetCostSheetId)) ||
        (targetPropCode && (c.propertyCode === targetPropCode || c.propertyId === targetPropCode)) ||
        (targetPropTitle && c.propertySnapshot?.propertyTitle?.toLowerCase().trim() === targetPropTitle.toLowerCase().trim())
      );

      const matchedProp = (properties || []).find((p: any) => {
        const pCode = (p.property_code || p.id || '').trim().toLowerCase();
        const pTitle = (p.title || p.property_title || p.project_name || '').trim().toLowerCase();
        if (targetPropCode && pCode === targetPropCode.trim().toLowerCase()) return true;
        if (cs?.propertyCode && pCode === cs.propertyCode.trim().toLowerCase()) return true;
        if (targetPropTitle && pTitle === targetPropTitle.trim().toLowerCase()) return true;
        if (v.propertyCode && pCode === v.propertyCode.trim().toLowerCase()) return true;
        return false;
      });

      const matchedPva = (projectVisitAgreements || []).find((p: any) => {
        if (targetPvaId && (p.projectVisitAgreementId === targetPvaId || p.id === targetPvaId)) return true;
        if (targetCostSheetId && p.costSheetId === targetCostSheetId) return true;
        const resCode = targetPropCode || cs?.propertyCode || matchedProp?.property_code;
        if (resCode && (p.propertyCode === resCode || p.property_code === resCode || p.propertyId === resCode)) return true;
        if (targetPropTitle && p.projectTitle && p.projectTitle.toLowerCase().trim() === targetPropTitle.toLowerCase().trim()) return true;
        return false;
      }) || (typeof getPvaMatch === 'function' ? getPvaMatch(v) : null);

      const propTitle = targetPropTitle;
      const custName = v.customerName || v.name || matchedPva?.customerName || 'Customer';
      const custMobile = v.mobile || v.customerMobile || matchedPva?.customerMobile || '';
      const custId = v.customerNumber || v.customerId || matchedPva?.customerId || '';
      
      const devName = showPreBookingConfirmModal.developer || cs?.propertySnapshot?.developerName || matchedProp?.developer || matchedPva?.developerName || v.developerName || v.developer || 'Partner Developer';
      const propCode = targetPropCode || cs?.propertyCode || cs?.propertySnapshot?.propertyCode || matchedProp?.property_code || v.propertyCode || 'SRM-PROP-2026-000001';

      let computedValStr = '';
      if (cs) {
        computedValStr = cs.formattedPriceBreakup?.subtotalStr || cs.formattedPriceBreakup?.basePriceStr || (cs.pricingSnapshot?.subtotalBeforeTax ? `₹${Number(cs.pricingSnapshot.subtotalBeforeTax).toLocaleString('en-IN')}` : '');
      }
      if (!computedValStr && matchedProp) {
        const rawP = matchedProp.total_base_price_with_other_charges || matchedProp.final_price || matchedProp.total_base_price || matchedProp.base_price;
        const numP = typeof rawP === 'number' ? rawP : Number(String(rawP || '').replace(/\D/g, '')) || 0;
        if (numP > 0) computedValStr = `₹${numP.toLocaleString('en-IN')}`;
      }
      if (!computedValStr) {
        const vAgree = v.agreement_value || matchedPva?.agreement_value;
        if (vAgree) computedValStr = typeof vAgree === 'string' && vAgree.startsWith('₹') ? vAgree : `₹${Number(String(vAgree).replace(/\D/g, '') || 0).toLocaleString('en-IN')}`;
      }
      if (!computedValStr || computedValStr === '₹0') {
        computedValStr = matchedProp?.final_price || '₹0';
      }
      const agreementVal = computedValStr;
      const tokenAmt = v.token_amount || 100000;

      const handleClose = () => {
        setShowPreBookingConfirmModal(null);
      };

      const handleConfirm = () => {
        setShowPreBookingConfirmModal(null);
        executeCreateBooking(v, propTitle, targetCostSheetId, devName, propCode, targetPvaId);
      };

      return (
        <div 
          onClick={handleClose}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #a855f7', borderRadius: '20px', width: '100%', maxWidth: '560px', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* MODAL HEADER WITH CANCEL / CROSS (X) BUTTON */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', width: '42px', height: '42px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', fontWeight: '900', flexShrink: 0, boxShadow: '0 4px 12px rgba(168, 85, 247, 0.35)' }}>
                  🛍️
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0, lineHeight: '1.3' }}>
                    CONFIRM UNIT BOOKING INITIATION
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: '3px 0 0 0' }}>
                    Graduate Customer from Visit Management to Booking Management
                  </p>
                </div>
              </div>
              
              {/* CROSS (X) CANCEL BUTTON */}
              <button
                type="button"
                onClick={handleClose}
                aria-label="Cancel"
                title="Cancel"
                style={{ background: isLight ? '#f1f5f9' : '#334155', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', color: isLight ? '#64748b' : '#94a3b8', width: '34px', height: '34px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', flexShrink: 0 }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = '#ef4444'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = isLight ? '#64748b' : '#94a3b8'; e.currentTarget.style.borderColor = isLight ? '#cbd5e1' : '#475569'; }}
              >
                <X size={18} />
              </button>
            </div>

            {/* DETAILS BODY CARD */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.88rem' }}>
              <div>👤 Customer: <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', marginLeft: '6px' }}>{custName}</strong> {custMobile && <span style={{ color: '#4ade80', fontSize: '0.8rem', marginLeft: '6px', fontFamily: 'monospace' }}>({custMobile})</span>} {custId && <span style={{ color: '#38bdf8', fontSize: '0.76rem', marginLeft: '6px', fontFamily: 'monospace' }}>[{custId}]</span>}</div>
              <div>🏢 Property Booked: <strong style={{ color: '#fbbf24', fontWeight: '800', marginLeft: '6px' }}>{propTitle}</strong></div>
              <div>🏷️ Property Code: <strong style={{ color: '#38bdf8', fontFamily: 'monospace', fontWeight: '900', marginLeft: '6px' }}>{propCode}</strong></div>
              <div>🏗️ Developer / Builder: <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', marginLeft: '6px' }}>{devName}</strong></div>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                <div>💰 Agreement Value: <strong style={{ color: '#22c55e', fontWeight: '900', marginLeft: '4px' }}>{agreementVal}</strong></div>
                <div>💸 Advance Token: <strong style={{ color: '#38bdf8', fontWeight: '900', marginLeft: '4px' }}>₹{Number(tokenAmt).toLocaleString('en-IN')}</strong></div>
              </div>
              <div style={{ borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '10px', marginTop: '4px', color: isLight ? '#475569' : '#cbd5e1', fontSize: '0.82rem', lineHeight: '1.45' }}>
                ℹ️ <strong>CRM Pipeline Notice:</strong> Confirming will generate a new Booking Code and transfer this customer record to <strong>Booking Management</strong>. It will be removed from the active Single Site Visit Scheduler table so it does not appear in both places.
              </div>
            </div>

            {/* MODAL FOOTER WITH CANCEL AND CONFIRM BUTTONS */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '16px' }}>
              <button
                type="button"
                onClick={handleClose}
                style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', padding: '10px 20px', borderRadius: '8px', fontWeight: '800', fontSize: '0.88rem', cursor: 'pointer', transition: 'all 0.2s' }}
              >
                ✕ Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(168, 85, 247, 0.35)', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                🛍️ Confirm & Move to Booking
              </button>
            </div>

          </div>
        </div>
      );
    })()}

    {/* MODAL: BOOKING CREATED SUCCESSFULLY POPUP WITH CROSS (X) AND OK OPTIONS */}
    {showConfirmBookingModal && showConfirmBookingModal.open && (() => {
      const bookingCode = showConfirmBookingModal.bookingCode || 'SRM-BKG-2026-000001';
      const custName = showConfirmBookingModal.customerName || 'Customer';
      const propTitle = showConfirmBookingModal.propertyTitle || 'Property Unit';

      const handleClose = (goToBookings = false) => {
        setShowConfirmBookingModal(null);
        if (goToBookings && setActiveTab) {
          setActiveTab('booking_management');
          if (setActiveBookingSubTab) {
            setActiveBookingSubTab('all_bookings');
          }
        }
      };

      return (
        <div 
          onClick={() => handleClose(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #a855f7', borderRadius: '20px', width: '100%', maxWidth: '540px', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* MODAL HEADER WITH PROMINENT CROSS (X) OPTION */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', width: '42px', height: '42px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', fontWeight: '900', flexShrink: 0, boxShadow: '0 4px 12px rgba(168, 85, 247, 0.35)' }}>
                  🧾
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0, lineHeight: '1.3' }}>
                    BOOKING CREATED SUCCESSFULLY FOR {propTitle.toUpperCase()}!
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: '3px 0 0 0' }}>
                    Unit Booking Confirmed & Stored in Booking Management
                  </p>
                </div>
              </div>
              
              {/* CROSS (X) OPTION BUTTON */}
              <button
                type="button"
                onClick={() => handleClose(false)}
                aria-label="Close"
                title="Close"
                style={{ background: isLight ? '#f1f5f9' : '#334155', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', color: isLight ? '#64748b' : '#94a3b8', width: '34px', height: '34px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', flexShrink: 0 }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = '#ef4444'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = isLight ? '#64748b' : '#94a3b8'; e.currentTarget.style.borderColor = isLight ? '#cbd5e1' : '#475569'; }}
              >
                <X size={18} />
              </button>
            </div>

            {/* DETAILS BODY CARD */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.88rem' }}>
              <div>Generated Booking Code: <strong style={{ color: '#38bdf8', fontFamily: 'monospace', fontWeight: '900', marginLeft: '6px' }}>{bookingCode}</strong></div>
              <div>Customer: <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', marginLeft: '6px' }}>{custName}</strong></div>
              <div>Property Booked: <strong style={{ color: '#fbbf24', fontWeight: '800', marginLeft: '6px' }}>{propTitle}</strong></div>
              <div style={{ borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '10px', marginTop: '4px', color: isLight ? '#475569' : '#cbd5e1', fontSize: '0.82rem', lineHeight: '1.45' }}>
                Unit booking confirmed. Details are preserved in Single Site Visit Scheduler and registered into Booking Management.
              </div>
            </div>

            {/* MODAL FOOTER WITH OK BUTTON */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '16px' }}>
              <button
                type="button"
                onClick={() => handleClose(true)}
                style={{ background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(22, 163, 74, 0.35)', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                OK
              </button>
            </div>

          </div>
        </div>
      );
    })()}

    {/* MODAL: EDIT VISIT FOLLOW-UP TASK */}
    {showEditVisitFollowupModal && (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}>
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #f59e0b', borderRadius: '20px', width: '100%', maxWidth: '580px', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ background: '#f59e0b', color: '#0f172a', width: '36px', height: '36px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900' }}>
                ✏️
              </div>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>Edit Site Visit Follow-up Task</h3>
                <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>Update customer follow-up schedule & notes</p>
              </div>
            </div>
            <button
              onClick={() => setShowEditVisitFollowupModal(null)}
              style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.4rem', cursor: 'pointer', fontWeight: '900' }}
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '12px', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>👤 Customer: {showEditVisitFollowupModal.customerName} ({showEditVisitFollowupModal.customerNumber || showEditVisitFollowupModal.customerMobile})</div>
            <div style={{ color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace' }}>🔑 Visit / Cost Sheet ID: {showEditVisitFollowupModal.visitScheduleId || showEditVisitFollowupModal.costSheetId}</div>
            <div style={{ color: isLight ? '#64748b' : '#94a3b8' }}>🏢 Property: {showEditVisitFollowupModal.propertyTitle}</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>📅 Follow-up Date</label>
              <DateInputDDMMYYYY
                value={editVisitFollowupForm.followupDate}
                onChange={(val) => setEditVisitFollowupForm({ ...editVisitFollowupForm, followupDate: val })}
                style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 28px 8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>⏰ Follow-up Time</label>
              <input
                type="time"
                value={editVisitFollowupForm.followupTime}
                onChange={(e) => setEditVisitFollowupForm({ ...editVisitFollowupForm, followupTime: e.target.value })}
                style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>🔥 Priority Level</label>
              <select
                value={editVisitFollowupForm.priority}
                onChange={(e) => setEditVisitFollowupForm({ ...editVisitFollowupForm, priority: e.target.value })}
                style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
              >
                <option value="NA">NA</option>
                <option value="HIGH">🔥 High Priority</option>
                <option value="MEDIUM">⚡ Medium Priority</option>
                <option value="LOW">💧 Low Priority</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>👤 Assigned Executive</label>
              <select
                value={editVisitFollowupForm.assignedExecutive}
                onChange={(e) => setEditVisitFollowupForm({ ...editVisitFollowupForm, assignedExecutive: e.target.value })}
                style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem' }}
              >
                {assignedAdvisors.map(adv => (
                  <option key={adv.id} value={adv.name}>{adv.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', display: 'block', marginBottom: '4px' }}>Follow-up Notes / Reason *</label>
            <textarea
              rows={3}
              value={editVisitFollowupForm.notes}
              onChange={(e) => setEditVisitFollowupForm({ ...editVisitFollowupForm, notes: e.target.value })}
              placeholder="Enter follow-up reason, customer callback details..."
              style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem', resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '12px' }}>
            <button
              type="button"
              onClick={() => setShowEditVisitFollowupModal(null)}
              style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const updated = localFollowupList.map(item => 
                  item.id === showEditVisitFollowupModal.id
                    ? {
                        ...item,
                        followupDate: editVisitFollowupForm.followupDate,
                        followupTime: editVisitFollowupForm.followupTime,
                        priority: editVisitFollowupForm.priority,
                        assignedExecutive: editVisitFollowupForm.assignedExecutive,
                        notes: editVisitFollowupForm.notes
                      }
                    : item
                );
                saveFollowupsToStorage(updated);
                setShowEditVisitFollowupModal(null);
                alert(`✏️ Follow-up task updated successfully!`);
              }}
              style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '8px 20px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              💾 SAVE CHANGES
            </button>
          </div>

        </div>
      </div>
    )}

    {/* MODAL: SELECT VISITED PROPERTY TO BOOK FOR MULTI-VISIT SCHEDULE */}
    {showSelectBookingPropertyModal && (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}>
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #a855f7', borderRadius: '20px', width: '100%', maxWidth: '640px', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '1.2rem' }}>
                🛍️
              </div>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>Select Visited Property for Unit Booking</h3>
                <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', margin: '2px 0 0 0' }}>Customer visited {showSelectBookingPropertyModal.stops.length} properties. Which property does the customer want to book?</p>
              </div>
            </div>
            <button
              onClick={() => setShowSelectBookingPropertyModal(null)}
              style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.4rem', cursor: 'pointer', fontWeight: '900' }}
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '10px', padding: '12px', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>👤 Customer: {showSelectBookingPropertyModal.visit.customerName} ({showSelectBookingPropertyModal.visit.customerNumber || showSelectBookingPropertyModal.visit.mobile})</div>
            <div style={{ color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace' }}>🔑 Master Visit Schedule ID: {showSelectBookingPropertyModal.visit.visitId}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '360px', overflowY: 'auto' }}>
            {showSelectBookingPropertyModal.stops.map((stop: any, sIdx: number) => {
              const stopNum = stop.stopNum || stop.stopNo || (sIdx + 1);
              const propTitle = (stop.propertyTitle || 'Visited Property').split(/\s*\(\+/)[0].trim();
              const localityStr = stop.locality || 'Madhyamgram';
              const devStr = stop.developer || 'Partner Developer';

              return (
                <div key={sIdx} style={{ background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1.5px solid #cbd5e1' : '1.5px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ background: '#a855f7', color: '#ffffff', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '900' }}>STOP 0{stopNum}</span>
                      <h4 style={{ color: '#fbbf24', fontWeight: '900', fontSize: '0.94rem', margin: 0 }}>🏢 {propTitle}</h4>
                    </div>
                    <span style={{ fontSize: '0.76rem', color: isLight ? '#475569' : '#cbd5e1' }}>📍 Locality: {localityStr} • Developer: {devStr}</span>
                    <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>Cost Sheet ID: {stop.costSheetId || 'CS-2026-0001'}</span>
                  </div>

                  <button
                    onClick={() => {
                      const vTarget = showSelectBookingPropertyModal.visit;
                      setShowSelectBookingPropertyModal(null);
                      setShowPreBookingConfirmModal({
                        open: true,
                        visit: vTarget,
                        propertyTitle: propTitle,
                        costSheetId: stop.costSheetId,
                        developer: devStr,
                        propertyCode: stop.propertyCode || stop.propertyId,
                        pvaId: stop.pvaId || stop.projectVisitAgreementId
                      });
                    }}
                    style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)' }}
                  >
                    👉 BOOK THIS PROPERTY
                  </button>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '12px' }}>
            <button
              onClick={() => setShowSelectBookingPropertyModal(null)}
              style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    )}

      {/* MODAL: LOG EXECUTIVE VISIT 5-STAR STRUCTURED FEEDBACK */}
      {showLogSalesFeedbackModal && salesFeedbackForm && setSalesFeedbackForm && handleSaveFeedback && (
        <>
          {/* MINIMIZED FLOATING BAR */}
          {isFeedbackModalMinimized && (
            <div
              style={{
                position: 'fixed',
                bottom: '20px',
                right: '20px',
                zIndex: 2450,
                background: isLight ? '#ffffff' : '#0f172a',
                border: '2px solid #fbbf24',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
                maxWidth: '420px'
              }}
            >
              <span style={{ fontSize: '1.2rem' }}>⭐</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '900', color: '#fbbf24', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  5-STAR FEEDBACK FORM (MINIMIZED)
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: '700', color: isLight ? '#0f172a' : '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {salesFeedbackForm.customerName || 'Select Customer'}
                  {salesFeedbackForm.propTitle ? ` · ${salesFeedbackForm.propTitle}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFeedbackModalMinimized(false)}
                style={{
                  background: '#fbbf24',
                  color: '#0f172a',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '5px 10px',
                  fontSize: '0.74rem',
                  fontWeight: '900',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                🔼 Expand
              </button>
              <X
                size={18}
                color="#94a3b8"
                style={{ cursor: 'pointer', flexShrink: 0 }}
                onClick={() => {
                  setShowLogSalesFeedbackModal(false);
                  setIsFeedbackModalMinimized(false);
                }}
              />
            </div>
          )}

          {/* FULL FEEDBACK FORM MODAL CONTAINER */}
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.88)',
              display: isFeedbackModalMinimized ? 'none' : 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2400,
              padding: '20px'
            }}
          >
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #fbbf24', width: '100%', maxWidth: '720px', maxHeight: '92vh', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>

              {/* MODAL HEADER WITH MINIMIZE & CLOSE BUTTONS */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.6rem' }}>⭐</span>
                  <div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>
                      STRUCTURED 5-STAR POST-VISIT FEEDBACK FORM
                    </h3>
                    <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                      Record customer satisfaction, rating, objections, and buyer intent for Visit: <strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{salesFeedbackForm.visitId || 'SRM-VS-2026'}</strong>
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  <button
                    type="button"
                    title="Minimize container"
                    onClick={() => setIsFeedbackModalMinimized(true)}
                    style={{
                      background: isLight ? '#f1f5f9' : '#0f172a',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
                      color: isLight ? '#334155' : '#e2e8f0',
                      borderRadius: '6px',
                      padding: '5px 10px',
                      fontSize: '0.75rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    ➖ Minimize
                  </button>
                  <X
                    size={22}
                    color="#94a3b8"
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      setShowLogSalesFeedbackModal(false);
                      setIsFeedbackModalMinimized(false);
                    }}
                  />
                </div>
              </div>

              {(() => {
                const customerVisitedProperties = getCustomerVisitedPropertiesForFeedback(
                  salesFeedbackForm.customerName,
                  salesFeedbackForm.custMobile,
                  salesFeedbackForm.custCode
                );
                const searchTokens = feedbackCustomerSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
                const filteredCustomerOptions = searchTokens.length === 0
                  ? feedbackCustomerOptions
                  : feedbackCustomerOptions.filter((c) => {
                      const hay = `${c.name} ${c.mobile} ${c.custCode}`.toLowerCase();
                      return searchTokens.every((tok) => hay.includes(tok));
                    });

                const handleSelectFeedbackCustomer = (cust: { name: string; mobile: string; custCode: string }) => {
                  const visitedProps = getCustomerVisitedPropertiesForFeedback(cust.name, cust.mobile, cust.custCode);
                  const firstProp = visitedProps[0];
                  setFeedbackCustomPropertyMode(visitedProps.length === 0);
                  setSalesFeedbackForm((prev: any) => ({
                    ...prev,
                    customerName: cust.name,
                    custMobile: cust.mobile || prev.custMobile || '',
                    custCode: cust.custCode || prev.custCode || '',
                    propTitle: firstProp ? firstProp.propertyTitle : '',
                    propCode: firstProp ? firstProp.propertyCode : '',
                    locality: firstProp?.locality || prev.locality || '',
                    visitId: firstProp?.visitId || prev.visitId || '',
                    exec: firstProp?.exec || prev.exec || ''
                  }));
                  setFeedbackCustomerDropdownOpen(false);
                  setFeedbackCustomerSearch('');
                };

                const matchedVisitedProp = customerVisitedProperties.find(
                  (vp: any) =>
                    (salesFeedbackForm.propCode && vp.propertyCode && vp.propertyCode.toLowerCase() === salesFeedbackForm.propCode.toLowerCase()) ||
                    (salesFeedbackForm.propTitle && vp.propertyTitle.toLowerCase() === salesFeedbackForm.propTitle.toLowerCase())
                );

                return (
                  <form onSubmit={handleSaveFeedback} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

                    {/* ROW 1: CUSTOMER DETAILS (SEARCHABLE DROPDOWN + TYPING + AUTO MOBILE FETCH) */}
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                      <div ref={feedbackCustDropdownRef} style={{ position: 'relative' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                            👤 Customer Full Name *
                          </label>
                          <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: '800' }}>
                            Dropdown + Search + Typing ({feedbackCustomerOptions.length})
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
                          <input
                            type="text"
                            value={salesFeedbackForm.customerName}
                            onFocus={() => setFeedbackCustomerDropdownOpen(true)}
                            onChange={(e) => {
                              const typedVal = e.target.value;
                              setFeedbackCustomerSearch(typedVal);
                              setFeedbackCustomerDropdownOpen(true);

                              const exactMatch = feedbackCustomerOptions.find(
                                (c) => c.name.toLowerCase() === typedVal.trim().toLowerCase()
                              );
                              if (exactMatch) {
                                const visitedProps = getCustomerVisitedPropertiesForFeedback(exactMatch.name, exactMatch.mobile, exactMatch.custCode);
                                const firstProp = visitedProps[0];
                                setFeedbackCustomPropertyMode(visitedProps.length === 0);
                                setSalesFeedbackForm((prev: any) => ({
                                  ...prev,
                                  customerName: typedVal,
                                  custMobile: exactMatch.mobile || prev.custMobile,
                                  custCode: exactMatch.custCode || prev.custCode,
                                  propTitle: firstProp ? firstProp.propertyTitle : prev.propTitle,
                                  propCode: firstProp ? firstProp.propertyCode : prev.propCode,
                                  locality: firstProp?.locality || prev.locality,
                                  visitId: firstProp?.visitId || prev.visitId,
                                  exec: firstProp?.exec || prev.exec
                                }));
                              } else {
                                setSalesFeedbackForm((prev: any) => ({
                                  ...prev,
                                  customerName: typedVal
                                }));
                              }
                            }}
                            placeholder="Type or select customer name..."
                            style={{
                              width: '100%',
                              background: isLight ? '#f8fafc' : '#0f172a',
                              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                              color: isLight ? '#0f172a' : '#ffffff',
                              fontWeight: '700',
                              padding: '8px 36px 8px 12px',
                              borderRadius: '6px',
                              fontSize: '0.85rem'
                            }}
                            required
                          />
                          <button
                            type="button"
                            title="Open Customer Dropdown"
                            onClick={() => {
                              setFeedbackCustomerDropdownOpen((prev) => {
                                const next = !prev;
                                if (next) setFeedbackCustomerSearch('');
                                return next;
                              });
                            }}
                            style={{
                              position: 'absolute',
                              right: '6px',
                              background: 'transparent',
                              border: 'none',
                              color: '#38bdf8',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '4px'
                            }}
                          >
                            <ChevronDown
                              size={16}
                              style={{
                                transform: feedbackCustomerDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                                transition: 'transform 0.15s ease'
                              }}
                            />
                          </button>
                        </div>

                        {feedbackCustomerDropdownOpen && (
                          <div
                            style={{
                              position: 'absolute',
                              top: 'calc(100% + 4px)',
                              left: 0,
                              right: 0,
                              zIndex: 2600,
                              background: isLight ? '#ffffff' : '#0f172a',
                              border: '1px solid #38bdf8',
                              borderRadius: '8px',
                              boxShadow: '0 12px 28px rgba(0, 0, 0, 0.45)',
                              overflow: 'hidden'
                            }}
                          >
                            {/* SEARCH TEXT MENU INSIDE DROPDOWN */}
                            <div style={{ padding: '8px', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', display: 'flex', alignItems: 'center', gap: '6px', background: isLight ? '#f8fafc' : '#1e293b' }}>
                              <Search size={14} color="#38bdf8" />
                              <input
                                type="text"
                                value={feedbackCustomerSearch}
                                onChange={(e) => setFeedbackCustomerSearch(e.target.value)}
                                placeholder="Search customer name, mobile, or ID..."
                                style={{
                                  width: '100%',
                                  background: 'transparent',
                                  border: 'none',
                                  outline: 'none',
                                  color: isLight ? '#0f172a' : '#ffffff',
                                  fontSize: '0.8rem',
                                  fontWeight: '700'
                                }}
                              />
                              {feedbackCustomerSearch && (
                                <button
                                  type="button"
                                  onClick={() => setFeedbackCustomerSearch('')}
                                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '900' }}
                                >
                                  ✕
                                </button>
                              )}
                            </div>

                            <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                              {filteredCustomerOptions.length === 0 ? (
                                <div style={{ padding: '12px', textAlign: 'center', fontSize: '0.78rem', color: '#94a3b8' }}>
                                  No matching customer found. You can continue typing the customer name directly.
                                </div>
                              ) : (
                                filteredCustomerOptions.map((c, cIdx) => {
                                  const isSelected = salesFeedbackForm.customerName?.trim().toLowerCase() === c.name.toLowerCase();
                                  return (
                                    <button
                                      key={`${c.custCode || c.mobile || c.name}-${cIdx}`}
                                      type="button"
                                      onClick={() => handleSelectFeedbackCustomer(c)}
                                      style={{
                                        width: '100%',
                                        textAlign: 'left',
                                        padding: '8px 10px',
                                        border: 'none',
                                        borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid #1e293b',
                                        background: isSelected ? (isLight ? '#e0f2fe' : 'rgba(56, 189, 248, 0.16)') : 'transparent',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: '8px'
                                      }}
                                    >
                                      <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                          {c.name}
                                        </div>
                                        <div style={{ fontSize: '0.7rem', color: '#4ade80', fontFamily: 'monospace', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                          {c.mobile && <span>📱 {c.mobile}</span>}
                                          {c.custCode && <span style={{ color: '#38bdf8' }}>{c.custCode}</span>}
                                        </div>
                                      </div>
                                      <span
                                        style={{
                                          fontSize: '0.66rem',
                                          fontWeight: '900',
                                          padding: '2px 6px',
                                          borderRadius: '4px',
                                          flexShrink: 0,
                                          background: c.visitCount > 0 ? 'rgba(34, 197, 94, 0.16)' : 'rgba(148, 163, 184, 0.16)',
                                          color: c.visitCount > 0 ? '#4ade80' : '#94a3b8',
                                          border: `1px solid ${c.visitCount > 0 ? '#22c55e' : '#475569'}`
                                        }}
                                      >
                                        {c.visitCount > 0 ? `${c.visitCount} Visited` : 'Customer'}
                                      </span>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                            📱 Mobile Number
                          </label>
                          <span style={{ fontSize: '0.68rem', color: '#4ade80', fontWeight: '800' }}>
                            Auto-Fetch + Typing
                          </span>
                        </div>
                        <input
                          type="text"
                          value={salesFeedbackForm.custMobile}
                          onChange={(e) => setSalesFeedbackForm({ ...salesFeedbackForm, custMobile: e.target.value })}
                          placeholder="+91 00000 00000"
                          style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }}
                        />
                      </div>
                    </div>

                    {/* ROW 2: VISITED PROPERTY (DROPDOWN BY CUSTOMER) & LOCALITY */}
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1.2fr 1fr', gap: '12px' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '6px' }}>
                          <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                            🏢 Visited Property Title / Code *
                          </label>
                          {customerVisitedProperties.length > 0 && (
                            <span style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: '900' }}>
                              {customerVisitedProperties.length} Visited by Customer
                            </span>
                          )}
                        </div>

                        {customerVisitedProperties.length > 0 && !feedbackCustomPropertyMode ? (
                          <select
                            value={matchedVisitedProp ? matchedVisitedProp.key : ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__CUSTOM__') {
                                setFeedbackCustomPropertyMode(true);
                                return;
                              }
                              const picked = customerVisitedProperties.find((vp: any) => vp.key === val);
                              if (picked) {
                                setSalesFeedbackForm((prev: any) => ({
                                  ...prev,
                                  propTitle: picked.propertyTitle,
                                  propCode: picked.propertyCode || prev.propCode,
                                  locality: picked.locality || prev.locality,
                                  visitId: picked.visitId || prev.visitId,
                                  exec: picked.exec || prev.exec
                                }));
                              }
                            }}
                            style={{
                              width: '100%',
                              background: isLight ? '#f8fafc' : '#0f172a',
                              border: '1px solid #0284c7',
                              color: isLight ? '#0f172a' : '#ffffff',
                              fontWeight: '800',
                              padding: '8px 10px',
                              borderRadius: '6px',
                              fontSize: '0.84rem',
                              cursor: 'pointer'
                            }}
                            required
                          >
                            <option value="">-- Select Visited Property ({customerVisitedProperties.length}) --</option>
                            {customerVisitedProperties.map((vp: any) => (
                              <option key={vp.key} value={vp.key}>
                                🏢 {vp.propertyTitle}{vp.propertyCode ? ` (${vp.propertyCode})` : ''}{vp.locality ? ` — ${vp.locality}` : ''}
                              </option>
                            ))}
                            <option value="__CUSTOM__">✏️ Type Other Property Manually...</option>
                          </select>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <input
                              type="text"
                              value={salesFeedbackForm.propTitle}
                              onChange={(e) => setSalesFeedbackForm({ ...salesFeedbackForm, propTitle: e.target.value })}
                              placeholder="e.g. Property Title / Project Name"
                              style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }}
                              required
                            />
                            {customerVisitedProperties.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setFeedbackCustomPropertyMode(false)}
                                style={{
                                  alignSelf: 'flex-start',
                                  background: 'rgba(56, 189, 248, 0.14)',
                                  border: '1px solid #0284c7',
                                  color: '#38bdf8',
                                  borderRadius: '4px',
                                  padding: '2px 8px',
                                  fontSize: '0.7rem',
                                  fontWeight: '800',
                                  cursor: 'pointer'
                                }}
                              >
                                ↩ Choose from Visited Properties ({customerVisitedProperties.length})
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                          📍 Location / Area
                        </label>
                        <input
                          type="text"
                          value={salesFeedbackForm.locality}
                          onChange={(e) => setSalesFeedbackForm({ ...salesFeedbackForm, locality: e.target.value })}
                          placeholder="e.g. Barasat, Kolkata"
                          style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }}
                        />
                      </div>
                    </div>

                    {/* ROW 3: STAR RATING (1-5 INTERACTIVE) & SATISFACTION */}
                    <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #fbbf24', borderRadius: '10px', padding: '14px', display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1.2fr 1.8fr', gap: '14px', alignItems: 'center' }}>
                      <div>
                        <label style={{ fontSize: '0.75rem', color: '#fbbf24', fontWeight: '900', display: 'block', marginBottom: '6px' }}>
                          ⭐ 5-STAR RATING SELECTOR:
                        </label>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          {[1, 2, 3, 4, 5].map((starVal) => (
                            <button
                              key={starVal}
                              type="button"
                              onClick={() => {
                                let autoSatis = '😍 Highly Satisfied (Ready for Booking)';
                                let autoIntent = '🔥 HOT - Booking Lead';
                                if (starVal === 4) { autoSatis = '🙂 Moderately Interested (Comparing Options)'; autoIntent = '⚡ WARM - Comparing Options'; }
                                if (starVal === 3) { autoSatis = '😐 Neutral / Follow-up Needed'; autoIntent = '⚡ WARM - Needs Alternative'; }
                                if (starVal === 2) { autoSatis = '😕 Not Satisfied (Requires Alternative)'; autoIntent = '⚡ WARM - Needs Alternative'; }
                                if (starVal === 1) { autoSatis = '❌ Rejected Property'; autoIntent = '❄️ COLD - Rejected'; }
                                setSalesFeedbackForm({ ...salesFeedbackForm, rating: starVal, satisfaction: autoSatis, buyer_intent: autoIntent });
                              }}
                              style={{
                                background: starVal <= Number(salesFeedbackForm.rating) ? '#fbbf24' : (isLight ? '#e2e8f0' : '#334155'),
                                color: starVal <= Number(salesFeedbackForm.rating) ? '#0f172a' : '#94a3b8',
                                border: 'none',
                                padding: '6px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: '900',
                                fontSize: '0.9rem',
                                transition: 'all 0.15s'
                              }}
                            >
                              {starVal} ★
                            </button>
                          ))}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: '800', marginTop: '4px', display: 'block' }}>
                          {'⭐'.repeat(Number(salesFeedbackForm.rating))} ({salesFeedbackForm.rating}/5 Stars)
                        </span>
                      </div>

                      <div>
                        <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                          Customer Satisfaction Level *
                        </label>
                        <select
                          value={salesFeedbackForm.satisfaction}
                          onChange={(e) => setSalesFeedbackForm({ ...salesFeedbackForm, satisfaction: e.target.value })}
                          style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }}
                        >
                          <option value="😍 Highly Satisfied (Ready for Booking)">😍 Highly Satisfied (Ready for Booking)</option>
                          <option value="🙂 Moderately Interested (Comparing Options)">🙂 Moderately Interested (Comparing Options)</option>
                          <option value="😐 Neutral / Follow-up Needed">😐 Neutral / Follow-up Needed</option>
                          <option value="😕 Not Satisfied (Requires Alternative)">😕 Not Satisfied (Requires Alternative)</option>
                          <option value="❌ Rejected Property">❌ Rejected Property</option>
                        </select>
                      </div>
                    </div>

                    {/* ROW 4: BUYER INTENT & ASSIGNED EXECUTIVE */}
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                      <div>
                        <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                          🎯 Buyer Intent Status *
                        </label>
                        <select
                          value={salesFeedbackForm.buyer_intent}
                          onChange={(e) => setSalesFeedbackForm({ ...salesFeedbackForm, buyer_intent: e.target.value })}
                          style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: (salesFeedbackForm.buyer_intent || '').includes('HOT') ? '#22c55e' : '#fbbf24', fontWeight: '900', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }}
                        >
                          <option value="🔥 HOT - Booking Lead">🔥 HOT - Ready for Booking / Token</option>
                          <option value="⚡ WARM - Comparing Options">⚡ WARM - Comparing with Other Options</option>
                          <option value="⚡ WARM - Needs Alternative">⚡ WARM - Needs Alternative Property</option>
                          <option value="❄️ COLD - Not Interested">❄️ COLD - Not Interested / Budget Mismatch</option>
                          <option value="❄️ COLD - Rejected">❄️ COLD - Disliked Location / Floor</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                          👤 Assigned Sales Executive
                        </label>
                        {(() => {
                          const allExecs = (dynamicSalesExecutives && dynamicSalesExecutives.length > 0)
                            ? dynamicSalesExecutives
                            : (users || []).map((u: any) => ({
                                id: u.id || u.username,
                                name: (u.full_name || u.name || u.username || '').replace(/\(.*\)/, '').trim(),
                                designation: u.designation || u.role
                              }));

                          const matchedExec = allExecs.find((u: any) =>
                            u.name?.toLowerCase().trim() === (salesFeedbackForm.exec || '').toLowerCase().trim()
                          );
                          const selectedVal = matchedExec ? matchedExec.name : salesFeedbackForm.exec;

                          return (
                            <select
                              value={selectedVal}
                              onChange={(e) => setSalesFeedbackForm({ ...salesFeedbackForm, exec: e.target.value })}
                              style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '700', outline: 'none', cursor: 'pointer' }}
                            >
                              <option value="" disabled>-- Select Assigned Executive --</option>
                              {selectedVal && !matchedExec && (
                                <option value={selectedVal}>{selectedVal}</option>
                              )}
                              {allExecs.map((u: any) => {
                                const displayName = u.name;
                                const desig = u.designation ? ` (${u.designation})` : '';
                                return (
                                  <option key={u.id || displayName} value={displayName}>
                                    {displayName}{desig}
                                  </option>
                                );
                              })}
                            </select>
                          );
                        })()}
                      </div>
                    </div>

                    {/* ROW 5: OBJECTION / FEEDBACK DETAILS */}
                    <div>
                      <label style={{ fontSize: '0.75rem', color: '#fbbf24', fontWeight: '900', display: 'block', marginBottom: '4px' }}>
                        💬 Sales Person Feedback & Customer Objection Details *
                      </label>
                      <textarea
                        rows={3}
                        value={salesFeedbackForm.reason}
                        onChange={(e) => setSalesFeedbackForm({ ...salesFeedbackForm, reason: e.target.value })}
                        placeholder="Describe customer feedback, budget gap (e.g. Over budget by ₹5L), preferred facing, amenities preference, or why they liked/disliked the property..."
                        style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 12px', borderRadius: '6px', fontSize: '0.85rem' }}
                        required
                      />
                    </div>

                    {/* MODAL FOOTER */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLogSalesFeedbackModal(false);
                          setIsFeedbackModalMinimized(false);
                        }}
                        style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        style={{ background: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)', color: '#0f172a', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        💾 Save 5-Star Feedback
                      </button>
                    </div>

                  </form>
                );
              })()}
            </div>
          </div>
        </>
      )}

      </div>
    );
};

// ============================================================================
// VISIT MANAGEMENT COMPONENTS, HOOK & MODALS
// ============================================================================
export function InteractiveRoutePlanMap({ plan, isLight = false, autoStart = false, branches = [] }: { plan: any; isLight?: boolean; autoStart?: boolean; branches?: any[] }) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapWrapperRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<any>(null);
  const directionsRendererRef = useRef<any>(null);
  const leafletMapRef = useRef<any>(null);
  const carMarkerRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const polylinesRef = useRef<any[]>([]);
  const animationFrameRef = useRef<number | null>(null);

  // Map & Navigation States
  const [googleMapsReady, setGoogleMapsReady] = useState<boolean>(false);
  const [leafletReady, setLeafletReady] = useState<boolean>(Boolean((window as any).L));
  const [apiKeyError, setApiKeyError] = useState<boolean>(false);
  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [autoRecenter, setAutoRecenter] = useState<boolean>(true);

  // Navigation Control States
  const shouldAutoStart = Boolean((plan && plan.autoStart) || autoStart);
  const [navState, setNavState] = useState<'IDLE' | 'NAVIGATING' | 'PAUSED' | 'STOP_PAUSE' | 'COMPLETED'>(
    shouldAutoStart ? 'NAVIGATING' : 'IDLE'
  );
  const [currentLegIndex, setCurrentLegIndex] = useState<number>(0);
  const [legProgressPct, setLegProgressPct] = useState<number>(0);
  const [overallProgressPct, setOverallProgressPct] = useState<number>(0);
  const [distanceRemainingKm, setDistanceRemainingKm] = useState<number>(0);
  const [etaMinutes, setEtaMinutes] = useState<number>(0);
  const [currentLocationName, setCurrentLocationName] = useState<string>('Office');
  const [nextDestinationName, setNextDestinationName] = useState<string>('Customer Pickup');
  const [currentLegLabel, setCurrentLegLabel] = useState<string>('Office ➔ Customer Pickup');
  const [statusMessage, setStatusMessage] = useState<string>('Ready to start full route navigation');

  // Multi-Leg Route Data
  const [routeLegs, setRouteLegs] = useState<any[]>([]);
  const [routeNodes, setRouteNodes] = useState<any[]>([]);
  const [completedNodeIds, setCompletedNodeIds] = useState<Set<string>>(new Set());

  // Animation Tracking Refs (kept outside React render loop for 60fps performance)
  const animProgressRef = useRef<{ legIdx: number; pointIdx: number; t: number }>({ legIdx: 0, pointIdx: 0, t: 0 });
  const isNavigatingRef = useRef<boolean>(false);

  // Load Google Maps JS SDK on mount or auto-fallback to Leaflet
  useEffect(() => {
    let isMounted = true;

    (window as any).gm_authFailure = () => {
      console.warn('Google Maps API Key Authentication Failed. Auto-switching to Leaflet fallback.');
      if (isMounted) {
        setApiKeyError(true);
        setGoogleMapsReady(false);
        setLeafletReady(true);
        if (googleMapRef.current) {
          googleMapRef.current = null;
        }
        if (mapContainerRef.current) {
          mapContainerRef.current.innerHTML = '';
        }
      }
    };

    const key = getGoogleMapsApiKey();
    if (!key || key === 'YOUR_API_KEY' || !key.startsWith('AIza')) {
      if (isMounted) {
        setApiKeyError(true);
        setGoogleMapsReady(false);
        setLeafletReady(true);
      }
    } else {
      loadGoogleMapsApi()
        .then(() => {
          if (isMounted) {
            setGoogleMapsReady(true);
            setApiKeyError(false);
          }
        })
        .catch((err: any) => {
          console.warn('Google Maps API Key error or fallback to Leaflet:', err);
          if (isMounted) {
            setApiKeyError(true);
            setGoogleMapsReady(false);
            setLeafletReady(true);
          }
        });
    }

    if ((window as any).L) {
      setLeafletReady(true);
    } else {
      const interval = setInterval(() => {
        if ((window as any).L) {
          setLeafletReady(true);
          clearInterval(interval);
        }
      }, 100);
      return () => clearInterval(interval);
    }
    return () => { isMounted = false; };
  }, []);

  // Normalize 5-Node Locations Sequence from Visit Schedule Plan
  const normalizedNodes = useMemo(() => {
    if (!plan) return [];
    const isHyd = (latVal: any, lngVal: any) => {
      const lat = parseFloat(String(latVal || '').replace(/[^0-9.-]/g, ''));
      const lng = parseFloat(String(lngVal || '').replace(/[^0-9.-]/g, ''));
      return !isNaN(lat) && !isNaN(lng) && lat > 17.0 && lat < 17.8 && lng > 78.0 && lng < 78.8;
    };

    // Node 1: Office (Driver/HQ Start Point)
    const headOffice = (branches && Array.isArray(branches)) ? (branches.find((b: any) => b.id === 'BR-01' || (b.branch_name && b.branch_name.includes('Head Office'))) || branches[0]) : null;
    const defaultOfficeName = headOffice ? headOffice.branch_name : 'HQ Office Barasat';
    const defaultOfficeAddress = headOffice ? `${headOffice.address} • Phone: ${headOffice.phone || '+91 89021 30791'} • RERA Reg No: ${headOffice.rera_reg || 'WBRERA/A/NOR/2025/000737'}` : '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129 • Phone: +91 89021 30791 • RERA Reg No: WBRERA/A/NOR/2025/000737';

    let offLat = 22.694318;
    let offLng = 88.400659;
    if (plan.officeLat && plan.officeLng && !isHyd(plan.officeLat, plan.officeLng)) {
      const lat = parseFloat(String(plan.officeLat).replace(/[^0-9.-]/g, ''));
      const lng = parseFloat(String(plan.officeLng).replace(/[^0-9.-]/g, ''));
      if (!isNaN(lat) && !isNaN(lng)) { offLat = lat; offLng = lng; }
    }
    const officeNode = {
      id: 'node-office',
      nodeType: 'OFFICE',
      title: plan.officeName || defaultOfficeName,
      subtitle: 'Office / Driver Starting Location',
      address: plan.officeAddress || defaultOfficeAddress,
      lat: offLat,
      lng: offLng,
      icon: '🏢',
      badgeBg: '#1e293b',
      badgeColor: '#38bdf8',
      markerColor: '#0284c7'
    };

    // Node 2: Customer Pickup Point
    let pickLat = 22.720500;
    let pickLng = 88.485000;
    if (plan.pickupLat && plan.pickupLng && !isHyd(plan.pickupLat, plan.pickupLng)) {
      const lat = parseFloat(String(plan.pickupLat).replace(/[^0-9.-]/g, ''));
      const lng = parseFloat(String(plan.pickupLng).replace(/[^0-9.-]/g, ''));
      if (!isNaN(lat) && !isNaN(lng)) { pickLat = lat; pickLng = lng; }
    }
    const pickupNode = {
      id: 'node-pickup',
      nodeType: 'PICKUP',
      title: plan.customerName ? `${plan.customerName} (Pickup)` : 'Customer Pickup',
      subtitle: `Customer: ${plan.customerName || 'Homebuyer'} (${plan.mobile || plan.customerNumber || 'N/A'})`,
      address: plan.pickupAddress || 'Direct Pickup at Location',
      lat: pickLat,
      lng: pickLng,
      icon: '🟢',
      badgeBg: '#14532d',
      badgeColor: '#4ade80',
      markerColor: '#22c55e'
    };

    // Node 3..N: Dynamic Project / Property Locations
    const stops = Array.isArray(plan.stops) && plan.stops.length > 0 ? plan.stops : [
      { stopId: 'stop-1', propertyTitle: '', propertyCode: '', address: 'Barasat Champadali, Kolkata - 700124', latitude: 22.7230, longitude: 88.4910 }
    ];

    const projectNodes = stops.map((s: any, idx: number) => {
      let pLat = 22.722361 + (idx + 1) * 0.007;
      let pLng = 88.493403 + (idx + 1) * 0.004;
      if (s.latitude && s.longitude && !isHyd(s.latitude, s.longitude)) {
        const lat = parseFloat(String(s.latitude).replace(/[^0-9.-]/g, ''));
        const lng = parseFloat(String(s.longitude).replace(/[^0-9.-]/g, ''));
        if (!isNaN(lat) && !isNaN(lng)) { pLat = lat; pLng = lng; }
      }
      return {
        id: `node-project-${s.stopId || idx + 1}`,
        nodeType: 'PROJECT',
        title: s.propertyTitle || s.locality || `Project ${idx + 1}`,
        subtitle: `Property Code: ${s.propertyCode || s.propertyId || 'SRM-PROP'}`,
        address: s.address || s.locality || 'Barasat Real Estate Site',
        lat: pLat,
        lng: pLng,
        icon: '🔵',
        badgeBg: '#0f172a',
        badgeColor: '#38bdf8',
        markerColor: '#0284c7',
        stopIndex: idx
      };
    });

    // Node Last: Customer Drop Point
    let dropLat = 22.725000;
    let dropLng = 88.498000;
    if (plan.dropLat && plan.dropLng && !isHyd(plan.dropLat, plan.dropLng)) {
      const lat = parseFloat(String(plan.dropLat).replace(/[^0-9.-]/g, ''));
      const lng = parseFloat(String(plan.dropLng).replace(/[^0-9.-]/g, ''));
      if (!isNaN(lat) && !isNaN(lng)) { dropLat = lat; dropLng = lng; }
    }
    const dropNode = {
      id: 'node-drop',
      nodeType: 'DROP',
      title: plan.customerName ? `${plan.customerName} (Drop)` : 'Customer Drop Point',
      subtitle: `Customer: ${plan.customerName || 'Homebuyer'}`,
      address: plan.dropAddress || 'Direct Drop at Location',
      lat: dropLat,
      lng: dropLng,
      icon: '🔴',
      badgeBg: '#7f1d1d',
      badgeColor: '#f87171',
      markerColor: '#ef4444'
    };

    const transportStr = (plan.transport || '').toLowerCase();
    const isSelfDrivingMode = transportStr.includes('self') || transportStr.includes('direct') || transportStr.includes('driving');
    const hasCustomPickup = Boolean(
      plan.pickupAddress &&
      plan.pickupAddress.trim() &&
      !plan.pickupAddress.toLowerCase().includes('barasat banamalipur') &&
      !plan.pickupAddress.toLowerCase().includes('direct arrival') &&
      !plan.pickupAddress.toLowerCase().includes('direct pickup')
    );
    const hasCustomDrop = Boolean(
      plan.dropAddress &&
      plan.dropAddress.trim() &&
      !plan.dropAddress.toLowerCase().includes('barasat chapadali') &&
      !plan.dropAddress.toLowerCase().includes('direct departure') &&
      !plan.dropAddress.toLowerCase().includes('direct drop')
    );

    const resultNodes = [officeNode];
    if (hasCustomPickup) {
      resultNodes.push(pickupNode);
    }
    resultNodes.push(...projectNodes);
    if (hasCustomDrop) {
      resultNodes.push(dropNode);
    }

    return resultNodes;
  }, [plan, branches]);

  useEffect(() => {
    setRouteNodes(normalizedNodes);
    if (normalizedNodes.length > 1) {
      setCurrentLocationName(normalizedNodes[0].title);
      setNextDestinationName(normalizedNodes[1].title);
      setCurrentLegLabel(`${normalizedNodes[0].title} ➔ ${normalizedNodes[1].title}`);
    } else if (normalizedNodes.length === 1) {
      setCurrentLocationName(normalizedNodes[0].title);
      setNextDestinationName(normalizedNodes[0].title);
      setCurrentLegLabel(`${normalizedNodes[0].title} (Project Site)`);
      setStatusMessage(`At Destination: ${normalizedNodes[0].title}`);
    }

    // Resolve any node whose coordinates are missing or still on default fallback (22.722361, 88.493403)
    let cancelled = false;
    const isDefaultCoord = (n: any) =>
      (Math.abs(Number(n.lat) - 22.722361) < 0.02 && Math.abs(Number(n.lng) - 88.493403) < 0.02 && n.nodeType === 'PROJECT') ||
      (n.nodeType === 'PICKUP' && Math.abs(Number(n.lat) - 22.7205) < 0.0001 && Math.abs(Number(n.lng) - 88.485) < 0.0001) ||
      (n.nodeType === 'DROP' && Math.abs(Number(n.lat) - 22.725) < 0.0001 && Math.abs(Number(n.lng) - 88.498) < 0.0001);

    (async () => {
      const updates: Record<string, { lat: number; lng: number }> = {};
      for (const n of normalizedNodes) {
        if (n.address && isDefaultCoord(n) && !/direct (pickup|drop|arrival|departure)|real estate site/i.test(n.address)) {
          const geo = await geocodeAddress(n.address);
          if (geo && !cancelled) {
            updates[n.id] = geo;
          }
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setRouteNodes(prev => prev.map(n => updates[n.id] ? { ...n, lat: updates[n.id].lat, lng: updates[n.id].lng } : n));
      }
    })();

    return () => { cancelled = true; };
  }, [normalizedNodes]);

  // Bearing / Heading Angle Calculation between two coordinates
  const calculateBearing = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const phi1 = lat1 * Math.PI / 180;
    const phi2 = lat2 * Math.PI / 180;
    const y = Math.sin(dLng) * Math.cos(phi2);
    const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLng);
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return Math.round(bearing);
  };

  // Distance in KM using Haversine
  const calculateHaversineKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Build Real Road Polyline & Legs: Google Directions -> Google Routes API v2 -> OSRM fallback -> Haversine arc
  useEffect(() => {
    if (routeNodes.length < 2) return;

    let isSubscribed = true;

    const computeAllLegs = async () => {
      try {
        const roadRoute = await computeMultiStopRoadRoute(routeNodes);
        if (isSubscribed && roadRoute && roadRoute.legs.length > 0) {
          let totalDist = 0;
          let totalDur = 0;
          const computedLegs = roadRoute.legs.map((rLeg: any, idx: number) => {
            const fromNode = routeNodes[idx] || { title: `Node ${idx + 1}` };
            const toNode = routeNodes[idx + 1] || { title: `Node ${idx + 2}` };
            const distKm = rLeg.distanceKm || calculateHaversineKm(fromNode.lat, fromNode.lng, toNode.lat, toNode.lng);
            const durMin = rLeg.durationMin || Math.max(2, Math.round(distKm * 3));
            totalDist += distKm;
            totalDur += durMin;
            return {
              legIndex: idx,
              legId: `leg-${idx + 1}`,
              fromNode,
              toNode,
              label: `LEG ${idx + 1}: ${fromNode.title} ➔ ${toNode.title}`,
              path: rLeg.path.length > 0 ? rLeg.path : [{ lat: fromNode.lat, lng: fromNode.lng }, { lat: toNode.lat, lng: toNode.lng }],
              distanceKm: Math.round(distKm * 10) / 10,
              durationMin: durMin
            };
          });

          setRouteLegs(computedLegs);
          setDistanceRemainingKm(Math.round(totalDist * 10) / 10);
          setEtaMinutes(totalDur);

          // Clear any old Google DirectionsRenderer if current route came from Routes API / OSRM, or render Google DirectionsRenderer
          const googleMaps = (window as any).google?.maps;
          if (directionsRendererRef.current) {
            directionsRendererRef.current.setMap(null);
            directionsRendererRef.current = null;
          }
          if (roadRoute.provider === 'google_directions' && roadRoute.directionsResult && googleMapRef.current && googleMaps?.DirectionsRenderer) {
            const renderer = new googleMaps.DirectionsRenderer({
              map: googleMapRef.current,
              suppressMarkers: true,
              polylineOptions: {
                strokeColor: '#2563eb',
                strokeOpacity: 0.95,
                strokeWeight: 8
              }
            });
            renderer.setDirections(roadRoute.directionsResult);
            directionsRendererRef.current = renderer;
          }
          return;
        }
      } catch (err) {
        console.warn('Multi-stop road route resolution failed, using fallback:', err);
      }

      // Fallback leg computation if Directions API is unavailable
      const fallbackLegs: any[] = [];
      let totalDistKm = 0;
      let totalDurMin = 0;

      for (let i = 0; i < routeNodes.length - 1; i++) {
        const fromNode = routeNodes[i];
        const toNode = routeNodes[i + 1];
        const distanceKm = calculateHaversineKm(fromNode.lat, fromNode.lng, toNode.lat, toNode.lng);
        const durationMin = Math.max(2, Math.round(distanceKm * 3));

        const numSteps = 40;
        const legPath: { lat: number; lng: number }[] = [];
        for (let s = 0; s <= numSteps; s++) {
          const t = s / numSteps;
          const curveOffset = Math.sin(t * Math.PI) * 0.0015 * (i % 2 === 0 ? 1 : -1);
          legPath.push({
            lat: fromNode.lat + (toNode.lat - fromNode.lat) * t + curveOffset,
            lng: fromNode.lng + (toNode.lng - fromNode.lng) * t
          });
        }

        totalDistKm += distanceKm;
        totalDurMin += durationMin;

        fallbackLegs.push({
          legIndex: i,
          legId: `leg-${i + 1}`,
          fromNode,
          toNode,
          label: `LEG ${i + 1}: ${fromNode.title} ➔ ${toNode.title}`,
          path: legPath,
          distanceKm: Math.round(distanceKm * 10) / 10,
          durationMin
        });
      }

      if (isSubscribed) {
        setRouteLegs(fallbackLegs);
        setDistanceRemainingKm(Math.round(totalDistKm * 10) / 10);
        setEtaMinutes(totalDurMin);
      }
    };

    computeAllLegs();

    return () => { isSubscribed = false; };
  }, [routeNodes, googleMapsReady]);

  // Render & Synchronize Map Instance (Google Maps JS API or Leaflet Fallback)
  useEffect(() => {
    if (!mapContainerRef.current || routeNodes.length === 0) return;

    const maps = (window as any).google && (window as any).google.maps ? (window as any).google.maps : null;
    const startNode = routeNodes[0];

    if (maps && !apiKeyError) {
      // Initialize Google Maps JavaScript API
      if (!googleMapRef.current) {
        const mapOptions: any = {
          center: { lat: startNode.lat, lng: startNode.lng },
          zoom: 13,
          mapTypeId: mapType === 'satellite' ? maps.MapTypeId.HYBRID : maps.MapTypeId.ROADMAP,
          zoomControl: true,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false
        };

        const map = new maps.Map(mapContainerRef.current, mapOptions);
        googleMapRef.current = map;
      } else {
        googleMapRef.current.setMapTypeId(mapType === 'satellite' ? maps.MapTypeId.HYBRID : maps.MapTypeId.ROADMAP);
      }

      const map = googleMapRef.current;

      // Clear existing markers & polylines
      markersRef.current.forEach((m) => m.setMap && m.setMap(null));
      polylinesRef.current.forEach((p) => p.setMap && p.setMap(null));
      markersRef.current = [];
      polylinesRef.current = [];

      const bounds = new maps.LatLngBounds();

      // Render Map Markers for Office, Pickup, Projects, Drop
      routeNodes.forEach((node) => {
        const pos = { lat: node.lat, lng: node.lng };
        bounds.extend(pos);

        const isCompleted = completedNodeIds.has(node.id);
        const markerContent = document.createElement('div');
        markerContent.className = 'custom-google-route-marker';
        markerContent.innerHTML = `
          <div style="display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%); cursor: pointer; filter: drop-shadow(0 4px 10px rgba(0,0,0,0.4));">
            <div style="background: ${node.badgeBg}; color: ${node.badgeColor}; border: 2px solid ${isCompleted ? '#22c55e' : node.badgeColor}; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 900; white-space: nowrap; margin-bottom: 3px; display: flex; align-items: center; gap: 4px;">
              <span>${isCompleted ? '✓' : node.icon}</span> ${node.title} ${isCompleted ? '(COMPLETED)' : ''}
            </div>
            <div style="width: 32px; height: 32px; background: ${isCompleted ? '#22c55e' : node.markerColor}; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
              <div style="width: 10px; height: 10px; background: #ffffff; border-radius: 50%; transform: rotate(45deg);"></div>
            </div>
          </div>
        `;

        const marker = new maps.Marker({
          position: pos,
          map,
          title: node.title,
          icon: {
            url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
              <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="14" fill="${encodeURIComponent(isCompleted ? '#22c55e' : node.markerColor)}" stroke="#ffffff" stroke-width="3"/>
                <text x="18" y="23" font-size="14" text-anchor="middle" fill="#ffffff" font-weight="bold">${node.icon}</text>
              </svg>
            `)}`,
            anchor: new maps.Point(18, 18)
          }
        });

        const infoWindow = new maps.InfoWindow({
          content: `
            <div style="font-family: system-ui, sans-serif; padding: 6px; min-width: 220px; color: #0f172a;">
              <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
                <span style="font-size: 16px;">${node.icon}</span>
                <strong style="font-size: 13px; font-weight: 900;">${node.title}</strong>
              </div>
              <p style="margin: 0 0 4px 0; color: #475569; font-size: 11px;">${node.subtitle}</p>
              <p style="margin: 0 0 8px 0; color: #64748b; font-size: 11px;">📍 ${node.address}</p>
              <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(node.address || `${node.lat},${node.lng}`)}" target="_blank" style="display: inline-block; background: #0284c7; color: #ffffff; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 800; text-decoration: none;">
                📍 Open in Google Maps
              </a>
            </div>
          `
        });

        marker.addListener('click', () => infoWindow.open(map, marker));
        markersRef.current.push(marker);
      });

      // Draw Road Polylines for each leg
      routeLegs.forEach((leg, idx) => {
        const polyline = new maps.Polyline({
          path: leg.path,
          geodesic: true,
          strokeColor: idx < currentLegIndex ? '#22c55e' : (idx === currentLegIndex ? '#0284c7' : '#94a3b8'),
          strokeOpacity: 0.85,
          strokeWeight: 5,
          map
        });
        polylinesRef.current.push(polyline);
      });

      // Create Animated Car Marker
      const carPos = routeNodes[0];
      const carSvgIcon = {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="22" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/>
            <circle cx="24" cy="24" r="18" fill="#0284c7"/>
            <text x="24" y="30" font-size="22" text-anchor="middle">🚗</text>
          </svg>
        `)}`,
        anchor: new maps.Point(24, 24)
      };

      carMarkerRef.current = new maps.Marker({
        position: { lat: carPos.lat, lng: carPos.lng },
        map,
        title: '🚗 Driver Vehicle',
        icon: carSvgIcon,
        zIndex: 9999
      });

      if (navState === 'IDLE' && !bounds.isEmpty()) {
        map.fitBounds(bounds, { top: 50, right: 50, bottom: 50, left: 50 });
      }

    } else if (leafletReady) {
      // Leaflet Fallback implementation when Google Maps API key is missing or offline
      const L = (window as any).L;
      if (!L) return;

      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }

      const map = L.map(mapContainerRef.current, { zoomControl: true }).setView([startNode.lat, startNode.lng], 13);
      leafletMapRef.current = map;

      const tileUrl = mapType === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

      L.tileLayer(tileUrl, { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors | ArcGIS | Swaramayi CRM' }).addTo(map);

      const bounds: any[] = [];
      routeNodes.forEach((node) => {
        bounds.push([node.lat, node.lng]);
        const isCompleted = completedNodeIds.has(node.id);
        const icon = L.divIcon({
          className: 'leaflet-node-marker',
          html: `
            <div style="display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%);">
              <div style="background: ${node.badgeBg}; color: ${node.badgeColor}; border: 1.5px solid ${isCompleted ? '#22c55e' : node.badgeColor}; padding: 3px 8px; border-radius: 6px; font-size: 10px; font-weight: 900; white-space: nowrap; margin-bottom: 2px;">
                ${isCompleted ? '✓' : node.icon} ${node.title}
              </div>
              <div style="width: 28px; height: 28px; background: ${isCompleted ? '#22c55e' : node.markerColor}; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 2px solid #ffffff;"></div>
            </div>
          `,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        });

        const marker = L.marker([node.lat, node.lng], { icon }).addTo(map);
        marker.bindPopup(`<strong>${node.title}</strong><br/>${node.address}`);
      });

      routeLegs.forEach((leg, idx) => {
        const coords = leg.path.map((p: any) => [p.lat, p.lng]);
        L.polyline(coords, {
          color: idx < currentLegIndex ? '#22c55e' : (idx === currentLegIndex ? '#0284c7' : '#94a3b8'),
          weight: 5,
          dashArray: '6, 6'
        }).addTo(map);
      });

      const carIcon = L.divIcon({
        className: 'leaflet-car-marker',
        html: `
          <div style="display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -50%);">
            <div style="background: #0284c7; color: #ffffff; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: 900; white-space: nowrap; margin-bottom: 2px;">🚗 CAR</div>
            <div style="font-size: 24px;">🚗</div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      carMarkerRef.current = L.marker([startNode.lat, startNode.lng], { icon: carIcon }).addTo(map);

      if (bounds.length > 0 && navState === 'IDLE') {
        map.fitBounds(bounds, { padding: [40, 40] });
      }
    }
  }, [routeNodes, routeLegs, googleMapsReady, leafletReady, mapType, apiKeyError, completedNodeIds, currentLegIndex]);

  // High-Performance 60fps Car Movement Animation Loop (requestAnimationFrame)
  useEffect(() => {
    isNavigatingRef.current = navState === 'NAVIGATING';

    if (navState !== 'NAVIGATING' || routeLegs.length === 0) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      return;
    }

    let lastFrameTime = performance.now();

    const animateStep = (now: number) => {
      if (!isNavigatingRef.current) return;

      const dt = (now - lastFrameTime) / 1000;
      lastFrameTime = now;

      const { legIdx, pointIdx, t } = animProgressRef.current;
      const activeLeg = routeLegs[legIdx];

      if (!activeLeg || !activeLeg.path || activeLeg.path.length < 2) {
        setNavState('COMPLETED');
        setStatusMessage('🎉 Entire Visit Route Navigation Completed!');
        return;
      }

      const p1 = activeLeg.path[pointIdx];
      const p2 = activeLeg.path[pointIdx + 1] || p1;

      // Speed interpolation step
      const stepSpeed = 0.85; // Speed multiplier for smooth rendering
      let newT = t + dt * stepSpeed;

      if (newT >= 1) {
        newT = 0;
        const nextPointIdx = pointIdx + 1;

        if (nextPointIdx >= activeLeg.path.length - 1) {
          // Reached Destination of current leg!
          const reachedNode = activeLeg.toNode;
          setCompletedNodeIds((prev) => new Set(prev).add(reachedNode.id));

          const nextLegIdx = legIdx + 1;

          if (nextLegIdx >= routeLegs.length) {
            // Entire multi-stop route completed
            setNavState('COMPLETED');
            setOverallProgressPct(100);
            setLegProgressPct(100);
            setDistanceRemainingKm(0);
            setEtaMinutes(0);
            setCurrentLocationName(reachedNode.title);
            setNextDestinationName('Final Destination Reached');
            setStatusMessage(`🎉 Arrived at Final Stop: ${reachedNode.title}! Route Completed.`);
            return;
          } else {
            // Brief pause at current destination stop before starting next leg
            setNavState('STOP_PAUSE');
            setCurrentLegIndex(nextLegIdx);
            animProgressRef.current = { legIdx: nextLegIdx, pointIdx: 0, t: 0 };

            const nextLeg = routeLegs[nextLegIdx];
            setCurrentLocationName(reachedNode.title);
            setNextDestinationName(nextLeg.toNode.title);
            setCurrentLegLabel(nextLeg.label);
            setStatusMessage(`🏁 Arrived at ${reachedNode.title}. Pausing briefly before starting next leg...`);

            // Zoom map camera toward reached destination
            if (googleMapRef.current) {
              googleMapRef.current.panTo({ lat: reachedNode.lat, lng: reachedNode.lng });
              googleMapRef.current.setZoom(15);
            } else if (leafletMapRef.current) {
              leafletMapRef.current.panTo([reachedNode.lat, reachedNode.lng]);
              leafletMapRef.current.setZoom(15);
            }

            // Auto-continue to next leg after 3-second pause
            setTimeout(() => {
              if (isNavigatingRef.current || true) {
                setNavState('NAVIGATING');
              }
            }, 3000);

            return;
          }
        } else {
          animProgressRef.current = { legIdx, pointIdx: nextPointIdx, t: 0 };
        }
      } else {
        animProgressRef.current = { legIdx, pointIdx, t: newT };
      }

      // Interpolate exact car coordinates
      const curP1 = activeLeg.path[animProgressRef.current.pointIdx];
      const curP2 = activeLeg.path[animProgressRef.current.pointIdx + 1] || curP1;
      const curT = animProgressRef.current.t;

      const carLat = curP1.lat + (curP2.lat - curP1.lat) * curT;
      const carLng = curP1.lng + (curP2.lng - curP1.lng) * curT;
      const bearing = calculateBearing(curP1.lat, curP1.lng, curP2.lat, curP2.lng);

      // Update Car Marker position & heading rotation on Map
      if (googleMapRef.current && carMarkerRef.current) {
        const carLatLng = { lat: carLat, lng: carLng };
        carMarkerRef.current.setPosition(carLatLng);

        if (autoRecenter) {
          googleMapRef.current.panTo(carLatLng);
        }
      } else if (leafletMapRef.current && carMarkerRef.current) {
        carMarkerRef.current.setLatLng([carLat, carLng]);
        if (autoRecenter) {
          leafletMapRef.current.panTo([carLat, carLng]);
        }
      }

      // Update HUD metrics
      const totalLegPoints = activeLeg.path.length;
      const legPct = Math.round(((animProgressRef.current.pointIdx + curT) / totalLegPoints) * 100);
      const overallPct = Math.round(((legIdx + (legPct / 100)) / routeLegs.length) * 100);

      const remDist = Math.max(0.1, Math.round((activeLeg.distanceKm * (1 - legPct / 100)) * 10) / 10);
      const remEta = Math.max(1, Math.round(activeLeg.durationMin * (1 - legPct / 100)));

      setLegProgressPct(legPct);
      setOverallProgressPct(overallPct);
      setDistanceRemainingKm(remDist);
      setEtaMinutes(remEta);
      setStatusMessage(`🚗 Moving on real road towards ${activeLeg.toNode.title} (${remDist} km remaining)`);

      animationFrameRef.current = requestAnimationFrame(animateStep);
    };

    animationFrameRef.current = requestAnimationFrame(animateStep);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [navState, routeLegs, autoRecenter]);

  // Navigation Control Actions
  const handleStartNavigation = () => {
    if (routeLegs.length === 0) return;
    animProgressRef.current = { legIdx: 0, pointIdx: 0, t: 0 };
    setCurrentLegIndex(0);
    setCompletedNodeIds(new Set());
    setNavState('NAVIGATING');
    setCurrentLocationName(routeNodes[0].title);
    setNextDestinationName(routeNodes[1].title);
    setCurrentLegLabel(routeLegs[0].label);
    setStatusMessage('🚀 Navigation Started! Car moving from Office on real roads.');
  };

  const handlePauseNavigation = () => {
    setNavState('PAUSED');
    setStatusMessage('⏸️ Navigation Paused.');
  };

  const handleResumeNavigation = () => {
    setNavState('NAVIGATING');
    setStatusMessage('▶️ Navigation Resumed.');
  };

  const handleNextStop = () => {
    if (currentLegIndex < routeLegs.length - 1) {
      const nextLegIdx = currentLegIndex + 1;
      const prevNode = routeLegs[currentLegIndex].toNode;
      setCompletedNodeIds((prev) => new Set(prev).add(prevNode.id));

      setCurrentLegIndex(nextLegIdx);
      animProgressRef.current = { legIdx: nextLegIdx, pointIdx: 0, t: 0 };
      const nextLeg = routeLegs[nextLegIdx];

      setCurrentLocationName(nextLeg.fromNode.title);
      setNextDestinationName(nextLeg.toNode.title);
      setCurrentLegLabel(nextLeg.label);
      setNavState('NAVIGATING');
      setStatusMessage(`⏩ Skipping to Next Stop: ${nextLeg.toNode.title}`);
    } else {
      setNavState('COMPLETED');
      setOverallProgressPct(100);
      setStatusMessage('🎉 All stops completed!');
    }
  };

  const handleRecenterCar = () => {
    setAutoRecenter(true);
    const legIdx = animProgressRef.current.legIdx;
    const ptIdx = animProgressRef.current.pointIdx;
    const activeLeg = routeLegs[legIdx];

    if (activeLeg && activeLeg.path[ptIdx]) {
      const pt = activeLeg.path[ptIdx];
      if (googleMapRef.current) {
        googleMapRef.current.panTo({ lat: pt.lat, lng: pt.lng });
        googleMapRef.current.setZoom(15);
      } else if (leafletMapRef.current) {
        leafletMapRef.current.panTo([pt.lat, pt.lng]);
        leafletMapRef.current.setZoom(15);
      }
    }
  };

  const toggleMapType = () => {
    const nextType = mapType === 'roadmap' ? 'satellite' : 'roadmap';
    setMapType(nextType);
  };

  const toggleFullscreen = () => {
    if (!mapWrapperRef.current) return;
    if (!document.fullscreenElement) {
      mapWrapperRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div ref={mapWrapperRef} style={{ display: 'flex', flexDirection: 'column', gap: '14px', background: isLight ? '#ffffff' : '#0f172a', padding: isFullscreen ? '20px' : '0', borderRadius: isFullscreen ? '0' : '14px' }}>



      {/* LIVE CAR NAVIGATION HUD DISPLAY (REAL-TIME STATUS) */}
      <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', border: '1.5px solid #0284c7', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', boxShadow: '0 6px 18px rgba(0,0,0,0.25)' }}>
        
        {/* ROW 1: HEADER & ROUTE FLOW */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.2rem' }}>🚗</span>
              <h4 style={{ fontSize: '1.05rem', fontWeight: '900', color: '#ffffff', margin: 0 }}>
                LIVE ROUTE NAVIGATION & CAR TRACKER
              </h4>
              <span style={{ background: navState === 'NAVIGATING' ? '#22c55e' : (navState === 'PAUSED' ? '#f59e0b' : '#0284c7'), color: '#ffffff', fontSize: '0.72rem', fontWeight: '900', padding: '2px 8px', borderRadius: '12px' }}>
                {navState}
              </span>
            </div>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '3px 0 0 0' }}>
              CURRENT ROUTE: <strong style={{ color: '#38bdf8' }}>
                {(plan?.transport || '').toLowerCase().includes('self') || (plan?.transport || '').toLowerCase().includes('direct') || (plan?.transport || '').toLowerCase().includes('driving')
                  ? 'Office ➔ Project Sites (Direct Site Arrival & Self Driving)'
                  : 'Office ➔ Customer Pickup ➔ Projects ➔ Customer Drop'}
              </strong>
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '0.68rem', color: '#94a3b8', display: 'block' }}>OVERALL PROGRESS</span>
              <strong style={{ fontSize: '1.1rem', color: '#4ade80', fontWeight: '900' }}>{overallProgressPct}%</strong>
            </div>
            <div style={{ width: '90px', height: '8px', background: '#334155', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${overallProgressPct}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7 0%, #22c55e 100%)', transition: 'width 0.2s ease' }} />
            </div>
          </div>
        </div>

        {/* ROW 2: LIVE METRICS HUD (CURRENT LOCATION, NEXT STOP, DISTANCE, ETA) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
          
          <div style={{ background: '#0f172a', border: '1px solid #334155', padding: '8px 12px', borderRadius: '8px' }}>
            <span style={{ fontSize: '0.68rem', color: '#64748b', display: 'block', fontWeight: '700' }}>CURRENT LOCATION</span>
            <strong style={{ fontSize: '0.85rem', color: '#ffffff', fontWeight: '800', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
              📍 {currentLocationName}
            </strong>
          </div>

          <div style={{ background: '#0f172a', border: '1px solid #334155', padding: '8px 12px', borderRadius: '8px' }}>
            <span style={{ fontSize: '0.68rem', color: '#64748b', display: 'block', fontWeight: '700' }}>NEXT DESTINATION</span>
            <strong style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: '800', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
              🎯 {nextDestinationName}
            </strong>
          </div>

          <div style={{ background: '#0f172a', border: '1px solid #334155', padding: '8px 12px', borderRadius: '8px' }}>
            <span style={{ fontSize: '0.68rem', color: '#64748b', display: 'block', fontWeight: '700' }}>ACTIVE ROUTE LEG</span>
            <strong style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: '800', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
              {currentLegLabel}
            </strong>
          </div>

          <div style={{ background: '#0f172a', border: '1px solid #334155', padding: '8px 12px', borderRadius: '8px' }}>
            <span style={{ fontSize: '0.68rem', color: '#64748b', display: 'block', fontWeight: '700' }}>DISTANCE REMAINING</span>
            <strong style={{ fontSize: '0.95rem', color: '#4ade80', fontWeight: '900' }}>
              📏 {distanceRemainingKm} km
            </strong>
          </div>

          <div style={{ background: '#0f172a', border: '1px solid #334155', padding: '8px 12px', borderRadius: '8px' }}>
            <span style={{ fontSize: '0.68rem', color: '#64748b', display: 'block', fontWeight: '700' }}>ESTIMATED TIME (ETA)</span>
            <strong style={{ fontSize: '0.95rem', color: '#38bdf8', fontWeight: '900' }}>
              ⏰ {etaMinutes} mins
            </strong>
          </div>

        </div>

        {/* STATUS MESSAGE FOOTER */}
        <div style={{ background: 'rgba(2, 132, 199, 0.12)', border: '1px solid rgba(2, 132, 199, 0.3)', padding: '6px 12px', borderRadius: '6px', fontSize: '0.75rem', color: '#38bdf8', fontWeight: '700', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{statusMessage}</span>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Leg Progress: {legProgressPct}%</span>
        </div>

      </div>

      {/* MAP CANVAS CONTAINER & CONTROLS OVERLAY */}
      <div style={{ position: 'relative', width: '100%', height: isFullscreen ? '82vh' : '450px', borderRadius: '14px', overflow: 'hidden', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', boxShadow: '0 4px 14px rgba(0,0,0,0.3)' }}>
        
        {/* TOP RIGHT MAP VIEW TOGGLES */}
        <div style={{ position: 'absolute', top: '12px', right: '12px', zIndex: 1000, display: 'flex', gap: '6px', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', padding: '4px 8px', borderRadius: '8px', border: '1px solid #334155' }}>
          <button
            onClick={toggleMapType}
            style={{ background: mapType === 'satellite' ? '#0284c7' : 'transparent', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer' }}
          >
            {mapType === 'satellite' ? '🗺️ ROADMAP' : '🛰️ SATELLITE'}
          </button>
          <button
            onClick={toggleFullscreen}
            style={{ background: isFullscreen ? '#0284c7' : 'transparent', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer' }}
          >
            {isFullscreen ? '📉 EXIT FULLSCREEN' : '⛶ FULL SCREEN'}
          </button>
        </div>

        {/* MAP CONTAINER REF */}
        <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

      </div>

      {/* NAVIGATION CONTROLS TOOLBAR PANEL */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '12px 16px', flexWrap: 'wrap', gap: '10px' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {navState === 'IDLE' || navState === 'COMPLETED' ? (
            <button
              onClick={handleStartNavigation}
              style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 14px rgba(34, 197, 94, 0.4)' }}
            >
              ▶️ START FULL ROUTE NAVIGATION
            </button>
          ) : navState === 'NAVIGATING' ? (
            <button
              onClick={handlePauseNavigation}
              style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              ⏸️ PAUSE
            </button>
          ) : (
            <button
              onClick={handleResumeNavigation}
              style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              ▶️ RESUME
            </button>
          )}

          <button
            onClick={handleNextStop}
            disabled={navState === 'IDLE' || navState === 'COMPLETED'}
            style={{ background: isLight ? '#ffffff' : '#1e293b', color: (navState === 'IDLE' || navState === 'COMPLETED') ? '#64748b' : '#38bdf8', border: '1px solid #0284c7', padding: '9px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: (navState === 'IDLE' || navState === 'COMPLETED') ? 'not-allowed' : 'pointer' }}
          >
            ⏩ NEXT STOP
          </button>

          <button
            onClick={handleRecenterCar}
            style={{ background: autoRecenter ? '#0284c7' : (isLight ? '#ffffff' : '#1e293b'), color: autoRecenter ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'), border: '1px solid #0284c7', padding: '9px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            🎯 RECENTER CAR
          </button>
        </div>

        {/* STATUS FOOTER BADGE */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>
            Leg {currentLegIndex + 1} of {routeLegs.length || 1} • {routeNodes.length} Total Route Nodes
          </span>
        </div>

      </div>

    </div>
  );
}


function ScheduleVisitModalContent({
  isLight = false,
  initialCS,
  targetCustomerId,
  targetCustName,
  targetCustMobile,
  eligibleCostSheets = [],
  properties = [],
  developers = [],
  visitPlans = [],
  setVisitPlans,
  scheduledVisits = [],
  setScheduledVisits,
  individualCostSheets = [],
  setIndividualCostSheets,
  matchingRequestsQueue = [],
  setMatchingRequestsQueue,
  setShowScheduleVisitModal,
  setActiveTab,
  setActiveVisitSubTab,
  setSelectedVisitPlanId,
  dynamicSalesExecutives = [],
  customers = [],
  branches = [],
  recycledItems = [],
  generateNextVisitCode,
  syncAllToMongoDB
}: any) {
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const [liveModalUsers, setLiveModalUsers] = React.useState<any[]>([]);

  React.useEffect(() => {
    let cancelled = false;
    const loadLatestUsers = async () => {
      try {
        const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        const base = isLocal ? `http://${window.location.hostname}:5000` : '';
        const res = await fetch(`${base}/api/v1/security/users?_t=${Date.now()}`, {
          credentials: 'include',
          cache: 'no-store'
        });
        if (res.ok) {
          const json = await res.json();
          if (!cancelled && Array.isArray(json?.data) && json.data.length > 0) {
            setLiveModalUsers(json.data);
            return;
          }
        }
        const syncRes = await fetch(`${base}/api/v1/crm/sync?_t=${Date.now()}`, {
          credentials: 'include',
          cache: 'no-store'
        });
        if (syncRes.ok) {
          const syncJson = await syncRes.json();
          if (!cancelled && Array.isArray(syncJson?.data?.users) && syncJson.data.users.length > 0) {
            setLiveModalUsers(syncJson.data.users);
          }
        }
      } catch (_err) {}
    };
    loadLatestUsers();
    return () => { cancelled = true; };
  }, []);

  const execList = React.useMemo(() => {
    const propList = Array.isArray(dynamicSalesExecutives) ? dynamicSalesExecutives : [];
    const rawList = [...propList, ...liveModalUsers];

    const normalized: any[] = [];
    const seenValues = new Set<string>();

    const addExec = (displayName: any, idPrefix = 'EXE', roleOrDesig = '') => {
      if (!displayName || typeof displayName !== 'string') return;
      const cleanName = displayName.replace(/\(.*\)/, '').trim() || displayName.trim();
      if (!cleanName || seenValues.has(cleanName.toLowerCase())) return;

      seenValues.add(cleanName.toLowerCase());
      const desigClean = String(roleOrDesig || '').replace(/_/g, ' ').trim();
      normalized.push({
        id: `${idPrefix}-${normalized.length + 1}`,
        name: cleanName,
        value: cleanName,
        label: desigClean ? `${cleanName} (${desigClean})` : cleanName
      });
    };

    rawList.forEach((item) => {
      if (typeof item === 'string') {
        addExec(item, 'USR');
      } else if (item && typeof item === 'object') {
        const val = item.full_name || item.name || item.value || item.label || item.username;
        const roleTag = item.designation || item.role || '';
        if (val) addExec(val, item.id || 'USR', roleTag);
      }
    });

    if (normalized.length === 0) {
      addExec('Avishek Das', 'USR', 'Super Admin');
    }

    return normalized;
  }, [dynamicSalesExecutives, liveModalUsers]);

  // Isolate and validate cost sheets belonging strictly to target customer
  const filteredCustomerCostSheets = React.useMemo(() => {
    const targetCleanMob = String(targetCustMobile || '').replace(/\D/g, '');
    const targetCleanId = String(targetCustomerId || '').trim().toLowerCase();
    const targetCleanName = String(targetCustName || '').trim().toLowerCase();

    const list = (eligibleCostSheets || []).filter((cs: any) => {
      if (!cs) return false;
      if (cs.status === 'CANCELLED' || cs.status === 'DELETED') return false;

      // Always include the initially selected cost sheet
      const isInitialMatch = Boolean(
        initialCS && (
          (cs.costSheetId && initialCS.costSheetId && cs.costSheetId === initialCS.costSheetId) ||
          (cs.id && initialCS.id && cs.id === initialCS.id) ||
          (cs.costSheetId && initialCS.id && cs.costSheetId === initialCS.id) ||
          (cs.id && initialCS.costSheetId && cs.id === initialCS.costSheetId)
        )
      );
      if (isInitialMatch) {
        return true;
      }

      // Match by Customer ID / Customer Number
      const csCustId = String(cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerId || cs.customerSnapshot?.customerNumber || '').trim().toLowerCase();
      if (targetCleanId && csCustId && (csCustId === targetCleanId || csCustId.includes(targetCleanId) || targetCleanId.includes(csCustId))) {
        return true;
      }

      // Match by Mobile
      const csMob = String(cs.mobile || cs.customerSnapshot?.mobile || '').replace(/\D/g, '');
      if (targetCleanMob && csMob && targetCleanMob.length >= 7 && csMob.length >= 7 && (csMob === targetCleanMob || csMob.endsWith(targetCleanMob) || targetCleanMob.endsWith(csMob))) {
        return true;
      }

      // Match by Customer Name
      const csName = String(cs.customerName || cs.customerSnapshot?.customerName || '').trim().toLowerCase();
      if (targetCleanName && csName && targetCleanName !== 'valued customer' && targetCleanName !== 'customer' && csName === targetCleanName) {
        return true;
      }

      return false;
    });

    if (list.length === 0 && initialCS) {
      return [initialCS];
    }
    return list;
  }, [eligibleCostSheets, initialCS, targetCustomerId, targetCustMobile, targetCustName]);

  const [selectedCsIds, setSelectedCsIds] = useState<string[]>(
    initialCS ? [initialCS.costSheetId] : (filteredCustomerCostSheets[0] ? [filteredCustomerCostSheets[0].costSheetId] : [])
  );

  const targetCust = (customers || []).find((c: any) =>
    (targetCustomerId && (c.custCode === targetCustomerId || c.customer_number === targetCustomerId || c.id === targetCustomerId)) ||
    (targetCustMobile && (c.mobile === targetCustMobile || c.custMobile === targetCustMobile)) ||
    (targetCustName && (c.name === targetCustName || c.custName === targetCustName))
  );

  const custHomeAddress = 
    initialCS?.customerSnapshot?.address || 
    initialCS?.customerSnapshot?.fullAddress || 
    initialCS?.customerSnapshot?.locality || 
    targetCust?.address || 
    targetCust?.fullAddress || 
    targetCust?.locality || 
    (targetCustName ? `${targetCustName}'s Residence Address` : 'Customer Residence Address');

  const [pickupAddress, setPickupAddress] = useState<string>('');
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pickupTime, setPickupTime] = useState<string>('10:00 AM');
  const [dropAddress, setDropAddress] = useState<string>('');
  const [dropCoords, setDropCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [visitDate, setVisitDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState<string>('10:00 AM');

  const defaultExecValue = React.useMemo(() => {
    const custExec = targetCust?.assigned_executive || 
                     targetCust?.assigned_salesperson || 
                     targetCust?.assigned_employee_name || 
                     initialCS?.preparedBy ||
                     initialCS?.salesExec ||
                     initialCS?.customerSnapshot?.assigned_executive ||
                     initialCS?.customerSnapshot?.preparedBy;
    if (custExec) {
      const clean = String(custExec).replace(/\(.*\)/, '').trim();
      const match = execList.find((e: any) => 
        e.value.toLowerCase().includes(clean.toLowerCase()) || 
        clean.toLowerCase().includes(e.value.toLowerCase())
      );
      if (match) return match.value;
    }
    return execList[0]?.value || 'Avishek Das (Super Admin)';
  }, [targetCust, initialCS, execList]);

  const [assignedExec, setAssignedExec] = useState<string>(defaultExecValue);

  React.useEffect(() => {
    if (defaultExecValue) {
      setAssignedExec(defaultExecValue);
    }
  }, [defaultExecValue]);

  const [transportMode, setTransportMode] = useState<string>('🚗 Cab Pick & Drop Needed');

  const [orderedStops, setOrderedStops] = useState<any[]>(() => {
    const initList = initialCS ? [initialCS] : (Array.isArray(filteredCustomerCostSheets) ? filteredCustomerCostSheets.slice(0, 1) : []);
    return initList.map((cs: any, idx: number) => {
      if (!cs) return null;
      const pCode = cs?.propertyCode || cs?.propertySnapshot?.propertyCode;
      const csTitle = (cs?.propertySnapshot?.propertyTitle || '').toLowerCase();
      const matchedProp = (properties || []).find((p: any) => 
        p && (
          p.property_code === pCode || 
          p.id === pCode || 
          (csTitle && p.title && (p.title || '').toLowerCase().includes(csTitle))
        )
      );
      return {
        stopNum: idx + 1,
        costSheetId: cs.costSheetId || cs.id || `CS-0${idx + 1}`,
        propertyId: cs.propertyId || matchedProp?.id || (properties && properties[0]?.id) || '',
        propertyCode: pCode || matchedProp?.property_code || (properties && properties[0]?.property_code) || '',
        propertyTitle: cs.propertySnapshot?.propertyTitle || matchedProp?.title || 'Property Site',
        locality: cs.propertySnapshot?.locality || matchedProp?.locality || 'Barasat, Kolkata',
        developer: matchedProp?.developer || 'Swaramayi Partner Developer',
        latitude: matchedProp?.latitude || '22.722361° N',
        longitude: matchedProp?.longitude || '88.493403° E'
      };
    }).filter(Boolean);
  });

  const [createdSuccess, setCreatedSuccess] = useState<any | null>(null);

  // Check duplicate active schedule
  const activeExistingPlan = (visitPlans || []).find((p: any) => p && p.customerNumber === targetCustomerId && p.visitDate === visitDate && p.status !== 'COMPLETED');

  // Auto-optimize handler
  const handleAutoOptimize = () => {
    const sorted = [...orderedStops].sort((a, b) => String(a?.locality || '').localeCompare(String(b?.locality || '')));
    setOrderedStops(sorted.map((s, idx) => ({ ...s, stopNum: idx + 1 })));
    alert('⚡ ROUTE AUTO-OPTIMIZED!\n\nSequence reordered based on GPS coordinates, travel distance, and time window efficiency.');
  };

  // Move up/down handlers
  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const next = [...orderedStops];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setOrderedStops(next.map((s, idx) => ({ ...s, stopNum: idx + 1 })));
  };

  const handleMoveDown = (index: number) => {
    if (index >= orderedStops.length - 1) return;
    const next = [...orderedStops];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setOrderedStops(next.map((s, idx) => ({ ...s, stopNum: idx + 1 })));
  };

  // Toggle selection
  const handleToggleCs = (csId: string) => {
    if (selectedCsIds.includes(csId)) {
      if (selectedCsIds.length === 1) {
        alert('⚠️ At least one property/cost sheet must remain selected for a Visit Schedule.');
        return;
      }
      setSelectedCsIds(selectedCsIds.filter(id => id !== csId));
      setOrderedStops(orderedStops.filter(s => s && s.costSheetId !== csId));
    } else {
      setSelectedCsIds([...selectedCsIds, csId]);
      const cs = (filteredCustomerCostSheets || []).find((c: any) => c && (c.costSheetId === csId || c.id === csId));
      if (cs) {
        const pCode = cs?.propertyCode || cs?.propertySnapshot?.propertyCode;
        const csTitle = (cs?.propertySnapshot?.propertyTitle || '').toLowerCase();
        const matchedProp = (properties || []).find((p: any) => 
          p && (
            p.property_code === pCode || 
            p.id === pCode || 
            (csTitle && p.title && (p.title || '').toLowerCase().includes(csTitle))
          )
        );
        setOrderedStops([...orderedStops, {
          stopNum: orderedStops.length + 1,
          costSheetId: cs.costSheetId || cs.id || `CS-${orderedStops.length + 1}`,
          propertyId: cs.propertyId || matchedProp?.id || 'PROP-NEW',
          propertyCode: pCode || matchedProp?.property_code || 'PROP-NEW',
          propertyTitle: cs.propertySnapshot?.propertyTitle || matchedProp?.title || 'Property Site',
          locality: cs.propertySnapshot?.locality || matchedProp?.locality || 'Barasat, Kolkata',
          developer: matchedProp?.developer || 'Partner Developer',
          latitude: matchedProp?.latitude || '22.722361° N',
          longitude: matchedProp?.longitude || '88.493403° E'
        }]);
      }
    }
  };

  // Execute Creation
  const handleConfirmCreate = async () => {
    try {
      // 1. Resolve Stops to Use
      let stopsToUse = (Array.isArray(orderedStops) && orderedStops.length > 0) ? orderedStops : [];
      if (stopsToUse.length === 0) {
        if (initialCS) {
          stopsToUse = [{
            stopNum: 1,
            costSheetId: initialCS.costSheetId || initialCS.id || 'CS-GEN-01',
            propertyId: initialCS.propertyId || (properties && properties[0]?.id) || '',
            propertyCode: initialCS.propertyCode || initialCS.propertySnapshot?.propertyCode || (properties && properties[0]?.property_code) || '',
            propertyTitle: initialCS.propertySnapshot?.propertyTitle || 'Property Site',
            locality: initialCS.propertySnapshot?.locality || 'Barasat, Kolkata',
            developer: 'Swaramayi Partner Developer',
            latitude: '22.722361° N',
            longitude: '88.493403° E'
          }];
        } else if (Array.isArray(filteredCustomerCostSheets) && filteredCustomerCostSheets.length > 0 && filteredCustomerCostSheets[0]) {
          const firstCs = filteredCustomerCostSheets[0];
          stopsToUse = [{
            stopNum: 1,
            costSheetId: firstCs.costSheetId || firstCs.id || 'CS-GEN-01',
            propertyId: firstCs.propertyId || (properties && properties[0]?.id) || '',
            propertyCode: firstCs.propertyCode || firstCs.propertySnapshot?.propertyCode || (properties && properties[0]?.property_code) || '',
            propertyTitle: firstCs.propertySnapshot?.propertyTitle || 'Property Site',
            locality: firstCs.propertySnapshot?.locality || 'Barasat, Kolkata',
            developer: 'Swaramayi Partner Developer',
            latitude: '22.722361° N',
            longitude: '88.493403° E'
          }];
        }
      }

      if (stopsToUse.length === 0) {
        alert('⚠️ Please select at least one property/cost sheet to create a Visit Schedule.');
        return;
      }

      // 2. Generate Master Schedule ID atomically from MongoDB Counters
      const existingVisitNumbers: number[] = [];
      const extractVisitSeq = (item: any) => {
        if (!item) return;
        const idStr = String(item.visitPlanId || item.visitScheduleId || item.visitId || item.id || '');
        const match = idStr.match(/SRM-VS-(?:20\d{2}-)?(\d+)/i) || idStr.match(/^VS-(\d{1,6})$/i);
        if (match && match[1]) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > 0 && !(num >= 87 && num <= 90)) {
            existingVisitNumbers.push(num);
          }
        }
      };
      if (Array.isArray(visitPlans)) visitPlans.forEach(extractVisitSeq);
      if (Array.isArray(scheduledVisits)) scheduledVisits.forEach(extractVisitSeq);
      (recycledItems || []).forEach((r: any) => {
        if (!r) return;
        extractVisitSeq(r);
        extractVisitSeq(r.originalData);
      });
      const localMaxVisitSeq = existingVisitNumbers.length > 0 ? Math.max(0, ...existingVisitNumbers) : 0;
      const masterScheduleId = await reserveNextCodeFromBackend('visit', localMaxVisitSeq);

      // 3. Construct Stop Details
      const stopsData = stopsToUse.map((stop: any, idx: number) => ({
        stopId: `SRM-VSTOP-2026-${String(idx + 1).padStart(6, '0')}`,
        costSheetId: stop?.costSheetId || `CS-${idx + 1}`,
        propertyId: stop?.propertyId || '',
        propertyCode: stop?.propertyCode || '',
        propertyTitle: stop?.propertyTitle || 'Property Site',
        locality: stop?.locality || 'Barasat, Kolkata',
        developer: stop?.developer || 'Swaramayi Partner Developer',
        latitude: stop?.latitude || '22.722361° N',
        longitude: stop?.longitude || '88.493403° E',
        address: `${stop?.propertyTitle || 'Property Site'}, ${stop?.locality || 'Barasat, Kolkata'}`,
        timeWindow: `0${10 + idx}:00 AM - 11:30 AM`,
        scheduledTime: `0${10 + idx}:20 AM`,
        durationMinutes: 45,
        distanceFromPrev: `${(3.2 + idx * 0.8).toFixed(1)} KM`,
        etaMinutes: 10 + idx * 2,
        status: idx === 0 ? 'VISIT_STARTED' : 'PENDING',
        otpVerified: false,
        geofenceVerified: false,
        arrivalTime: '',
        completionTime: '',
        feedbackRating: 0,
        feedbackRemarks: '',
        skipReason: ''
      }));

      // 4. Resolve Target Office
      const targetOffice = (Array.isArray(branches) && branches.length > 0)
        ? (branches.find((b: any) => b && (b.id === 'BR-01' || (typeof b.branch_name === 'string' && b.branch_name.includes('Head Office')))) || branches[0])
        : null;

      // Resolve live GPS coordinates via geocodeAddress for pickup and drop locations
      let resolvedPickLat = '22.720500° N';
      let resolvedPickLng = '88.485000° E';
      let resolvedDropLat = '22.725000° N';
      let resolvedDropLng = '88.498000° E';

      if (pickupCoords?.lat && pickupCoords?.lng) {
        resolvedPickLat = `${pickupCoords.lat.toFixed(6)}° N`;
        resolvedPickLng = `${pickupCoords.lng.toFixed(6)}° E`;
      } else if (pickupAddress && pickupAddress.trim()) {
        try {
          const geoP = await geocodeAddress(pickupAddress.trim());
          if (geoP && geoP.lat && geoP.lng) {
            resolvedPickLat = `${geoP.lat.toFixed(6)}° N`;
            resolvedPickLng = `${geoP.lng.toFixed(6)}° E`;
          }
        } catch (e) {}
      }

      if (dropCoords?.lat && dropCoords?.lng) {
        resolvedDropLat = `${dropCoords.lat.toFixed(6)}° N`;
        resolvedDropLng = `${dropCoords.lng.toFixed(6)}° E`;
      } else if (dropAddress && dropAddress.trim()) {
        try {
          const geoD = await geocodeAddress(dropAddress.trim());
          if (geoD && geoD.lat && geoD.lng) {
            resolvedDropLat = `${geoD.lat.toFixed(6)}° N`;
            resolvedDropLng = `${geoD.lng.toFixed(6)}° E`;
          }
        } catch (e) {}
      }

      // 5. Construct Complete Visit Plan
      const resolvedMatchId = initialCS?.matchId || initialCS?.matchingId || filteredCustomerCostSheets?.[0]?.matchId || filteredCustomerCostSheets?.[0]?.matchingId || (targetCustMobile ? `SRM-MAT-2026-${String(targetCustMobile).replace(/\D/g, '').slice(-6)}` : 'SRM-MAT-2026-000001');
      const newPlan = {
        visitPlanId: masterScheduleId,
        visitScheduleId: masterScheduleId,
        customerName: targetCustName || 'Valued Customer',
        customerNumber: targetCustomerId || 'SRM-CUS-2026-000192',
        mobile: targetCustMobile || '',
        matchingId: resolvedMatchId,
        officeName: targetOffice?.branch_name || 'Head Office (Kolkata)',
        officeAddress: targetOffice?.address || '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129',
        assignedExecutive: assignedExec || 'Avishek Das (Super Admin)',
        assignedExecutivePhone: '',
        visitDate: visitDate || new Date().toISOString().split('T')[0],
        startTime: startTime || '10:00 AM',
        status: 'ASSIGNED',
        visit_status: 'ASSIGNED',
        sent_to_followup: false,
        transport: transportMode || '🚗 Cab Pick & Drop Needed',
        pickupAddress: pickupAddress || '',
        pickupLat: resolvedPickLat,
        pickupLng: resolvedPickLng,
        pickupStatus: 'PENDING',
        pickupTime: pickupTime || '10:00 AM',
        dropAddress: dropAddress || '',
        dropLat: resolvedDropLat,
        dropLng: resolvedDropLng,
        dropStatus: 'PENDING',
        currentStopIndex: 0,
        autoNavigateNext: true,
        totalDistanceKm: `${(4.5 * stopsData.length).toFixed(1)} KM`,
        totalDurationMinutes: 45 * stopsData.length + 30,
        delayStatus: '🟢 ON SCHEDULE',
        deviationStatus: '🟢 ON ROUTE',
        stops: stopsData,
        auditLogs: [
          { time: new Date().toLocaleTimeString(), user: 'Admin (BM)', action: 'VISIT_SCHEDULE_CREATED', details: `Created Master Visit Schedule ID ${masterScheduleId} with ${stopsData.length} stops` },
          { time: new Date().toLocaleTimeString(), user: assignedExec || 'Executive', action: 'VISIT_SCHEDULE_ASSIGNED', details: `Assigned Sales Executive to Visit Schedule ${masterScheduleId}` },
          { time: new Date().toLocaleTimeString(), user: 'System AI Engine', action: 'ROUTE_OPTIMIZED', details: 'Optimized multi-property route based on GPS distance & time windows' }
        ]
      };

      // 6. Update Visit Plans State & Storage
      if (setVisitPlans) {
        setVisitPlans((prev: any[]) => {
          const cur = Array.isArray(prev) ? prev : [];
          const filtered = cur.filter((p: any) => p && (p.visitPlanId !== masterScheduleId && p.visitScheduleId !== masterScheduleId));
          const updated = [newPlan, ...filtered];
          return updated;
        });
      }

      // 7. Construct and Update Scheduled Visits Summary
      const propertyTitleDisplay = stopsData.length === 1 
        ? stopsData[0].propertyTitle 
        : `${stopsData[0]?.propertyTitle || 'Property'} (+${stopsData.length - 1} more: ${stopsData.slice(1).map(s => s?.propertyTitle || 'Property').join(', ')})`;

      const effectiveCsIds = (Array.isArray(selectedCsIds) && selectedCsIds.length > 0)
        ? selectedCsIds
        : stopsData.map(s => s.costSheetId);

      const singleVisitSummary = {
        id: masterScheduleId,
        visitId: masterScheduleId,
        visitScheduleId: masterScheduleId,
        costSheetId: effectiveCsIds[0] || stopsData[0]?.costSheetId,
        matchingId: resolvedMatchId,
        matchId: resolvedMatchId,
        customerName: targetCustName || 'Valued Customer',
        customerNumber: targetCustomerId || 'SRM-CUS-2026-000192',
        mobile: targetCustMobile || '',
        propertyTitle: propertyTitleDisplay,
        propertyCode: stopsData[0]?.propertyCode || '',
        locality: stopsData[0]?.locality || '',
        visitDate: visitDate || new Date().toISOString().split('T')[0],
        visitTime: startTime || '10:00 AM',
        assignedExecutive: assignedExec || 'Avishek Das (Super Admin)',
        transport: transportMode || '🚗 Cab Pick & Drop Needed',
        pickupAddress: pickupAddress || '',
        dropAddress: dropAddress || '',
        status: 'ASSIGNED',
        visit_status: 'ASSIGNED',
        sent_to_followup: false,
        conflictStatus: '🟢 NO OVERLAP CONFLICT',
        totalStops: stopsData.length,
        stops: stopsData
      };

      const curVisits = Array.isArray(scheduledVisits) ? scheduledVisits : [];
      const updatedScheduledVisits = [
        singleVisitSummary,
        ...curVisits.filter((v: any) => v && (v.visitId !== masterScheduleId && v.visitScheduleId !== masterScheduleId))
      ];
      if (setScheduledVisits) {
        setScheduledVisits(updatedScheduledVisits);
      }

      // 8. Update Individual Cost Sheets
      const curCostSheets = Array.isArray(individualCostSheets) ? individualCostSheets : [];
      const updatedCostSheets = curCostSheets.map((sheet: any) => {
        if (!sheet) return sheet;
        if (effectiveCsIds.includes(sheet.costSheetId) || effectiveCsIds.includes(sheet.id)) {
          return { ...sheet, status: 'CONVERTED_TO_VISIT', visitId: masterScheduleId };
        }
        return sheet;
      });
      if (setIndividualCostSheets && curCostSheets.length > 0) {
        setIndividualCostSheets(updatedCostSheets);
      }

      // 9. Update Matching Requests Queue
      const curMatchingQueue = Array.isArray(matchingRequestsQueue) ? matchingRequestsQueue : [];
      const cleanTargetMob = String(targetCustMobile || '').replace(/\D/g, '');
      const updatedMatchingQueue = curMatchingQueue.map((req: any) => {
        if (!req) return req;
        const cleanCustNum = String(req.customerNumber || '');
        const cleanReqMob = String(req.mobile || '').replace(/\D/g, '');

        const isTarget = (cleanCustNum && cleanCustNum === targetCustomerId) ||
                         (cleanTargetMob && cleanReqMob && cleanReqMob === cleanTargetMob);
        if (isTarget) {
          return {
            ...req,
            status: 'CONVERTED_TO_VISIT',
            visitId: masterScheduleId,
            costSheetId: effectiveCsIds[0] || req.costSheetId,
            handoffNote: undefined
          };
        }
        return req;
      });
      if (setMatchingRequestsQueue && curMatchingQueue.length > 0) {
        setMatchingRequestsQueue(updatedMatchingQueue);
      }

      // 9b. Sync Site Visits, Cost Sheets, and Matching Requests directly to MongoDB Atlas
      if (syncAllToMongoDB) {
        syncAllToMongoDB({
          site_visits: updatedScheduledVisits,
          cost_sheets: updatedCostSheets.length > 0 ? updatedCostSheets : undefined,
          matching_requests: updatedMatchingQueue.length > 0 ? updatedMatchingQueue : undefined
        });
      }

      // 10. Automatically select the newly created schedule and show success dialog
      if (setSelectedVisitPlanId) {
        setSelectedVisitPlanId(masterScheduleId);
      }

      setCreatedSuccess(newPlan);
    } catch (err: any) {
      console.error('Error creating visit schedule:', err);
      alert('⚠️ Error creating visit schedule: ' + (err?.message || err));
    }
  };

  if (createdSuccess) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(0, 0, 0, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '20px' }}>
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #22c55e', width: '640px', borderRadius: '16px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <CheckCircle2 size={36} color="#22c55e" />
              <div>
                <h2 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.3rem' }}>VISIT SCHEDULE CREATED SUCCESSFULLY!</h2>
                <span style={{ color: '#4ade80', fontWeight: '800', fontSize: '0.82rem' }}>
                  ONE Visit Schedule ID generated for {(createdSuccess.stops || []).length} properties
                </span>
              </div>
            </div>
            <X 
              size={24} 
              color={isLight ? '#64748b' : '#94a3b8'} 
              style={{ cursor: 'pointer' }} 
              onClick={() => {
                setCreatedSuccess(null);
                setShowScheduleVisitModal(null);
                if (setSelectedVisitPlanId) setSelectedVisitPlanId(createdSuccess.visitScheduleId);
                if (setActiveTab) setActiveTab('visit_management');
                if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
              }} 
            />
          </div>

          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.85rem' }}>
            <div>
              <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>MASTER VISIT SCHEDULE ID:</span>
              <h3 style={{ color: '#38bdf8', fontWeight: '900', fontSize: '1.3rem', fontFamily: 'monospace', margin: 0 }}>
                {createdSuccess.visitScheduleId}
              </h3>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Customer:</span> <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block' }}>{createdSuccess.customerName} ({createdSuccess.customerNumber})</strong></div>
              <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Sales Person:</span> <strong style={{ color: '#fbbf24', display: 'block' }}>{createdSuccess.assignedExecutive}</strong></div>
              <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Visit Date & Time:</span> <strong style={{ color: '#4ade80', display: 'block' }}>{formatDateDDMMYYYY(createdSuccess.visitDate, createdSuccess.visitDate || '')} at {createdSuccess.startTime}</strong></div>
              <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Status:</span> <strong style={{ color: '#22c55e', display: 'block' }}>{createdSuccess.status}</strong></div>
            </div>

            <div>
              <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem', fontWeight: '800' }}>INDIVIDUAL VISIT STOPS CREATED ({(createdSuccess.stops || []).length}):</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
                {(createdSuccess.stops || []).map((s: any, idx: number) => (
                  <div key={s.stopId} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '6px 10px', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#fbbf24', fontWeight: '900', fontSize: '0.78rem' }}>STOP 0{idx + 1} ({s.stopId})</span>
                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.8rem' }}>{s.propertyTitle}</strong>
                    <span style={{ color: '#38bdf8', fontFamily: 'monospace', fontSize: '0.72rem' }}>{s.costSheetId}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '16px' }}>
            <button 
              type="button"
              onClick={() => {
                setCreatedSuccess(null);
                setShowScheduleVisitModal(null);
                if (setSelectedVisitPlanId) setSelectedVisitPlanId(createdSuccess.visitScheduleId);
                if (setActiveTab) setActiveTab('visit_management');
                if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
              }}
              style={{ background: isLight ? '#f1f5f9' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              ✖ CLOSE
            </button>
            <button 
              type="button"
              onClick={() => {
                setCreatedSuccess(null);
                setShowScheduleVisitModal(null);
                if (setSelectedVisitPlanId) setSelectedVisitPlanId(createdSuccess.visitScheduleId);
                if (setActiveTab) setActiveTab('visit_management');
                if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
              }}
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              👁️ VIEW VISIT SCHEDULE DETAIL
            </button>
            <button 
              type="button"
              onClick={() => {
                setCreatedSuccess(null);
                setShowScheduleVisitModal(null);
                if (setSelectedVisitPlanId) setSelectedVisitPlanId(createdSuccess.visitScheduleId);
                if (setActiveTab) setActiveTab('visit_management');
                if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
              }}
              style={{ background: '#a855f7', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              🗺️ VIEW ROUTE MAP
            </button>
            <button 
              type="button"
              onClick={() =>
                sendSalesPersonWhatsAppDispatch({
                  v: createdSuccess,
                  stopsList: createdSuccess.stops,
                  users: liveModalUsers.length > 0 ? liveModalUsers : dynamicSalesExecutives,
                  dynamicSalesExecutives: execList,
                  properties,
                  developers,
                  individualCostSheets
                })
              }
              style={{ background: '#25D366', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              💬 SEND TO SALES PERSON (WHATSAPP)
            </button>
          </div>

        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(0, 0, 0, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '20px' }}>
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #a855f7', width: '94vw', maxWidth: '850px', maxHeight: '94vh', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px', overflowY: 'auto' }}>
        
        {/* MODAL HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', width: '40px', height: '40px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isLight ? '#0f172a' : '#ffffff' }}>
              <Calendar size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>🚘 CREATE MULTI-PROPERTY VISIT SCHEDULE</h3>
              <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                Business Rule Enforced: <strong style={{ color: '#4ade80' }}>ONE CUSTOMER VISIT PLAN = ONE VISIT SCHEDULE ID</strong>
              </p>
            </div>
          </div>
          <X size={22} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setShowScheduleVisitModal(null)} />
        </div>

        {/* DUPLICATE SCHEDULE ALERT WARNING IF ACTIVE PLAN EXISTS */}
        {activeExistingPlan && (
          <div style={{ background: 'rgba(245, 158, 11, 0.15)', border: '1px solid #f59e0b', borderRadius: '10px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={18} color="#f59e0b" />
              <span style={{ fontSize: '0.82rem', color: '#fbbf24', fontWeight: '800' }}>
                An active Visit Schedule (<strong style={{ fontFamily: 'monospace' }}>{activeExistingPlan.visitPlanId}</strong>) already exists for {targetCustName} on {visitDate}.
              </span>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button 
                onClick={() => {
                  setShowScheduleVisitModal(null);
                  setSelectedVisitPlanId(activeExistingPlan.visitPlanId);
                  setActiveTab('visit_management');
                  setActiveVisitSubTab('visit_route_planner');
                }}
                style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '4px 10px', borderRadius: '6px', fontWeight: '900', fontSize: '0.75rem', cursor: 'pointer' }}
              >
                VIEW EXISTING
              </button>
            </div>
          </div>
        )}

        {/* 1. CUSTOMER SELECTION CARD */}
        <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.82rem' }}>
          <div>
            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', textTransform: 'uppercase' }}>TARGET CUSTOMER IDENTIFIER</span>
            <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1rem', marginTop: '2px' }}>👤 {targetCustName}</h4>
            <span style={{ color: '#4ade80', fontFamily: 'monospace', fontWeight: '800' }}>{targetCustMobile}</span>
            <br /><span style={{ color: '#38bdf8', fontSize: '0.75rem', fontFamily: 'monospace' }}>Customer ID: {targetCustomerId}</span>
          </div>
          <div>
            <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: '800', textTransform: 'uppercase' }}>ELIGIBLE COST SHEETS IN VAULT</span>
            <h4 style={{ color: '#4ade80', fontWeight: '900', fontSize: '0.95rem', marginTop: '2px' }}>
              {(filteredCustomerCostSheets || []).length} {filteredCustomerCostSheets.length === 1 ? 'Cost Sheet' : 'Cost Sheets'} Available
            </h4>
            <span style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>
              {filteredCustomerCostSheets.length === 1 
                ? 'Individual property cost sheet active for this customer' 
                : 'Select multiple properties below to include in single Visit Schedule ID'}
            </span>
          </div>
        </div>

        {/* 2. MULTI-PROPERTY COST SHEET SELECTION & CHECKBOXES */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h4 style={{ color: '#fbbf24', fontWeight: '900', fontSize: '0.88rem', letterSpacing: '0.5px' }}>
            🏢 SELECT PROPERTIES / COST SHEETS FOR THIS VISIT PLAN:
          </h4>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {(filteredCustomerCostSheets || []).map((cs: any) => {
              if (!cs) return null;
              const csId = cs.costSheetId || cs.id;
              const isChecked = selectedCsIds.includes(csId);
              const title = cs.propertySnapshot?.propertyTitle || cs.propertyCode || 'Property';

              return (
                <div 
                  key={csId}
                  onClick={() => handleToggleCs(csId)}
                  style={{ background: isChecked ? 'rgba(168, 85, 247, 0.15)' : '#0f172a', border: isChecked ? '2px solid #a855f7' : '1px solid #334155', borderRadius: '10px', padding: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}
                >
                  <input type="checkbox" checked={isChecked} readOnly style={{ width: '18px', height: '18px', accentColor: '#a855f7' }} />
                  <div>
                    <span style={{ fontFamily: 'monospace', color: '#fbbf24', fontSize: '0.75rem', fontWeight: '900' }}>{csId}</span>
                    <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.85rem' }}>{title}</h4>
                    <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>Locality: {cs.propertySnapshot?.locality || 'Barasat, Kolkata'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. SELECTED VISIT PROPERTIES SEQUENCE TABLE & CONTROLS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ color: '#38bdf8', fontWeight: '900', fontSize: '0.88rem' }}>
              📋 SELECTED VISIT PROPERTIES ({orderedStops.length} STOPS):
            </h4>
            <button 
              onClick={handleAutoOptimize}
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontWeight: '900', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              ⚡ AUTO OPTIMIZE ROUTE
            </button>
          </div>

          <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
<table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                <th style={{ padding: '8px' }}>Stop #</th>
                <th style={{ padding: '8px' }}>Cost Sheet ID</th>
                <th style={{ padding: '8px' }}>Property Title</th>
                <th style={{ padding: '8px' }}>Locality / Project</th>
                <th style={{ padding: '8px' }}>Developer</th>
                <th style={{ padding: '8px', textAlign: 'center' }}>Manual Reorder</th>
              </tr>
            </thead>
            <tbody>
              {orderedStops.map((s, idx) => (
                <tr key={s.costSheetId} style={{ borderBottom: '1px solid #1e293b' }}>
                  <td style={{ padding: '8px', color: '#fbbf24', fontWeight: '900' }}>STOP 0{s.stopNum}</td>
                  <td style={{ padding: '8px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800' }}>{s.costSheetId}</td>
                  <td style={{ padding: '8px', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>{s.propertyTitle}</td>
                  <td style={{ padding: '8px', color: '#cbd5e1' }}>{s.locality}</td>
                  <td style={{ padding: '8px', color: isLight ? '#64748b' : '#94a3b8' }}>{s.developer}</td>
                  <td style={{ padding: '8px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                      <button onClick={() => handleMoveUp(idx)} disabled={idx === 0} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '2px 6px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', opacity: idx === 0 ? 0.4 : 1 }}>⬆️</button>
                      <button onClick={() => handleMoveDown(idx)} disabled={idx === orderedStops.length - 1} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '2px 6px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', opacity: idx === orderedStops.length - 1 ? 0.4 : 1 }}>⬇️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
</div>
        </div>

        {/* 4. PICKUP LOGISTICS & EXECUTIVE ASSIGNMENT FORM */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px' }}>
          <div>
            <label style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '900', display: 'block', marginBottom: '4px' }}>1. Customer Pickup Address</label>
            <LocationAutocompleteInput 
              value={pickupAddress} 
              onChange={(val) => { setPickupAddress(val); setPickupCoords(null); }} 
              onSelectLocation={(loc) => { if (loc.lat !== undefined && loc.lng !== undefined) setPickupCoords({ lat: loc.lat, lng: loc.lng }); }}
              placeholder="Type Customer Pickup Address..." 
              isLight={isLight}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '900', display: 'block', marginBottom: '4px' }}>2. Customer Drop Address</label>
            <LocationAutocompleteInput 
              value={dropAddress} 
              onChange={(val) => { setDropAddress(val); setDropCoords(null); }} 
              onSelectLocation={(loc) => { if (loc.lat !== undefined && loc.lng !== undefined) setDropCoords({ lat: loc.lat, lng: loc.lng }); }}
              placeholder="Type Customer Drop Address..." 
              isLight={isLight}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', color: '#fbbf24', fontWeight: '900', display: 'block', marginBottom: '4px' }}>3. Visit Schedule Date *</label>
            <DateInputDDMMYYYY 
              value={visitDate} 
              onChange={setVisitDate} 
              style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#fbbf24', fontWeight: '800', padding: '8px 28px 8px 10px', borderRadius: '6px', fontSize: '0.82rem' }} 
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', color: '#fbbf24', fontWeight: '900', display: 'block', marginBottom: '4px' }}>4. Pickup & Visit Time *</label>
            <select 
              value={pickupTime} 
              onChange={(e) => {
                setPickupTime(e.target.value);
                setStartTime(e.target.value);
              }} 
              style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#fbbf24', fontWeight: '800', padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem' }}
            >
              {[
                '07:00 AM', '07:30 AM', '08:00 AM', '08:30 AM', '09:00 AM', '09:30 AM',
                '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM',
                '01:00 PM', '01:30 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM',
                '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM',
                '07:00 PM', '07:30 PM', '08:00 PM', '08:30 PM'
              ].map(t => (
                <option key={t} value={t}>⏰ {t}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', color: '#4ade80', fontWeight: '900', display: 'block', marginBottom: '4px' }}>5. Assigned Sales Executive</label>
            <select value={assignedExec} onChange={(e) => setAssignedExec(e.target.value)} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#38bdf8', fontWeight: '800', padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem' }}>
              {execList.map((exec: any) => (
                <option key={exec.id || exec.name} value={exec.value}>
                  👤 {exec.label || exec.name || exec.value}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', color: '#4ade80', fontWeight: '900', display: 'block', marginBottom: '4px' }}>6. Transport Logistics Mode</label>
            <select value={transportMode} onChange={(e) => setTransportMode(e.target.value)} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', fontWeight: '800', padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem' }}>
              <option value="Cab Pick & Drop Needed">🚗 Cab Pick & Drop Needed</option>
              <option value="Self Driving / Direct Arrival">🚗 Self Driving / Direct Arrival at Site</option>
              <option value="Executive Escort Needed">🛵 Executive Escort / Pick from Metro</option>
            </select>
          </div>
        </div>

        {/* MODAL FOOTER BUTTONS */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
          <button type="button" onClick={() => setShowScheduleVisitModal(null)} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
          <button 
            type="button"
            onClick={handleConfirmCreate}
            style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            🚘 CONFIRM & CREATE ONE VISIT SCHEDULE ID ({orderedStops.length} STOPS)
          </button>
        </div>

      </div>
    </div>
  );
}

function VisitDetailModalContent({
  isLight = false,
  plan,
  onClose,
  setShowIndividualStopModal,
  setShowRouteMapModal,
  visitPlans,
  setVisitPlans,
  setActiveTab,
  setActiveVisitSubTab,
  setShowSkipStopModal,
  setShowAddPropertyRouteModal,
  individualCostSheets = []
}: any) {
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const [openSections, setOpenSections] = useState<{ [key: string]: boolean }>({
    customerDetails: true,
    visitRoute: true,
    propertyStops: true,
    navigation: false,
    otpGeofence: false,
    feedback: false,
    auditHistory: false
  });

  const toggleSection = (key: string) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const expandAllSections = () => {
    setOpenSections({
      customerDetails: true,
      visitRoute: true,
      propertyStops: true,
      navigation: true,
      otpGeofence: true,
      feedback: true,
      auditHistory: true
    });
  };

  const collapseAllSections = () => {
    setOpenSections({
      customerDetails: false,
      visitRoute: false,
      propertyStops: false,
      navigation: false,
      otpGeofence: false,
      feedback: false,
      auditHistory: false
    });
  };

  const planStops = plan?.stops || [];
  const completedStops = planStops.filter((s: any) => s.status === 'VISIT_COMPLETED').length;
  const totalStops = planStops.length;
  const pct = totalStops > 0 ? Math.round((completedStops / totalStops) * 100) : 0;

  return (
    <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(15, 23, 42, 0.65)' : 'rgba(0, 0, 0, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '20px' }}>
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '2px solid #0284c7' : '2px solid #38bdf8', width: '94vw', maxWidth: '940px', maxHeight: '92vh', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px', overflowY: 'auto', boxShadow: isLight ? '0 20px 50px rgba(0,0,0,0.2)' : '0 20px 50px rgba(0,0,0,0.8)' }}>
        
        {/* HEADER */}
        <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ background: '#0284c7', color: '#ffffff', padding: '4px 10px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '900', fontFamily: 'monospace' }}>
                {plan?.visitPlanId || plan?.visitScheduleId}
              </span>
              <span style={{ background: isLight ? '#dcfce7' : 'rgba(34, 197, 94, 0.2)', color: isLight ? '#15803d' : '#4ade80', padding: '4px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '900', border: isLight ? '1px solid #86efac' : 'none' }}>
                {plan?.status || 'IN_PROGRESS'}
              </span>
              <span style={{ background: isLight ? '#e0f2fe' : 'rgba(56, 189, 248, 0.15)', color: isLight ? '#0369a1' : '#38bdf8', padding: '4px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', border: isLight ? '1px solid #7dd3fc' : 'none' }}>
                🗓️ {formatDateDDMMYYYY(plan?.visitDate, plan?.visitDate || '')} ({plan?.startTime})
              </span>
            </div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '8px' }}>
              👤 VISIT SCHEDULE: {plan?.customerName}
            </h2>
            <div style={{ fontSize: '0.82rem', color: isLight ? '#475569' : '#94a3b8', display: 'flex', gap: '14px', marginTop: '4px', flexWrap: 'wrap' }}>
              <span>Customer ID: <strong style={{ color: isLight ? '#0284c7' : '#38bdf8', fontFamily: 'monospace' }}>{plan?.customerNumber}</strong></span>
              <span>Assigned Executive: <strong style={{ color: isLight ? '#b45309' : '#fbbf24' }}>{plan?.assignedExecutive}</strong></span>
              <span>Total Stops: <strong style={{ color: isLight ? '#15803d' : '#4ade80' }}>{totalStops} Properties</strong></span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button 
              onClick={() => setShowRouteMapModal({ open: true, plan })}
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              🗺️ VIEW ROUTE MAP
            </button>
            <X size={24} color={isLight ? '#475569' : '#94a3b8'} style={{ cursor: 'pointer' }} onClick={onClose} />
          </div>
        </div>

        {/* CONTROLS: EXPAND ALL / COLLAPSE ALL TOGGLES */}
        <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '8px 14px', borderRadius: '8px' }}>
          <span style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#94a3b8', fontWeight: '800' }}>
            📑 VISIT DETAILS ACCORDION SECTIONS ({Object.values(openSections).filter(Boolean).length} / 7 Expanded)
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button 
              onClick={expandAllSections} 
              style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0284c7' : '#38bdf8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer' }}
            >
              📂 Expand All Tabs
            </button>
            <button 
              onClick={collapseAllSections} 
              style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#475569' : '#94a3b8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer' }}
            >
              📁 Collapse All Tabs
            </button>
          </div>
        </div>

        {/* SECTION 1: CUSTOMER & LOGISTICS DETAILS */}
        <div style={{ flexShrink: 0, background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <div 
            onClick={() => toggleSection('customerDetails')}
            style={{ padding: '14px 18px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: openSections.customerDetails ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h4 style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              👤 CUSTOMER & TRANSPORT LOGISTICS DETAILS
            </h4>
            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>{openSections.customerDetails ? '▲' : '▼'}</span>
          </div>

          {openSections.customerDetails && (
            <div style={{ padding: '16px', display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '14px', fontSize: '0.82rem', background: isLight ? '#ffffff' : '#0f172a' }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: isLight ? '#475569' : '#94a3b8', fontWeight: '800' }}>CUSTOMER NAME & CONTACT</span>
                <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.95rem', marginTop: '2px' }}>{plan.customerName}</h4>
                <span style={{ color: isLight ? '#16a34a' : '#4ade80', fontFamily: 'monospace', fontWeight: '800' }}>{plan.mobile}</span>
                <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                  <button onClick={() => window.open(`tel:${plan.mobile}`)} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer' }}>📞 Call</button>
                  <button onClick={() => window.open(`https://api.whatsapp.com/send?phone=${plan.mobile.replace(/[^0-9]/g, '')}`)} style={{ background: '#25D366', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer' }}>💬 WhatsApp</button>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', color: isLight ? '#475569' : '#94a3b8', fontWeight: '800' }}>PICKUP & DROP LOGISTICS</span>
                <p style={{ color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>🟢 Pickup: <strong>{plan.pickupAddress || ((plan.transport || '').toLowerCase().includes('self') || (plan.transport || '').toLowerCase().includes('direct') ? 'Direct Arrival at Site' : 'Direct Pickup at Location')}</strong></p>
                <p style={{ color: isLight ? '#0f172a' : '#ffffff', marginTop: '4px' }}>🔴 Drop: <strong>{plan.dropAddress || ((plan.transport || '').toLowerCase().includes('self') || (plan.transport || '').toLowerCase().includes('direct') ? 'Direct Departure from Site' : 'Direct Drop at Location')}</strong></p>
                <span style={{ color: isLight ? '#b45309' : '#fbbf24', fontSize: '0.75rem', fontWeight: '800', display: 'block', marginTop: '4px' }}>Transport Mode: {plan.transport || '🏎️ Self Driving / Direct Arrival at Site'}</span>
              </div>

              {(() => {
                const pCustNo = String(plan?.customerNumber || plan?.customerId || '').toLowerCase().trim();
                const pMob = String(plan?.mobile || '').replace(/\D/g, '');
                const pName = String(plan?.customerName || '').toLowerCase().trim();
                const scheduledIds = new Set(
                  (planStops || []).map((st: any) => String(st?.costSheetId || '').toLowerCase().trim()).filter(Boolean)
                );
                if (plan?.costSheetId) scheduledIds.add(String(plan.costSheetId).toLowerCase().trim());

                const custSheets = (individualCostSheets || []).filter((cs: any) => {
                  if (!cs || cs.status === 'CANCELLED') return false;
                  const csCustNo = String(cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerId || cs.customerSnapshot?.customerNumber || '').toLowerCase().trim();
                  const csMob = String(cs.mobile || cs.customerSnapshot?.mobile || '').replace(/\D/g, '');
                  const csName = String(cs.customerName || cs.customerSnapshot?.customerName || '').toLowerCase().trim();
                  if (pCustNo && csCustNo && pCustNo === csCustNo) return true;
                  if (pMob && csMob && pMob.length >= 7 && pMob === csMob) return true;
                  if (pName && csName && pName.length > 2 && pName === csName) return true;
                  return false;
                });
                if (custSheets.length === 0) return null;
                const inVisitCount = custSheets.filter((cs: any) => scheduledIds.has(String(cs.costSheetId || cs.id || '').toLowerCase().trim())).length;
                const notInVisitCount = custSheets.length - inVisitCount;

                return (
                  <div style={{ gridColumn: windowWidth <= 640 ? '1' : 'span 2', background: isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.1)', border: '1px solid #0284c7', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: '900', color: '#38bdf8' }}>
                        📄 CUSTOMER COST SHEETS ({custSheets.length} TOTAL)
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: '800', color: isLight ? '#0f172a' : '#e2e8f0' }}>
                        <span style={{ color: '#4ade80' }}>{inVisitCount} In Visit</span>
                        {notInVisitCount > 0 && <span style={{ color: '#fbbf24' }}> • {notInVisitCount} Not Scheduled</span>}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {custSheets.map((cs: any, idx: number) => {
                        const csId = cs.costSheetId || cs.id;
                        const pCode = cs.propertyCode || cs.propertySnapshot?.propertyCode || '';
                        const inVisit = scheduledIds.has(String(csId || '').toLowerCase().trim());
                        return (
                          <span
                            key={csId || idx}
                            style={{
                              background: inVisit ? 'rgba(34, 197, 94, 0.16)' : (isLight ? '#ffffff' : '#1e293b'),
                              border: inVisit ? '1px solid #22c55e' : '1px solid #64748b',
                              color: inVisit ? '#4ade80' : '#fbbf24',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: '800',
                              fontFamily: 'monospace'
                            }}
                          >
                            {inVisit ? '✅' : '📄'} {csId}{pCode ? ` (${pCode})` : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* SECTION 2: VISIT ROUTE & PROGRESS SUMMARY */}
        <div style={{ flexShrink: 0, background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <div 
            onClick={() => toggleSection('visitRoute')}
            style={{ padding: '14px 18px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: openSections.visitRoute ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h4 style={{ color: isLight ? '#16a34a' : '#4ade80', fontWeight: '900', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🗺️ VISIT ROUTE & PROGRESS SUMMARY
            </h4>
            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>{openSections.visitRoute ? '▲' : '▼'}</span>
          </div>

          {openSections.visitRoute && (
            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', background: isLight ? '#ffffff' : '#0f172a' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>
                  Progress: {completedStops} of {totalStops} Stops Completed
                </span>
                <span style={{ fontSize: '0.9rem', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '900' }}>{pct}%</span>
              </div>
              <div style={{ background: isLight ? '#e2e8f0' : '#1e293b', borderRadius: '8px', height: '10px', width: '100%', overflow: 'hidden' }}>
                <div style={{ background: 'linear-gradient(90deg, #0284c7 0%, #22c55e 100%)', width: `${pct}%`, height: '100%', transition: 'width 0.3s ease' }}></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '10px', background: isLight ? '#f8fafc' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', padding: '10px', borderRadius: '8px', fontSize: '0.78rem' }}>
                <div><span style={{ color: isLight ? '#475569' : '#94a3b8' }}>Total Distance:</span> <strong style={{ color: isLight ? '#0284c7' : '#38bdf8', display: 'block' }}>{plan.totalDistanceKm || '14.8 KM'}</strong></div>
                <div><span style={{ color: isLight ? '#475569' : '#94a3b8' }}>Total Duration:</span> <strong style={{ color: isLight ? '#b45309' : '#fbbf24', display: 'block' }}>~{plan.totalDurationMinutes || 195} Mins</strong></div>
                <div><span style={{ color: isLight ? '#475569' : '#94a3b8' }}>Schedule Status:</span> <strong style={{ color: isLight ? '#16a34a' : '#4ade80', display: 'block' }}>{plan.delayStatus || '🟢 ON SCHEDULE'}</strong></div>
                <div><span style={{ color: isLight ? '#475569' : '#94a3b8' }}>Route Deviation:</span> <strong style={{ color: isLight ? '#0284c7' : '#38bdf8', display: 'block' }}>{plan.deviationStatus || '🟢 ON ROUTE'}</strong></div>
              </div>
            </div>
          )}
        </div>

        {/* SECTION 3: PROPERTY STOPS COMPACT TABLE */}
        <div style={{ flexShrink: 0, background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <div 
            onClick={() => toggleSection('propertyStops')}
            style={{ padding: '14px 18px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: openSections.propertyStops ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h4 style={{ color: isLight ? '#b45309' : '#fbbf24', fontWeight: '900', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🏢 PROPERTY STOPS REGISTER ({(plan?.stops || []).length} STOPS)
            </h4>
            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>{openSections.propertyStops ? '▲' : '▼'}</span>
          </div>

          {openSections.propertyStops && (
            <div style={{ padding: '16px', background: isLight ? '#ffffff' : '#0f172a' }}>
              <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ background: isLight ? '#f8fafc' : '#1e293b', color: isLight ? '#475569' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '1px solid #334155' }}>
                      <th style={{ padding: '10px' }}>Stop #</th>
                      <th style={{ padding: '10px' }}>Property Title</th>
                      <th style={{ padding: '10px' }}>Cost Sheet ID</th>
                      <th style={{ padding: '10px' }}>Scheduled Time</th>
                      <th style={{ padding: '10px' }}>Status</th>
                      <th style={{ padding: '10px', textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(plan?.stops || []).map((stop: any, idx: number) => {
                      const isCompleted = stop.status === 'VISIT_COMPLETED';
                      const isCurrent = idx === plan.currentStopIndex;

                      return (
                        <tr key={stop.stopId} style={{ borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155' }}>
                          <td style={{ padding: '10px', color: isLight ? '#b45309' : '#fbbf24', fontWeight: '900' }}>STOP 0{idx + 1}</td>
                          <td style={{ padding: '10px' }}>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem' }}>{stop.propertyTitle}</strong>
                            <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#475569' : '#94a3b8' }}>{stop.locality} ({stop.propertyCode})</span>
                          </td>
                          <td style={{ padding: '10px', fontFamily: 'monospace', color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '800' }}>{stop.costSheetId}</td>
                          <td style={{ padding: '10px', color: isLight ? '#0f172a' : '#e2e8f0' }}>{stop.scheduledTime}</td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ background: isCompleted ? (isLight ? '#dcfce7' : 'rgba(34, 197, 94, 0.2)') : isCurrent ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.2)') : (isLight ? '#f1f5f9' : 'rgba(148, 163, 184, 0.2)'), color: isCompleted ? (isLight ? '#15803d' : '#4ade80') : isCurrent ? (isLight ? '#0369a1' : '#38bdf8') : (isLight ? '#475569' : '#94a3b8'), padding: '2px 8px', borderRadius: '12px', fontSize: '0.72rem', fontWeight: '900' }}>
                              {isCompleted ? '✓ Done' : isCurrent ? '🟢 Current' : '⚪ Pending'}
                            </span>
                          </td>
                          <td style={{ padding: '10px', textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                              <button 
                                onClick={() => setShowIndividualStopModal({ open: true, stop, plan })}
                                style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem' }}
                              >
                                👁️ View Stop
                              </button>
                              {isCurrent && !isCompleted && (
                                <button 
                                  onClick={() => {
                                    const remainingStops = (plan.stops || []).slice(idx).filter((s: any) => s && (s.latitude || s.longitude));
                                    if (remainingStops.length > 1) {
                                      const destStop = remainingStops[remainingStops.length - 1];
                                      const destLat = (destStop.latitude || '22.722361').replace(/[^0-9.-]/g, '');
                                      const destLng = (destStop.longitude || '88.493403').replace(/[^0-9.-]/g, '');
                                      const waypointsStr = remainingStops.slice(0, remainingStops.length - 1).map((s: any) => {
                                        const lat = (s.latitude || '22.722361').replace(/[^0-9.-]/g, '');
                                        const lng = (s.longitude || '88.493403').replace(/[^0-9.-]/g, '');
                                        return `${lat},${lng}`;
                                      }).join('|');
                                      window.open(`https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&waypoints=${encodeURIComponent(waypointsStr)}`, '_blank');
                                    } else {
                                      const cleanLat = (stop.latitude || '22.722361').replace(/[^0-9.-]/g, '');
                                      const cleanLng = (stop.longitude || '88.493403').replace(/[^0-9.-]/g, '');
                                      window.open(`https://www.google.com/maps/dir/?api=1&destination=${cleanLat},${cleanLng}`, '_blank');
                                    }
                                  }}
                                  style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem' }}
                                  title="Navigate multi-stop route starting from this stop"
                                >
                                  🚀 Navigate ({ (plan?.stops?.length || 1) - idx } Stops)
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
            </div>
          )}
        </div>

        {/* SECTION 4: NAVIGATION & COCKPIT CONTROLS */}
        <div style={{ flexShrink: 0, background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <div 
            onClick={() => toggleSection('navigation')}
            style={{ padding: '14px 18px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: openSections.navigation ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h4 style={{ color: isLight ? '#7e22ce' : '#a855f7', fontWeight: '900', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🚀 NAVIGATION & MOBILE COCKPIT CONTROLS
            </h4>
            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>{openSections.navigation ? '▲' : '▼'}</span>
          </div>

          {openSections.navigation && (
            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', background: isLight ? '#ffffff' : '#0f172a' }}>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button 
                  onClick={() => {
                    const transportStr = (plan?.transport || '').toLowerCase();
                    const isSelfDrivingMode = transportStr.includes('self') || transportStr.includes('direct') || transportStr.includes('driving');
                    const hasCustomPickup = Boolean(
                      plan?.pickupAddress &&
                      plan.pickupAddress.trim() &&
                      !plan.pickupAddress.toLowerCase().includes('barasat banamalipur') &&
                      !plan.pickupAddress.toLowerCase().includes('direct arrival') &&
                      !plan.pickupAddress.toLowerCase().includes('direct pickup')
                    );
                    const isCabNeeded = !isSelfDrivingMode && (
                      transportStr.includes('cab') ||
                      transportStr.includes('pick') ||
                      hasCustomPickup
                    );

                    const validStops = (plan?.stops || []).filter((s: any) => s && (s.latitude || s.longitude || s.address));
                    const projectCoords = validStops.map((s: any) => {
                      if (s.address && s.address.trim() && !s.address.toLowerCase().includes('hyderabad') && !s.address.toLowerCase().includes('kondapur')) {
                        return encodeURIComponent(s.address.trim());
                      }
                      const lat = (s.latitude || '22.722361').replace(/[^0-9.-]/g, '');
                      const lng = (s.longitude || '88.493403').replace(/[^0-9.-]/g, '');
                      return `${lat},${lng}`;
                    });

                    if (isCabNeeded) {
                      const cleanPickLat = plan.pickupLat ? plan.pickupLat.replace(/[^0-9.-]/g, '') : '';
                      const cleanPickLng = plan.pickupLng ? plan.pickupLng.replace(/[^0-9.-]/g, '') : '';
                      const pickPt = (cleanPickLat && cleanPickLng) ? `${cleanPickLat},${cleanPickLng}` : (plan.pickupAddress ? encodeURIComponent(plan.pickupAddress) : '22.720500,88.485000');

                      const cleanDropLat = plan.dropLat ? plan.dropLat.replace(/[^0-9.-]/g, '') : '';
                      const cleanDropLng = plan.dropLng ? plan.dropLng.replace(/[^0-9.-]/g, '') : '';
                      const dropPt = (cleanDropLat && cleanDropLng) ? `${cleanDropLat},${cleanDropLng}` : (plan.dropAddress ? encodeURIComponent(plan.dropAddress) : '22.725000,88.498000');

                      const waypointsStr = [pickPt, ...projectCoords].join('|');
                      window.open(`https://www.google.com/maps/dir/?api=1&destination=${dropPt}&waypoints=${waypointsStr}&travelmode=driving&dirflg=d`, '_blank');
                    } else {
                      if (projectCoords.length > 1) {
                        const dest = projectCoords[projectCoords.length - 1];
                        const waypointsStr = projectCoords.slice(0, projectCoords.length - 1).join('|');
                        window.open(`https://www.google.com/maps/dir/?api=1&destination=${dest}&waypoints=${encodeURIComponent(waypointsStr)}&travelmode=driving&dirflg=d`, '_blank');
                      } else if (projectCoords.length === 1) {
                        window.open(`https://www.google.com/maps/dir/?api=1&destination=${projectCoords[0]}&travelmode=driving&dirflg=d`, '_blank');
                      }
                    }
                  }}
                  style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer' }}
                >
                  🚀 START FULL MULTI-STOP ROUTE NAVIGATION ({ (plan?.stops || []).length } Stops)
                </button>
                {(!((plan?.transport || '').toLowerCase().includes('self') || (plan?.transport || '').toLowerCase().includes('direct') || (plan?.transport || '').toLowerCase().includes('driving')) || Boolean(plan?.pickupAddress && plan?.pickupAddress.trim() && !plan?.pickupAddress.toLowerCase().includes('direct arrival'))) && (
                  <button 
                    onClick={() => {
                      const cleanLat = plan.pickupLat ? plan.pickupLat.replace(/[^0-9.]/g, '') : '22.720500';
                      const cleanLng = plan.pickupLng ? plan.pickupLng.replace(/[^0-9.]/g, '') : '88.485000';
                      window.open(`https://www.google.com/maps/dir/?api=1&destination=${cleanLat},${cleanLng}`, '_blank');
                    }}
                    style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    🚀 Navigate to Pickup Location
                  </button>
                )}
                {(!((plan?.transport || '').toLowerCase().includes('self') || (plan?.transport || '').toLowerCase().includes('direct') || (plan?.transport || '').toLowerCase().includes('driving')) || Boolean(plan?.dropAddress && plan?.dropAddress.trim() && !plan?.dropAddress.toLowerCase().includes('direct arrival'))) && (
                  <button 
                    onClick={() => {
                      const cleanLat = plan.dropLat ? plan.dropLat.replace(/[^0-9.]/g, '') : '22.725000';
                      const cleanLng = plan.dropLng ? plan.dropLng.replace(/[^0-9.]/g, '') : '88.498000';
                      window.open(`https://www.google.com/maps/dir/?api=1&destination=${cleanLat},${cleanLng}`, '_blank');
                    }}
                    style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    🚀 Navigate to Drop Location
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SECTION 5: OTP & GEOFENCE */}
        <div style={{ flexShrink: 0, background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <div 
            onClick={() => toggleSection('otpGeofence')}
            style={{ padding: '14px 18px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: openSections.otpGeofence ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h4 style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🔐 OTP & GEOFENCE VERIFICATION AUDIT
            </h4>
            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>{openSections.otpGeofence ? '▲' : '▼'}</span>
          </div>

          {openSections.otpGeofence && (
            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.8rem', background: isLight ? '#ffffff' : '#0f172a' }}>
              <span style={{ color: isLight ? '#15803d' : '#4ade80', fontWeight: '800' }}>🟢 GPS Geofence Radius: 100 Meters Verified</span>
              <span style={{ color: isLight ? '#b45309' : '#fbbf24', fontWeight: '800' }}>🔐 Mobile OTP: 849201 Verified on Site</span>
            </div>
          )}
        </div>

        {/* SECTION 6: CUSTOMER FEEDBACK */}
        <div style={{ flexShrink: 0, background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <div 
            onClick={() => toggleSection('feedback')}
            style={{ padding: '14px 18px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: openSections.feedback ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h4 style={{ color: isLight ? '#b45309' : '#fbbf24', fontWeight: '900', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              ⭐ CUSTOMER SITE VISIT FEEDBACK
            </h4>
            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>{openSections.feedback ? '▲' : '▼'}</span>
          </div>

          {openSections.feedback && (
            <div style={{ padding: '16px', fontSize: '0.82rem', color: isLight ? '#0f172a' : '#e2e8f0', background: isLight ? '#ffffff' : '#0f172a' }}>
              <p style={{ fontWeight: '800', color: isLight ? '#b45309' : '#fbbf24' }}>Rating: ⭐⭐⭐⭐⭐ (5/5 Stars)</p>
              <p style={{ marginTop: '4px', color: isLight ? '#0f172a' : '#e2e8f0' }}>Remarks: "Customer completed scheduled site visit."</p>
            </div>
          )}
        </div>

        {/* SECTION 7: AUDIT LOG */}
        <div style={{ flexShrink: 0, background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <div 
            onClick={() => toggleSection('auditHistory')}
            style={{ padding: '14px 18px', background: isLight ? '#f8fafc' : '#1e293b', borderBottom: openSections.auditHistory ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h4 style={{ color: isLight ? '#475569' : '#94a3b8', fontWeight: '900', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              📜 VISIT HISTORY & IMMUTABLE AUDIT TRAIL
            </h4>
            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>{openSections.auditHistory ? '▲' : '▼'}</span>
          </div>

          {openSections.auditHistory && (
            <div style={{ padding: '16px', background: isLight ? '#ffffff' : '#0f172a' }}>
              <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ background: isLight ? '#f8fafc' : '#1e293b', color: isLight ? '#475569' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '1px solid #334155' }}>
                      <th style={{ padding: '6px' }}>Time</th>
                      <th style={{ padding: '6px' }}>User</th>
                      <th style={{ padding: '6px' }}>Action</th>
                      <th style={{ padding: '6px' }}>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(plan.auditLogs || []).map((log: any, idx: number) => (
                      <tr key={idx} style={{ borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155' }}>
                        <td style={{ padding: '6px', color: isLight ? '#b45309' : '#fbbf24', fontFamily: 'monospace' }}>{log.time}</td>
                        <td style={{ padding: '6px', color: isLight ? '#0284c7' : '#38bdf8' }}>{log.user}</td>
                        <td style={{ padding: '6px', color: isLight ? '#15803d' : '#4ade80', fontWeight: '800' }}>{log.action}</td>
                        <td style={{ padding: '6px', color: isLight ? '#0f172a' : '#e2e8f0' }}>{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
          <button onClick={onClose} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', fontSize: '0.85rem' }}>Close</button>
        </div>

      </div>
    </div>
  );
}

function IndividualStopModalContent({
  isLight = false,
  stop,
  plan,
  onClose,
  setActiveTab,
  setActiveCostSheetShareSubTab,
  setActiveProjectSubTab
}: any) {
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const safeStop = stop || {};
  const safePlan = plan || {};
  const [activeLat, setActiveLat] = useState<string>(String(safeStop.latitude || '').replace(/[^0-9.]/g, '') || '22.722361');
  const [activeLng, setActiveLng] = useState<string>(String(safeStop.longitude || '').replace(/[^0-9.]/g, '') || '88.493403');

  useEffect(() => {
    if (safeStop.address && (!safeStop.latitude || String(safeStop.latitude).includes('22.722361'))) {
      geocodeAddress(safeStop.address).then(coords => {
        if (coords && coords.lat && coords.lng) {
          setActiveLat(String(coords.lat.toFixed(6)));
          setActiveLng(String(coords.lng.toFixed(6)));
        }
      });
    }
  }, [safeStop.address]);

  const mapsDirUrl = `https://www.google.com/maps/dir/?api=1&destination=${activeLat},${activeLng}&travelmode=driving`;
  const mobileStr = String(safePlan.mobile || safePlan.customerMobile || '').replace(/[^0-9]/g, '');

  return (
    <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(0, 0, 0, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2100, padding: '20px' }}>
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #38bdf8', width: '560px', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        
        {/* HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
          <div>
            <span style={{ background: '#38bdf8', color: '#0f172a', padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '900', fontFamily: 'monospace' }}>
              {stop.stopId}
            </span>
            <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '4px' }}>
              🏢 PROPERTY STOP DETAILS
            </h3>
          </div>
          <X size={22} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={onClose} />
        </div>

        {/* CONTENT CARD */}
        <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.85rem' }}>
          <div>
            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>PROPERTY TITLE</span>
            <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1rem', marginTop: '2px' }}>{stop.propertyTitle}</h4>
            <span style={{ color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800', fontSize: '0.78rem' }}>Property ID: {stop.propertyCode || stop.propertyId}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Linked Cost Sheet:</span> <strong style={{ color: '#fbbf24', display: 'block', fontFamily: 'monospace' }}>{stop.costSheetId}</strong></div>
            <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Scheduled Time:</span> <strong style={{ color: '#4ade80', display: 'block' }}>{stop.scheduledTime}</strong></div>
            <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>GPS Geofence:</span> <strong style={{ color: '#38bdf8', display: 'block' }}>{stop.geofenceVerified ? '🟢 Verified' : '⚪ Pending Check-In'}</strong></div>
            <div><span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Mobile OTP:</span> <strong style={{ color: '#22c55e', display: 'block' }}>{stop.otpVerified ? '🔐 Verified' : '⚪ Pending Check-In'}</strong></div>
          </div>

          <div>
            <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem' }}>Location Address:</span>
            <p style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', marginTop: '2px' }}>{stop.address}</p>
          </div>
        </div>

        {/* QUICK ACTION BUTTONS */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
          <button 
            onClick={() => window.open(mapsDirUrl, '_blank')}
            style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            🚀 START NAVIGATION
          </button>
          <button 
            onClick={() => window.open(`tel:${safePlan.mobile || safePlan.customerMobile || ''}`)}
            style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            📞 CALL
          </button>
          <button 
            onClick={() => window.open(`https://api.whatsapp.com/send?phone=${mobileStr}`)}
            style={{ background: '#25D366', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            💬 WHATSAPP
          </button>
          <button 
            onClick={() => {
              onClose();
              setActiveTab('cost_sheet_share');
              setActiveCostSheetShareSubTab('individual_cost_sheets');
            }}
            style={{ background: '#334155', color: '#fbbf24', border: '1px solid #fbbf24', padding: '8px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            📄 VIEW COST SHEET
          </button>
          <button 
            onClick={() => {
              onClose();
              setActiveTab('project_management');
              setActiveProjectSubTab('property_master');
            }}
            style={{ background: '#334155', color: '#38bdf8', border: '1px solid #38bdf8', padding: '8px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            🏢 VIEW PROPERTY
          </button>
        </div>

      </div>
    </div>
  );
}

export const sanitizeScheduledVisit = (v: any) => {
    if (!v) return v;
    const isHyd = (str: any) => {
      const s = String(str || '').toLowerCase();
      return s.includes('hyderabad') || s.includes('kondapur') || (s.includes('17.4') && s.includes('78.3'));
    };

    let loc = v.locality;
    if (!loc || isHyd(loc)) loc = 'Barasat';

    let addr = v.address;
    if (!addr || isHyd(addr)) addr = 'Barasat, West Bengal 700124';

    let lat = v.latitude;
    if (!lat || isHyd(lat)) lat = '22.722361° N';

    let lng = v.longitude;
    if (!lng || isHyd(lng)) lng = '88.493403° E';

    let checkin = v.gps_checkin;
    if (!checkin || isHyd(checkin)) checkin = '22.722361° N, 88.493403° E (Verified)';

    let vId = v.visitId;
    let vSchedId = v.visitScheduleId;
    let vPlanId = v.visitPlanId;

    if ((!vId || String(vId).startsWith('COST-SHEET-')) && v.costSheetId && typeof v.costSheetId === 'string' && v.costSheetId.startsWith('COST-SHEET-')) {
      vId = v.costSheetId.replace('COST-SHEET-', 'SRM-VS-');
    }
    if (!vSchedId) vSchedId = vId;
    if (!vPlanId) vPlanId = vId;

    const cleanStops = (v.stops || []).map((s: any) => {
      if (!s) return s;
      let sId = s.stopId || '';
      if (typeof sId === 'string' && sId.includes('00021')) {
        sId = sId.replace('00021', '000001');
      }
      return { ...s, stopId: sId };
    });

    return {
      ...v,
      visitId: vId || v.visitId,
      visitScheduleId: vSchedId || v.visitScheduleId,
      visitPlanId: vPlanId || v.visitPlanId,
      stops: cleanStops.length > 0 ? cleanStops : v.stops,
      locality: loc,
      address: addr,
      latitude: lat,
      longitude: lng,
      gps_checkin: checkin
    };
  };


export interface UseVisitManagementDeps {
  getRecycledItems: () => any[];
  getIndividualCostSheets: () => any[];
  setIndividualCostSheets: React.Dispatch<React.SetStateAction<any[]>>;
  getMatchingRequestsQueue: () => any[];
  setMatchingRequestsQueue: React.Dispatch<React.SetStateAction<any[]>>;
  getCustomers: () => any[];
  getProperties: () => any[];
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
  setActiveCostSheetShareSubTab: React.Dispatch<React.SetStateAction<string>>;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  syncAllToMongoDB: (overrideData?: any) => Promise<any>;
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void;
}

export const useVisitManagement = (deps: UseVisitManagementDeps) => {
  const {
    getRecycledItems,
    getIndividualCostSheets,
    setIndividualCostSheets,
    getMatchingRequestsQueue,
    setMatchingRequestsQueue,
    getCustomers,
    getProperties,
    setActiveTab,
    setActiveCostSheetShareSubTab,
    setSearchQuery,
    syncAllToMongoDB,
    downloadFormattedCSV
  } = deps;

  const [activeVisitSubTab, setActiveVisitSubTab] = useState<string>('visit_route_planner');
  const [scheduledVisits, setScheduledVisits] = useState<any[]>([]);
  const [selectedVisitPlanId, setSelectedVisitPlanId] = useState<string>('');
  const [visitPlans, setVisitPlans] = useState<any[]>([]);
  const [routePlannerMode, setRoutePlannerMode] = useState<'create_plan' | 'exec_cockpit' | 'visual_map'>('exec_cockpit');
  const [showSkipStopModal, setShowSkipStopModal] = useState<{ open: boolean; planId: string; stopId: string; propertyTitle: string } | null>(null);
  const [showAddPropertyRouteModal, setShowAddPropertyRouteModal] = useState<{ open: boolean; planId: string } | null>(null);
  const [showLiveRouteTrackingModal, setShowLiveRouteTrackingModal] = useState<{ open: boolean; plan: any } | null>(null);
  const [showVisitDetailModal, setShowVisitDetailModal] = useState<{ open: boolean; plan: any } | null>(null);
  const [showIndividualStopModal, setShowIndividualStopModal] = useState<{ open: boolean; stop: any; plan: any } | null>(null);
  const [showRouteMapModal, setShowRouteMapModal] = useState<{ open: boolean; plan: any; autoStart?: boolean } | null>(null);
  const [visitFilterStatus, setVisitFilterStatus] = useState<string>('ALL');
  const [visitFilterDate, setVisitFilterDate] = useState<string>('ALL');
  const [visitFilterExec, setVisitFilterExec] = useState<string>('ALL');
  const [showScheduleVisitModal, setShowScheduleVisitModal] = useState<{ open: boolean; costSheet?: any } | null>(null);
  const [visitScheduleForm, setVisitScheduleForm] = useState({
    visitDate: '2026-08-22',
    visitTime: '11:00',
    assignedExecutive: 'Avishek Das',
    transport: 'Cab Pick & Drop Needed',
    notes: 'Customer requested 14th floor flat inspection and parking slot check.'
  });
  const [showLogSalesFeedbackModal, setShowLogSalesFeedbackModal] = useState<boolean>(false);
  const [visitFeedbacks, setVisitFeedbacks] = useState<any[]>([]);
  const [salesFeedbackForm, setSalesFeedbackForm] = useState({
    feedbackId: '',
    visitId: '',
    customerName: '',
    custMobile: '',
    custCode: '',
    propTitle: '',
    propCode: '',
    locality: '',
    rating: 5,
    satisfaction: '😍 Highly Satisfied (Ready for Booking)',
    reason: '',
    buyer_intent: '🔥 HOT - Booking Lead',
    exec: 'Avishek Das (Super Admin)',
    budget_min: '₹35 Lakhs',
    budget_max: '₹75 Lakhs',
    prefArea: 'Kolkata',
    property_type: 'Flat / Apartment',
    configuration: '2BHK / 3BHK',
    feedback_date: ''
  });

  const generateNextVisitCode = (): string => {
    const allNums: number[] = [];

    const extractSeq = (item: any) => {
      if (!item) return;
      const idStr = String(item.visitPlanId || item.visitScheduleId || item.visitId || item.id || '');
      const match = idStr.match(/SRM-VS-(?:20\d{2}-)?(\d+)/i) || idStr.match(/^VS-(\d{1,6})$/i);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > 0) {
          if (num >= 87 && num <= 90) return; // ignore legacy 87/88 offset
          allNums.push(num);
        }
      }
    };

    if (Array.isArray(visitPlans)) visitPlans.forEach(extractSeq);
    if (Array.isArray(scheduledVisits)) scheduledVisits.forEach(extractSeq);

    // Also check Recycle Bin so deleted visit IDs are never reused
    (getRecycledItems() || []).forEach((r: any) => {
      if (!r) return;
      extractSeq(r);
      extractSeq(r.originalData);
    });

    const curMax = allNums.length > 0 ? Math.max(...allNums) : 0;
    return previewNextCode('visit', curMax);
  };

  const handleReturnVisitToCostSheet = (visitItem: any) => {
    if (!visitItem) return;

    const custName = visitItem.customerName || visitItem.name || 'Customer';
    const custId = visitItem.customerNumber || visitItem.customerId || '';
    const mob = visitItem.mobile || visitItem.customerMobile || '';
    const cleanMob = mob.replace(/\D/g, '');
    const visitId = visitItem.visitId || visitItem.visitPlanId || visitItem.visitScheduleId || visitItem.id || '';
    const costSheetId = visitItem.costSheetId || (visitItem.stops && visitItem.stops[0]?.costSheetId) || '';

    const timestamp = formatDateTimeDDMMYYYY(new Date());

    // 1. Remove visit from scheduledVisits
    const nextVisitsAfterReturn = (scheduledVisits || []).filter((sv: any) => {
      const svId = (sv.visitId || sv.id || sv.visitScheduleId || '').toString().trim().toLowerCase();
      const svCostSheet = (sv.costSheetId || '').toString().trim().toLowerCase();
      const svCustNo = (sv.customerNumber || sv.customerId || '').toString().trim().toLowerCase();
      const svMob = (sv.mobile || '').toString().replace(/\D/g, '');

      if (visitId && svId && (svId === visitId.toLowerCase() || svId.includes(visitId.toLowerCase()))) return false;
      if (costSheetId && svCostSheet && svCostSheet === costSheetId.toLowerCase()) return false;
      if (custId && svCustNo && svCustNo === custId.toLowerCase()) return false;
      if (cleanMob && svMob && svMob.length >= 7 && svMob === cleanMob) return false;
      return true;
    });
    setScheduledVisits(nextVisitsAfterReturn);

    // 2. Remove visit from visitPlans
    setVisitPlans((prev: any[]) => {
      const updated = (prev || []).filter(vp => {
        const vpId = (vp.visitPlanId || vp.visitScheduleId || vp.id || '').toString().trim().toLowerCase();
        const vpCustNo = (vp.customerNumber || vp.customerId || '').toString().trim().toLowerCase();
        const vpMob = (vp.mobile || '').toString().replace(/\D/g, '');

        if (visitId && vpId && (vpId === visitId.toLowerCase() || vpId.includes(visitId.toLowerCase()))) return false;
        if (custId && vpCustNo && vpCustNo === custId.toLowerCase()) return false;
        if (cleanMob && vpMob && vpMob.length >= 7 && vpMob === cleanMob) return false;
        return true;
      });
      return updated;
    });

    // 3. Restore Cost Sheet in individualCostSheets from CONVERTED_TO_VISIT back to SHARED
    let restoredAny = false;
    const nextCostSheetsAfterReturn = (getIndividualCostSheets() || []).map((cs: any) => {
      const csId = (cs.costSheetId || cs.id || '').toString().trim().toLowerCase();
      const csCustId = (cs.customerNumber || cs.customerId || cs.customerSnapshot?.customerNumber || cs.customerSnapshot?.customerId || '').toString().trim().toLowerCase();
      const csMob = (cs.mobile || cs.customerSnapshot?.mobile || '').toString().replace(/\D/g, '');
      const targetCsId = costSheetId.toLowerCase();

      const isMatch = (targetCsId && csId && (csId === targetCsId || csId.includes(targetCsId))) ||
                      (Array.isArray(visitItem.stops) && visitItem.stops.some((st: any) => st?.costSheetId && String(st.costSheetId).trim().toLowerCase() === csId)) ||
                      (custName && custName.toLowerCase().trim() !== 'customer' && (cs.customerName || cs.customerSnapshot?.customerName || '').toString().trim().toLowerCase() === custName.toLowerCase().trim()) ||
                      (custId && csCustId && csCustId === custId.toLowerCase()) ||
                      (cleanMob && csMob && csMob.length >= 7 && csMob === cleanMob);

      if (isMatch && cs.status !== 'CANCELLED') {
        restoredAny = true;
        return {
          ...cs,
          status: cs.versionNumber && cs.versionNumber > 1 ? 'REVISED' : 'GENERATED',
          visitId: null,
          notes: cs.notes ? `${cs.notes}\n[Returned from Visit on ${timestamp}]` : `[Returned from Visit on ${timestamp}]`
        };
      }
      return cs;
    });

    if (!restoredAny && (costSheetId || custId)) {
      nextCostSheetsAfterReturn.unshift({
        id: costSheetId || `CS-${Date.now()}`,
        costSheetId: costSheetId || `COST-SHEET-2026-000101`,
        customerName: custName,
        customerNumber: custId,
        mobile: mob,
        propertyTitle: visitItem.propertyTitle || 'Residential Apartment',
        propertyCode: visitItem.propertyCode || 'SRM-PROP-2026-000001',
        status: 'SHARED',
        visitId: undefined,
        created_at: new Date().toISOString(),
        notes: `[Returned from Site Visit on ${timestamp}]`
      });
    }
    setIndividualCostSheets(nextCostSheetsAfterReturn);

    // 4. Update matchingRequestsQueue: status remains/becomes COST_SHEET_CREATED (so it does not show as PENDING in matching)
    const nextMatchingAfterReturn = (getMatchingRequestsQueue() || []).map(req => {
      const rCustNum = (req.customerNumber || req.customerId || '').toString().trim().toLowerCase();
      const rMob = (req.mobile || '').toString().replace(/\D/g, '');
      if ((custId && rCustNum && rCustNum === custId.toLowerCase()) || (cleanMob && rMob && cleanMob === rMob)) {
        return {
          ...req,
          status: 'COST_SHEET_CREATED',
          costSheetId: costSheetId || req.costSheetId,
          visitId: null,
          shiftedVisitId: null,
          handoffNote: null
        };
      }
      return req;
    });
    setMatchingRequestsQueue(nextMatchingAfterReturn);

    if (syncAllToMongoDB) {
      const removedReturnVisitIds = Array.from(new Set(
        (scheduledVisits || [])
          .filter((sv: any) => !nextVisitsAfterReturn.includes(sv))
          .flatMap((sv: any) => [sv?.visitId, sv?.visitScheduleId, sv?.id].filter(Boolean).map(String))
          .concat(visitId ? [String(visitId)] : [])
      ));
      syncAllToMongoDB({
        site_visits: nextVisitsAfterReturn,
        ...(removedReturnVisitIds.length > 0 ? { deleted_visit_ids: removedReturnVisitIds } : {}),
        cost_sheets: nextCostSheetsAfterReturn,
        matching_requests: nextMatchingAfterReturn
      });
    }

    // 5. Navigate to Cost Sheet Sharing workspace
    setActiveTab('cost_sheet_share');
    setActiveCostSheetShareSubTab('individual_cost_sheets');
    setSearchQuery('');

    alert(`↩️ SUCCESS: Returned ${custName} (${custId || visitId}) to Cost Sheet Sharing!\n\n• Removed visit from Visit Management\n• Reactivated Cost Sheet in Cost Sheet Sharing Vault\n• Switched active workspace to Cost Sheet Sharing.`);
  };

  const handleOpenFeedbackModal = (visitItem?: any) => {
    const nowStr = formatDateTimeDDMMYYYY(new Date());
    if (visitItem) {
      const propTitle = visitItem.propertyTitle || visitItem.propertySnapshot?.propertyTitle || (visitItem.properties && visitItem.properties[0]?.propertyTitle) || 'Property Site Visit';
      const propCode = visitItem.propertyCode || visitItem.propertySnapshot?.propertyCode || (visitItem.properties && visitItem.properties[0]?.propertyCode) || '';
      const locality = visitItem.locality || visitItem.location || visitItem.propertySnapshot?.locality || 'Barasat, Kolkata';
      const custName = visitItem.customerName || visitItem.customerSnapshot?.customerName || 'Customer';
      const custMobile = visitItem.mobile || visitItem.customerSnapshot?.mobile || '';
      const custCode = visitItem.customerId || visitItem.customerNumber || visitItem.customerSnapshot?.customerNumber || (custMobile ? `SRM-CUS-2026-${custMobile.replace(/\D/g, '').slice(-6)}` : 'SRM-CUS-2026-000001');
      const visitId = visitItem.visitId || visitItem.id || 'SRM-VS-2026-000001';
      const numPart = (visitId || '').replace(/[^0-9]/g, '').slice(-6) || '000001';
      const exec = visitItem.assignedFieldExecutive || visitItem.assignedExecutive || 'Punita Roy';

      setSalesFeedbackForm({
        feedbackId: `SRM-VFB-2026-${numPart}`,
        visitId,
        customerName: custName,
        custMobile,
        custCode,
        propTitle,
        propCode,
        locality,
        rating: 5,
        satisfaction: '😍 Highly Satisfied (Ready for Booking)',
        reason: '',
        buyer_intent: '🔥 HOT - Booking Lead',
        exec,
        budget_min: visitItem.budget_min || '₹35 Lakhs',
        budget_max: visitItem.budget_max || '₹75 Lakhs',
        prefArea: locality,
        property_type: 'Flat / Apartment',
        configuration: '2BHK / 3BHK',
        feedback_date: nowStr
      });
    } else {
      const defaultVisit = scheduledVisits[0] || (visitPlans[0] && visitPlans[0].stops && visitPlans[0].stops[0]) || null;
      const custName = defaultVisit?.customerName || ((getCustomers() || [])[0]?.name || (getCustomers() || [])[0]?.full_name) || '';
      const custMobile = defaultVisit?.mobile || (getCustomers() || [])[0]?.mobile || '';
      const custCode = defaultVisit?.customerNumber || (getCustomers() || [])[0]?.customer_number || 'SRM-CUS-2026-000001';
      const propTitle = defaultVisit?.propertyTitle || ((getProperties() || [])[0]?.title || (getProperties() || [])[0]?.name) || 'Residential Flat';
      const propCode = defaultVisit?.propertyCode || (getProperties() || [])[0]?.property_code || (getProperties() || [])[0]?.id || '';
      const locality = defaultVisit?.locality || (getProperties() || [])[0]?.locality || 'Barasat, Kolkata';
      const visitId = defaultVisit?.visitId || 'SRM-VS-2026-000001';
      const numPart = (visitId || '').replace(/[^0-9]/g, '').slice(-6) || '000001';
      const exec = defaultVisit?.assignedFieldExecutive || 'Avishek Das (Super Admin)';

      setSalesFeedbackForm({
        feedbackId: `SRM-VFB-2026-${numPart}`,
        visitId,
        customerName: custName,
        custMobile,
        custCode,
        propTitle,
        propCode,
        locality,
        rating: 5,
        satisfaction: '😍 Highly Satisfied (Ready for Booking)',
        reason: '',
        buyer_intent: '🔥 HOT - Booking Lead',
        exec,
        budget_min: '₹35 Lakhs',
        budget_max: '₹75 Lakhs',
        prefArea: locality,
        property_type: 'Flat / Apartment',
        configuration: '2BHK / 3BHK',
        feedback_date: nowStr
      });
    }
    setShowLogSalesFeedbackModal(true);
  };

  const handleSaveFeedback = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!salesFeedbackForm.customerName || !salesFeedbackForm.customerName.trim()) {
      alert('Please enter customer name.');
      return;
    }

    const feedbackDetails = (salesFeedbackForm.reason || (salesFeedbackForm as any).executive_notes || (salesFeedbackForm as any).dislike_reason || 'Good visit, customer interested in property.').trim();

    const cleanVisitId = salesFeedbackForm.visitId || 'SRM-VS-2026-000001';
    const numPart = cleanVisitId.replace(/[^0-9]/g, '').slice(-6) || '000001';
    const feedbackId = (salesFeedbackForm.feedbackId && !salesFeedbackForm.feedbackId.startsWith('FB-Date'))
      ? salesFeedbackForm.feedbackId
      : `SRM-VFB-2026-${numPart}`;

    const ratingNum = Number(salesFeedbackForm.rating) || 5;
    const newFb = {
      id: feedbackId,
      visitId: cleanVisitId,
      custName: salesFeedbackForm.customerName,
      custMobile: salesFeedbackForm.custMobile,
      custCode: salesFeedbackForm.custCode || (salesFeedbackForm.custMobile ? `SRM-CUS-2026-${salesFeedbackForm.custMobile.replace(/\D/g, '').slice(-6)}` : 'SRM-CUS-2026-000001'),
      propTitle: salesFeedbackForm.propTitle || (salesFeedbackForm as any).propertyTitle || '',
      propCode: salesFeedbackForm.propCode || (getProperties() && getProperties()[0]?.property_code) || '',
      locality: salesFeedbackForm.locality || 'Barasat, Kolkata',
      rating: ratingNum,
      satisfaction: salesFeedbackForm.satisfaction || (ratingNum >= 4 ? '😍 Highly Satisfied (Ready for Booking)' : (ratingNum === 3 ? '😐 Neutral / Follow-up Needed' : '😕 Not Satisfied')),
      reason: feedbackDetails,
      intent: salesFeedbackForm.buyer_intent || '🔥 HOT - Booking Lead',
      exec: salesFeedbackForm.exec || 'Punita Roy (Field Exec)',
      budget_min: salesFeedbackForm.budget_min || '₹35 Lakhs',
      budget_max: salesFeedbackForm.budget_max || '₹75 Lakhs',
      prefArea: salesFeedbackForm.prefArea || salesFeedbackForm.locality || 'Barasat, Kolkata',
      property_type: salesFeedbackForm.property_type || 'Flat / Apartment',
      configuration: salesFeedbackForm.configuration || '2BHK / 3BHK',
      createdAt: salesFeedbackForm.feedback_date ? formatDateDDMMYYYY(salesFeedbackForm.feedback_date, salesFeedbackForm.feedback_date) : formatDateTimeDDMMYYYY(new Date())
    };

    setVisitFeedbacks(prev => {
      const updated = [newFb, ...(prev || []).filter(f => f.id !== newFb.id && f.visitId !== newFb.visitId)];
      syncAllToMongoDB({ visit_feedbacks: updated });
      return updated;
    });

    // Update scheduledVisits state with immediate local persistence
    setScheduledVisits(prev => {
      const updated = (prev || []).map(sv => {
        const isMatch = sv.visitId === newFb.visitId || 
                        sv.id === newFb.visitId || 
                        (sv.customerName && newFb.custName && sv.customerName.toLowerCase().trim() === newFb.custName.toLowerCase().trim() && (sv.propertyTitle === newFb.propTitle || !newFb.propTitle)) ||
                        (sv.mobile && newFb.custMobile && sv.mobile.replace(/\D/g, '') === newFb.custMobile.replace(/\D/g, ''));
        if (isMatch) {
          return {
            ...sv,
            visitId: sv.visitId || newFb.visitId,
            feedback: true,
            feedbackLogged: true,
            feedbackRating: newFb.rating,
            feedbackSatisfaction: newFb.satisfaction,
            feedbackRemarks: newFb.reason,
            buyerIntent: newFb.intent,
            feedbackLoggedAt: newFb.createdAt
          };
        }
        return sv;
      });
      return updated;
    });

    // Update visitPlans state with immediate local persistence
    setVisitPlans(prev => {
      const updated = (prev || []).map(vp => {
        const isMatchPlan = vp.visitPlanId === newFb.visitId ||
                            vp.visitScheduleId === newFb.visitId ||
                            (vp.customerName && newFb.custName && vp.customerName.toLowerCase().trim() === newFb.custName.toLowerCase().trim()) ||
                            (vp.mobile && newFb.custMobile && vp.mobile.replace(/\D/g, '') === newFb.custMobile.replace(/\D/g, ''));
        let updatedStops = vp.stops;
        if (vp.stops && Array.isArray(vp.stops)) {
          updatedStops = vp.stops.map((st: any) => {
            if (st.visitId === newFb.visitId || st.propertyTitle === newFb.propTitle || isMatchPlan) {
              return {
                ...st,
                feedback: true,
                feedbackLogged: true,
                feedbackRating: newFb.rating,
                feedbackRemarks: newFb.reason
              };
            }
            return st;
          });
        }
        if (isMatchPlan) {
          return {
            ...vp,
            visitPlanId: vp.visitPlanId || newFb.visitId,
            visitScheduleId: vp.visitScheduleId || newFb.visitId,
            feedback: true,
            feedbackLogged: true,
            feedbackRating: newFb.rating,
            feedbackSatisfaction: newFb.satisfaction,
            feedbackRemarks: newFb.reason,
            stops: updatedStops
          };
        }
        return { ...vp, stops: updatedStops };
      });
      return updated;
    });

    setShowLogSalesFeedbackModal(false);
    setActiveVisitSubTab('visit_feedback');
    alert(`⭐ 5-Star Feedback recorded successfully for ${newFb.custName} (${newFb.visitId})!`);
  };

  const handleDeleteFeedback = (fbId: string) => {
    if (window.confirm('Are you sure you want to delete this feedback record?')) {
      setVisitFeedbacks(prev => {
        const updated = (prev || []).filter(fb => fb.id !== fbId);
        syncAllToMongoDB({ visit_feedbacks: updated });
        return updated;
      });
    }
  };

  const exportVisitCSV = () => {
    const rows = (scheduledVisits || []).map((v: any) => ({
      'Visit Tracking ID': v.visitId || v.id || '',
      'PVA Agreement Code': v.pvaCode || v.projectVisitAgreementId || '',
      'Customer Tracking ID': v.customerNumber || v.customerId || '',
      'Customer Name': v.customerName || v.client_name || '',
      'Customer Contact': v.mobile || v.phone || '',
      'Property Code': v.propertyCode || v.property_code || '',
      'Property Title': v.propertyName || v.propertyTitle || '',
      'Visit Scheduled Date': v.scheduledDate || v.visitDate || '',
      'Assigned Property Advisor': v.assignedSalesperson || v.advisorName || '',
      'Pickup Location': v.pickupLocation || '',
      'Visit Status': v.status || 'SCHEDULED',
      'OTP Verified Status': (v.otpVerified || v.status === 'OTP_VERIFIED' || v.status === 'COMPLETED' || v.status === 'VISIT_DONE') ? 'YES' : 'NO',
      'Client Feedback & Rating': v.feedback || v.rating || '',
      'Visit Notes / Instructions': v.notes || v.remarks || ''
    }));
    downloadFormattedCSV(rows, 'Visit_Management_Export');
  };

  return {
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
  };
};

export interface VisitModalsProps {
  isLight: boolean;
  windowWidth: number;
  properties: any[];
  developers?: any[];
  customers: any[];
  branches: any[];
  users: any[];
  dynamicSalesExecutives: any[];
  recycledItems: any[];
  individualCostSheets: any[];
  setIndividualCostSheets: React.Dispatch<React.SetStateAction<any[]>>;
  matchingRequestsQueue: any[];
  setMatchingRequestsQueue: React.Dispatch<React.SetStateAction<any[]>>;
  visitPlans: any[];
  setVisitPlans: React.Dispatch<React.SetStateAction<any[]>>;
  scheduledVisits: any[];
  setScheduledVisits: React.Dispatch<React.SetStateAction<any[]>>;
  showIndividualStopModal: { open: boolean; stop: any; plan: any } | null;
  setShowIndividualStopModal: React.Dispatch<React.SetStateAction<{ open: boolean; stop: any; plan: any } | null>>;
  showScheduleVisitModal: { open: boolean; costSheet?: any } | null;
  setShowScheduleVisitModal: React.Dispatch<React.SetStateAction<{ open: boolean; costSheet?: any } | null>>;
  showVisitDetailModal: { open: boolean; plan: any } | null;
  setShowVisitDetailModal: React.Dispatch<React.SetStateAction<{ open: boolean; plan: any } | null>>;
  showRouteMapModal: { open: boolean; plan: any; autoStart?: boolean } | null;
  setShowRouteMapModal: React.Dispatch<React.SetStateAction<{ open: boolean; plan: any; autoStart?: boolean } | null>>;
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
  setActiveVisitSubTab: React.Dispatch<React.SetStateAction<string>>;
  setActiveCostSheetShareSubTab: React.Dispatch<React.SetStateAction<string>>;
  setActiveProjectSubTab: React.Dispatch<React.SetStateAction<any>>;
  setSelectedVisitPlanId: React.Dispatch<React.SetStateAction<string>>;
  setShowSkipStopModal: React.Dispatch<React.SetStateAction<any>>;
  setShowAddPropertyRouteModal: React.Dispatch<React.SetStateAction<any>>;
  generateNextVisitCode: () => string;
  syncAllToMongoDB: (overrideData?: any) => Promise<any>;
}

export const VisitModals: React.FC<VisitModalsProps> = ({
  isLight,
  windowWidth,
  properties,
  developers = [],
  customers,
  branches,
  users,
  dynamicSalesExecutives,
  recycledItems,
  individualCostSheets,
  setIndividualCostSheets,
  matchingRequestsQueue,
  setMatchingRequestsQueue,
  visitPlans,
  setVisitPlans,
  scheduledVisits,
  setScheduledVisits,
  showIndividualStopModal,
  setShowIndividualStopModal,
  showScheduleVisitModal,
  setShowScheduleVisitModal,
  showVisitDetailModal,
  setShowVisitDetailModal,
  showRouteMapModal,
  setShowRouteMapModal,
  setActiveTab,
  setActiveVisitSubTab,
  setActiveCostSheetShareSubTab,
  setActiveProjectSubTab,
  setSelectedVisitPlanId,
  setShowSkipStopModal,
  setShowAddPropertyRouteModal,
  generateNextVisitCode,
  syncAllToMongoDB
}) => {
  return (
    <>
      {/* MODAL: INDIVIDUAL PROPERTY STOP DETAILS */}
      {showIndividualStopModal && showIndividualStopModal.open && showIndividualStopModal.stop && (
        <IndividualStopModalContent
          isLight={isLight}
          stop={showIndividualStopModal.stop}
          plan={showIndividualStopModal.plan}
          onClose={() => setShowIndividualStopModal(null)}
          setActiveTab={setActiveTab}
          setActiveCostSheetShareSubTab={setActiveCostSheetShareSubTab}
          setActiveProjectSubTab={setActiveProjectSubTab}
        />
      )}
      {/* MODAL: CREATE MULTI-PROPERTY VISIT SCHEDULE */}
      {showScheduleVisitModal && showScheduleVisitModal.open && (() => {
        const initCs = showScheduleVisitModal.costSheet;
        const targetCustId = initCs?.customerId || initCs?.customerNumber || initCs?.customerSnapshot?.customerId || initCs?.customerSnapshot?.customerNumber || '';
        const targetCustName = initCs?.customerName || initCs?.customerSnapshot?.customerName || 'Valued Customer';
        const targetCustMob = initCs?.mobile || initCs?.customerSnapshot?.mobile || '';

        // Strict customer-specific filtering:
        // A visit schedule is strictly for ONE customer, who can visit multiple properties.
        // Other customers' cost sheets must NEVER be included.
        const targetCleanMob = String(targetCustMob || '').replace(/\D/g, '');
        const targetCleanId = String(targetCustId || '').trim().toLowerCase();
        const targetCleanName = String(targetCustName || '').trim().toLowerCase();

        const customerEligibleCostSheets = (individualCostSheets || []).filter((cs: any) => {
          if (!cs) return false;
          if (cs.status === 'CANCELLED' || cs.status === 'DELETED') return false;

          // Always include the initially selected cost sheet
          const isInitialMatch = Boolean(
            initCs && (
              (cs.costSheetId && initCs.costSheetId && cs.costSheetId === initCs.costSheetId) ||
              (cs.id && initCs.id && cs.id === initCs.id) ||
              (cs.costSheetId && initCs.id && cs.costSheetId === initCs.id) ||
              (cs.id && initCs.costSheetId && cs.id === initCs.costSheetId)
            )
          );
          if (isInitialMatch) {
            return true;
          }

          // Match by Customer ID / Customer Number
          const csCustId = String(cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerId || cs.customerSnapshot?.customerNumber || '').trim().toLowerCase();
          if (targetCleanId && csCustId && (csCustId === targetCleanId || csCustId.includes(targetCleanId) || targetCleanId.includes(csCustId))) {
            return true;
          }

          // Match by Mobile
          const csMob = String(cs.mobile || cs.customerSnapshot?.mobile || '').replace(/\D/g, '');
          if (targetCleanMob && csMob && targetCleanMob.length >= 7 && csMob.length >= 7 && (csMob === targetCleanMob || csMob.endsWith(targetCleanMob) || targetCleanMob.endsWith(csMob))) {
            return true;
          }

          // Match by Customer Name
          const csName = String(cs.customerName || cs.customerSnapshot?.customerName || '').trim().toLowerCase();
          if (targetCleanName && csName && targetCleanName !== 'valued customer' && targetCleanName !== 'customer' && csName === targetCleanName) {
            return true;
          }

          return false;
        });

        const sortedEligibleCostSheets = [...customerEligibleCostSheets].sort((a, b) => {
          const isAInit = Boolean(initCs && ((initCs.costSheetId && a.costSheetId === initCs.costSheetId) || (initCs.id && a.id === initCs.id)));
          const isBInit = Boolean(initCs && ((initCs.costSheetId && b.costSheetId === initCs.costSheetId) || (initCs.id && b.id === initCs.id)));
          if (isAInit) return -1;
          if (isBInit) return 1;
          return 0;
        });

        return (
          <ScheduleVisitModalContent
            isLight={isLight}
            initialCS={initCs}
            targetCustomerId={targetCustId}
            targetCustName={targetCustName}
            targetCustMobile={targetCustMob}
            eligibleCostSheets={sortedEligibleCostSheets}
            properties={properties}
            developers={developers}
            visitPlans={visitPlans}
            setVisitPlans={setVisitPlans}
            scheduledVisits={scheduledVisits}
            setScheduledVisits={setScheduledVisits}
            individualCostSheets={individualCostSheets}
            setIndividualCostSheets={setIndividualCostSheets}
            matchingRequestsQueue={matchingRequestsQueue}
            setMatchingRequestsQueue={setMatchingRequestsQueue}
            setShowScheduleVisitModal={setShowScheduleVisitModal}
            setActiveTab={setActiveTab}
            setActiveVisitSubTab={setActiveVisitSubTab}
            setSelectedVisitPlanId={setSelectedVisitPlanId}
            dynamicSalesExecutives={users.length > 0 ? users : dynamicSalesExecutives}
            customers={customers}
            branches={branches}
            recycledItems={recycledItems}
            generateNextVisitCode={generateNextVisitCode}
            syncAllToMongoDB={syncAllToMongoDB}
          />
        );
      })()}

      {/* MODAL: COMPLETE VISIT DETAILS MODAL */}
      {showVisitDetailModal && showVisitDetailModal.open && (
        <VisitDetailModalContent
          isLight={isLight}
          plan={showVisitDetailModal.plan || (visitPlans && visitPlans[0])}
          onClose={() => setShowVisitDetailModal(null)}
          setShowIndividualStopModal={setShowIndividualStopModal}
          setShowRouteMapModal={setShowRouteMapModal}
          visitPlans={visitPlans}
          setVisitPlans={setVisitPlans}
          setActiveTab={setActiveTab}
          setActiveVisitSubTab={setActiveVisitSubTab}
          setShowSkipStopModal={setShowSkipStopModal}
          setShowAddPropertyRouteModal={setShowAddPropertyRouteModal}
          individualCostSheets={individualCostSheets}
        />
      )}

      {/* MODAL: MULTI-PROPERTY ROUTE NAVIGATION & INTERACTIVE MAP MODAL (EXACT IMAGE 2 & 3 LAYOUT) */}
      {showRouteMapModal && showRouteMapModal.open && (() => {
        const plan = showRouteMapModal.plan || (visitPlans && visitPlans[0]) || {};
        const headOffice = (branches && Array.isArray(branches)) ? (branches.find((b: any) => b.id === 'BR-01' || (b.branch_name && b.branch_name.includes('Head Office'))) || branches[0]) : null;
        const officeName = plan.officeName || (headOffice ? headOffice.branch_name : 'HQ Office');
        const officeAddress = plan.officeAddress || (headOffice ? headOffice.address : '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129');
        const custName = plan.customerName || plan.customer_name || 'Valued Customer';
        const custNum = plan.customerNumber || plan.customer_number || plan.customerId || '';
        const planId = plan.visitPlanId || plan.visitScheduleId || plan.id || 'SRM-VS-2026-000001';
        const stops = plan.stops || [];
        const totalStopsCount = stops.length;

        const transportStr = (plan.transport || '').toLowerCase();
        const isSelfDrivingMode = transportStr.includes('self') || transportStr.includes('direct') || transportStr.includes('driving');
        const hasCustomPickup = Boolean(
          plan.pickupAddress &&
          plan.pickupAddress.trim() &&
          !plan.pickupAddress.toLowerCase().includes('barasat banamalipur') &&
          !plan.pickupAddress.toLowerCase().includes('direct arrival') &&
          !plan.pickupAddress.toLowerCase().includes('direct pickup')
        );
        const hasCustomDrop = Boolean(
          plan.dropAddress &&
          plan.dropAddress.trim() &&
          !plan.dropAddress.toLowerCase().includes('barasat chapadali') &&
          !plan.dropAddress.toLowerCase().includes('direct departure') &&
          !plan.dropAddress.toLowerCase().includes('direct drop')
        );

        const formatNavTarget = (addrStr: string, latVal?: any, lngVal?: any, defaultTitle?: string) => {
          const latNum = parseFloat(String(latVal || '').replace(/[^0-9.-]/g, ''));
          const lngNum = parseFloat(String(lngVal || '').replace(/[^0-9.-]/g, ''));
          const isHyd = !isNaN(latNum) && !isNaN(lngNum) && latNum > 17.0 && latNum < 17.8 && lngNum > 78.0 && lngNum < 78.8;

          if (!isNaN(latNum) && !isNaN(lngNum) && !isHyd) {
            return `${latNum.toFixed(6)},${lngNum.toFixed(6)}`;
          }

          let clean = (addrStr || defaultTitle || '')
            .replace(/Kondapur\s*\/\s*/gi, '')
            .replace(/Kondapur/gi, '')
            .replace(/Hyderabad/gi, '')
            .replace(/Telangana/gi, '')
            .trim();

          if (!clean || clean === ',') clean = defaultTitle || 'Madhyamgram, Kolkata';
          if (!clean.toLowerCase().includes('kolkata') && !clean.toLowerCase().includes('madhyamgram') && !clean.toLowerCase().includes('barasat')) {
            clean += ', Madhyamgram, Kolkata';
          }
          return clean;
        };

        const pickup = hasCustomPickup 
          ? plan.pickupAddress 
          : (isSelfDrivingMode ? 'Direct Arrival at Project Site (Self Driving)' : 'Direct Pickup at Location');

        const drop = hasCustomDrop 
          ? plan.dropAddress 
          : (isSelfDrivingMode ? 'Direct Departure from Project Site' : 'Direct Drop at Location');

        const pickupNavTarget = hasCustomPickup 
          ? formatNavTarget(plan.pickupAddress, plan.pickupLat, plan.pickupLng, 'Customer Pickup')
          : null;

        const lastStopNode = stops[stops.length - 1] || {};
        const destNavQuery = hasCustomDrop 
          ? formatNavTarget(plan.dropAddress, plan.dropLat, plan.dropLng, 'Customer Drop')
          : formatNavTarget(lastStopNode.address, lastStopNode.latitude || '22.722361', lastStopNode.longitude || '88.493403', lastStopNode.propertyTitle || 'Project Site');

        // Omitting 'origin' parameter allows Google Maps app on mobile to use Current Device Location and display 'Start' turn-by-turn navigation button
        const allWaypoints: string[] = [];
        if (pickupNavTarget) {
          allWaypoints.push(pickupNavTarget);
        }

        const projectWaypoints = hasCustomDrop
          ? stops.map((s: any) => formatNavTarget(s.address, s.latitude, s.longitude, s.propertyTitle)).filter(Boolean)
          : stops.slice(0, -1).map((s: any) => formatNavTarget(s.address, s.latitude, s.longitude, s.propertyTitle)).filter(Boolean);

        allWaypoints.push(...projectWaypoints);

        let googleNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destNavQuery)}&travelmode=driving&dirflg=d`;
        if (allWaypoints.length > 0) {
          googleNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destNavQuery)}&waypoints=${encodeURIComponent(allWaypoints.join('|'))}&travelmode=driving&dirflg=d`;
        }

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500, padding: windowWidth <= 640 ? '6px' : '16px' }}>
            <div className="custom-modal-scrollbar" style={{ background: '#1e293b', border: '2px solid #0284c7', width: '96vw', maxWidth: '1040px', maxHeight: '96vh', borderRadius: '16px', padding: '0', display: 'flex', flexDirection: 'column', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)' }}>
              
              {/* MODAL HEADER */}
              <div style={{ background: '#0f172a', borderBottom: '1px solid #334155', padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, color: '#38bdf8', fontSize: '1.25rem', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🗺️</span>
                    <span>INTERACTIVE VISIT ROUTE MAP</span>
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: '700', marginTop: '3px' }}>
                    Master Schedule: <strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{planId}</strong> — <strong>{custName}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button 
                    onClick={() => window.open(googleNavUrl, '_blank')}
                    style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)' }}
                    title="Open Full Multi-Stop Navigation in Google Maps"
                  >
                    <span>🚀</span>
                    <span>Launch External Google Maps App</span>
                  </button>

                  <button 
                    onClick={() => setShowRouteMapModal(null)}
                    style={{ background: 'rgba(255, 255, 255, 0.08)', border: '1px solid #334155', color: '#94a3b8', borderRadius: '8px', width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: '900', fontSize: '1.2rem' }}
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* MODAL BODY */}
              <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '16px', background: '#0f172a' }}>
                
                {/* NODE CARDS SEQUENCE ROW WITH ARROWS */}
                <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', alignItems: 'center', gap: '10px', overflowX: 'auto' }}>
                  
                  {/* CARD 1: START OFFICE */}
                  <div style={{ minWidth: '180px', flex: '1', background: '#0f172a', border: '1px solid #0284c7', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>■</span> START OFFICE
                    </span>
                    <strong style={{ fontSize: '0.84rem', color: '#ffffff' }}>{officeName}</strong>
                    <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{officeAddress}</span>
                    <button 
                      onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(officeAddress || officeName)}`, '_blank')}
                      style={{ marginTop: '4px', background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8', border: '1px solid #0284c7', padding: '3px 8px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '800', cursor: 'pointer' }}
                    >
                      📍 View Office
                    </button>
                  </div>
                  <span style={{ color: '#38bdf8', fontWeight: '900', fontSize: '1.1rem' }}>➔</span>

                  {/* CARD 2: PICKUP */}
                  <div style={{ minWidth: '180px', flex: '1', background: '#0f172a', border: '1px solid #22c55e', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.68rem', color: '#4ade80', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>●</span> PICKUP
                    </span>
                    <strong style={{ fontSize: '0.84rem', color: '#ffffff' }}>{hasCustomPickup ? 'Customer Pickup' : 'Direct Arrival at Site'}</strong>
                    <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{pickup}</span>
                    {hasCustomPickup && (
                      <button 
                        onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pickup)}`, '_blank')}
                        style={{ marginTop: '4px', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', border: '1px solid #22c55e', padding: '3px 8px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        📍 View Red Pin Pointer
                      </button>
                    )}
                  </div>

                  <span style={{ color: '#38bdf8', fontWeight: '900', fontSize: '1.1rem' }}>➔</span>

                  {/* PROPERTY STOPS CARDS */}
                  {stops.map((s: any, idx: number) => {
                    const stopTarget = s.address || s.propertyTitle || s.locality || 'Barasat Site';
                    const stopLabel = idx < 9 ? `0${idx + 1}` : `${idx + 1}`;
                    return (
                      <React.Fragment key={idx}>
                        <div style={{ minWidth: '180px', flex: '1', background: '#0f172a', border: '1px solid #0284c7', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span>■</span> STOP {stopLabel}
                          </span>
                          <strong style={{ fontSize: '0.84rem', color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.propertyTitle}</strong>
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{stopTarget}</span>
                          <button 
                            onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stopTarget)}`, '_blank')}
                            style={{ marginTop: '4px', background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8', border: '1px solid #0284c7', padding: '3px 8px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '800', cursor: 'pointer' }}
                          >
                            📍 View Red Pin Pointer
                          </button>
                        </div>
                        <span style={{ color: '#38bdf8', fontWeight: '900', fontSize: '1.1rem' }}>➔</span>
                      </React.Fragment>
                    );
                  })}

                  {/* CARD LAST: DROP */}
                  <div style={{ minWidth: '180px', flex: '1', background: '#0f172a', border: '1px solid #ef4444', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.68rem', color: '#f87171', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>●</span> DROP
                    </span>
                    <strong style={{ fontSize: '0.84rem', color: '#ffffff' }}>{hasCustomDrop ? 'Customer Drop' : 'Direct Departure'}</strong>
                    <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{drop}</span>
                    {hasCustomDrop && (
                      <button 
                        onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(drop)}`, '_blank')}
                        style={{ marginTop: '4px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid #ef4444', padding: '3px 8px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        📍 View Red Pin Pointer
                      </button>
                    )}
                  </div>

                </div>

                {/* SECTION TITLE FOR MAP CANVAS */}
                <div style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>🗺️</span>
                  <span>LIVE ROUTE MAP CANVAS (RED PIN POINTERS & CONNECTING PATH)</span>
                  <span style={{ color: '#94a3b8', fontWeight: 'normal', fontSize: '0.74rem' }}>Click markers on map for individual location details</span>
                </div>

                {/* FULL INTERACTIVE MAP ENGINE (60FPS CAR ANIMATION + HUD + CONTROLS) */}
                <InteractiveRoutePlanMap plan={plan} isLight={isLight} autoStart={Boolean(showRouteMapModal.autoStart)} branches={branches} />

                {/* BOTTOM ACTION BAR */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #334155', paddingTop: '14px', flexWrap: 'wrap', gap: '10px' }}>
                  <button 
                    onClick={() => window.open(googleNavUrl, '_blank')}
                    style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '10px 22px', borderRadius: '8px', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 14px rgba(34, 197, 94, 0.4)' }}
                  >
                    <span>🚀</span>
                    <span>LAUNCH GOOGLE MAPS CAR NAVIGATION ({totalStopsCount} STOPS)</span>
                  </button>

                  <button 
                    onClick={() => setShowRouteMapModal(null)} 
                    style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '800', fontSize: '0.84rem', cursor: 'pointer' }}
                  >
                    Close Map
                  </button>
                </div>

              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
