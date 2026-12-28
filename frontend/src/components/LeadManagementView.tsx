import React, { useState, useEffect } from 'react';
import { GitMerge, Calendar, Sparkles, UserPlus, Search, X, ArrowDown, ArrowLeft } from 'lucide-react';
import { reserveNextCodeFromBackend } from '../utils/sequenceService';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

const cleanExecutiveName = (val?: string): string => {
  if (!val) return 'Avishek Das (Super Admin)';
  const str = String(val).trim();
  return str.split(/\s+[—\-]\s+/)[0].trim();
};

export const getLocalTodayDateStr = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const LEAD_SOURCE_CHANNELS = [
  'Facebook',
  'Google Ads',
  'Website',
  '99acres',
  'MagicBricks',
  'Housing.com',
  'Direct Intake / Inbound Call',
  'Referral',
  'Walk-in Visitor',
  'Others'
] as const;

export type LeadSourceChannel = typeof LEAD_SOURCE_CHANNELS[number];

export const normalizeLeadSourceChannel = (rawSource?: string): LeadSourceChannel => {
  const s = String(rawSource || '').trim().toLowerCase();
  if (!s) return 'Others';
  if (s.includes('facebook') || s.includes('meta') || s.includes('instagram') || s === 'fb') return 'Facebook';
  if (s.includes('google') || s.includes('adwords') || s.includes('gads')) return 'Google Ads';
  if (s.includes('website') || s === 'web' || s.includes('web portal') || s.includes('swaramayi.com')) return 'Website';
  if (s.includes('99acres') || s.includes('99acrs') || s.includes('99 acres')) return '99acres';
  if (s.includes('magicbricks') || s.includes('magic bricks')) return 'MagicBricks';
  if (s.includes('housing')) return 'Housing.com';
  if (s.includes('direct intake') || s.includes('inbound call') || s.includes('inbound') || s === 'direct') return 'Direct Intake / Inbound Call';
  if (s.includes('referral') || s.includes('partner') || s.includes('developer')) return 'Referral';
  if (s.includes('walk-in') || s.includes('walk in') || s.includes('walkin') || s.includes('visitor')) return 'Walk-in Visitor';
  return 'Others';
};

export const normalizeLeadDispCode = (raw?: any): string => {
  const val = String(raw || '').trim().toUpperCase().replace(/[\s\-]+/g, '_');
  if (!val) return '';
  if (val.includes('CALL_BACK') || val.includes('CALLBACK')) return 'CALL_BACK_LATER';
  if (val.includes('NO_RESPONSE') || val.includes('UNANSWERED') || val === 'NO_ANSWER') return 'NO_RESPONSE';
  if (val.includes('NOT_INTERESTED')) return 'NOT_INTERESTED';
  if (val.includes('PENDING_CALL')) return 'PENDING_CALL';
  if (val === 'CONNECTED_INTERESTED' || val === 'INTERESTED') return val;
  return val;
};

export const resolveLeadDispositionUpdate = (
  rawDisposition?: string,
  followupDate?: string,
  followupTime?: string,
  followupRemarks?: string,
  existingNextFollowup?: string,
  customNextAction?: string
) => {
  const disp = normalizeLeadDispCode(rawDisposition) || 'QUALIFICATION_DRAFT';

  const defaultNextActionMap: Record<string, string> = {
    CALL_BACK_LATER: 'Callback Scheduled',
    NO_RESPONSE: 'Retry Call',
    NOT_INTERESTED: 'Nurture / Re-engage',
    PENDING_CALL: 'Call Lead',
    CONNECTED_INTERESTED: 'Complete Qualification (Steps 3-9)',
    INTERESTED: 'Complete Qualification (Steps 3-9)',
    QUALIFICATION_DRAFT: 'Resume Qualification'
  };

  const hasFollowupWindow = ['CALL_BACK_LATER', 'NO_RESPONSE', 'PENDING_CALL'].includes(disp);
  let nextFollowupStr = existingNextFollowup || '';
  if (hasFollowupWindow) {
    if (followupDate && String(followupDate).trim()) {
      const cleanDate = String(followupDate).trim().slice(0, 10);
      const cleanTime = (followupTime && String(followupTime).trim()) || '11:00';
      nextFollowupStr = `${cleanDate}T${cleanTime}`;
    }
  } else if (followupDate && String(followupDate).trim() && customNextAction) {
    const cleanDate = String(followupDate).trim().slice(0, 10);
    const cleanTime = (followupTime && String(followupTime).trim()) || '11:00';
    nextFollowupStr = `${cleanDate}T${cleanTime}`;
  }

  const isPendingCall = disp === 'PENDING_CALL';

  return {
    lead_status: disp,
    call_disposition: disp,
    is_pending_call: isPendingCall,
    status: disp === 'QUALIFICATION_DRAFT' ? 'DRAFT' : disp,
    next_followup: nextFollowupStr || undefined,
    next_followup_time: hasFollowupWindow ? ((followupTime && String(followupTime).trim()) || '11:00') : undefined,
    next_action: (customNextAction && customNextAction.trim()) || defaultNextActionMap[disp] || 'Contact Customer',
    followup_remarks: (followupRemarks && String(followupRemarks).trim()) || ''
  };
};

export const matchesLeadInboxTab = (l: any, tabId: string, todayStr: string = getLocalTodayDateStr()): boolean => {
  if (!l) return false;
  const st = normalizeLeadDispCode(l.lead_status);
  const disp = normalizeLeadDispCode(l.call_disposition);
  const effectiveDisp = disp || st;
  const nf = String(l.next_followup || '').trim();
  const isClosed = ['NOT_INTERESTED', 'LOST', 'CANCELLED', 'CONVERTED'].includes(st);
  const isToday = Boolean(nf && nf.startsWith(todayStr) && !isClosed);
  const nfDate = nf ? nf.slice(0, 10) : '';
  const isOverdue = Boolean(nf && !isClosed && !nf.startsWith(todayStr) && (nfDate < todayStr || (!isNaN(new Date(nf).getTime()) && new Date(nf) < new Date())));

  switch (tabId) {
    case 'unassigned':
      return !l.assigned_employee_id || l.assigned_employee_id === 'Unassigned';
    case 'my_leads':
      return l.assigned_employee_id === 'USR-01' || Boolean(l.assigned_employee_name?.includes('Avishek'));
    case 'created_today': {
      if (l.is_new_today || st === 'NEW_LEAD' || st === 'NEW' || st === 'FRESH') return true;
      const rawCreated = l.created_at || l.createdAt || l.created_date || l.date;
      if (!rawCreated) return false;
      const s = String(rawCreated);
      if (s.includes(todayStr)) return true;
      const d = new Date(rawCreated);
      return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === todayStr;
    }
    case 'today_followups':
      return isToday;
    case 'overdue_followups':
      return isOverdue;
    case 'nurture':
      return st === 'NURTURE' || st === 'RECYCLE';
    case 'interested':
      return ['INTERESTED', 'CONNECTED_INTERESTED'].includes(st) || ['INTERESTED', 'CONNECTED_INTERESTED'].includes(disp);
    case 'not_interested':
      return effectiveDisp === 'NOT_INTERESTED';
    case 'no_response':
      return effectiveDisp === 'NO_RESPONSE';
    case 'call_back_later':
      return effectiveDisp === 'CALL_BACK_LATER';


    case 'pending_call':
      return effectiveDisp === 'PENDING_CALL';
    case 'visit':
      return ['VISIT_PLANNED', 'VISIT_COMPLETED'].includes(st);
    case 'converted':
      return ['CONVERTED', 'BOOKING_PROCESS'].includes(st);
    case 'lost_closed':
      return ['LOST', 'CANCELLED'].includes(st);
    default:
      return true;
  }
};

interface LeadManagementViewProps {
  isLight: boolean;
  windowWidth: number;
  leadViewMode: 'inbox' | 'pipeline' | 'calendar' | 'analytics';
  setLeadViewMode: React.Dispatch<React.SetStateAction<'inbox' | 'pipeline' | 'calendar' | 'analytics'>>;
  setShowLeadModal: (val: boolean) => void;
  leadsList: any[];
  leadInboxTab: string;
  setLeadInboxTab: (tab: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  leadSourceFilter: string;
  setLeadSourceFilter: (val: string) => void;
  leadPriorityFilter: string;
  setLeadPriorityFilter: (val: string) => void;
  matchesSearchQuery: (item: any, query: string) => boolean;
  setShowLead360Drawer: (val: any) => void;
  openIdDetailsModal: (id: string, type: string) => void;
  maskPhone: (phone: string) => string;
  formatIndianRupees: (amount: number) => string;
  setShowCallDispositionModal: (val: any) => void;
  customers: any[];
  setSelectedCust: (cust: any) => void;
  setActiveTab: (tab: string) => void;
  setShowTransferLeadModal: (val: any) => void;
  setActiveCostSheetShareSubTab: (subTab: string) => void;
  isMobile: boolean;
  setIsMobileSidebarOpen: (val: boolean) => void;
  handleOpenResumeQualification?: (lead: any) => void;
  handleOpenLeadModal?: () => void;
  isSuperAdmin?: boolean;
  setLeadsList?: React.Dispatch<React.SetStateAction<any[]>>;
  setCustomers?: React.Dispatch<React.SetStateAction<any[]>>;
  onRecycleItem?: (itemData: any) => void;
  recycledItems?: any[];
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  scheduledVisits?: any[];
  visitPlans?: any[];
  projectVisitAgreements?: any[];
  bookings?: any[];
}

export const LeadManagementView: React.FC<LeadManagementViewProps> = ({
  isLight,
  windowWidth,
  leadViewMode,
  setLeadViewMode,
  setShowLeadModal,
  leadsList = [],
  setLeadsList,
  setCustomers,
  onRecycleItem,
  recycledItems = [],
  syncAllToMongoDB,
  scheduledVisits = [],
  visitPlans = [],
  projectVisitAgreements = [],
  bookings = [],
  isSuperAdmin = false,
  leadInboxTab,
  setLeadInboxTab,
  searchQuery,
  setSearchQuery,
  leadSourceFilter,
  setLeadSourceFilter,
  leadPriorityFilter,
  setLeadPriorityFilter,
  matchesSearchQuery,
  setShowLead360Drawer,
  openIdDetailsModal,
  maskPhone,
  formatIndianRupees,
  setShowCallDispositionModal,
  customers = [],
  setSelectedCust,
  setActiveTab,
  setShowTransferLeadModal,
  setActiveCostSheetShareSubTab,
  isMobile,
  setIsMobileSidebarOpen,
  handleOpenResumeQualification,
  handleOpenLeadModal,
}) => {
  const uniqueLeadsList = React.useMemo<any[]>(() => {
    return Array.from(
      leadsList.reduce((map: Map<string, any>, item: any) => {
        const key = item.customer_number || item.customer_id || (item.mobile ? item.mobile.replace(/[^0-9]/g, '') : item.id);
        if (!map.has(key)) {
          map.set(key, item);
        }
        return map;
      }, new Map<string, any>()).values()
    );
  }, [leadsList]);

  // LEADS ACTIVE IN LEAD MANAGEMENT VAULT (EXCLUDES LEADS THAT FILLED ALL 9 STEPS & SENT TO MATCHING MANAGEMENT)
  const activeVaultLeadsList = React.useMemo<any[]>(() => {
    const custNumbers = new Set<string>();
    const custMobiles = new Set<string>();
    (customers || []).forEach((c: any) => {
      if (!c) return;
      const cn = String(c.customer_number || '').trim().toLowerCase();
      const cm = String(c.mobile || c.phone || '').replace(/\D/g, '');
      if (cn) custNumbers.add(cn);
      if (cm.length >= 10) custMobiles.add(cm.slice(-10));
    });

    return uniqueLeadsList.filter((l: any) => {
      const st = String(l.lead_status || '').toUpperCase();
      if (st === 'MATCHING_DONE') return false;
      if (st === 'MATCHING_PENDING' && l.matching_id) {
        const lCn = String(l.customer_number || '').trim().toLowerCase();
        const lMob = String(l.mobile || l.phone || '').replace(/\D/g, '');
        const lMob10 = lMob.length >= 10 ? lMob.slice(-10) : lMob;
        const hasCustomer = (lCn && custNumbers.has(lCn)) || (lMob10.length >= 7 && custMobiles.has(lMob10));
        if (hasCustomer) return false;
      }
      return true;
    });
  }, [uniqueLeadsList, customers]);

  const dynamicLeadSources = React.useMemo(() => {
    const set = new Set<string>(LEAD_SOURCE_CHANNELS);
    (leadsList || []).forEach((l: any) => {
      const raw = String(l?.source || l?.lead_source || '').trim();
      if (raw) {
        const normalized = normalizeLeadSourceChannel(raw);
        set.add(normalized === 'Others' ? raw : normalized);
      }
    });
    return Array.from(set);
  }, [leadsList]);

  const dynamicSourceCounts = React.useMemo(() => {
    const baseList = (leadInboxTab === 'matching' ? uniqueLeadsList : activeVaultLeadsList)
      .filter((l: any) => matchesLeadInboxTab(l, leadInboxTab, getLocalTodayDateStr()));
    const counts: Record<string, number> = { ALL: baseList.length };
    dynamicLeadSources.forEach((src) => {
      counts[src] = 0;
    });
    baseList.forEach((l: any) => {
      const raw = String(l?.source || l?.lead_source || '').trim();
      const normalized = normalizeLeadSourceChannel(raw);
      const key = normalized === 'Others' && raw && counts[raw] !== undefined ? raw : normalized;
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [leadInboxTab, uniqueLeadsList, activeVaultLeadsList, dynamicLeadSources]);

  // DYNAMIC LEAD SOURCE PERFORMANCE & CONVERSION ANALYTICS (LIVE FROM LEADS, CUSTOMERS, VISITS & BOOKINGS)
  const leadSourceAnalytics = React.useMemo(() => {
    const CHANNELS = LEAD_SOURCE_CHANNELS;
    type Channel = LeadSourceChannel;
    const normalizeSourceChannel = normalizeLeadSourceChannel;

    const normalizePhone10 = (val: any): string => {
      const digits = String(val || '').replace(/\D/g, '');
      return digits.length >= 10 ? digits.slice(-10) : digits;
    };

    const normalizeId = (val: any): string => String(val || '').trim().toLowerCase();

    const stats = CHANNELS.reduce((acc, ch) => {
      acc[ch] = { src: ch, total: 0, interested: 0, visits: 0, bookings: 0, subSources: new Set() };
      return acc;
    }, {} as Record<Channel, { src: Channel; total: number; interested: number; visits: number; bookings: number; subSources: Set<string> }>);

    // Build lookup maps to resolve any customer/visit/booking back to its Lead Source channel
    const sourceByCustNum = new Map<string, Channel>();
    const sourceByPhone = new Map<string, Channel>();
    const sourceByName = new Map<string, Channel>();
    const custMapByNum = new Map<string, any>();
    const custMapByPhone = new Map<string, any>();

    (customers || []).forEach((c: any) => {
      const cNum = normalizeId(c.customer_number || c.customer_id || c.customerNumber);
      const cMob = normalizePhone10(c.mobile || c.phone);
      if (cNum) custMapByNum.set(cNum, c);
      if (cMob && cMob.length >= 7) custMapByPhone.set(cMob, c);
    });

    const combinedLeads: any[] = [];
    const seenNum = new Set<string>();
    const seenMob = new Set<string>();
    const seenName = new Set<string>();

    uniqueLeadsList.forEach((l: any) => {
      const cNum = normalizeId(l.customer_number || l.customer_id);
      const cMob = normalizePhone10(l.mobile || l.phone || l.customer_mobile);
      const cName = normalizeId(l.customer_name || l.full_name || l.name);
      const linkedCust = (cNum && custMapByNum.get(cNum)) || (cMob && custMapByPhone.get(cMob));

      const rawSrc = l.source || l.lead_source || linkedCust?.lead_source || linkedCust?.source || '';
      const channel = normalizeSourceChannel(rawSrc);

      if (cNum) { seenNum.add(cNum); sourceByCustNum.set(cNum, channel); }
      if (cMob && cMob.length >= 7) { seenMob.add(cMob); sourceByPhone.set(cMob, channel); }
      if (cName && cName.length > 2) { seenName.add(cName); sourceByName.set(cName, channel); }

      combinedLeads.push({ ...l, _rawSrc: rawSrc, _channel: channel, _linkedCust: linkedCust });
    });

    (customers || []).forEach((c: any) => {
      const cNum = normalizeId(c.customer_number || c.customer_id || c.customerNumber);
      const cMob = normalizePhone10(c.mobile || c.phone);
      const cName = normalizeId(c.full_name || c.name);
      if ((cNum && seenNum.has(cNum)) || (cMob && cMob.length >= 7 && seenMob.has(cMob)) || (!cNum && !cMob && cName && seenName.has(cName))) {
        return;
      }
      const rawSrc = c.lead_source || c.source || '';
      const channel = normalizeSourceChannel(rawSrc);
      if (cNum) { seenNum.add(cNum); sourceByCustNum.set(cNum, channel); }
      if (cMob && cMob.length >= 7) { seenMob.add(cMob); sourceByPhone.set(cMob, channel); }
      if (cName && cName.length > 2) { seenName.add(cName); sourceByName.set(cName, channel); }

      combinedLeads.push({ ...c, _rawSrc: rawSrc, _channel: channel, _linkedCust: c });
    });

    const resolveChannelForRecord = (rec: any): Channel => {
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

    const completedVisitCustKeys = new Set<string>();
    const activeBookedCustKeys = new Set<string>();

    const getEntityKey = (rec: any): string => {
      const cNum = normalizeId(rec?.customer_number || rec?.customerNumber || rec?.customerId || rec?.customer_id);
      if (cNum) return `num:${cNum}`;
      const cMob = normalizePhone10(rec?.customer_mobile || rec?.customerMobile || rec?.mobile || rec?.phone);
      if (cMob && cMob.length >= 7) return `mob:${cMob}`;
      const cName = normalizeId(rec?.customer_name || rec?.customerName || rec?.full_name || rec?.name);
      return cName ? `name:${cName}` : '';
    };

    // Count completed site visits (deduped across scheduledVisits, visitPlans, projectVisitAgreements)
    const seenVisitKeys = new Set<string>();
    const recordVisit = (v: any, forceCompleted: boolean = false) => {
      if (!v) return;
      const st = String(v.status || v.visit_status || '').toUpperCase();
      if (st === 'CANCELLED' || st === 'DELETED') return;
      const isDone =
        forceCompleted ||
        ['VISIT_DONE', 'OTP_VERIFIED', 'VERIFIED_CHECKIN', 'COMPLETED', 'VISIT_COMPLETED', 'RATED'].includes(st) ||
        v.otpVerified === true ||
        v.checkedIn === true ||
        v.feedback === true ||
        (Array.isArray(v.stops) && v.stops.some((s: any) => s.otpVerified || ['VISIT_COMPLETED', 'COMPLETED', 'VISIT_DONE'].includes(String(s.status || '').toUpperCase())));
      if (!isDone) return;

      const custKey = getEntityKey(v);
      const visitDate = String(v.visitDate || v.date || v.created_at || '').slice(0, 10);
      const proj = normalizeId(v.propertyCode || v.propertyTitle || v.projectTitle || v.projectName || '');
      const dedupKey = v.pvaId
        ? `pva:${String(v.pvaId).toLowerCase()}`
        : (custKey ? `${custKey}|${visitDate}|${proj}` : String(v.id || v.visitId || Math.random()));

      if (seenVisitKeys.has(dedupKey)) return;
      seenVisitKeys.add(dedupKey);
      if (custKey) completedVisitCustKeys.add(custKey);

      const ch = resolveChannelForRecord(v);
      stats[ch].visits += 1;
    };

    (projectVisitAgreements || []).forEach((pva: any) => recordVisit(pva, true));
    (scheduledVisits || []).forEach((v: any) => recordVisit(v, false));
    (visitPlans || []).forEach((vp: any) => recordVisit(vp, false));

    // Count confirmed bookings (deduped by booking_code/id)
    const seenBookingIds = new Set<string>();
    (bookings || []).forEach((b: any) => {
      if (!b) return;
      const st = String(b.status || b.booking_status || '').toUpperCase();
      if (st === 'CANCELLED' || st === 'DELETED' || st === 'REJECTED') return;
      const bKey = String(b.booking_code || b.id || '').trim().toLowerCase() || `${getEntityKey(b)}|${b.property_code || ''}`;
      if (seenBookingIds.has(bKey)) return;
      seenBookingIds.add(bKey);
      const custKey = getEntityKey(b);
      if (custKey) activeBookedCustKeys.add(custKey);

      const ch = resolveChannelForRecord(b);
      stats[ch].bookings += 1;
    });

    // Count Total Ingested Leads & Interested Leads
    combinedLeads.forEach((l: any) => {
      const ch: Channel = l._channel;
      stats[ch].total += 1;
      if (ch === 'Others' && l._rawSrc && String(l._rawSrc).trim()) {
        stats[ch].subSources.add(String(l._rawSrc).trim());
      }

      const st = String(l.lead_status || l.status || l._linkedCust?.status || '').toUpperCase();
      const disp = String(l.call_disposition || '').toUpperCase();
      const step = Number(l.last_completed_step || 0);
      const eKey = getEntityKey(l);
      const hasProgressed = (eKey && (completedVisitCustKeys.has(eKey) || activeBookedCustKeys.has(eKey))) || !!l._linkedCust;
      const isExplicitNotInterested = ['NOT_INTERESTED', 'LOST', 'CANCELLED'].includes(st) || disp === 'NOT_INTERESTED';

      const isInterested =
        !isExplicitNotInterested &&
        (
          ['INTERESTED', 'CONNECTED_INTERESTED', 'MATCHING_PENDING', 'MATCHING_DONE', 'VISIT_PLANNED', 'VISIT_COMPLETED', 'CONVERTED', 'BOOKING_PROCESS', 'QUALIFIED'].includes(st) ||
          ['INTERESTED', 'CONNECTED_INTERESTED'].includes(disp) ||
          step >= 3 ||
          hasProgressed
        );

      if (isInterested) {
        stats[ch].interested += 1;
      }
    });

    const rows = CHANNELS.map(ch => {
      const s = stats[ch];
      const pct = s.total > 0
        ? `${((s.bookings / s.total) * 100).toFixed(1)}%`
        : (s.bookings > 0 ? '100.0%' : '0.0%');
      return {
        src: ch,
        subLabel: ch === 'Others' && s.subSources.size > 0 ? Array.from(s.subSources).slice(0, 4).join(', ') : '',
        total: s.total,
        interested: s.interested,
        visits: s.visits,
        bookings: s.bookings,
        pct
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        total: acc.total + r.total,
        interested: acc.interested + r.interested,
        visits: acc.visits + r.visits,
        bookings: acc.bookings + r.bookings
      }),
      { total: 0, interested: 0, visits: 0, bookings: 0 }
    );
    const totalPct = totals.total > 0
      ? `${((totals.bookings / totals.total) * 100).toFixed(1)}%`
      : (totals.bookings > 0 ? '100.0%' : '0.0%');

    return { rows, totals: { ...totals, pct: totalPct } };
  }, [uniqueLeadsList, customers, scheduledVisits, visitPlans, projectVisitAgreements, bookings]);

  // CALL LOG & DISPOSITION MODAL STATE (SELF-CONTAINED IN LEAD MANAGEMENT)
  const [callLogModal, setCallLogModal] = React.useState<{
    open: boolean;
    lead: any;
    disposition: string;
    nextFollowupDate: string;
    nextFollowupTime: string;
    nextAction: string;
    remarks: string;
  } | null>(null);

  const openLeadCallLogModal = (lead: any) => {
    const todayStr = getLocalTodayDateStr();
    const existingNf = String(lead?.next_followup || '').trim();
    const parsedDate = existingNf ? existingNf.slice(0, 10) : todayStr;
    const parsedTime = (existingNf && existingNf.includes('T') ? existingNf.split('T')[1]?.slice(0, 5) : '') || lead?.next_followup_time || '11:00';
    const currentDisp = normalizeLeadDispCode(lead?.call_disposition || lead?.lead_status);
    const defaultDisp = currentDisp && currentDisp !== 'QUALIFICATION_DRAFT' ? currentDisp : 'CALL_BACK_LATER';

    setCallLogModal({
      open: true,
      lead,
      disposition: defaultDisp,
      nextFollowupDate: /^\d{4}-\d{2}-\d{2}$/.test(parsedDate) ? parsedDate : todayStr,
      nextFollowupTime: parsedTime,
      nextAction: lead?.next_action && lead.next_action !== 'Contact Customer' ? lead.next_action : '',
      remarks: lead?.followup_remarks || ''
    });
  };

  const handleSaveCallLogDisposition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callLogModal || !callLogModal.lead) return;
    const targetLead = callLogModal.lead;
    const resolved = resolveLeadDispositionUpdate(
      callLogModal.disposition,
      callLogModal.nextFollowupDate,
      callLogModal.nextFollowupTime,
      callLogModal.remarks,
      targetLead.next_followup,
      callLogModal.nextAction
    );

    const callHistoryEntry = {
      id: `CALL-${Date.now()}`,
      disposition: resolved.call_disposition,
      next_followup: resolved.next_followup || '',
      next_action: resolved.next_action,
      remarks: resolved.followup_remarks || '',
      logged_at: new Date().toISOString()
    };

    const updatedNoteText = callLogModal.remarks?.trim()
      ? callLogModal.remarks.trim()
      : targetLead.notes;

    const targetId = targetLead.id;
    const targetLeadNum = targetLead.lead_number;
    const targetCustNum = targetLead.customer_number || targetLead.customer_id;

    let nextLeadsSnapshot: any[] = [];
    let updatedSingleLead: any = null;
    if (setLeadsList) {
      nextLeadsSnapshot = (leadsList || []).map((l: any) => {
        const isMatch =
          (targetId && l.id === targetId) ||
          (targetLeadNum && l.lead_number === targetLeadNum) ||
          (targetCustNum && (l.customer_number === targetCustNum || l.customer_id === targetCustNum));
        if (!isMatch) return l;
        updatedSingleLead = {
          ...l,
          ...resolved,
          call_history: Array.isArray(l.call_history) ? [callHistoryEntry, ...l.call_history] : [callHistoryEntry],
          notes: updatedNoteText,
          updated_at: new Date().toISOString()
        };
        return updatedSingleLead;
      });
      setLeadsList(nextLeadsSnapshot);
    }

    let nextCustomersSnapshot: any[] | undefined;
    if (setCustomers && targetCustNum) {
      const nextCusts = (customers || []).map((c: any) => {
        if (c.customer_number !== targetCustNum && c.customer_id !== targetCustNum) return c;
        return {
          ...c,
          call_disposition: resolved.call_disposition,
          lead_status: resolved.lead_status,
          is_pending_call: resolved.is_pending_call,
          next_followup: resolved.next_followup,
          next_followup_time: resolved.next_followup_time,
          next_action: resolved.next_action,
          followup_remarks: resolved.followup_remarks
        };
      });
      setCustomers(nextCusts);
      nextCustomersSnapshot = nextCusts;
    }

    if (syncAllToMongoDB && updatedSingleLead) {
      await syncAllToMongoDB({
        leads: [updatedSingleLead],
        ...(nextCustomersSnapshot ? { customers: nextCustomersSnapshot } : {})
      });
    }

    setCallLogModal(null);
  };

  const localTodayStr = getLocalTodayDateStr();

  const [calendarMonth, setCalendarMonth] = React.useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: windowWidth <= 640 ? '12px' : '20px' }}>
      
      {/* ADVANCED LEAD MANAGEMENT HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: windowWidth <= 640 ? '10px' : '16px', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '12px' : '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h2 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : windowWidth <= 1024 ? '1.2rem' : '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>ADVANCED LEAD MANAGEMENT & FOLLOW-UP CONTROL SYSTEM</h2>
          </div>
          <p style={{ fontSize: windowWidth <= 640 ? '0.72rem' : '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
            Single Central Lead Database • Permanent Unique Lead ID (SRM-LEAD-2026-XXXXXX) • Enforced Call Dispositions & Next Action Controls
          </p>
        </div>

        <div style={{ display: 'flex', gap: windowWidth <= 640 ? '6px' : '8px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto' }}>
          <button onClick={() => setLeadViewMode(leadViewMode === 'pipeline' ? 'inbox' : 'pipeline')} style={{ background: leadViewMode === 'pipeline' ? '#0284c7' : (isLight ? '#f1f5f9' : '#0f172a'), color: leadViewMode === 'pipeline' ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'), border: leadViewMode === 'pipeline' ? '1px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), padding: windowWidth <= 640 ? '6px 10px' : '8px 14px', borderRadius: '8px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.73rem' : '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', flex: windowWidth <= 640 ? '1 1 calc(50% - 6px)' : 'initial', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.2)' }}>
            <GitMerge size={15} color={leadViewMode === 'pipeline' ? '#ffffff' : (isLight ? '#0284c7' : '#38bdf8')} /> {leadViewMode === 'pipeline' ? '📋 Back to Central Inbox' : '🗺️ Lead Workflow Pipeline'}
          </button>
          <button onClick={() => setLeadViewMode(leadViewMode === 'calendar' ? 'inbox' : 'calendar')} style={{ background: leadViewMode === 'calendar' ? '#0284c7' : (isLight ? '#f1f5f9' : '#0f172a'), color: leadViewMode === 'calendar' ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'), border: leadViewMode === 'calendar' ? '1px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), padding: windowWidth <= 640 ? '6px 10px' : '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: windowWidth <= 640 ? '0.73rem' : '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', flex: windowWidth <= 640 ? '1 1 calc(50% - 6px)' : 'initial' }}>
            <Calendar size={15} color={leadViewMode === 'calendar' ? '#ffffff' : (isLight ? '#0284c7' : 'currentColor')} /> {leadViewMode === 'calendar' ? '📋 Back to Central Inbox' : '📅 Follow-Up Calendar'}
          </button>
          <button onClick={() => setLeadViewMode(leadViewMode === 'analytics' ? 'inbox' : 'analytics')} style={{ background: leadViewMode === 'analytics' ? '#0284c7' : (isLight ? '#f1f5f9' : '#0f172a'), color: leadViewMode === 'analytics' ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'), border: leadViewMode === 'analytics' ? '1px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'), padding: windowWidth <= 640 ? '6px 10px' : '8px 14px', borderRadius: '8px', fontWeight: '800', fontSize: windowWidth <= 640 ? '0.73rem' : '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', flex: windowWidth <= 640 ? '1 1 calc(50% - 6px)' : 'initial' }}>
            <Sparkles size={15} color={leadViewMode === 'analytics' ? '#ffffff' : (isLight ? '#0284c7' : 'currentColor')} /> {leadViewMode === 'analytics' ? '📋 Back to Central Inbox' : '📊 Lead & Performance Analytics'}
          </button>
          <button onClick={() => handleOpenLeadModal ? handleOpenLeadModal() : setShowLeadModal(true)} style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: windowWidth <= 640 ? '6px 12px' : '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.75rem' : '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', flex: windowWidth <= 640 ? '1 1 100%' : 'initial', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)' }}>
            <UserPlus size={16} /> + CREATE NEW LEAD
          </button>
        </div>
      </div>


      {/* 11 CENTRAL INBOX VIEW TABS */}
      {leadViewMode === 'inbox' && (
        <>
          <div style={{ display: 'flex', gap: windowWidth <= 640 ? '4px' : '6px', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px', overflowX: 'auto', flexWrap: 'nowrap', WebkitOverflowScrolling: 'touch', msOverflowStyle: 'none', scrollbarWidth: 'thin', maxWidth: '100%' }}>
            {[
              { id: 'all', label: 'All Leads', count: activeVaultLeadsList.length, color: '#38bdf8' },
              { id: 'created_today', label: '🆕 Fresh Today', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'created_today', localTodayStr)).length, color: '#fbbf24', badgeBg: '#d97706' },
              { id: 'today_followups', label: "Today's Follow-ups", count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'today_followups', localTodayStr)).length, color: '#fbbf24', badgeBg: '#eab308' },
              { id: 'overdue_followups', label: 'Overdue Follow-ups', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'overdue_followups', localTodayStr)).length, color: '#ef4444', badgeBg: '#ef4444' },

              { id: 'not_interested', label: '❌ Not Interested', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'not_interested', localTodayStr)).length, color: '#ef4444', badgeBg: '#ef4444' },
              { id: 'no_response', label: '📵 No Response', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'no_response', localTodayStr)).length, color: '#eab308', badgeBg: '#eab308' },
              { id: 'call_back_later', label: '⏳ Call Back Later', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'call_back_later', localTodayStr)).length, color: '#38bdf8', badgeBg: '#0284c7' },

              { id: 'pending_call', label: '📞 Pending Call', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'pending_call', localTodayStr)).length, color: '#e056fd', badgeBg: '#a855f7' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setLeadInboxTab(tab.id)}
                style={{
                  padding: windowWidth <= 640 ? '6px 10px' : '8px 12px',
                  borderRadius: '8px',
                  fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem',
                  fontWeight: '800',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  background: leadInboxTab === tab.id ? (isLight ? 'rgba(14, 165, 233, 0.15)' : 'rgba(14, 165, 233, 0.18)') : (isLight ? '#ffffff' : '#1e293b'),
                  color: leadInboxTab === tab.id ? (isLight ? '#0284c7' : '#38bdf8') : (isLight ? '#334155' : '#94a3b8'),
                  border: leadInboxTab === tab.id ? '1px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0
                }}
              >
                <span>{tab.label}</span>
                <span style={{ background: tab.badgeBg || (isLight ? '#e2e8f0' : '#0f172a'), color: tab.badgeBg ? '#ffffff' : (isLight ? (leadInboxTab === tab.id ? '#0284c7' : '#334155') : tab.color), padding: '2px 6px', borderRadius: '10px', fontSize: '0.7rem', fontWeight: '900' }}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* UNIVERSAL SEARCH & ADVANCED FILTERS TOOLBAR */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: windowWidth <= 640 ? '10px' : '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: windowWidth <= 640 ? '10px' : '14px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: windowWidth <= 640 ? '100%' : '260px', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '8px', padding: windowWidth <= 640 ? '5px 10px' : '6px 12px', width: '100%' }}>
                <Search size={16} color="#38bdf8" style={{ flexShrink: 0 }} />
                <input
                  type="text"
                  placeholder={windowWidth <= 640 ? "🔍 Search Lead ID, Name, Phone..." : "🔍 Universal Lead Search (Lead ID: SRM-LEAD-2026-000001, Name, Phone, Email, Location...)"}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: windowWidth <= 640 ? '0.75rem' : '0.82rem', width: '100%', fontWeight: '700' }}
                />
                {searchQuery && (
                  <span title="Clear Search" style={{ display: 'inline-flex' }}>
                    <X size={14} color="#94a3b8" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => setSearchQuery('')} />
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: windowWidth <= 640 ? '8px' : '10px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: windowWidth <= 640 ? 'space-between' : 'flex-start' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: windowWidth <= 640 ? '1' : 'initial' }}>
                <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap' }}>Source:</span>
                <select value={leadSourceFilter} onChange={(e) => setLeadSourceFilter(e.target.value)} style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '6px', padding: windowWidth <= 640 ? '4px 6px' : '6px 10px', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', fontWeight: '700', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                  <option value="ALL" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Sources ({dynamicSourceCounts.ALL || 0})</option>
                  {dynamicLeadSources.map((src) => (
                    <option key={src} value={src} style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>{src} ({dynamicSourceCounts[src] || 0})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: windowWidth <= 640 ? '1' : 'initial' }}>
                <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap' }}>Priority:</span>
                <select value={leadPriorityFilter} onChange={(e) => setLeadPriorityFilter(e.target.value)} style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '6px', padding: windowWidth <= 640 ? '4px 6px' : '6px 10px', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', fontWeight: '700', width: windowWidth <= 640 ? '100%' : 'auto' }}>
                  <option value="ALL" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Priorities</option>
                  <option value="HOT" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>🔥 HOT</option>
                  <option value="WARM" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>⚡ WARM</option>
                  <option value="COLD" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>❄️ COLD</option>
                </select>
              </div>
            </div>
          </div>

          {/* CENTRAL LEAD MASTER TABLE */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '12px' : '20px', display: 'flex', flexDirection: 'column', gap: windowWidth <= 640 ? '10px' : '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', flexDirection: windowWidth <= 640 ? 'column' : 'row', gap: windowWidth <= 640 ? '4px' : '0' }}>
              <h3 style={{ fontSize: windowWidth <= 640 ? '0.9rem' : '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                📋 Central Lead Master Vault ({(leadInboxTab === 'matching' ? uniqueLeadsList : activeVaultLeadsList).filter(l => matchesLeadInboxTab(l, leadInboxTab, localTodayStr)).filter(l => leadSourceFilter === 'ALL' || normalizeLeadSourceChannel(l.source || l.lead_source) === leadSourceFilter || String(l.source || l.lead_source || '').trim() === leadSourceFilter).filter(l => leadPriorityFilter === 'ALL' || (leadPriorityFilter === 'HOT' ? (l.priority === 'HOT' || Number(l.lead_score || l.score || 0) >= 80) : l.priority === leadPriorityFilter)).filter(l => matchesSearchQuery(l, searchQuery)).length} Leads)
              </h3>

              <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                Showing filtered lead queue • Auto-refreshed
              </span>
            </div>

            <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                    <th style={{ padding: '12px' }}>Lead ID & Cust ID</th>
                    <th style={{ padding: '12px' }}>Customer Name & Contact</th>
                    <th style={{ padding: '12px' }}>Source Channel</th>
                    <th style={{ padding: '12px' }}>Preferred Area & BHK</th>
                    <th style={{ padding: '12px' }}>Budget Range</th>
                    <th style={{ padding: '12px' }}>Score & Priority</th>
                    <th style={{ padding: '12px' }}>Disposition & Next Action</th>
                    <th style={{ padding: '12px' }}>Next Follow-Up</th>
                    <th style={{ padding: '12px' }}>Assigned Executive</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(leadInboxTab === 'matching' ? uniqueLeadsList : activeVaultLeadsList)
                    .filter(l => matchesLeadInboxTab(l, leadInboxTab, localTodayStr))
                    .filter(l => leadSourceFilter === 'ALL' || normalizeLeadSourceChannel(l.source || l.lead_source) === leadSourceFilter || String(l.source || l.lead_source || '').trim() === leadSourceFilter)
                    .filter(l => leadPriorityFilter === 'ALL' || (leadPriorityFilter === 'HOT' ? (l.priority === 'HOT' || Number(l.lead_score || l.score || 0) >= 80) : l.priority === leadPriorityFilter))
                    .filter(l => matchesSearchQuery(l, searchQuery))
                    .map((lead) => {
                      const matchedCust = customers.find(c => 
                        (c.customer_number && lead.customer_number && c.customer_number === lead.customer_number) || 
                        (c.name && c.name === (lead.customer_name || lead.full_name || lead.name)) || 
                        (c.full_name && c.full_name === (lead.customer_name || lead.full_name || lead.name)) || 
                        (c.phone && (c.phone === lead.mobile || c.phone === lead.phone)) ||
                        (c.mobile && (c.mobile === lead.mobile || c.mobile === lead.phone))
                      );
                      const rawPhone = lead.mobile || lead.phone || lead.customer_mobile || matchedCust?.mobile || matchedCust?.phone || 'N/A';
                      const custNum = lead.customer_number || lead.customer_id || matchedCust?.customer_number || '';
                      const displayCustName = lead.customer_name || lead.full_name || lead.name || matchedCust?.full_name || matchedCust?.name || 'Website Inquirer';

                      const isOverdue = matchesLeadInboxTab(lead, 'overdue_followups', localTodayStr);
                      const isToday = matchesLeadInboxTab(lead, 'today_followups', localTodayStr);

                      return (
                        <tr key={lead.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', background: isOverdue ? 'rgba(239, 68, 68, 0.05)' : isToday ? 'rgba(234, 179, 8, 0.05)' : 'transparent' }}>
                          <td style={{ padding: '12px' }}>
                            <span
                              onClick={() => setShowLead360Drawer({ open: true, lead, tab: 'OVERVIEW' })}
                              style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.84rem', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '3px 8px', borderRadius: '6px', cursor: 'pointer', display: 'inline-block' }}
                              title="Click to view 360° Lead Journey Drawer"
                            >
                              🆔 {lead.lead_number}
                            </span>
                            {custNum && custNum !== 'N/A' && (
                              <>
                                <br />
                                <span
                                  onClick={() => openIdDetailsModal(custNum, 'CUSTOMER_ID')}
                                  style={{ fontSize: '0.72rem', color: '#4ade80', fontFamily: 'monospace', textDecoration: 'underline', cursor: 'pointer' }}
                                >
                                  👤 {custNum}
                                </span>
                              </>
                            )}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>{displayCustName}</strong>
                            <br />
                            {rawPhone !== 'N/A' ? (
                              <span style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                                📞 <a href={`tel:${rawPhone}`} style={{ color: '#38bdf8', textDecoration: 'none' }}>{maskPhone(rawPhone)}</a>
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontFamily: 'monospace' }}>N/A</span>
                            )}
                            {(() => {
                              const rawNotes = lead.notes || matchedCust?.notes;
                              if (!rawNotes) return null;
                              const parts = String(rawNotes).split('|').map((s: string) => s.trim()).filter(Boolean);
                              const latestNote = parts.length > 0 ? parts[parts.length - 1] : String(rawNotes).trim();
                              if (!latestNote) return null;
                              return (
                                <div style={{ marginTop: '4px', background: isLight ? '#fefce8' : 'rgba(251, 191, 36, 0.12)', border: isLight ? '1px solid #fef08a' : '1px solid rgba(251, 191, 36, 0.3)', borderRadius: '4px', padding: '3px 6px', fontSize: '0.72rem', color: isLight ? '#b45309' : '#fbbf24', fontWeight: '700', maxWidth: '280px', wordBreak: 'break-word' }} title={String(rawNotes)}>
                                  📝 Notes: {latestNote}
                                </div>
                              );
                            })()}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '3px 8px', borderRadius: '4px', color: '#38bdf8', fontWeight: '800', fontSize: '0.73rem' }}>
                              {lead.source || 'Facebook'}
                            </span>
                          </td>

                          <td style={{ padding: '12px' }}>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{lead.preferred_location || '-'}</strong>
                            <br />
                            {(['NO_RESPONSE', 'CALL_BACK_LATER', 'PENDING_CALL', 'NOT_INTERESTED'].includes(lead.call_disposition) || !lead.bhk || (lead.last_completed_step && lead.last_completed_step < 3)) ? (
                              <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontStyle: 'italic', fontWeight: '700' }}>⏳ Pending (Step {lead.last_completed_step || 2})</span>
                            ) : (
                              <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: '800' }}>{lead.bhk}</span>
                            )}
                          </td>

                          <td style={{ padding: '12px', color: '#4ade80', fontWeight: '800' }}>
                            {(() => {
                              const formatSingle = (v: any) => {
                                if (v === null || v === undefined || v === '') return '';
                                if (typeof v === 'number') {
                                  if (v >= 10000000) return `₹${(v / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
                                  if (v >= 100000) return `₹${(v / 100000).toFixed(2).replace(/\.00$/, '')} Lakh`;
                                  return '₹' + v.toLocaleString('en-IN');
                                }
                                const str = String(v).trim();
                                if (!str || str === '0' || str === 'N/A') return '';
                                const num = parseFloat(str.replace(/[^0-9.]/g, ''));
                                if (!isNaN(num) && num > 1000) {
                                  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
                                  if (num >= 100000) return `₹${(num / 100000).toFixed(2).replace(/\.00$/, '')} Lakh`;
                                  return '₹' + num.toLocaleString('en-IN');
                                }
                                return str;
                              };

                              let display = '';
                              if (lead.budget && String(lead.budget).trim() !== '' && lead.budget !== 'N/A' && !String(lead.budget).includes('undefined') && String(lead.budget).trim() !== '-') {
                                display = String(lead.budget);
                              } else {
                                const fMin = formatSingle(lead.budget_min);
                                const fMax = formatSingle(lead.budget_max);
                                if (fMin && fMax) display = `${fMin} - ${fMax}`;
                                else if (fMax) display = fMax;
                                else if (fMin) display = fMin;
                              }

                              if (display && display !== 'N/A') return display;

                              if (['NO_RESPONSE', 'CALL_BACK_LATER', 'PENDING_CALL', 'NOT_INTERESTED'].includes(lead.call_disposition) || (lead.last_completed_step && lead.last_completed_step < 3)) {
                                return <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontStyle: 'italic', fontWeight: '700' }}>⏳ Pending (Step {lead.last_completed_step || 2})</span>;
                              }
                              return 'N/A';
                            })()}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{ background: lead.priority === 'HOT' ? 'rgba(239, 68, 68, 0.2)' : lead.priority === 'WARM' ? 'rgba(234, 179, 8, 0.2)' : 'rgba(56, 189, 248, 0.2)', color: lead.priority === 'HOT' ? '#ef4444' : lead.priority === 'WARM' ? '#fbbf24' : '#38bdf8', padding: '3px 8px', borderRadius: '4px', fontWeight: '900', fontSize: '0.73rem' }}>
                              {lead.priority === 'HOT' ? '🔥' : lead.priority === 'WARM' ? '⚡' : '❄️'} {lead.priority} ({lead.quality_score || 80}/100)
                            </span>
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.78rem' }}>{lead.call_disposition || 'New Lead'}</span>
                            <br />
                            <span style={{ color: '#38bdf8', fontSize: '0.72rem' }}>Next: {lead.next_action || 'Contact Customer'}</span>
                          </td>

                          <td style={{ padding: '12px' }}>
                            {lead.next_followup ? (
                              <div style={{ color: isOverdue ? '#ef4444' : isToday ? '#fbbf24' : '#94a3b8', fontWeight: isOverdue || isToday ? '900' : '500' }}>
                                {isOverdue && '🚨 OVERDUE: '}
                                {isToday && '🔥 TODAY: '}
                                {formatDateDDMMYYYY(lead.next_followup)} • {new Date(lead.next_followup).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            ) : (
                              <span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>No follow-up set</span>
                            )}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.78rem' }}>{cleanExecutiveName(lead.assigned_employee_name || lead.assigned_employee_id || 'Unassigned')}</span>
                          </td>

                          <td style={{ padding: '12px', textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' }}>
                              {handleOpenResumeQualification && (
                                <button
                                  onClick={() => handleOpenResumeQualification(lead)}
                                  style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '3px' }}
                                  title="Re-call customer & resume step-by-step qualification wizard"
                                >
                                  ▶️ Qualification (Step {lead.last_completed_step || 2})
                                </button>
                              )}

                              <button
                                onClick={() => openLeadCallLogModal(lead)}
                                style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.7rem' }}
                                title="Log Call Disposition & Schedule Next Action"
                              >
                                📞 Call Log
                              </button>

                              {isSuperAdmin && setLeadsList && (
                                <button
                                  onClick={() => {
                                    if (window.confirm(`⚠️ SUPER ADMIN CONFIRMATION:\n\nAre you sure you want to delete Lead ${lead.lead_number || lead.id} for ${lead.customer_name || 'Customer'}? It will be moved to Recycle Bin.`)) {
                                      if (onRecycleItem) {
                                        onRecycleItem({
                                          id: lead.id || `LEAD-${Date.now()}`,
                                          title: `${lead.customer_name || lead.name || 'Lead'} (${lead.lead_number || lead.id})`,
                                          category: 'Lead',
                                          originalLocation: 'Lead Management Ingestion Vault',
                                          details: `BHK: ${lead.bhk_requirement || lead.configuration || 'N/A'}, Locality: ${lead.preferred_locality || 'N/A'}`,
                                          originalData: lead
                                        });
                                      }
                                      const nextList = leadsList.filter((l: any) => l.id !== lead.id && l.lead_number !== lead.lead_number);
                                      setLeadsList(nextList);
                                      alert(`🗑️ Lead ${lead.lead_number || lead.id} moved to Recycle Bin.`);
                                    }
                                  }}
                                  style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.7rem' }}
                                  title="Super Admin Only: Move lead record to Recycle Bin"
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
          </div>
        </>
      )}

      {/* FOLLOW-UP CALENDAR SUB-VIEW */}
      {leadViewMode === 'calendar' && (() => {
        const monthDate = new Date(calendarMonth.year, calendarMonth.month, 1);
        const monthLabel = monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
        const firstDayOfWeek = monthDate.getDay();
        const monthPrefix = `${calendarMonth.year}-${String(calendarMonth.month + 1).padStart(2, '0')}`;

        const shiftMonth = (delta: number) => {
          setCalendarMonth(prev => {
            const d = new Date(prev.year, prev.month + delta, 1);
            return { year: d.getFullYear(), month: d.getMonth() };
          });
        };

        const jumpToTodayMonth = () => {
          const d = new Date();
          setCalendarMonth({ year: d.getFullYear(), month: d.getMonth() });
        };

        const monthScheduledCount = uniqueLeadsList.filter(
          l => l.next_followup && String(l.next_followup).startsWith(monthPrefix)
        ).length;

        const formatFollowupTime = (nf?: string, nfTime?: string): string => {
          const timePart = (nf && nf.includes('T') ? nf.split('T')[1]?.slice(0, 5) : '') || nfTime || '';
          if (!timePart || !timePart.includes(':')) return '';
          const [hhStr, mmStr] = timePart.split(':');
          const hh = parseInt(hhStr, 10);
          if (isNaN(hh)) return timePart;
          const period = hh >= 12 ? 'PM' : 'AM';
          const h12 = hh % 12 === 0 ? 12 : hh % 12;
          return `${h12}:${mmStr || '00'} ${period}`;
        };

        return (
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '12px' : '24px', display: 'flex', flexDirection: 'column', gap: windowWidth <= 640 ? '12px' : '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: windowWidth <= 768 ? 'flex-start' : 'center', flexDirection: windowWidth <= 768 ? 'column' : 'row', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: windowWidth <= 640 ? '0.95rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                  📅 INTERACTIVE FOLLOW-UP & CALLBACK CALENDAR
                </h3>
                <p style={{ fontSize: windowWidth <= 640 ? '0.72rem' : '0.8rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>
                  {monthLabel} • <strong style={{ color: '#38bdf8' }}>{monthScheduledCount}</strong> scheduled follow-up{monthScheduledCount === 1 ? '' : 's'} this month (click any card to log call or reschedule)
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  style={{ background: isLight ? '#f1f5f9' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '6px 10px', borderRadius: '8px', fontWeight: '800', fontSize: '0.76rem', cursor: 'pointer' }}
                >
                  ◀ Prev
                </button>
                <span style={{ background: 'rgba(2, 132, 199, 0.15)', border: '1px solid #0284c7', color: isLight ? '#0284c7' : '#38bdf8', padding: '6px 12px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', minWidth: '125px', textAlign: 'center' }}>
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={jumpToTodayMonth}
                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '8px', fontWeight: '800', fontSize: '0.76rem', cursor: 'pointer' }}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  style={{ background: isLight ? '#f1f5f9' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '6px 10px', borderRadius: '8px', fontWeight: '800', fontSize: '0.76rem', cursor: 'pointer' }}
                >
                  Next ▶
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? 'repeat(2, 1fr)' : windowWidth <= 768 ? 'repeat(4, 1fr)' : 'repeat(7, 1fr)', gap: windowWidth <= 640 ? '6px' : '10px' }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} style={{ background: isLight ? '#f8fafc' : '#0f172a', color: '#38bdf8', padding: windowWidth <= 640 ? '6px' : '10px', borderRadius: '8px', textAlign: 'center', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.72rem' : '0.8rem' }}>
                  {d}
                </div>
              ))}

              {windowWidth > 768 && Array.from({ length: firstDayOfWeek }, (_, idx) => (
                <div key={`empty-${idx}`} style={{ background: isLight ? '#f8fafc' : '#0b1329', opacity: 0.45, borderRadius: '10px', minHeight: '90px' }} />
              ))}

              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const dayStr = `${monthPrefix}-${String(day).padStart(2, '0')}`;
                const isCurrentDay = dayStr === localTodayStr;
                const isPastDay = dayStr < localTodayStr;
                const dayLeads = uniqueLeadsList.filter(l => l.next_followup && String(l.next_followup).startsWith(dayStr));

                return (
                  <div
                    key={day}
                    style={{
                      background: isCurrentDay
                        ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.16)')
                        : (isLight ? '#f8fafc' : '#0f172a'),
                      border: isCurrentDay
                        ? '2px solid #0284c7'
                        : (dayLeads.length > 0 ? '1px solid #f59e0b' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155')),
                      borderRadius: '10px',
                      padding: windowWidth <= 640 ? '6px' : '10px',
                      minHeight: windowWidth <= 640 ? '65px' : '90px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: windowWidth <= 640 ? '0.75rem' : '0.85rem', fontWeight: '900', color: isCurrentDay ? '#38bdf8' : (isLight ? '#0f172a' : '#ffffff') }}>
                        Day {day}
                      </span>
                      {isCurrentDay && (
                        <span style={{ background: '#0284c7', color: '#ffffff', fontSize: '0.62rem', fontWeight: '900', padding: '1px 6px', borderRadius: '10px' }}>
                          TODAY
                        </span>
                      )}
                      {!isCurrentDay && dayLeads.length > 0 && (
                        <span style={{ background: isPastDay ? 'rgba(239, 68, 68, 0.2)' : 'rgba(251, 191, 36, 0.2)', color: isPastDay ? '#ef4444' : '#fbbf24', fontSize: '0.65rem', fontWeight: '900', padding: '1px 6px', borderRadius: '10px' }}>
                          {dayLeads.length}
                        </span>
                      )}
                    </div>

                    {dayLeads.map((dl, idx) => {
                      const timeLabel = formatFollowupTime(dl.next_followup, dl.next_followup_time);
                      return (
                        <div
                          key={dl.id || idx}
                          onClick={() => openLeadCallLogModal(dl)}
                          style={{
                            background: isLight ? '#ffffff' : '#1e293b',
                            border: isPastDay ? '1px solid #ef4444' : '1px solid #0284c7',
                            borderRadius: '6px',
                            padding: '5px 7px',
                            fontSize: '0.7rem',
                            cursor: 'pointer'
                          }}
                          title="Click to update Call Disposition or reschedule Follow-Up"
                        >
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {dl.customer_name || dl.name || 'Lead'}
                          </strong>
                          <span style={{ color: '#fbbf24', fontWeight: '700', display: 'block', fontSize: '0.66rem' }}>
                            {timeLabel ? `⏰ ${timeLabel} • ` : ''}{dl.next_action || dl.call_disposition || 'Follow-up'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* LEAD ANALYTICS & SOURCE PERFORMANCE SUB-VIEW */}
      {leadViewMode === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: windowWidth <= 640 ? '12px' : '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '12px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: windowWidth <= 640 ? '0.95rem' : '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>📊 LEAD SOURCE PERFORMANCE & CONVERSION ANALYTICS</h3>
              <button
                type="button"
                onClick={() => setLeadViewMode('inbox')}
                style={{
                  background: isLight ? '#f1f5f9' : '#0f172a',
                  color: isLight ? '#0f172a' : '#38bdf8',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #0284c7',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
                title="Back to Central Inbox"
              >
                <ArrowLeft size={15} /> Back
              </button>
            </div>
            <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: windowWidth <= 640 ? '0.75rem' : '0.82rem' }}>
                <thead>
                  <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                    <th style={{ padding: windowWidth <= 640 ? '8px' : '10px' }}>Lead Source</th>
                    <th style={{ padding: windowWidth <= 640 ? '8px' : '10px' }}>Total Ingested Leads</th>
                    <th style={{ padding: windowWidth <= 640 ? '8px' : '10px' }}>Interested Leads</th>
                    <th style={{ padding: windowWidth <= 640 ? '8px' : '10px' }}>Site Visits Done</th>
                    <th style={{ padding: windowWidth <= 640 ? '8px' : '10px' }}>Confirmed Bookings</th>
                    <th style={{ padding: windowWidth <= 640 ? '8px' : '10px' }}>Conversion Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {leadSourceAnalytics.rows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                      <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                        {row.src}
                        {row.subLabel && (
                          <div style={{ fontSize: '0.68rem', fontWeight: '600', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                            ({row.subLabel})
                          </div>
                        )}
                      </td>
                      <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#38bdf8', fontWeight: '800' }}>{row.total}</td>
                      <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#fbbf24', fontWeight: '800' }}>{row.interested}</td>
                      <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#c084fc', fontWeight: '800' }}>{row.visits}</td>
                      <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#4ade80', fontWeight: '800' }}>{row.bookings}</td>
                      <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#4ade80', fontWeight: '900' }}>{row.pct}</td>
                    </tr>
                  ))}
                  <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', borderTop: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                    <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>TOTAL (All Sources)</td>
                    <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#38bdf8', fontWeight: '900' }}>{leadSourceAnalytics.totals.total}</td>
                    <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#fbbf24', fontWeight: '900' }}>{leadSourceAnalytics.totals.interested}</td>
                    <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#c084fc', fontWeight: '900' }}>{leadSourceAnalytics.totals.visits}</td>
                    <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#4ade80', fontWeight: '900' }}>{leadSourceAnalytics.totals.bookings}</td>
                    <td style={{ padding: windowWidth <= 640 ? '8px' : '10px', color: '#4ade80', fontWeight: '900' }}>{leadSourceAnalytics.totals.pct}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 4: INTERACTIVE WORKFLOW PIPELINE DIAGRAM */}
      {leadViewMode === 'pipeline' && (
        <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #0284c7', borderRadius: windowWidth <= 640 ? '12px' : '16px', padding: windowWidth <= 640 ? '12px' : '24px', display: 'flex', flexDirection: 'column', gap: windowWidth <= 640 ? '12px' : '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
          
          {/* HEADER */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', flexDirection: windowWidth <= 640 ? 'column' : 'row', gap: windowWidth <= 640 ? '10px' : '14px', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '14px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <GitMerge size={20} color="#38bdf8" />
                <h3 style={{ fontSize: windowWidth <= 640 ? '0.95rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>ENTERPRISE LEAD WORKFLOW & CONVERSION PIPELINE</h3>
                <span style={{ background: '#0284c7', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900' }}>LIVE PIPELINE ARCHITECTURE</span>
              </div>
              <p style={{ fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                Interactive visual node diagram tracing every lead from Central Inbox to Final Booking Confirmation. Click any node to filter the Central Inbox table.
              </p>
            </div>
            <button onClick={() => setLeadViewMode('inbox')} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.78rem', width: windowWidth <= 640 ? '100%' : 'auto' }}>
              📋 Return to Central Inbox Table
            </button>
          </div>

          {/* DIAGRAM GRAPH NODES */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', width: '100%' }}>
            
            {/* NODE LEVEL 1: CENTRAL LEAD INBOX */}
            <div 
              onClick={() => { setLeadInboxTab('all'); setLeadViewMode('inbox'); }}
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', border: '2px solid #38bdf8', padding: '12px 32px', borderRadius: '12px', textAlign: 'center', cursor: 'pointer', boxShadow: '0 4px 15px rgba(2, 132, 199, 0.4)' }}
            >
              <span style={{ fontSize: '0.72rem', color: '#e0f2fe', fontWeight: '800', textTransform: 'uppercase' }}>STEP 1: CENTRAL GATEWAY</span>
              <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '1.05rem', fontWeight: '900', margin: '2px 0 0 0' }}>📥 CENTRAL LEAD INBOX</h4>
              <span style={{ fontSize: '0.75rem', color: '#bae6fd', fontWeight: '800' }}>{uniqueLeadsList.length} Total Captured Leads</span>
            </div>

            <ArrowDown size={20} color="#0284c7" />

            {/* NODE LEVEL 2: LEAD ID CREATED */}
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #fbbf24', padding: '10px 24px', borderRadius: '10px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: '900', textTransform: 'uppercase' }}>PERMANENT TRACEABILITY</span>
              <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.92rem', fontWeight: '900', fontFamily: 'monospace', margin: '2px 0 0 0' }}>🆔 LEAD ID CREATED (SRM-LEAD-2026-XXXXXX)</h4>
            </div>

            <ArrowDown size={20} color="#fbbf24" />

            {/* NODE LEVEL 3: THREE BRANCHES (NEW LEAD | ASSIGNED | FOLLOW-UP) */}
            <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(3, 1fr)', gap: '14px', width: '100%', maxWidth: '850px' }}>
              
              <div 
                onClick={() => { setLeadInboxTab('all'); setLeadViewMode('inbox'); }}
                style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #a855f7', borderRadius: '12px', padding: '12px', textAlign: 'center', cursor: 'pointer' }}
              >
                <span style={{ fontSize: '0.7rem', color: '#c084fc', fontWeight: '900' }}>1. UNASSIGNED QUEUE</span>
                <h5 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.88rem', margin: '2px 0 0 0' }}>🆕 NEW LEAD</h5>
                <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>{uniqueLeadsList.filter(l => !l.assigned_employee_id || l.assigned_employee_id === 'Unassigned').length} Pending Assignment</span>
              </div>

              <div 
                onClick={() => { setLeadInboxTab('all'); setLeadViewMode('inbox'); }}
                style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #38bdf8', borderRadius: '12px', padding: '12px', textAlign: 'center', cursor: 'pointer' }}
              >
                <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: '900' }}>2. CRM ASSIGNED</span>
                <h5 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.88rem', margin: '2px 0 0 0' }}>👤 ASSIGNED EXEC</h5>
                <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>{uniqueLeadsList.filter(l => l.assigned_employee_id && l.assigned_employee_id !== 'Unassigned').length} Active Executives</span>
              </div>

              <div 
                onClick={() => { setLeadInboxTab('today_followups'); setLeadViewMode('inbox'); }}
                style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #fbbf24', borderRadius: '12px', padding: '12px', textAlign: 'center', cursor: 'pointer' }}
              >
                <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: '900' }}>3. SCHEDULED</span>
                <h5 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.88rem', margin: '2px 0 0 0' }}>⏰ FOLLOW-UP</h5>
                <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>{uniqueLeadsList.filter(l => l.next_followup).length} Scheduled Callbacks</span>
              </div>

            </div>

            <ArrowDown size={20} color="#38bdf8" />

            {/* NODE LEVEL 4: SALES ACTIVITY */}
            <div style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', border: '2px solid #38bdf8', padding: '12px 28px', borderRadius: '12px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: '900', textTransform: 'uppercase' }}>INTERACTIVE CALL LOG & DISPOSITION GATEWAY</span>
              <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '1rem', fontWeight: '900', margin: '2px 0 0 0' }}>📞 SALES ACTIVITY (Call / Chat / Site Visit)</h4>
            </div>

            <ArrowDown size={20} color="#38bdf8" />

            {/* NODE LEVEL 5: THREE DISPOSITION OUTCOMES (INTERESTED | NOT INTERESTED | NO RESPONSE) */}
            <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 768 ? 'repeat(1, 1fr)' : 'repeat(3, 1fr)', gap: '16px', width: '100%' }}>
              
              {/* BRANCH 1: INTERESTED -> MATCHING -> COST SHEET -> VISIT -> AGREEMENT -> BOOKING */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #22c55e', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
                <div style={{ background: '#22c55e', color: '#ffffff', padding: '6px 14px', borderRadius: '20px', fontWeight: '900', fontSize: '0.82rem', width: '100%', textAlign: 'center' }}>
                  🟢 INTERESTED ({uniqueLeadsList.filter(l => ['INTERESTED', 'CONNECTED_INTERESTED', 'MATCHING_PENDING', 'VISIT_PLANNED', 'CONVERTED'].includes(l.lead_status)).length})
                </div>

                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                  <div onClick={() => { setLeadInboxTab('matching'); setLeadViewMode('inbox'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #c084fc', padding: '8px 12px', borderRadius: '8px', color: '#c084fc', fontWeight: '900', textAlign: 'center', cursor: 'pointer' }}>
                    ⚡ 1. MATCHING ENGINE
                  </div>
                  <div style={{ textAlign: 'center', color: '#4ade80', fontWeight: '900' }}>↓</div>
                  <div onClick={() => { setLeadInboxTab('matching'); setLeadViewMode('inbox'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', padding: '8px 12px', borderRadius: '8px', color: '#4ade80', fontWeight: '900', textAlign: 'center', cursor: 'pointer' }}>
                    🏠 2. PROPERTY MATCH
                  </div>
                  <div style={{ textAlign: 'center', color: '#4ade80', fontWeight: '900' }}>↓</div>
                  <div onClick={() => { setActiveTab('cost_sheet_share'); setActiveCostSheetShareSubTab('individual_cost_sheets'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #fbbf24', padding: '8px 12px', borderRadius: '8px', color: '#fbbf24', fontWeight: '900', textAlign: 'center', cursor: 'pointer' }}>
                    📄 3. COST SHEET
                  </div>
                  <div style={{ textAlign: 'center', color: '#4ade80', fontWeight: '900' }}>↓</div>
                  <div onClick={() => { setActiveTab('visit_management'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #38bdf8', padding: '8px 12px', borderRadius: '8px', color: '#38bdf8', fontWeight: '900', textAlign: 'center', cursor: 'pointer' }}>
                    🚘 4. SITE VISIT
                  </div>
                  <div style={{ textAlign: 'center', color: '#4ade80', fontWeight: '900' }}>↓</div>
                  <div onClick={() => { if (isMobile) setIsMobileSidebarOpen(false); setActiveTab('agreement_management'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #a855f7', padding: '8px 12px', borderRadius: '8px', color: '#a855f7', fontWeight: '900', textAlign: 'center', cursor: 'pointer' }}>
                    📜 5. AGREEMENT
                  </div>
                  <div style={{ textAlign: 'center', color: '#4ade80', fontWeight: '900' }}>↓</div>
                  <div onClick={() => { setActiveTab('booking_management'); }} style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', padding: '10px 12px', borderRadius: '10px', fontWeight: '900', textAlign: 'center', cursor: 'pointer', boxShadow: '0 4px 12px rgba(34, 197, 94, 0.4)' }}>
                    🎉 6. BOOKING CONFIRMED
                  </div>
                </div>
              </div>

              {/* BRANCH 2: NOT INTERESTED -> RE-CALL LATER */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #fbbf24', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
                <div style={{ background: '#fbbf24', color: '#0f172a', padding: '6px 14px', borderRadius: '20px', fontWeight: '900', fontSize: '0.82rem', width: '100%', textAlign: 'center' }}>
                  🟡 NOT INTERESTED ({uniqueLeadsList.filter(l => l.lead_status === 'NURTURE' || l.lead_status === 'RECYCLE' || l.call_disposition === 'PROPERTY_SEARCH_LATER').length})
                </div>

                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.78rem', marginTop: '14px' }}>
                  <div style={{ textAlign: 'center', color: '#fbbf24', fontWeight: '900' }}>↓</div>
                  <div onClick={() => { setLeadInboxTab('call_back_later'); setLeadViewMode('inbox'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #fbbf24', padding: '16px 12px', borderRadius: '10px', color: '#fbbf24', fontWeight: '900', textAlign: 'center', cursor: 'pointer' }}>
                    ⏰ RE-CALL LATER
                    <br />
                    <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '600' }}>(Call Back Queue)</span>
                  </div>
                  <p style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'center', marginTop: '10px', lineHeight: '1.4' }}>
                    Automated callback timer scheduled in 30-90 days for market re-engagement.
                  </p>
                </div>
              </div>

              {/* BRANCH 3: NO RESPONSE -> RETRY */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #ef4444', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
                <div style={{ background: '#ef4444', color: '#ffffff', padding: '6px 14px', borderRadius: '20px', fontWeight: '900', fontSize: '0.82rem', width: '100%', textAlign: 'center' }}>
                  🔴 NO RESPONSE ({uniqueLeadsList.filter(l => ['NO_ANSWER', 'UNREACHABLE', 'CALL_BACK_LATER'].includes(l.call_disposition) || l.lead_status === 'CALL_BACK_LATER').length})
                </div>

                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.78rem', marginTop: '14px' }}>
                  <div style={{ textAlign: 'center', color: '#ef4444', fontWeight: '900' }}>↓</div>
                  <div onClick={() => { setLeadInboxTab('overdue_followups'); setLeadViewMode('inbox'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #ef4444', padding: '16px 12px', borderRadius: '10px', color: '#f87171', fontWeight: '900', textAlign: 'center', cursor: 'pointer' }}>
                    🔄 RETRY ATTEMPT
                    <br />
                    <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '600' }}>(Follow-Up Retry Queue)</span>
                  </div>
                  <p style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'center', marginTop: '10px', lineHeight: '1.4' }}>
                    Retry counter tracked (Attempt #1, #2, #3) with automated daily executive reminders.
                  </p>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* CALL LOG & DISPOSITION MODAL (DIRECT IN LEAD MANAGEMENT) */}
      {callLogModal && callLogModal.open && callLogModal.lead && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100000, padding: '16px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', border: '2px solid #0284c7', borderRadius: '16px', width: '100%', maxWidth: '580px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.75)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '900', color: '#38bdf8' }}>
                  📞 Log Call Disposition & Next Follow-Up
                </h3>
                <div style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px', fontWeight: '700' }}>
                  {callLogModal.lead.customer_name || callLogModal.lead.name} ({callLogModal.lead.lead_number || callLogModal.lead.id})
                </div>
              </div>
              <X size={20} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setCallLogModal(null)} />
            </div>

            <form onSubmit={handleSaveCallLogDisposition} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '6px' }}>Call Disposition *</label>
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 520 ? '1fr 1fr' : 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    { id: 'CONNECTED_INTERESTED', label: '📞 Connected & Interested', color: '#10b981' },
                    { id: 'CALL_BACK_LATER', label: '⏳ Call Back Later', color: '#f97316' },
                    { id: 'NO_RESPONSE', label: '📵 No Response', color: '#eab308' },
                    { id: 'NOT_INTERESTED', label: '❌ Not Interested', color: '#ef4444' },
                    { id: 'PENDING_CALL', label: '📞 Pending Call', color: '#0284c7' }
                  ].map(opt => {
                    const active = callLogModal.disposition === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCallLogModal({ ...callLogModal, disposition: opt.id })}
                        style={{
                          padding: '8px 6px',
                          borderRadius: '8px',
                          border: active ? `2px solid ${opt.color}` : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          background: active ? `${opt.color}28` : (isLight ? '#f8fafc' : '#0f172a'),
                          color: active ? (isLight ? '#0f172a' : '#ffffff') : (isLight ? '#475569' : '#94a3b8'),
                          fontWeight: active ? '900' : '700',
                          fontSize: '0.74rem',
                          cursor: 'pointer'
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '4px' }}>Next Follow-Up Date</label>
                  <DateInputDDMMYYYY
                    value={callLogModal.nextFollowupDate}
                    onChange={val => setCallLogModal({ ...callLogModal, nextFollowupDate: val })}
                    style={{ width: '100%', padding: '8px 28px 8px 10px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '4px' }}>Next Follow-Up Time</label>
                  <input
                    type="time"
                    value={callLogModal.nextFollowupTime}
                    onChange={e => setCallLogModal({ ...callLogModal, nextFollowupTime: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '4px' }}>Next Action</label>
                <input
                  type="text"
                  value={callLogModal.nextAction}
                  onChange={e => setCallLogModal({ ...callLogModal, nextAction: e.target.value })}
                  placeholder="e.g. Callback at 5 PM, Send Brochure..."
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.82rem', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', marginBottom: '4px' }}>Call Remarks / Notes</label>
                <textarea
                  rows={2}
                  value={callLogModal.remarks}
                  onChange={e => setCallLogModal({ ...callLogModal, remarks: e.target.value })}
                  placeholder="Customer asked to call back later..."
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '600', fontSize: '0.82rem', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
                <button type="button" onClick={() => setCallLogModal(null)} style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer' }}>
                  💾 Save Disposition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

// Helper to dynamically sanitize lead list and filter out corrupted or explicitly flagged test records
export const sanitizeLeadRecords = (list: any[]) => {
  if (!Array.isArray(list)) return [];
  return list.filter((l: any) => {
    if (!l || typeof l !== 'object') return false;
    if (l.is_test === true || l.is_demo === true || l.is_dummy === true || l.test_record === true) return false;
    const name = (l.name || l.customer_name || l.full_name || '').toString().trim();
    const mob = (l.mobile || l.phone || l.customer_mobile || '').toString().trim();
    const num = (l.customer_number || l.lead_number || l.id || '').toString().trim();
    if (!name && !mob && !num) return false;
    return true;
  }).map((l: any) => {
    const bestName = (l.customer_name || l.full_name || l.name || '').toString().trim();
    const bestMobile = (l.mobile || l.phone || l.customer_mobile || '').toString().trim();
    return {
      ...l,
      customer_name: bestName || l.customer_name,
      full_name: bestName || l.full_name,
      name: bestName || l.name,
      mobile: bestMobile || l.mobile,
      phone: bestMobile || l.phone,
      customer_mobile: bestMobile || l.customer_mobile
    };
  });
};

export const exportLeadCSVData = (
  leadsList: any[],
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void
) => {
  const rows = (leadsList || []).map((l: any) => ({
    'Lead Tracking ID': l.lead_number || l.leadId || l.id || '',
    'Customer ID': l.customer_number || l.customer_id || '',
    'Customer Name': l.customer_name || l.name || l.full_name || '',
    'Mobile Number': l.mobile || l.phone || '',
    'Email Address': l.email || '',
    'Source Channel': l.source || l.lead_source || '',
    'Campaign ID': l.campaign_id || l.campaign || '',
    'Preferred Location': l.preferred_location || l.preferredArea || '',
    'Configuration (BHK)': l.bhk || l.configuration || '',
    'Target Budget': l.budget || '',
    'Priority': l.priority || 'HOT',
    'Quality Score': l.quality_score || l.score || 80,
    'Call Disposition': l.call_disposition || l.lead_status || 'NEW',
    'Next Action Planned': l.next_action || '',
    'Next Follow-Up Date & Time': l.next_followup || '',
    'Assigned Sales Executive': l.assigned_employee_name || l.assigned_employee_id || '',
    'Consultation Notes / Remarks': l.notes || l.remarks || '',
    'Qualification Step Completed': l.last_completed_step || 1,
    'Created Date': l.created_at || l.createdAt || ''
  }));
  downloadFormattedCSV(rows, 'Lead_Management_Export');
};

export interface UseLeadManagementDeps {
  isLoggedIn: boolean;
  activeTab: string;
  getActiveSyncCount: () => number;
  getBackendApiUrl: (endpoint: string) => string;
  extractAllIdentifiers: (item: any) => Set<string>;
  isItemInRecycledSet: (targetItem: any, recycledSet: Set<string>) => boolean;
  setRecycledItems: React.Dispatch<React.SetStateAction<any[]>>;
  customers: any[];
  setCustomers: React.Dispatch<React.SetStateAction<any[]>>;
  newCustomerForm: any;
  setNewCustomerForm: React.Dispatch<React.SetStateAction<any>>;
  setShowAddCustomerModal: React.Dispatch<React.SetStateAction<boolean>>;
  generateNextCustomerCode: () => string;
  getLoggedInExecutiveName: () => string;
  normalizeBudgetUnit: (unit?: string, fallback?: 'Lakhs (L)' | 'Crore (Cr)') => 'Lakhs (L)' | 'Crore (Cr)';
  formatBudgetSummaryText: (minVal: any, maxVal: any, minUnit?: string, maxUnit?: string, separator?: string) => string;
  syncAllToMongoDB: (overrideData?: any) => Promise<any>;
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void;
}

export const useLeadManagement = (deps: UseLeadManagementDeps) => {
  const {
    isLoggedIn,
    activeTab,
    getActiveSyncCount,
    getBackendApiUrl,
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
    syncAllToMongoDB,
    downloadFormattedCSV
  } = deps;

  const [activeLeadSubTab, setActiveLeadSubTab] = useState<'lead_ingestion' | 'lead_ownership' | 'lead_transfer' | 'lead_scoring'>('lead_ingestion');
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [leadIngestSuccessModal, setLeadIngestSuccessModal] = useState<any>(null);
  const [leadIntakeStep, setLeadIntakeStep] = useState<number>(1);
  const [activeEditingLeadId, setActiveEditingLeadId] = useState<string | null>(null);
  const [leadsList, setLeadsList] = useState<any[]>([]);

  const [leadInboxTab, setLeadInboxTab] = useState<string>('all');
  const [leadSourceFilter, setLeadSourceFilter] = useState<string>('ALL');
  const [leadPriorityFilter, setLeadPriorityFilter] = useState<string>('ALL');
  const [leadStatusFilter, setLeadStatusFilter] = useState<string>('ALL');
  const [leadViewMode, setLeadViewMode] = useState<'inbox' | 'pipeline' | 'calendar' | 'analytics'>('inbox');

  const [showCallDispositionModal, setShowCallDispositionModal] = useState<{ open: boolean; lead: any } | null>(null);
  const [callDispForm, setCallDispForm] = useState({
    call_type: 'Outgoing',
    duration_seconds: 60,
    disposition: 'CONNECTED_INTERESTED',
    next_action: 'Send Cost Sheet',
    next_followup_date: new Date(Date.now() + 24 * 3600000).toISOString().split('T')[0],
    next_followup_time: '11:00',
    reason: '',
    remarks: ''
  });

  const [showLead360Drawer, setShowLead360Drawer] = useState<{ open: boolean; lead: any; tab: string } | null>(null);
  const [showTransferLeadModal, setShowTransferLeadModal] = useState<{ open: boolean; lead: any } | null>(null);
  const [transferLeadForm, setTransferLeadForm] = useState({ newOwnerId: 'USR-07', reason: '' });

  const [newLeadForm, setNewLeadForm] = useState<any>({
    customer_name: '',
    mobile: '',
    alternate_mobile: '',
    whatsapp_number: '',
    email: '',
    source: 'Direct',
    campaign: '',
    preferred_location: '',
    preferred_project: '',
    property_type: 'Flat / Apartment',
    bhk: '3BHK',
    budget_min: '',
    budget_max: '',
    purpose: 'Self Use',
    possession_preference: 'Immediate (< 30 Days)',
    loan_required: true,
    occupation: 'IT Professional',
    priority: 'HOT',
    assigned_employee_id: 'USR-07',
    remarks: ''
  });
  const [duplicateAlert, setDuplicateAlert] = useState<any>(null);

  const liveStep2Duplicate = React.useMemo(() => {
    const normalize10 = (v: any): string => {
      const digits = String(v || '').replace(/[^0-9]/g, '');
      if (digits.length < 7) return '';
      return digits.length >= 10 ? digits.slice(-10) : digits;
    };

    const enteredNumbers = [
      normalize10(newCustomerForm?.mobile),
      normalize10(newCustomerForm?.phone),
      normalize10(newCustomerForm?.alternate_mobile),
      normalize10(newCustomerForm?.phone_alt),
      normalize10(newCustomerForm?.whatsapp)
    ].filter(Boolean);

    if (enteredNumbers.length === 0) return null;

    const extractNums = (rec: any): string[] =>
      [rec?.mobile, rec?.phone, rec?.alternate_mobile, rec?.phone_alt, rec?.whatsapp]
        .map(normalize10)
        .filter(Boolean);

    const matchedLead = (leadsList || []).find((l: any) => {
      if (!l) return false;
      if (activeEditingLeadId && (l.id === activeEditingLeadId || l.lead_number === activeEditingLeadId)) {
        return false;
      }
      const nums = extractNums(l);
      return enteredNumbers.some(n => nums.includes(n));
    });

    if (matchedLead) {
      return {
        source: 'Lead',
        name: matchedLead.customer_name || matchedLead.name || 'Existing Lead',
        customer_number: matchedLead.customer_number || matchedLead.customer_id || 'N/A',
        lead_number: matchedLead.lead_number || matchedLead.id || 'N/A',
        mobile: matchedLead.mobile || matchedLead.phone || '',
        status: normalizeLeadDispCode(matchedLead.call_disposition || matchedLead.lead_status || matchedLead.status) || 'ACTIVE'
      };
    }

    const matchedCustomer = (customers || []).find((c: any) => {
      if (!c) return false;
      if (activeEditingLeadId && newCustomerForm?.customer_number && c.customer_number === newCustomerForm.customer_number) {
        return false;
      }
      const nums = extractNums(c);
      return enteredNumbers.some(n => nums.includes(n));
    });

    if (matchedCustomer) {
      return {
        source: 'Customer',
        name: matchedCustomer.name || matchedCustomer.customer_name || 'Existing Customer',
        customer_number: matchedCustomer.customer_number || matchedCustomer.id || 'N/A',
        lead_number: 'N/A',
        mobile: matchedCustomer.mobile || matchedCustomer.phone || '',
        status: matchedCustomer.status || 'ACTIVE'
      };
    }

    return null;
  }, [
    newCustomerForm?.mobile,
    newCustomerForm?.phone,
    newCustomerForm?.alternate_mobile,
    newCustomerForm?.phone_alt,
    newCustomerForm?.whatsapp,
    newCustomerForm?.customer_number,
    leadsList,
    customers,
    activeEditingLeadId
  ]);

  const [followupDate, setFollowupDate] = useState<string>(() => new Date(Date.now() + 24 * 3600000).toISOString().split('T')[0]);
  const [followupTime, setFollowupTime] = useState<string>('11:00');
  const [followupRemarks, setFollowupRemarks] = useState<string>('');

  const handleOpenLeadModal = () => {
    setActiveEditingLeadId(null);
    const nextCode = generateNextCustomerCode();
    setNewCustomerForm({
      customer_number: nextCode,
      name: '',
      phone: '',
      mobile: '',
      whatsapp: '',
      email: '',
      city: 'Kolkata',
      locality: '',
      address: '',
      pincode: '',
      language: 'Bengali',
      lead_source: 'Meta Ads',
      sub_source: '',
      campaign_id: '',
      project_posting_id: '',
      utm_source: '',
      searched_property_code: '',
      referral_name: '',
      referral_source: '',
      investment_purpose: 'BUY / OUTRIGHT PURCHASE',
      property_type: '',
      configuration: '2BHK',
      preferredArea: '',
      secondary_areas: '',
      radius_km: 2,
      floor_pref: '',
      non_preferred_floor: '',
      budget_min: '',
      budget_max: '',
      budget_unit: 'Lakhs (L)',
      budget_min_unit: 'Lakhs (L)',
      budget_max_unit: 'Lakhs (L)',
      budget_flexibility: 'Strict Fixed (0% Stretch)',
      carpet_area_min: '',
      carpet_area_max: '',
      area_unit: 'Sq.Ft.',
      possession_status: 'Ready to Move',
      purchase_timeline: 'Immediate (< 30 Days)',
      facing: 'East Facing',
      parking: 'Covered Slot',
      amenities: '',
      loan_required: 'Yes',
      loan_amount: '',
      loan_status: 'Pre-Approved',
      decision_timeline: 'Immediate (< 30 Days)',
      brokerage_rate: '2.0%',
      brokerage_payer: 'CUSTOMER',
      preferred_projects: '',
      family_requirements: '',
      assigned_employee_id: getLoggedInExecutiveName(),
      assigned_employee_name: getLoggedInExecutiveName(),
      team_leader_id: 'USR-06',
      priority: 'HOT',
      score: 85,
      notes: ''
    });
    setNewLeadForm({
      call_disposition: 'CONNECTED_INTERESTED',
      brokerage_payer: 'CUSTOMER',
      brokerage_rate: '2.0%'
    } as any);
    setFollowupDate(new Date().toISOString().split('T')[0]);
    setFollowupTime('11:00');
    setFollowupRemarks('');
    setLeadIntakeStep(1);
    setShowLeadModal(true);
  };

  const handleSaveQualificationDraft = async (overrideDisposition?: any) => {
    const targetMobile = (newCustomerForm.mobile || newCustomerForm.phone || newLeadForm.mobile || '').replace(/[^0-9]/g, '');
    const targetMob10 = targetMobile.length >= 10 ? targetMobile.slice(-10) : targetMobile;
    const targetCustCode = newCustomerForm.customer_number;
    const custName = newCustomerForm.name || newLeadForm.customer_name || 'Inbound Prospect Draft';
    const cleanName = custName.trim().toLowerCase();

    const getLeadLocationLabel = (leadObj: any) => {
      const st = String(leadObj?.lead_status || '').toUpperCase();
      const d = normalizeLeadDispCode(leadObj?.call_disposition || leadObj?.lead_status);
      if ((st === 'MATCHING_PENDING' || st === 'MATCHING_DONE') && leadObj?.matching_id) return 'Matching Management (Qualified Handoff)';
      if (d === 'NOT_INTERESTED') return 'Lead Management → Not Interested';
      if (d === 'NO_RESPONSE') return 'Lead Management → No Response';
      if (d === 'CALL_BACK_LATER') return 'Lead Management → Call Back Later';
      if (d === 'PENDING_CALL') return 'Lead Management → Pending Call';
      return 'Lead Management → All Leads';
    };

    const duplicateInLeads = !activeEditingLeadId ? leadsList.find(l => {
      const lMob = String(l.mobile || l.phone || '').replace(/[^0-9]/g, '');
      const lMob10 = lMob.length >= 10 ? lMob.slice(-10) : lMob;
      const lName = (l.customer_name || l.name || '').trim().toLowerCase();
      if (targetMob10 && targetMob10.length >= 7 && lMob10 && lMob10 === targetMob10) return true;
      if (cleanName && cleanName.length >= 3 && cleanName !== 'inbound prospect draft' && lName && lName === cleanName) return true;
      return false;
    }) : null;

    if (duplicateInLeads) {
      const dupDisp = normalizeLeadDispCode(duplicateInLeads.call_disposition || duplicateInLeads.lead_status) || 'ACTIVE';
      const savedLoc = getLeadLocationLabel(duplicateInLeads);
      alert(
        `⚠️ LEAD ALREADY EXISTS — DUPLICATE NOT SAVED!\n\n` +
        `This customer is already saved in the system:\n` +
        `• Lead ID: ${duplicateInLeads.lead_number || duplicateInLeads.id || 'N/A'}\n` +
        `• Customer ID: ${duplicateInLeads.customer_number || 'N/A'}\n` +
        `• Customer Name: ${duplicateInLeads.customer_name || duplicateInLeads.name || custName}\n` +
        `• Mobile: ${duplicateInLeads.mobile || duplicateInLeads.phone || targetMobile || 'N/A'}\n` +
        `• Current Status: ${dupDisp}\n` +
        `• Saved Location: ${savedLoc}\n\n` +
        `No duplicate entry was stored. Please update the existing record in ${savedLoc}.`
      );
      return;
    }

    const existingLead = leadsList.find(l => {
      const lMob = String(l.mobile || l.phone || '').replace(/[^0-9]/g, '');
      const lMob10 = lMob.length >= 10 ? lMob.slice(-10) : lMob;
      return (
        (activeEditingLeadId && (l.id === activeEditingLeadId || l.lead_number === activeEditingLeadId)) ||
        (targetCustCode && (l.customer_number === targetCustCode || l.customer_id === targetCustCode)) ||
        (targetMob10 && targetMob10.length >= 7 && lMob10 && lMob10 === targetMob10) ||
        (cleanName && cleanName.length >= 3 && cleanName !== 'inbound prospect draft' && (l.customer_name || l.name || '').trim().toLowerCase() === cleanName)
      );
    });

    const existingCustomer = customers.find(c =>
      (targetCustCode && c.customer_number === targetCustCode) ||
      (targetMobile && targetMobile.length >= 4 && ((c.mobile && c.mobile.replace(/[^0-9]/g, '').includes(targetMobile)) || (c.phone && c.phone.replace(/[^0-9]/g, '').includes(targetMobile)))) ||
      (cleanName && cleanName.length >= 3 && cleanName !== 'inbound prospect draft' && (c.name || '').trim().toLowerCase() === cleanName)
    );

    let leadNum = existingLead ? existingLead.lead_number : '';
    if (!leadNum) {
      try {
        leadNum = await reserveNextCodeFromBackend('lead' as any);
      } catch (_e) {
        leadNum = '';
      }
      if (!leadNum) {
        const maxSeq = (leadsList || []).reduce((max: number, l: any) => {
          const m = String(l?.lead_number || '').match(/(\d+)$/);
          const n = m ? parseInt(m[1], 10) : 0;
          return (n > max && n < 100000) ? n : max;
        }, 0);
        leadNum = `SRM-LEAD-${new Date().getFullYear()}-${String(maxSeq + 1).padStart(6, '0')}`;
      }
    }
    const previewCusCode = generateNextCustomerCode();
    let finalCustomerCode = existingLead?.customer_number || existingCustomer?.customer_number || targetCustCode;
    if (!finalCustomerCode || (!existingLead && !existingCustomer && finalCustomerCode === previewCusCode)) {
      finalCustomerCode = await reserveNextCodeFromBackend('customer');
    }
    const todayStr = getLocalTodayDateStr();

    const explicitDisp = typeof overrideDisposition === 'string' && overrideDisposition.trim()
      ? overrideDisposition.trim()
      : (leadIntakeStep === 2 && newLeadForm.call_disposition && newLeadForm.call_disposition !== 'CONNECTED_INTERESTED'
          ? newLeadForm.call_disposition
          : (existingLead?.call_disposition && existingLead.call_disposition !== 'QUALIFICATION_DRAFT'
              ? existingLead.call_disposition
              : 'QUALIFICATION_DRAFT'));

    const resolvedDisp = resolveLeadDispositionUpdate(
      explicitDisp,
      followupDate,
      followupTime,
      followupRemarks,
      existingLead?.next_followup
    );

    const mergedNotes = followupRemarks?.trim()
      ? followupRemarks.trim()
      : (newCustomerForm.notes || existingLead?.notes || '');

    const draftLeadObj = {
      id: existingLead ? existingLead.id : `LD-DRAFT-${Date.now()}`,
      lead_number: leadNum,
      customer_number: finalCustomerCode,
      customer_name: custName,
      name: custName,
      mobile: targetMobile || newCustomerForm.mobile || '',
      phone: targetMobile || newCustomerForm.phone || '',
      email: newCustomerForm.email || '',
      city: newCustomerForm.city || 'Kolkata',
      locality: newCustomerForm.locality || newCustomerForm.address || newCustomerForm.preferredArea || '',
      address: newCustomerForm.address || newCustomerForm.locality || '',
      pincode: newCustomerForm.pincode || '',
      language: newCustomerForm.language || 'Bengali',
      source: newCustomerForm.lead_source || newLeadForm.source || 'Direct Intake',
      lead_source: newCustomerForm.lead_source || newLeadForm.source || 'Direct Intake',
      lead_date: newCustomerForm.lead_date || newLeadForm.lead_date || todayStr,
      campaign_id: newCustomerForm.campaign_id || newCustomerForm.project_posting_id || '',
      project_posting_id: newCustomerForm.project_posting_id || newCustomerForm.campaign_id || '',
      utm_source: newCustomerForm.utm_source || newCustomerForm.searched_property_code || '',
      searched_property_code: newCustomerForm.searched_property_code || newCustomerForm.utm_source || '',
      referral_name: newCustomerForm.referral_name || '',
      referral_source: newCustomerForm.referral_source || newCustomerForm.referral_name || '',
      investment_purpose: newCustomerForm.investment_purpose || '',
      property_type: newCustomerForm.property_type || '',
      configuration: newCustomerForm.configuration || '',
      bhk: newCustomerForm.configuration || '',
      preferredArea: newCustomerForm.preferredArea || '',
      preferred_location: newCustomerForm.preferredArea || '',
      preferredLat: (newCustomerForm as any).preferredLat,
      preferredLng: (newCustomerForm as any).preferredLng,
      secondary_areas: newCustomerForm.secondary_areas || '',
      secondaryAreas: newCustomerForm.secondary_areas || '',
      floor_pref: newCustomerForm.floor_pref || '',
      floor_preference: newCustomerForm.floor_pref || '',
      non_preferred_floor: newCustomerForm.non_preferred_floor || '',
      avoided_floors: newCustomerForm.non_preferred_floor || '',
      budget_min: newCustomerForm.budget_min || '',
      budget_max: newCustomerForm.budget_max || '',
      budget_unit: newCustomerForm.budget_unit || 'Lakhs (L)',
      budget_min_unit: newCustomerForm.budget_min_unit || newCustomerForm.budget_unit || 'Lakhs (L)',
      budget_max_unit: newCustomerForm.budget_max_unit || newCustomerForm.budget_unit || 'Lakhs (L)',
      budget: newCustomerForm.budget_min ? formatBudgetSummaryText(newCustomerForm.budget_min, newCustomerForm.budget_max, newCustomerForm.budget_min_unit || newCustomerForm.budget_unit, newCustomerForm.budget_max_unit || newCustomerForm.budget_unit, '-') : '',
      budget_flexibility: newCustomerForm.budget_flexibility || '',
      carpet_area_min: newCustomerForm.carpet_area_min || '',
      carpet_area_max: newCustomerForm.carpet_area_max || '',
      area_unit: newCustomerForm.area_unit || 'Sq.Ft.',
      possession_status: newCustomerForm.possession_status || '',
      facing: newCustomerForm.facing || '',
      parking: newCustomerForm.parking || '',
      amenities: newCustomerForm.amenities || '',
      brokerage_rate: newCustomerForm.brokerage_rate || '',
      brokerage_payer: newCustomerForm.brokerage_payer || '',
      assigned_employee_id: newCustomerForm.assigned_employee_id || getLoggedInExecutiveName(),
      assigned_employee_name: newCustomerForm.assigned_employee_name || newCustomerForm.assigned_employee_id || getLoggedInExecutiveName(),
      notes: mergedNotes,
      lead_status: resolvedDisp.lead_status,
      call_disposition: resolvedDisp.call_disposition,
      is_pending_call: resolvedDisp.is_pending_call,
      status: resolvedDisp.status,
      next_followup: resolvedDisp.next_followup,
      next_followup_time: resolvedDisp.next_followup_time,
      next_action: resolvedDisp.next_action,
      followup_remarks: resolvedDisp.followup_remarks,
      last_completed_step: leadIntakeStep,
      created_at: newCustomerForm.lead_date || (existingLead ? (existingLead.created_at || todayStr) : todayStr),
      updated_at: new Date().toISOString()
    };

    const draftCustObj = {
      id: existingCustomer ? existingCustomer.id : `CUS-${finalCustomerCode}`,
      customer_number: finalCustomerCode,
      name: custName,
      phone: targetMobile || newCustomerForm.phone || '',
      mobile: targetMobile || newCustomerForm.mobile || '',
      whatsapp: newCustomerForm.whatsapp || targetMobile || '',
      email: newCustomerForm.email || '',
      city: newCustomerForm.city || 'Kolkata',
      locality: newCustomerForm.locality || newCustomerForm.address || '',
      address: newCustomerForm.address || newCustomerForm.locality || '',
      pincode: newCustomerForm.pincode || '',
      language: newCustomerForm.language || 'Bengali',
      lead_source: newCustomerForm.lead_source || 'Direct Intake',
      campaign_id: newCustomerForm.campaign_id || newCustomerForm.project_posting_id || '',
      project_posting_id: newCustomerForm.project_posting_id || newCustomerForm.campaign_id || '',
      utm_source: newCustomerForm.utm_source || newCustomerForm.searched_property_code || '',
      searched_property_code: newCustomerForm.searched_property_code || newCustomerForm.utm_source || '',
      referral_name: newCustomerForm.referral_name || '',
      referral_source: newCustomerForm.referral_source || newCustomerForm.referral_name || '',
      investment_purpose: newCustomerForm.investment_purpose || '',
      property_type: newCustomerForm.property_type || '',
      configuration: newCustomerForm.configuration || '',
      preferredArea: newCustomerForm.preferredArea || '',
      preferredLat: (newCustomerForm as any).preferredLat,
      preferredLng: (newCustomerForm as any).preferredLng,
      secondary_areas: newCustomerForm.secondary_areas || '',
      secondaryAreas: newCustomerForm.secondary_areas || '',
      floor_pref: newCustomerForm.floor_pref || '',
      floor_preference: newCustomerForm.floor_pref || '',
      non_preferred_floor: newCustomerForm.non_preferred_floor || '',
      avoided_floors: newCustomerForm.non_preferred_floor || '',
      budget_min: newCustomerForm.budget_min || '',
      budget_max: newCustomerForm.budget_max || '',
      budget_unit: newCustomerForm.budget_unit || 'Lakhs (L)',
      budget_min_unit: newCustomerForm.budget_min_unit || newCustomerForm.budget_unit || 'Lakhs (L)',
      budget_max_unit: newCustomerForm.budget_max_unit || newCustomerForm.budget_unit || 'Lakhs (L)',
      budget: newCustomerForm.budget_min ? formatBudgetSummaryText(newCustomerForm.budget_min, newCustomerForm.budget_max, newCustomerForm.budget_min_unit || newCustomerForm.budget_unit, newCustomerForm.budget_max_unit || newCustomerForm.budget_unit, '-') : '',
      budget_flexibility: newCustomerForm.budget_flexibility || '',
      carpet_area_min: newCustomerForm.carpet_area_min || '',
      carpet_area_max: newCustomerForm.carpet_area_max || '',
      area_unit: newCustomerForm.area_unit || 'Sq.Ft.',
      possession_status: newCustomerForm.possession_status || '',
      facing: newCustomerForm.facing || '',
      parking: newCustomerForm.parking || '',
      amenities: newCustomerForm.amenities || '',
      brokerage_rate: newCustomerForm.brokerage_rate || '',
      brokerage_payer: newCustomerForm.brokerage_payer || '',
      assigned_salesperson: newCustomerForm.assigned_employee_id || getLoggedInExecutiveName(),
      created_at: existingCustomer ? (existingCustomer.created_at || todayStr) : todayStr,
      updated_at: new Date().toISOString()
    };

    const updatedLeads = existingLead
      ? leadsList.map(l => (l.lead_number === leadNum || l.id === existingLead.id) ? { ...l, ...draftLeadObj } : l)
      : [draftLeadObj, ...leadsList];

    setLeadsList(updatedLeads);

    if (existingCustomer) {
      const updatedCusts = customers.map(c => (c.customer_number === finalCustomerCode || c.id === existingCustomer.id) ? { ...c, ...draftCustObj } : c);
      setCustomers(updatedCusts);
      await syncAllToMongoDB({ customers: updatedCusts, leads: [draftLeadObj] });
    } else {
      await syncAllToMongoDB({ upsert_lead: draftLeadObj });
    }

    const savedLocationLabel = getLeadLocationLabel(draftLeadObj);
    alert(`💾 LEAD SAVED SUCCESSFULLY!\n\n• Lead ID: ${leadNum}\n• Customer ID: ${finalCustomerCode}\n• Customer Name: ${custName}\n• Progress Saved: Step ${leadIntakeStep} of 9\n• Disposition / Status: ${resolvedDisp.call_disposition}${resolvedDisp.next_followup ? `\n• Next Follow-Up: ${resolvedDisp.next_followup}` : ''}\n• Saved Location: ${savedLocationLabel}\n\nYour progress has been permanently saved to ${savedLocationLabel}!`);

    setShowLeadModal(false);
    setShowAddCustomerModal(false);
  };

  const handleSaveBypassedLead = (disposition?: string) => {
    handleSaveQualificationDraft(disposition || newLeadForm.call_disposition || 'CALL_BACK_LATER');
  };

  const handleOpenResumeQualification = (lead: any) => {
    if (!lead) return;

    setActiveEditingLeadId(lead.id || lead.lead_number || null);

    const phoneVal = lead.mobile || lead.phone || '';
    const whatsappVal = (lead.whatsapp && lead.whatsapp !== 'N/A') ? lead.whatsapp : phoneVal;

    setNewCustomerForm({
      customer_number: lead.customer_number || lead.customer_id || generateNextCustomerCode(),
      name: lead.customer_name || lead.name || '',
      phone: phoneVal,
      mobile: phoneVal,
      whatsapp: whatsappVal,
      email: lead.email || '',
      city: lead.city || 'Kolkata',
      locality: lead.locality || lead.address || lead.preferred_location || '',
      address: lead.address || lead.locality || lead.preferred_location || '',
      pincode: lead.pincode || '',
      language: lead.language || 'Bengali',
      lead_source: lead.lead_source || lead.source || 'Facebook',
      lead_date: lead.lead_date || (lead.created_at && /^\d{4}-\d{2}-\d{2}/.test(String(lead.created_at)) ? String(lead.created_at).slice(0, 10) : new Date().toISOString().split('T')[0]),
      campaign_id: lead.campaign_id || lead.project_posting_id || lead.campaign || '',
      project_posting_id: lead.project_posting_id || lead.campaign_id || lead.campaign || '',
      utm_source: lead.utm_source || lead.searched_property_code || '',
      searched_property_code: lead.searched_property_code || lead.utm_source || '',
      referral_name: lead.referral_name || lead.referral_source || '',
      referral_source: lead.referral_source || lead.referral_name || '',
      investment_purpose: lead.investment_purpose || lead.purpose || '',
      property_type: lead.property_type || '',
      configuration: lead.configuration || lead.bhk || '',
      preferredArea: lead.preferredArea || lead.preferred_location || lead.locality || '',
      secondary_areas: lead.secondary_areas || lead.secondaryAreas || '',
      secondaryAreas: lead.secondary_areas || lead.secondaryAreas || '',
      floor_pref: lead.floor_pref || lead.floor_preference || '',
      floor_preference: lead.floor_pref || lead.floor_preference || '',
      non_preferred_floor: lead.non_preferred_floor || lead.avoided_floors || '',
      avoided_floors: lead.non_preferred_floor || lead.avoided_floors || '',
      radius_km: (lead.radius_km !== undefined && lead.radius_km !== null) ? lead.radius_km : ((lead.radiusKm !== undefined && lead.radiusKm !== null) ? lead.radiusKm : 2),
      budget_min: lead.budget_min || '',
      budget_max: lead.budget_max || '',
      budget_unit: normalizeBudgetUnit(lead.budget_unit || lead.budget_min_unit || lead.budget_max_unit),
      budget_min_unit: normalizeBudgetUnit(lead.budget_min_unit || lead.budget_unit),
      budget_max_unit: normalizeBudgetUnit(lead.budget_max_unit || lead.budget_unit),
      budget_flexibility: lead.budget_flexibility !== undefined && lead.budget_flexibility !== null ? lead.budget_flexibility : '',
      carpet_area_min: lead.carpet_area_min !== undefined && lead.carpet_area_min !== null ? String(lead.carpet_area_min) : '',
      carpet_area_max: lead.carpet_area_max !== undefined && lead.carpet_area_max !== null ? String(lead.carpet_area_max) : '',
      area_unit: lead.area_unit || 'Sq.Ft.',
      possession_status: lead.possession_status || lead.possession_preference || '',
      facing: lead.facing || '',
      parking: lead.parking || '',
      amenities: lead.amenities || '',
      loan_required: lead.loan_required !== undefined ? String(lead.loan_required) : 'Yes',
      loan_status: lead.loan_status || 'Pre-Approved',
      decision_timeline: lead.decision_timeline || 'Immediate (< 30 Days)',
      brokerage_rate: lead.brokerage_rate !== undefined && lead.brokerage_rate !== null ? lead.brokerage_rate : '',
      brokerage_payer: lead.brokerage_payer !== undefined && lead.brokerage_payer !== null ? lead.brokerage_payer : '',
      assigned_employee_id: lead.assigned_employee_id || lead.assigned_employee_name || getLoggedInExecutiveName(),
      assigned_employee_name: lead.assigned_employee_name || 'Avishek Das (Super Admin)',
      notes: lead.notes || lead.remarks || lead.special_instructions || ''
    });

    setNewLeadForm({
      ...newLeadForm,
      customer_name: lead.customer_name || lead.name || '',
      mobile: lead.mobile || lead.phone || '',
      email: lead.email || '',
      source: lead.source || 'Facebook',
      call_disposition: lead.call_disposition || lead.lead_status || 'CONNECTED_INTERESTED',
      preferred_location: lead.preferred_location || '',
      property_type: (lead.property_type && lead.property_type !== 'N/A' && lead.property_type !== 'Flat / Apartment') ? lead.property_type : '',
      bhk: lead.bhk || '',
      budget_max: lead.budget_max || 0
    });

    if (lead.next_followup) {
      const nf = String(lead.next_followup);
      if (/^\d{4}-\d{2}-\d{2}/.test(nf)) setFollowupDate(nf.slice(0, 10));
      if (nf.includes('T') && nf.split('T')[1]) setFollowupTime(nf.split('T')[1].slice(0, 5));
    }
    setFollowupRemarks(lead.followup_remarks || '');

    const stepToOpen = lead.last_completed_step || 2;
    setLeadIntakeStep(stepToOpen);
    setShowLeadModal(true);
  };

  // Auto-refresh leads from MongoDB Atlas across open CRM tabs / live website enquiries (skipping while a write is in-flight)
  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    const refreshLiveLeads = async () => {
      if (getActiveSyncCount() > 0) return;
      try {
        const res = await fetch(getBackendApiUrl(`/api/v1/crm/sync?scope=leads&_t=${Date.now()}`), {
          credentials: 'include',
          cache: 'no-store'
        });
        if (!res.ok || cancelled || getActiveSyncCount() > 0) return;
        const result = await res.json();
        if (result?.status !== 'SUCCESS' || !result?.data || !Array.isArray(result.data.leads) || cancelled || getActiveSyncCount() > 0) return;
        const recSet = new Set<string>();
        if (Array.isArray(result.data.recycled_items)) {
          setRecycledItems(result.data.recycled_items);
        }
        (Array.isArray(result.data.recycled_items) ? result.data.recycled_items : []).forEach((r: any) => {
          extractAllIdentifiers(r).forEach(id => recSet.add(id));
        });
        const cleanFresh = sanitizeLeadRecords(result.data.leads).filter((l: any) => !isItemInRecycledSet(l, recSet));
        setLeadsList(cleanFresh);
      } catch (_e) {}
    };

    if (activeTab === 'lead_management') {
      refreshLiveLeads();
    }
    const intervalId = setInterval(refreshLiveLeads, 15000);
    const onFocus = () => refreshLiveLeads();
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [isLoggedIn, activeTab]);

  const exportLeadCSV = () => exportLeadCSVData(leadsList, downloadFormattedCSV);

  return {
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
  };
};

export interface LeadIntakeModalsProps {
  isLight: boolean;
  windowWidth: number;
  leadIngestSuccessModal: any;
  setLeadIngestSuccessModal: React.Dispatch<React.SetStateAction<any>>;
  setSelectedMatchingId: React.Dispatch<React.SetStateAction<any>>;
  setActiveTab: React.Dispatch<React.SetStateAction<any>>;
  showLeadModal: boolean;
  setShowLeadModal: React.Dispatch<React.SetStateAction<boolean>>;
  showAddCustomerModal: boolean;
  setShowAddCustomerModal: React.Dispatch<React.SetStateAction<boolean>>;
  leadIntakeStep: number;
  setLeadIntakeStep: React.Dispatch<React.SetStateAction<number>>;
  newCustomerForm: any;
  setNewCustomerForm: React.Dispatch<React.SetStateAction<any>>;
  newLeadForm: any;
  setNewLeadForm: React.Dispatch<React.SetStateAction<any>>;
  followupDate: string;
  setFollowupDate: React.Dispatch<React.SetStateAction<string>>;
  followupTime: string;
  setFollowupTime: React.Dispatch<React.SetStateAction<string>>;
  followupRemarks: string;
  setFollowupRemarks: React.Dispatch<React.SetStateAction<string>>;
  handleSaveQualificationDraft: (overrideDisposition?: any) => Promise<void>;
  handleSaveBypassedLead: (disposition?: string) => void;
  handleCreateCustomerSubmit: (e?: React.FormEvent) => Promise<void>;
  getLoggedInExecutiveName: () => string;
  MultiSelectFloorSelector: React.FC<any>;
  LocationAutocompleteInput: React.FC<any>;
  formatBudgetSummaryText: (minVal: any, maxVal: any, minUnit?: string, maxUnit?: string, separator?: string) => string;
  normalizeBudgetUnit: (unit?: string, fallback?: 'Lakhs (L)' | 'Crore (Cr)') => 'Lakhs (L)' | 'Crore (Cr)';
  dynamicSalesExecutives: any[];
  liveStep2Duplicate?: any;
}

export const LeadIntakeModals: React.FC<LeadIntakeModalsProps> = ({
  isLight,
  windowWidth,
  leadIngestSuccessModal,
  setLeadIngestSuccessModal,
  setSelectedMatchingId,
  setActiveTab,
  showLeadModal,
  setShowLeadModal,
  showAddCustomerModal,
  setShowAddCustomerModal,
  leadIntakeStep,
  setLeadIntakeStep,
  newCustomerForm,
  setNewCustomerForm,
  newLeadForm,
  setNewLeadForm,
  followupDate,
  setFollowupDate,
  followupTime,
  setFollowupTime,
  followupRemarks,
  setFollowupRemarks,
  handleSaveQualificationDraft,
  handleSaveBypassedLead,
  handleCreateCustomerSubmit,
  getLoggedInExecutiveName,
  MultiSelectFloorSelector,
  LocationAutocompleteInput,
  formatBudgetSummaryText,
  normalizeBudgetUnit,
  dynamicSalesExecutives,
  liveStep2Duplicate
}) => {
  return (
    <>
      {/* LEAD INGESTION SUCCESS POPUP MODAL WITH CANCEL BUTTON */}
      {leadIngestSuccessModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999999, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', maxWidth: '520px', width: '100%', padding: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            {/* HEADER */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.6rem' }}>🎉</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900', color: '#22c55e' }}>
                    INGESTED & UPDATED LEAD SUCCESSFULLY!
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                    Real Estate CRM Qualification & Matching Handoff
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setLeadIngestSuccessModal(null)} 
                style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.3rem', cursor: 'pointer', padding: '4px' }}
              >
                ✕
              </button>
            </div>

            {/* DETAILS CONTENT */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingBottom: '6px' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>• Lead ID:</span>
                <strong style={{ color: '#38bdf8', fontFamily: 'monospace', fontWeight: '800' }}>{leadIngestSuccessModal.leadNum}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingBottom: '6px' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>• Customer ID:</span>
                <strong style={{ color: '#fbbf24', fontFamily: 'monospace', fontWeight: '800' }}>{leadIngestSuccessModal.finalCustomerCode}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingBottom: '6px' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>• Matching ID:</span>
                <strong style={{ color: '#a855f7', fontFamily: 'monospace', fontWeight: '800' }}>{leadIngestSuccessModal.reqId}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingBottom: '6px' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>• Dynamic Audit Score:</span>
                <strong style={{ color: '#22c55e', fontWeight: '900' }}>{leadIngestSuccessModal.dynamicScore}%</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingBottom: '6px' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>• Assigned CRM Executive:</span>
                <strong style={{ color: '#38bdf8', fontWeight: '800', textAlign: 'right', maxWidth: '240px', wordBreak: 'break-word' }}>
                  {cleanExecutiveName(leadIngestSuccessModal.assignedExecutive)}
                </strong>
              </div>

              {leadIngestSuccessModal.isDuplicateDetected && (
                <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid #f59e0b', padding: '8px 10px', borderRadius: '8px', color: '#f59e0b', fontSize: '0.78rem', marginTop: '4px' }}>
                  ⚠️ <strong>DUPLICATE MATCH DETECTED:</strong> Pre-existing lead/customer profile updated in place (No duplicate record created)!
                </div>
              )}
            </div>

            <div style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic', textAlign: 'center' }}>
              Navigating to Matching Management Engine...
            </div>

            {/* ACTION BUTTONS WITH CANCEL AND OK */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '4px' }}>
              <button 
                type="button"
                onClick={() => setLeadIngestSuccessModal(null)}
                style={{ 
                  flex: 1, 
                  background: isLight ? '#cbd5e1' : '#334155', 
                  color: isLight ? '#0f172a' : '#ffffff', 
                  border: 'none', 
                  padding: '10px 16px', 
                  borderRadius: '8px', 
                  fontWeight: '800', 
                  fontSize: '0.88rem', 
                  cursor: 'pointer' 
                }}
              >
                ✕ Cancel
              </button>
              <button 
                type="button"
                onClick={() => {
                  const reqId = leadIngestSuccessModal.reqId;
                  setLeadIngestSuccessModal(null);
                  setSelectedMatchingId(reqId);
                  setShowLeadModal(false);
                  setShowAddCustomerModal(false);
                  setActiveTab('matching_management');
                }}
                style={{ 
                  flex: 2, 
                  background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', 
                  color: '#ffffff', 
                  border: 'none', 
                  padding: '10px 18px', 
                  borderRadius: '8px', 
                  fontWeight: '900', 
                  fontSize: '0.88rem', 
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)'
                }}
              >
                OK (Go to Matching Engine)
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL: CREATE NEW LEAD & CUSTOMER INTAKE QUALIFICATION WIZARD */}
      {(showLeadModal || showAddCustomerModal) && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100000, padding: windowWidth <= 640 ? '10px' : '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', border: '2px solid #0284c7', width: '96vw', maxWidth: '840px', maxHeight: '92vh', borderRadius: '18px', padding: '0', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)' }}>
            
            {/* FIXED TOP CONTAINER: MODAL HEADER & STEPPER BAR */}
            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', display: 'flex', flexDirection: 'column', flexShrink: 0, zIndex: 10 }}>
              
              {/* MODAL HEADER */}
              <div style={{ padding: windowWidth <= 640 ? '12px 16px' : '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🚀</span>
                    <span>9-STEP ENTERPRISE LEAD INTAKE & QUALIFICATION WIZARD</span>
                  </h3>
                  <div style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', marginTop: '2px' }}>
                    Central Qualification Gate • Structured Customer Requirement Capture • Matching Handoff System
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ background: '#0284c7', color: '#ffffff', padding: '4px 12px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '900', fontFamily: 'monospace', textTransform: 'uppercase' }}>
                    STEP {leadIntakeStep} OF 9
                  </span>
                  <X size={22} color={isLight ? '#64748b' : '#94a3b8'} style={{ cursor: 'pointer' }} onClick={() => { setShowLeadModal(false); setShowAddCustomerModal(false); }} />
                </div>
              </div>

              {/* STEP PROGRESS NAVIGATION BAR (STEPS 1 TO 9) */}
              <div style={{ padding: '10px 16px', display: 'flex', flexDirection: 'column', gap: '8px', background: isLight ? '#f1f5f9' : '#0f172a' }}>
                {/* SEGMENTED PROGRESS INDICATOR BAR */}
                <div style={{ display: 'flex', gap: '6px', width: '100%' }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                    <div
                      key={num}
                      style={{
                        flex: 1,
                        height: '4px',
                        borderRadius: '2px',
                        background: num <= leadIntakeStep ? '#0284c7' : (isLight ? '#cbd5e1' : '#334155'),
                        transition: 'all 0.2s ease-in-out'
                      }}
                    />
                  ))}
                </div>

                {/* 9 STEP BUTTONS IN 2 ROWS */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
                    {[
                      { step: 1, label: '1. Lead Source' },
                      { step: 2, label: '2. Identity & Contact' },
                      { step: 3, label: '3. Purpose & Type' },
                      { step: 4, label: '4. BHK & Possession' },
                      { step: 5, label: '5. Location & Radius' }
                    ].map(st => (
                      <button
                        key={st.step}
                        type="button"
                        onClick={() => setLeadIntakeStep(st.step)}
                        style={{
                          padding: '6px 4px',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: '800',
                          textAlign: 'center',
                          cursor: 'pointer',
                          background: leadIntakeStep === st.step ? '#0284c7' : (isLight ? '#ffffff' : '#1e293b'),
                          color: leadIntakeStep === st.step ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                          border: leadIntakeStep === st.step ? '1px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          boxShadow: leadIntakeStep === st.step ? '0 2px 8px rgba(2, 132, 199, 0.4)' : 'none'
                        }}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                    {[
                      { step: 6, label: '6. Budget & Area' },
                      { step: 7, label: '7. Parking & Amenities' },
                      { step: 8, label: '8. Loan & Possession' },
                      { step: 9, label: '9. Review & Send to Match' }
                    ].map(st => (
                      <button
                        key={st.step}
                        type="button"
                        onClick={() => setLeadIntakeStep(st.step)}
                        style={{
                          padding: '6px 4px',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: '800',
                          textAlign: 'center',
                          cursor: 'pointer',
                          background: leadIntakeStep === st.step ? '#0284c7' : (isLight ? '#ffffff' : '#1e293b'),
                          color: leadIntakeStep === st.step ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                          border: leadIntakeStep === st.step ? '1px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          boxShadow: leadIntakeStep === st.step ? '0 2px 8px rgba(2, 132, 199, 0.4)' : 'none'
                        }}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* MODAL FORM BODY (SCROLLABLE) */}
            <form onSubmit={e => { e.preventDefault(); }} style={{ padding: windowWidth <= 640 ? '14px 16px' : '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', flex: 1 }}>

              {/* STEP 1: LEAD SOURCE ATTRIBUTION & MARKETING DETAILS */}
              {leadIntakeStep === 1 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <h4 style={{ color: '#38bdf8', fontWeight: '900', fontSize: '0.92rem', margin: 0, paddingBottom: '4px' }}>
                    Step 1: Lead Source Attribution & Marketing Details
                  </h4>

                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr 1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Lead Source *</label>
                      <select
                        required
                        value={newCustomerForm.lead_source || newLeadForm.lead_source || 'Meta / Facebook / Instagram'}
                        onChange={e => {
                          setNewCustomerForm({ ...newCustomerForm, lead_source: e.target.value });
                          setNewLeadForm({ ...newLeadForm, lead_source: e.target.value });
                        }}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.86rem' }}
                      >
                        <option value="Meta / Facebook / Instagram">Meta / Facebook / Instagram</option>
                        <option value="Google Search Ads">Google Search Ads</option>
                        <option value="Direct Intake / Inbound Call">Direct Intake / Inbound Call</option>
                        <option value="99acres">99acres</option>
                        <option value="MagicBricks">MagicBricks</option>
                        <option value="Housing.com">Housing.com</option>
                        <option value="Customer / Partner Referral">Customer / Partner Referral</option>
                        <option value="Walk-in Visitor">Walk-in Visitor</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Lead Date *</label>
                      <DateInputDDMMYYYY
                        required
                        value={newCustomerForm.lead_date || newLeadForm.lead_date || new Date().toISOString().split('T')[0]}
                        onChange={val => {
                          setNewCustomerForm({ ...newCustomerForm, lead_date: val });
                          setNewLeadForm({ ...newLeadForm, lead_date: val });
                        }}
                        style={{ width: '100%', padding: '9px 28px 9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.86rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Project Posting ID</label>
                      <input
                        type="text"
                        value={newCustomerForm.campaign_id || newCustomerForm.posting_id || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, campaign_id: e.target.value, posting_id: e.target.value })}
                        placeholder="e.g. PRJ-POST-1001 (Optional)"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Searched Property Code</label>
                      <input
                        type="text"
                        value={newCustomerForm.searched_property_code || newLeadForm.searched_property_code || ''}
                        onChange={e => {
                          setNewCustomerForm({ ...newCustomerForm, searched_property_code: e.target.value });
                          setNewLeadForm({ ...newLeadForm, searched_property_code: e.target.value });
                        }}
                        placeholder="e.g. Property Code"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: '#38bdf8', fontWeight: '800', fontSize: '0.86rem', fontFamily: 'monospace' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Referrer Name & Contact (If Applicable)</label>
                    <input
                      type="text"
                      value={newCustomerForm.referrer || ''}
                      onChange={e => setNewCustomerForm({ ...newCustomerForm, referrer: e.target.value })}
                      placeholder="e.g. Dr. Rajesh Sharma (+91 98480 12345)"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                    />
                  </div>
                </div>
              )}

              {/* STEP 2: CUSTOMER IDENTITY, CONTACT & ENGAGEMENT STATUS */}
              {leadIntakeStep === 2 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingBottom: '2px' }}>
                    <h4 style={{ color: '#38bdf8', fontWeight: '900', fontSize: '0.92rem', margin: 0 }}>
                      Step 2: Customer Identity, Contact & Engagement Status
                    </h4>
                    {liveStep2Duplicate && (
                      <span
                        style={{
                          background: 'rgba(239, 68, 68, 0.16)',
                          color: '#f87171',
                          border: '1px solid rgba(239, 68, 68, 0.55)',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '0.74rem',
                          fontWeight: '900',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        ⚠️ Duplicate Customer
                        {liveStep2Duplicate.customer_number || liveStep2Duplicate.name
                          ? ` (${[liveStep2Duplicate.customer_number, liveStep2Duplicate.name].filter(Boolean).join(' • ')})`
                          : ''}
                      </span>
                    )}
                  </div>

                  {liveStep2Duplicate && (
                    <div
                      style={{
                        background: isLight ? '#fef2f2' : 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.45)',
                        borderRadius: '10px',
                        padding: '10px 14px',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '0.76rem'
                      }}
                    >
                      <div style={{ fontWeight: '900', color: isLight ? '#b91c1c' : '#fca5a5' }}>
                        ⚠️ Existing {liveStep2Duplicate.source} Found for This Number:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', color: isLight ? '#7f1d1d' : '#fecaca', fontWeight: '700' }}>
                        <span><strong>Name:</strong> {liveStep2Duplicate.name}</span>
                        <span><strong>Customer ID:</strong> {liveStep2Duplicate.customer_number || 'N/A'}</span>
                        <span><strong>Lead ID:</strong> {liveStep2Duplicate.lead_number || 'N/A'}</span>
                        <span><strong>Status:</strong> {liveStep2Duplicate.status || 'ACTIVE'}</span>
                      </div>
                    </div>
                  )}

                  {/* DISPOSITION SELECTION BOX */}
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>
                      <span>📞</span>
                      <span>Initial Customer Engagement & Call Disposition Status *</span>
                    </label>

                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr 1fr' : 'repeat(5, 1fr)', gap: '8px' }}>
                      {[
                        { id: 'CONNECTED_INTERESTED', label: '📞 Connected & Interested', color: '#10b981', bg: '#064e3b' },
                        { id: 'NOT_INTERESTED', label: '❌ NOT INTERESTED', color: '#ef4444', bg: '#7f1d1d' },
                        { id: 'NO_RESPONSE', label: '📵 NO RESPONSE / UNANSWERED', color: '#f59e0b', bg: '#78350f' },
                        { id: 'CALL_BACK_LATER', label: '⏳ Call Back Later / Busy', color: '#f97316', bg: '#7c2d12' },
                        { id: 'PENDING_CALL', label: '📞 Pending Call', color: '#0284c7', bg: '#0c4a6e' }
                      ].map(disp => {
                        const isSelected = (newLeadForm.call_disposition || 'CONNECTED_INTERESTED') === disp.id;
                        return (
                          <button
                            key={disp.id}
                            type="button"
                            onClick={() => setNewLeadForm({ ...newLeadForm, call_disposition: disp.id })}
                            style={{
                              padding: '10px 8px',
                              borderRadius: '8px',
                              border: isSelected ? `2px solid ${disp.color}` : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                              background: isSelected ? disp.bg : (isLight ? '#ffffff' : '#1e293b'),
                              color: isSelected ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                              fontWeight: isSelected ? '900' : '700',
                              fontSize: '0.72rem',
                              cursor: 'pointer',
                              textAlign: 'center',
                              boxShadow: isSelected ? `0 0 12px ${disp.color}80` : 'none',
                              transition: 'all 0.15s ease-in-out'
                            }}
                          >
                            {disp.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* DYNAMIC DISPOSITION STATUS BANNER */}
                    <div style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: '800',
                      lineHeight: '1.4',
                      background: (newLeadForm.call_disposition || 'CONNECTED_INTERESTED') === 'CONNECTED_INTERESTED' ? '#064e3b' :
                        (newLeadForm.call_disposition === 'NOT_INTERESTED' ? '#451a1a' :
                        (newLeadForm.call_disposition === 'NO_RESPONSE' ? '#78350f' :
                        (newLeadForm.call_disposition === 'CALL_BACK_LATER' ? '#7c2d12' : '#0c4a6e'))),
                      border: `1px solid ${(newLeadForm.call_disposition || 'CONNECTED_INTERESTED') === 'CONNECTED_INTERESTED' ? '#10b981' : (newLeadForm.call_disposition === 'NOT_INTERESTED' ? '#ef4444' : (newLeadForm.call_disposition === 'NO_RESPONSE' ? '#f59e0b' : (newLeadForm.call_disposition === 'CALL_BACK_LATER' ? '#f97316' : '#0284c7')))}`,
                      color: (newLeadForm.call_disposition || 'CONNECTED_INTERESTED') === 'CONNECTED_INTERESTED' ? '#ecfdf5' :
                        (newLeadForm.call_disposition === 'NOT_INTERESTED' ? '#fef2f2' :
                        (newLeadForm.call_disposition === 'NO_RESPONSE' ? '#fffbeb' :
                        (newLeadForm.call_disposition === 'CALL_BACK_LATER' ? '#fff7ed' : '#f0f9ff'))),
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      {(newLeadForm.call_disposition || 'CONNECTED_INTERESTED') === 'CONNECTED_INTERESTED' && '⚠️ CONNECTED & INTERESTED SELECTED: Full requirement profiling (Steps 3–9) is UNLOCKED & ACTIVE. Click "Next Step (Step 3: Purpose & Type) →" below to capture property requirements step-by-step!'}
                      {newLeadForm.call_disposition === 'NOT_INTERESTED' && '🚫 NOT INTERESTED SELECTED: Requirements profiling (Steps 3–9) is NOT APPLICABLE. Click "Save Lead & Exit" below to record this customer directly into the Not Interested Vault for future follow-up.'}
                      {newLeadForm.call_disposition === 'NO_RESPONSE' && '⚠️ 📵 NO RESPONSE / UNANSWERED SELECTED: Requirements profiling (Steps 3–9) is NOT APPLICABLE. Click "Save Lead & Exit" below to record this customer into the No Response Queue for automated retry callbacks.'}
                      {newLeadForm.call_disposition === 'CALL_BACK_LATER' && '⏳ CALL BACK LATER SELECTED: Customer requested callback. Set scheduled follow-up date & time below and click "Save Lead & Exit".'}
                      {newLeadForm.call_disposition === 'PENDING_CALL' && '📞 PENDING CALL SELECTED: Call status pending. Queue follow-up date & time below.'}
                    </div>
                  </div>

                  {/* SYSTEM CUSTOMER CODE HEADER BOX */}
                  <div style={{ background: isLight ? '#f0f9ff' : '#0c4a6e', border: '1px solid #0284c7', borderRadius: '10px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: '0.66rem', fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>SYSTEM CUSTOMER CODE (AUTO-GENERATED UNIQUE ID)</span>
                      <div style={{ fontSize: '0.98rem', fontWeight: '900', color: '#38bdf8', fontFamily: 'monospace', marginTop: '2px' }}>
                        {newCustomerForm.customer_number || 'SRM-CUS-2026-000196'}
                      </div>
                    </div>
                    <span style={{ background: '#047857', color: '#ffffff', padding: '4px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '900' }}>
                      ✓ 100% AUTO-GENERATED & UNIQUE
                    </span>
                  </div>

                  {/* SCHEDULED FOLLOW-UP & CALL ALERT REMINDER BOX (SHOWN WHEN FOLLOW-UP DISPOSITION IS SELECTED) */}
                  {newLeadForm.call_disposition && (newLeadForm.call_disposition === 'NO_RESPONSE' || newLeadForm.call_disposition === 'CALL_BACK_LATER' || newLeadForm.call_disposition === 'PENDING_CALL') && (
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          🔔 SCHEDULED FOLLOW-UP & CALL ALERT REMINDER *
                        </span>
                        <span style={{ background: '#0284c7', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '900' }}>
                          AUTO-ALERT ENFORCED
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '4px' }}>📅 Next Follow-Up Date *</label>
                          <DateInputDDMMYYYY
                            value={followupDate}
                            onChange={setFollowupDate}
                            style={{ width: '100%', padding: '8px 28px 8px 12px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.84rem' }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '4px' }}>⏰ Next Follow-Up Time *</label>
                          <input
                            type="time"
                            value={followupTime}
                            onChange={e => setFollowupTime(e.target.value)}
                            style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.84rem' }}
                          />
                        </div>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '4px' }}>Call Purpose / Action Plan Remarks</label>
                        <input
                          type="text"
                          value={followupRemarks}
                          onChange={e => setFollowupRemarks(e.target.value)}
                          placeholder="e.g. 1st Call Unanswered, retry callback scheduled"
                          style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.84rem' }}
                        />
                      </div>
                    </div>
                  )}

                  {/* NOT INTERESTED REMARKS BOX */}
                  {newLeadForm.call_disposition === 'NOT_INTERESTED' && (
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #ef4444', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#dc2626' : '#f87171', marginBottom: '2px' }}>
                        Call Purpose / Action Plan Remarks
                      </label>
                      <input
                        type="text"
                        value={followupRemarks}
                        onChange={e => setFollowupRemarks(e.target.value)}
                        placeholder="e.g. Budget mismatch, bought elsewhere, or reason for Not Interested"
                        style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.84rem' }}
                      />
                    </div>
                  )}

                  {/* CUSTOMER IDENTITY & CONTACT GRID (3 COLUMNS ON DESKTOP) */}
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Customer Full Name *</label>
                      <input
                        type="text"
                        required
                        value={newCustomerForm.name || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, name: e.target.value })}
                        placeholder="e.g. Full Name"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.86rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Primary Mobile Phone *</label>
                      <input
                        type="text"
                        required
                        value={newCustomerForm.mobile || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, mobile: e.target.value, phone: e.target.value })}
                        placeholder="+91 00000 00000"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: '#38bdf8', fontWeight: '800', fontSize: '0.86rem', fontFamily: 'monospace' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Alternative Phone Number (Secondary Contact)</label>
                      <input
                        type="text"
                        value={newCustomerForm.alternate_mobile || newCustomerForm.phone_alt || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, alternate_mobile: e.target.value, phone_alt: e.target.value })}
                        placeholder="e.g. +91 70442 93951"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.86rem', fontFamily: 'monospace' }}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <label style={{ fontSize: '0.76rem', fontWeight: '800' }}>WhatsApp Number</label>
                        <button
                          type="button"
                          onClick={() => setNewCustomerForm({ ...newCustomerForm, whatsapp: newCustomerForm.mobile || '' })}
                          style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                        >
                          Same as Mobile
                        </button>
                      </div>
                      <input
                        type="text"
                        value={newCustomerForm.whatsapp || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, whatsapp: e.target.value })}
                        placeholder="+91 00000 00000"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: '#22c55e', fontWeight: '800', fontSize: '0.86rem', fontFamily: 'monospace' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Email Address</label>
                      <input
                        type="email"
                        value={newCustomerForm.email || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, email: e.target.value })}
                        placeholder="e.g. user@example.com"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Preferred Language</label>
                      <select
                        value={newCustomerForm.language || 'Bengali'}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, language: e.target.value })}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.86rem' }}
                      >
                        <option value="Bengali">Bengali</option>
                        <option value="English">English</option>
                        <option value="Hindi">Hindi</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>City</label>
                      <input
                        type="text"
                        value={newCustomerForm.city || 'Kolkata'}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, city: e.target.value })}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>Current Residential Locality</label>
                      <input
                        type="text"
                        value={newCustomerForm.locality || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, locality: e.target.value, address: e.target.value })}
                        placeholder="e.g. Madhyamgram, Kolkata"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', marginBottom: '4px' }}>PIN Code</label>
                      <input
                        type="text"
                        value={newCustomerForm.pin_code || newCustomerForm.pincode || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, pin_code: e.target.value, pincode: e.target.value })}
                        placeholder="e.g. 700129"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.86rem', fontFamily: 'monospace' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: INVESTMENT PURPOSE & PROPERTY CATEGORY */}
              {leadIntakeStep === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.92rem', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                    Step 3: Property Purchase Purpose & Category Type
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                      Property Transaction Purpose *
                    </label>
                    <select
                      value={newCustomerForm.investment_purpose || 'BUY / OUTRIGHT PURCHASE'}
                      onChange={e => setNewCustomerForm({ ...newCustomerForm, investment_purpose: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                        background: isLight ? '#ffffff' : '#0f172a',
                        color: isLight ? '#0f172a' : '#22c55e',
                        fontWeight: '900',
                        fontSize: '0.88rem'
                      }}
                    >
                      <option value="BUY / OUTRIGHT PURCHASE">🏠 BUY / OUTRIGHT PURCHASE</option>
                      <option value="RESIDENTIAL RENT / LEASE">🔑 RESIDENTIAL RENT / LEASE</option>
                      <option value="COMMERCIAL LEASE / RENT">🏢 COMMERCIAL LEASE / RENT</option>
                      <option value="INVESTMENT (Capital Appreciation)">📈 INVESTMENT (Capital Appreciation)</option>
                      <option value="RENTAL YIELD INVESTOR">💰 RENTAL YIELD INVESTOR</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                      Property Category Type (Multi-Select Allowed – Click Checkboxes to Select Multiple) *
                    </label>

                    {(() => {
                      const currentSelected: string[] = Array.isArray(newCustomerForm.selected_property_types)
                        ? newCustomerForm.selected_property_types
                        : (newCustomerForm.property_type ? newCustomerForm.property_type.split(', ').filter(Boolean) : []);

                      return (
                        <>
                          <div style={{
                            background: isLight ? '#ffffff' : '#0b1329',
                            border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b',
                            borderRadius: '10px',
                            maxHeight: '260px',
                            overflowY: 'auto',
                            display: 'flex',
                            flexDirection: 'column'
                          }}>
                            {[
                              { label: 'Flat / Apartment (New / Builder)', icon: '🏢' },
                              { label: 'Flat / Apartment (Resale)', icon: '🔄' },
                              { label: 'Flat / Apartment (For Rent)', icon: '🔑' },
                              { label: 'Semi Complex (New / Builder)', icon: '🏙️' },
                              { label: 'Semi Complex (Resale)', icon: '🔄' },
                              { label: 'Semi Complex (For Rent)', icon: '🔑' },
                              { label: 'Gated Villa (New / Builder)', icon: '🏰' },
                              { label: 'Gated Villa (Resale)', icon: '🔄' },
                              { label: 'Gated Villa (For Rent)', icon: '🔑' },
                              { label: 'Independent House / Bungalow (New / Builder)', icon: '🏡' },
                              { label: 'Independent House (Resale)', icon: '🔄' },
                              { label: 'Independent House (For Rent)', icon: '🔑' },
                              { label: 'Commercial Space (New / Builder)', icon: '🏢' },
                              { label: 'Commercial Space (Resale)', icon: '🔄' },
                              { label: 'Commercial Space (For Lease / Rent)', icon: '🔑' },
                              { label: 'Commercial Shop / Showroom', icon: '🏬' },
                              { label: 'Commercial Office Space', icon: '🏢' },
                              { label: 'PG / Co-Living Space (For Rent)', icon: '🛌' },
                              { label: 'Open Plot / Land (New / Builder)', icon: '📐' },
                              { label: 'Open Plot / Land (Resale)', icon: '📐' },
                              { label: 'Industrial Land / Warehouse', icon: '🏭' },
                            ].map((item, idx, arr) => {
                              const isChecked = currentSelected.includes(item.label);

                              return (
                                <div
                                  key={item.label}
                                  onClick={() => {
                                    const updated = isChecked
                                      ? currentSelected.filter((t: string) => t !== item.label)
                                      : [...currentSelected, item.label];
                                    setNewCustomerForm({
                                      ...newCustomerForm,
                                      selected_property_types: updated,
                                      property_type: updated.join(', ')
                                    });
                                  }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    padding: '10px 14px',
                                    borderBottom: idx === arr.length - 1 ? 'none' : (isLight ? '1px solid #f1f5f9' : '1px solid #1e293b'),
                                    background: isChecked ? (isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.12)') : 'transparent',
                                    cursor: 'pointer',
                                    transition: 'background 0.15s ease'
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {}}
                                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#0284c7' }}
                                  />
                                  <span style={{ fontSize: '0.86rem', fontWeight: isChecked ? '800' : '600', color: isChecked ? (isLight ? '#0369a1' : '#38bdf8') : (isLight ? '#1e293b' : '#cbd5e1') }}>
                                    {item.icon} {item.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          <div style={{ marginTop: '8px', fontSize: '0.78rem', fontWeight: '800', color: '#22c55e' }}>
                            ✓ Selected Categories: {currentSelected.length > 0 ? currentSelected.join(', ') : 'None Selected'}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* STEP 4: BHK CONFIGURATION, POSSESSION STATUS & FLOOR PREFERENCE */}
              {leadIntakeStep === 4 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.92rem', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                    Step 4: Required BHK Configuration, Possession Status & Floor Preference
                  </div>

                  {/* TOP ROW: BHK & POSSESSION STATUS */}
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '14px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        BHK Configuration *
                      </label>
                      {(() => {
                        const presetBhkOptions = ['1 BHK', '1 or 2 BHK', '2 BHK', '2 or 3 BHK', '3 BHK', '4 BHK', '4+ BHK / Duplex', 'Studio Apartment', 'Commercial'];
                        const curBhk = newCustomerForm.configuration !== undefined ? String(newCustomerForm.configuration) : '2 BHK';
                        const isCustomBhk = !presetBhkOptions.includes(curBhk);
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <select
                              value={isCustomBhk ? '__CUSTOM__' : curBhk}
                              onChange={e => {
                                const val = e.target.value;
                                if (val === '__CUSTOM__') {
                                  setNewCustomerForm({ ...newCustomerForm, configuration: isCustomBhk ? curBhk : '' });
                                } else {
                                  setNewCustomerForm({ ...newCustomerForm, configuration: val });
                                }
                              }}
                              style={{
                                width: '100%',
                                padding: '10px 14px',
                                borderRadius: '8px',
                                border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                                background: isLight ? '#ffffff' : '#0f172a',
                                color: isLight ? '#0f172a' : '#ffffff',
                                fontWeight: '900',
                                fontSize: '0.88rem'
                              }}
                            >
                              <option value="1 BHK">1 BHK</option>
                              <option value="1 or 2 BHK">1 or 2 BHK</option>
                              <option value="2 BHK">2 BHK</option>
                              <option value="2 or 3 BHK">2 or 3 BHK</option>
                              <option value="3 BHK">3 BHK</option>
                              <option value="4 BHK">4 BHK</option>
                              <option value="4+ BHK / Duplex">4+ BHK / Duplex</option>
                              <option value="Studio Apartment">Studio Apartment</option>
                              <option value="Commercial">Commercial</option>
                              <option value="__CUSTOM__">✏️ Custom / Type BHK...</option>
                            </select>
                            {isCustomBhk && (
                              <input
                                type="text"
                                autoFocus
                                placeholder="Type custom BHK (e.g. 2 or 3 BHK, 5 BHK, Penthouse)"
                                value={newCustomerForm.configuration || ''}
                                onChange={e => setNewCustomerForm({ ...newCustomerForm, configuration: e.target.value })}
                                style={{
                                  width: '100%',
                                  padding: '9px 12px',
                                  borderRadius: '8px',
                                  border: '1.5px solid #38bdf8',
                                  background: isLight ? '#ffffff' : '#0f172a',
                                  color: isLight ? '#0f172a' : '#ffffff',
                                  fontWeight: '800',
                                  fontSize: '0.84rem'
                                }}
                              />
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Possession Status *
                      </label>
                      <select
                        value={newCustomerForm.possession_status || newCustomerForm.property_condition || 'Ready to Move'}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, property_condition: e.target.value, possession_status: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: '#22c55e',
                          fontWeight: '900',
                          fontSize: '0.88rem'
                        }}
                      >
                        <option value="Ready to Move">Ready to Move</option>
                        <option value="Under Construction">Under Construction</option>
                        <option value="New Launch / Soft Launch">New Launch / Soft Launch</option>
                        <option value="Resale Property">Resale Property</option>
                        <option value="Any Condition">Any Condition</option>
                      </select>
                    </div>
                  </div>

                  {/* BOTTOM ROW: FLOOR NUMBER PREFERENCE & AVOIDED FLOORS */}
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '14px' }}>
                    <MultiSelectFloorSelector
                      isLight={isLight}
                      value={Array.isArray(newCustomerForm.preferred_floors) ? newCustomerForm.preferred_floors.join(', ') : (newCustomerForm.preferred_floors || '')}
                      onChange={(val: any) => {
                        const updated = val ? val.split(', ').map((s: any) => s.trim()).filter(Boolean) : [];
                        setNewCustomerForm({ ...newCustomerForm, preferred_floors: updated });
                      }}
                      label="🏢 Floor Number (Unit Floor) *"
                      placeholder="Click to select Floor Numbers (Multi-Select Supported)..."
                    />

                    <MultiSelectFloorSelector
                      isLight={isLight}
                      isExclude={true}
                      value={Array.isArray(newCustomerForm.avoided_floors) ? newCustomerForm.avoided_floors.join(', ') : (newCustomerForm.avoided_floors || '')}
                      onChange={(val: any) => {
                        const updated = val ? val.split(', ').map((s: any) => s.trim()).filter(Boolean) : [];
                        setNewCustomerForm({ ...newCustomerForm, avoided_floors: updated });
                      }}
                      label="🚫 Non-Preferred / Avoided Floors (Unit Floor Exclude) *"
                      placeholder="Click to select Excluded Floors (Multi-Select Supported)..."
                    />
                  </div>
                </div>
              )}

              {/* STEP 5: LOCATION REQUIREMENTS, SECONDARY LOCALITIES & MAP RADIUS */}
              {leadIntakeStep === 5 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.92rem', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                    Step 5: Location Requirements, Secondary Localities & Map Radius
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '14px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Primary Preferred Locality *
                      </label>
                      <LocationAutocompleteInput
                        isLight={isLight}
                        value={newCustomerForm.preferredArea || ''}
                        onChange={(val: any) => setNewCustomerForm({ ...newCustomerForm, preferredArea: val, preferredLat: undefined, preferredLng: undefined } as any)}
                        onSelectLocation={(loc: any) => setNewCustomerForm((prev: any) => ({ ...prev, preferredArea: loc.fullText, preferredLat: loc.lat, preferredLng: loc.lng }))}
                        placeholder="e.g. Enter preferred locality or sector"
                        required={true}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: isLight ? '#0f172a' : '#ffffff',
                          fontWeight: '700',
                          fontSize: '0.88rem'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Secondary Preferred Localities
                      </label>
                      <LocationAutocompleteInput
                        isLight={isLight}
                        isMulti={true}
                        value={newCustomerForm.secondary_areas || ''}
                        onChange={(val: any) => setNewCustomerForm({ ...newCustomerForm, secondary_areas: val })}
                        placeholder="e.g. Hitec City, Barasat, Sodepur"
                        style={{
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: isLight ? '#0f172a' : '#ffffff',
                          fontWeight: '700',
                          fontSize: '0.88rem'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Maximum Map Radius Distance (KM)
                      </label>
                      <select
                        value={newCustomerForm.radius_km || 2}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, radius_km: Number(e.target.value) })}
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: isLight ? '#0f172a' : '#ffffff',
                          fontWeight: '800',
                          fontSize: '0.88rem'
                        }}
                      >
                        <option value={1}>Within 1 KM Radius</option>
                        <option value={2}>Within 2 KM Radius</option>
                        <option value={5}>Within 5 KM Radius</option>
                        <option value={10}>Within 10 KM Radius</option>
                        <option value={15}>Within 15+ KM Radius</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Vastu Facing Preference
                      </label>
                      <select
                        value={newCustomerForm.facing || 'East Facing (Poorva)'}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, facing: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: isLight ? '#0f172a' : '#ffffff',
                          fontWeight: '800',
                          fontSize: '0.88rem'
                        }}
                      >
                        <option value="East Facing (Poorva)">East Facing (Poorva)</option>
                        <option value="North-East Facing (Ishan)">North-East Facing (Ishan)</option>
                        <option value="North Facing (Uttara)">North Facing (Uttara)</option>
                        <option value="South-East Facing (Agneya)">South-East Facing (Agneya)</option>
                        <option value="West Facing (Pashchima)">West Facing (Pashchima)</option>
                        <option value="South Facing (Dakshina)">South Facing (Dakshina)</option>
                        <option value="Open / Any Facing">Open / Any Facing</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 6: FINANCIAL BUDGET & AREA DIMENSIONS PROFILING */}
              {leadIntakeStep === 6 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* SECTION HEADER BAR */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '8px' }}>
                    <div>
                      <div style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.94rem' }}>
                        Step 6: Financial Budget & Area Dimensions Profiling
                      </div>
                      <div style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.74rem', marginTop: '2px' }}>
                        Define target investment range, flexibility stretch %, and minimum/maximum area limits
                      </div>
                    </div>
                    <span style={{
                      background: isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.15)',
                      color: isLight ? '#0369a1' : '#38bdf8',
                      border: '1px solid #0284c7',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.68rem',
                      fontWeight: '900',
                      letterSpacing: '0.5px'
                    }}>
                      FINANCIAL & SPATIAL PROFILE
                    </span>
                  </div>

                  {/* SECTION 1: INVESTMENT BUDGET RANGE & FLEXIBILITY LIMIT */}
                  <div style={{
                    background: isLight ? '#f8fafc' : '#0b1329',
                    border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}>
                    {/* CARD HEADER */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        💰 INVESTMENT BUDGET RANGE & FLEXIBILITY LIMIT
                      </span>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#4ade80' }}>
                        Current: {formatBudgetSummaryText(newCustomerForm.budget_min, newCustomerForm.budget_max, newCustomerForm.budget_min_unit || newCustomerForm.budget_unit, newCustomerForm.budget_max_unit || newCustomerForm.budget_unit, 'to')} ({newCustomerForm.budget_flexibility || 'Strict Fixed'})
                      </span>
                    </div>

                    {/* QUICK BUDGET PRESET BUTTONS */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {[
                        { label: '⚡ ₹15 L – ₹20 L', min: '15', max: '20', minUnit: 'Lakhs (L)' as const, maxUnit: 'Lakhs (L)' as const },
                        { label: '⚡ ₹20 L – ₹25 L', min: '20', max: '25', minUnit: 'Lakhs (L)' as const, maxUnit: 'Lakhs (L)' as const },
                        { label: '⚡ ₹25 L – ₹35 L', min: '25', max: '35', minUnit: 'Lakhs (L)' as const, maxUnit: 'Lakhs (L)' as const },
                        { label: '⚡ ₹35 L – ₹50 L', min: '35', max: '50', minUnit: 'Lakhs (L)' as const, maxUnit: 'Lakhs (L)' as const },
                        { label: '⚡ ₹50 L – ₹75 L', min: '50', max: '75', minUnit: 'Lakhs (L)' as const, maxUnit: 'Lakhs (L)' as const },
                        { label: '⚡ ₹75 L – ₹1 Cr', min: '75', max: '1', minUnit: 'Lakhs (L)' as const, maxUnit: 'Crore (Cr)' as const },
                        { label: '⚡ ₹1.20 Cr – ₹1.80 Cr', min: '1.20', max: '1.80', minUnit: 'Crore (Cr)' as const, maxUnit: 'Crore (Cr)' as const },
                        { label: '⚡ ₹1.80 Cr – ₹3 Cr', min: '1.80', max: '3.00', minUnit: 'Crore (Cr)' as const, maxUnit: 'Crore (Cr)' as const },
                        { label: '⚡ Above ₹3 Cr', min: '3.00', max: '10.00', minUnit: 'Crore (Cr)' as const, maxUnit: 'Crore (Cr)' as const },
                      ].map(preset => {
                        const currentMinUnit = normalizeBudgetUnit(newCustomerForm.budget_min_unit || newCustomerForm.budget_unit, 'Lakhs (L)');
                        const currentMaxUnit = normalizeBudgetUnit(newCustomerForm.budget_max_unit || newCustomerForm.budget_unit, 'Lakhs (L)');
                        const isSelected =
                          newCustomerForm.budget_min === preset.min &&
                          newCustomerForm.budget_max === preset.max &&
                          currentMinUnit === preset.minUnit &&
                          currentMaxUnit === preset.maxUnit;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setNewCustomerForm({
                              ...newCustomerForm,
                              budget_min: preset.min,
                              budget_max: preset.max,
                              budget_unit: preset.minUnit,
                              budget_min_unit: preset.minUnit,
                              budget_max_unit: preset.maxUnit
                            })}
                            style={{
                              background: isSelected ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.25)') : (isLight ? '#ffffff' : '#0f172a'),
                              color: isSelected ? (isLight ? '#0369a1' : '#38bdf8') : (isLight ? '#475569' : '#94a3b8'),
                              border: isSelected ? '1.5px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '0.74rem',
                              fontWeight: '800',
                              cursor: 'pointer'
                            }}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* BUDGET INPUTS GRID */}
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr 1.2fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Minimum Budget Limit *
                        </label>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <input
                            type="text"
                            value={newCustomerForm.budget_min || ''}
                            onChange={e => setNewCustomerForm({ ...newCustomerForm, budget_min: e.target.value })}
                            placeholder="e.g. 1.20 or 50"
                            style={{
                              flex: 1,
                              padding: '8px 12px',
                              borderRadius: '6px',
                              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                              background: isLight ? '#ffffff' : '#0f172a',
                              color: '#22c55e',
                              fontWeight: '900',
                              fontSize: '0.86rem'
                            }}
                          />
                          <select
                            value={normalizeBudgetUnit(newCustomerForm.budget_min_unit || newCustomerForm.budget_unit, 'Lakhs (L)')}
                            onChange={e => setNewCustomerForm({
                              ...newCustomerForm,
                              budget_unit: e.target.value,
                              budget_min_unit: e.target.value
                            })}
                            style={{
                              width: '110px',
                              padding: '8px 8px',
                              borderRadius: '6px',
                              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                              background: isLight ? '#ffffff' : '#0f172a',
                              color: '#38bdf8',
                              fontWeight: '800',
                              fontSize: '0.78rem'
                            }}
                          >
                            <option value="Lakhs (L)">Lakhs (L)</option>
                            <option value="Crore (Cr)">Crore (Cr)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Maximum Budget Limit *
                        </label>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <input
                            type="text"
                            value={newCustomerForm.budget_max || ''}
                            onChange={e => setNewCustomerForm({ ...newCustomerForm, budget_max: e.target.value })}
                            placeholder="e.g. 1.80 or 75"
                            style={{
                              flex: 1,
                              padding: '8px 12px',
                              borderRadius: '6px',
                              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                              background: isLight ? '#ffffff' : '#0f172a',
                              color: '#22c55e',
                              fontWeight: '900',
                              fontSize: '0.86rem'
                            }}
                          />
                          <select
                            value={normalizeBudgetUnit(newCustomerForm.budget_max_unit || newCustomerForm.budget_unit, 'Lakhs (L)')}
                            onChange={e => setNewCustomerForm({
                              ...newCustomerForm,
                              budget_max_unit: e.target.value,
                              budget_unit: newCustomerForm.budget_min_unit || e.target.value
                            })}
                            style={{
                              width: '110px',
                              padding: '8px 8px',
                              borderRadius: '6px',
                              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                              background: isLight ? '#ffffff' : '#0f172a',
                              color: '#38bdf8',
                              fontWeight: '800',
                              fontSize: '0.78rem'
                            }}
                          >
                            <option value="Lakhs (L)">Lakhs (L)</option>
                            <option value="Crore (Cr)">Crore (Cr)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Budget Flexibility Stretch
                        </label>
                        <select
                          value={newCustomerForm.budget_flexibility || '🔒 Strict Fixed (0% Stretch)'}
                          onChange={e => setNewCustomerForm({ ...newCustomerForm, budget_flexibility: e.target.value })}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '6px',
                            border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                            background: isLight ? '#ffffff' : '#0f172a',
                            color: '#fbbf24',
                            fontWeight: '800',
                            fontSize: '0.84rem'
                          }}
                        >
                          <option value="🔒 Strict Fixed (0% Stretch)">🔒 Strict Fixed (0% Stretch)</option>
                          <option value="⚡ Flexible (± 5% Stretch)">⚡ Flexible (± 5% Stretch)</option>
                          <option value="📈 Stretchable (± 10% Stretch)">📈 Stretchable (± 10% Stretch)</option>
                          <option value="🚀 Highly Flexible (± 15%+ Stretch)">🚀 Highly Flexible (± 15%+ Stretch)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 2: SUPER BUILT-UP AREA */}
                  <div style={{
                    background: isLight ? '#f8fafc' : '#0b1329',
                    border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}>
                    {/* CARD HEADER */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        📐 Super Built-up Area
                      </span>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#38bdf8' }}>
                        Current: {newCustomerForm.carpet_area_min || '0'} to {newCustomerForm.carpet_area_max || '0'} {newCustomerForm.area_unit?.split(' ')[0] || 'Sq.Ft.'}
                      </span>
                    </div>

                    {/* QUICK AREA PRESET BUTTONS */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {[
                        { label: '📐 500 – 1,000 Sq.Ft.', min: '500', max: '1000' },
                        { label: '📐 1,000 – 1,500 Sq.Ft.', min: '1000', max: '1500' },
                        { label: '📐 1,400 – 2,200 Sq.Ft.', min: '1400', max: '2200' },
                        { label: '📐 2,200 – 3,500 Sq.Ft.', min: '2200', max: '3500' },
                        { label: '📐 3,500+ Sq.Ft.', min: '3500', max: '6000' },
                      ].map(preset => {
                        const isSelected = newCustomerForm.carpet_area_min === preset.min && newCustomerForm.carpet_area_max === preset.max;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setNewCustomerForm({
                              ...newCustomerForm,
                              carpet_area_min: preset.min,
                              carpet_area_max: preset.max
                            })}
                            style={{
                              background: isSelected ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.25)') : (isLight ? '#ffffff' : '#0f172a'),
                              color: isSelected ? (isLight ? '#0369a1' : '#38bdf8') : (isLight ? '#475569' : '#94a3b8'),
                              border: isSelected ? '1.5px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '0.74rem',
                              fontWeight: '800',
                              cursor: 'pointer'
                            }}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* AREA INPUTS GRID */}
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr 1.2fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Min Area Dimension *
                        </label>
                        <input
                          type="text"
                          value={newCustomerForm.carpet_area_min || ''}
                          onChange={e => setNewCustomerForm({ ...newCustomerForm, carpet_area_min: e.target.value })}
                          placeholder="e.g. 1,400"
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '6px',
                            border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                            background: isLight ? '#ffffff' : '#0f172a',
                            color: isLight ? '#0f172a' : '#ffffff',
                            fontWeight: '800',
                            fontSize: '0.86rem'
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Max Area Dimension *
                        </label>
                        <input
                          type="text"
                          value={newCustomerForm.carpet_area_max || ''}
                          onChange={e => setNewCustomerForm({ ...newCustomerForm, carpet_area_max: e.target.value })}
                          placeholder="e.g. 2,200"
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '6px',
                            border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                            background: isLight ? '#ffffff' : '#0f172a',
                            color: isLight ? '#0f172a' : '#ffffff',
                            fontWeight: '800',
                            fontSize: '0.86rem'
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Area Measurement Unit *
                        </label>
                        <select
                          value={newCustomerForm.area_unit || 'Sq.Ft. (Square Feet)'}
                          onChange={e => setNewCustomerForm({ ...newCustomerForm, area_unit: e.target.value })}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '6px',
                            border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                            background: isLight ? '#ffffff' : '#0f172a',
                            color: '#38bdf8',
                            fontWeight: '800',
                            fontSize: '0.84rem'
                          }}
                        >
                          <option value="Sq.Ft. (Square Feet)">Sq.Ft. (Square Feet)</option>
                          <option value="Sq.M. (Square Meters)">Sq.M. (Square Meters)</option>
                          <option value="Katha (West Bengal)">Katha (West Bengal Standard)</option>
                          <option value="Bigha">Bigha</option>
                          <option value="Acre">Acre</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* TARGET PROFILING SUMMARY BANNER */}
                  <div style={{
                    background: isLight ? '#dcfce7' : 'rgba(6, 78, 59, 0.3)',
                    border: '1px solid #059669',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.8rem',
                    fontWeight: '800',
                    color: isLight ? '#15803d' : '#34d399'
                  }}>
                    <span>
                      📊 TARGET PROFILING: Budget = {formatBudgetSummaryText(newCustomerForm.budget_min, newCustomerForm.budget_max, newCustomerForm.budget_min_unit || newCustomerForm.budget_unit, newCustomerForm.budget_max_unit || newCustomerForm.budget_unit, '–')} ({newCustomerForm.budget_flexibility || '± 10% Flexible'}) • Area = {newCustomerForm.carpet_area_min || '0'} – {newCustomerForm.carpet_area_max || '0'} {newCustomerForm.area_unit?.split(' ')[0] || 'Sq.Ft.'}
                    </span>
                  </div>
                </div>
              )}

              {/* STEP 7: PARKING REQUIREMENTS & GATED AMENITIES MULTI-SELECT */}
              {leadIntakeStep === 7 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.92rem', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                    Step 7: Parking Requirements & Gated Amenities Multi-Select
                  </div>

                  {/* PARKING TYPE SELECTION */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                      Parking Type Required *
                    </label>
                    <select
                      value={newCustomerForm.parking || 'Required'}
                      onChange={e => setNewCustomerForm({ ...newCustomerForm, parking: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                        background: isLight ? '#ffffff' : '#0f172a',
                        color: isLight ? '#0f172a' : '#ffffff',
                        fontWeight: '800',
                        fontSize: '0.88rem'
                      }}
                    >
                      <option value="Required">Required</option>
                      <option value="Not Required">Not Required</option>
                    </select>
                  </div>

                  {/* GATED AMENITIES MULTI-SELECT GRID */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <label style={{ fontSize: '0.78rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8' }}>
                        Required Gated Amenities & Infrastructure Features ({
                          (Array.isArray(newCustomerForm.amenities) ? newCustomerForm.amenities : (newCustomerForm.amenities ? newCustomerForm.amenities.split(', ').filter(Boolean) : [])).length
                        } Selected)
                      </label>

                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            const allAmenities = [
                              '24/7 Power Backup', 'Water Supply (24 Hours)', '24/7 Security Guard', 'CCTV Cameras',
                              'High-Speed Elevators', 'Backup Power Generator', 'Fire Safety System', 'Fitness Gymnasium',
                              'Swimming Pool', 'Luxury Clubhouse', "Children's Play Area", 'Multi-Sports Courts',
                              'Jogging / Walking Track', 'Landscaped Gardens', 'Waste Management & STP', 'EV Charging Stations'
                            ];
                            setNewCustomerForm({
                              ...newCustomerForm,
                              amenities: allAmenities,
                              amenities_summary: allAmenities.join(', ')
                            });
                          }}
                          style={{
                            background: '#0284c7',
                            color: '#ffffff',
                            border: 'none',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontWeight: '800',
                            cursor: 'pointer'
                          }}
                        >
                          Select All (16)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNewCustomerForm({
                              ...newCustomerForm,
                              amenities: [],
                              amenities_summary: ''
                            });
                          }}
                          style={{
                            background: isLight ? '#cbd5e1' : '#334155',
                            color: isLight ? '#0f172a' : '#ffffff',
                            border: 'none',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontWeight: '800',
                            cursor: 'pointer'
                          }}
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    {/* 4-COLUMN AMENITIES GRID */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: windowWidth <= 640 ? '1fr 1fr' : 'repeat(4, 1fr)',
                      gap: '8px'
                    }}>
                      {[
                        { label: '24/7 Power Backup', icon: '⚡' },
                        { label: 'Water Supply (24 Hours)', icon: '🚰' },
                        { label: '24/7 Security Guard', icon: '🛡️' },
                        { label: 'CCTV Cameras', icon: '📹' },
                        { label: 'High-Speed Elevators', icon: '🛗' },
                        { label: 'Backup Power Generator', icon: '⚡' },
                        { label: 'Fire Safety System', icon: '🧯' },
                        { label: 'Fitness Gymnasium', icon: '🏋️' },
                        { label: 'Swimming Pool', icon: '🏊' },
                        { label: 'Luxury Clubhouse', icon: '🏛️' },
                        { label: "Children's Play Area", icon: '🛝' },
                        { label: 'Multi-Sports Courts', icon: '🎾' },
                        { label: 'Jogging / Walking Track', icon: '🏃' },
                        { label: 'Landscaped Gardens', icon: '🌳' },
                        { label: 'Waste Management & STP', icon: '♻️' },
                        { label: 'EV Charging Stations', icon: '🔌' },
                      ].map(item => {
                        const selectedList = Array.isArray(newCustomerForm.amenities)
                          ? newCustomerForm.amenities
                          : (newCustomerForm.amenities ? newCustomerForm.amenities.split(', ').filter(Boolean) : []);
                        const isChecked = selectedList.includes(item.label);

                        return (
                          <div
                            key={item.label}
                            onClick={() => {
                              const updated = isChecked
                                ? selectedList.filter((a: string) => a !== item.label)
                                : [...selectedList, item.label];
                              setNewCustomerForm({
                                ...newCustomerForm,
                                amenities: updated,
                                amenities_summary: updated.join(', ')
                              });
                            }}
                            style={{
                              background: isChecked
                                ? (isLight ? '#f0f9ff' : 'rgba(2, 132, 199, 0.2)')
                                : (isLight ? '#f8fafc' : '#1e293b'),
                              border: isChecked
                                ? '1.5px solid #0284c7'
                                : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                              borderRadius: '6px',
                              padding: '8px 10px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}}
                              style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#0284c7' }}
                            />
                            <span style={{
                              fontSize: '0.75rem',
                              fontWeight: isChecked ? '800' : '600',
                              color: isChecked ? (isLight ? '#0369a1' : '#38bdf8') : (isLight ? '#475569' : '#cbd5e1'),
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}>
                              {item.icon} {item.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* AMENITIES SUMMARY / ADDITIONAL CUSTOM REQUIREMENTS */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                      Selected Amenities Summary / Additional Custom Requirements
                    </label>
                    <input
                      type="text"
                      value={newCustomerForm.amenities_summary || ''}
                      onChange={e => setNewCustomerForm({ ...newCustomerForm, amenities_summary: e.target.value })}
                      placeholder="e.g. Swimming Pool, Clubhouse, EV Charging Stations..."
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '6px',
                        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                        background: isLight ? '#ffffff' : '#0f172a',
                        color: isLight ? '#0f172a' : '#ffffff',
                        fontWeight: '700',
                        fontSize: '0.84rem'
                      }}
                    />
                  </div>
                </div>
              )}

              {/* STEP 8: HOME LOAN READINESS, POSSESSION TIMELINE & BROKERAGE TERMS */}
              {leadIntakeStep === 8 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ color: isLight ? '#0284c7' : '#38bdf8', fontWeight: '900', fontSize: '0.92rem', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                    Step 8: Home Loan Readiness, Possession Timeline & Channel Partner Brokerage Terms
                  </div>

                  {/* TOP ROW: LOAN REQUIRED, PRE-APPROVAL STATUS, EXPECTED DECISION TIMELINE */}
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Bank Loan Required *
                      </label>
                      <select
                        value={newCustomerForm.loan_required || 'Yes'}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, loan_required: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: isLight ? '#0f172a' : '#ffffff',
                          fontWeight: '800',
                          fontSize: '0.88rem'
                        }}
                      >
                        <option value="Yes">Yes</option>
                        <option value="No">No (Self Funded Outright)</option><option value="Not Decided Yet">Not Decided Yet</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Loan Pre-Approval Status
                      </label>
                      <select
                        value={newCustomerForm.loan_status || '🟢 Pre-Approved'}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, loan_status: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: isLight ? '#0f172a' : '#ffffff',
                          fontWeight: '800',
                          fontSize: '0.88rem'
                        }}
                      >
                        <option value="🟢 Pre-Approved">🟢 Pre-Approved</option>
                        <option value="🟡 In Process / Applied">🟡 In Process / Applied</option>
                        <option value="⚪ Not Applied Yet">⚪ Not Applied Yet</option>
                        <option value="🔴 Loan Ineligible / Rejected">🔴 Loan Ineligible / Rejected</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                        Expected Decision Timeline
                      </label>
                      <select
                        value={newCustomerForm.possession_status || '🔥 Immediate (< 30 Days)'}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, possession_status: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: '#fbbf24',
                          fontWeight: '900',
                          fontSize: '0.88rem'
                        }}
                      >
                        <option value="🔥 Immediate (< 30 Days)">🔥 Immediate (&lt; 30 Days)</option>
                        <option value="⚡ 1-3 Months">⚡ 1-3 Months</option>
                        <option value="⏳ 3-6 Months">⏳ 3-6 Months</option>
                        <option value="🗓️ 6+ Months / Long Term">🗓️ 6+ Months / Long Term</option>
                      </select>
                    </div>
                  </div>

                  {/* BROKERAGE CHARGE & BILLING TERMS CARD */}
                  <div style={{
                    background: isLight ? '#f0fdf4' : '#0b1329',
                    border: '1.5px solid #10b981',
                    borderRadius: '10px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}>
                    {/* CARD HEADER */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        💰 Agreed Channel Partner Brokerage Charge & Billing Terms *
                      </span>
                      <span style={{
                        background: isLight ? '#dcfce7' : 'rgba(6, 78, 59, 0.4)',
                        border: '1px solid #10b981',
                        color: isLight ? '#15803d' : '#34d399',
                        padding: '3px 10px',
                        borderRadius: '6px',
                        fontSize: '0.7rem',
                        fontWeight: '900'
                      }}>
                        ✓ Auto-Calculates in Billing, Cost Sheet & Agreements
                      </span>
                    </div>

                    {/* INPUTS GRID */}
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Agreed Brokerage Rate (%) *
                        </label>
                        <select
                          value={newCustomerForm.brokerage_rate || '2.0% (Standard Channel Partner Brokerage)'}
                          onChange={e => setNewCustomerForm({ ...newCustomerForm, brokerage_rate: e.target.value })}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: '8px',
                            border: '1.5px solid #10b981',
                            background: isLight ? '#ffffff' : '#0f172a',
                            color: '#22c55e',
                            fontWeight: '900',
                            fontSize: '0.88rem'
                          }}
                        >
                          <option value="0.0% (Zero Brokerage for Buyer)">0.0% (Zero Brokerage for Buyer)</option>
                          <option value="1.0% (Discounted Brokerage)">1.0% (Discounted Brokerage)</option>
                          <option value="2.0% (Standard Channel Partner Brokerage)">2.0% (Standard Channel Partner Brokerage)</option>
                          <option value="3.0% (Premium Service Brokerage)">3.0% (Premium Service Brokerage)</option>
                          <option value="4.0%+ (Commercial / Exclusive Mandate)">4.0%+ (Commercial / Exclusive Mandate)</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '4px' }}>
                          Payer & Billing Channel *
                        </label>
                        <select
                          value={newCustomerForm.billing_channel || '👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)'}
                          onChange={e => setNewCustomerForm({ ...newCustomerForm, billing_channel: e.target.value })}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: '8px',
                            border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                            background: isLight ? '#ffffff' : '#0f172a',
                            color: isLight ? '#0f172a' : '#ffffff',
                            fontWeight: '800',
                            fontSize: '0.88rem'
                          }}
                        >
                          <option value="👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)">👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)</option>
                          <option value="🏗️ Billed to Builder / Developer (B2B Commission)">🏗️ Billed to Builder / Developer (B2B Commission)</option>
                          <option value="🤝 Split Brokerage (50% Buyer / 50% Builder)">🤝 Split Brokerage (50% Buyer / 50% Builder)</option>
                          <option value="🚫 Zero Fee / Direct Transaction">🚫 Zero Fee / Direct Transaction</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 9: REQUIREMENT COMPLETENESS AUDIT & MATCHING HANDOFF */}
              {leadIntakeStep === 9 && (() => {
                const auditItems = [
                  { key: 'name', label: 'Customer Name', value: newCustomerForm.name, step: 2 },
                  { key: 'mobile', label: 'Mobile Phone', value: newCustomerForm.mobile || newCustomerForm.phone, step: 2 },
                  { key: 'lead_source', label: 'Lead Source', value: newCustomerForm.lead_source || newLeadForm.lead_source || 'Meta Ads', step: 1 },
                  { key: 'investment_purpose', label: 'Transaction Purpose', value: newCustomerForm.investment_purpose || 'BUY / OUTRIGHT PURCHASE', step: 3 },
                  { key: 'property_type', label: 'Property Type', value: newCustomerForm.property_type, step: 3 },
                  { key: 'configuration', label: 'BHK Config', value: newCustomerForm.configuration || '2BHK', step: 4 },
                  { key: 'preferredArea', label: 'Preferred Locality', value: newCustomerForm.preferredArea, step: 5 },
                  { key: 'budget_min', label: 'Budget Limit', value: newCustomerForm.budget_min || newCustomerForm.budget_max, step: 6 },
                  { key: 'possession_status', label: 'Possession Status', value: newCustomerForm.possession_status || newCustomerForm.property_condition || 'Ready to Move', step: 4 },
                  { key: 'facing', label: 'Vastu Facing', value: newCustomerForm.facing || 'East Facing', step: 5 },
                  { key: 'parking', label: 'Parking Facility', value: newCustomerForm.parking || 'Covered Slot', step: 7 },
                  { key: 'assigned_exec', label: 'Assigned Executive', value: newCustomerForm.assigned_employee_name || newCustomerForm.assigned_employee_id || 'Priya Nair (Sales Exec)', step: 9 }
                ];

                const filledItems = auditItems.filter(item => Boolean(item.value && String(item.value).trim()));
                const missingItems = auditItems.filter(item => !Boolean(item.value && String(item.value).trim()));
                const scorePercent = Math.round((filledItems.length / auditItems.length) * 100);

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: windowWidth <= 640 ? '12px' : '16px', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' }}>

                    {/* 1. REQUIREMENT COMPLETENESS AUDIT SCORE CARD */}
                    <div style={{
                      background: isLight ? '#fef2f2' : 'rgba(239, 68, 68, 0.08)',
                      border: '1.5px solid #ef4444',
                      borderRadius: '12px',
                      padding: windowWidth <= 640 ? '12px 14px' : '16px',
                      display: 'flex',
                      flexDirection: windowWidth <= 640 ? 'column' : 'row',
                      justifyContent: 'space-between',
                      alignItems: windowWidth <= 640 ? 'flex-start' : 'center',
                      gap: '12px',
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box'
                    }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: windowWidth <= 640 ? '0.68rem' : '0.72rem', fontWeight: '900', color: scorePercent >= 80 ? '#22c55e' : '#ef4444', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          REQUIREMENT COMPLETENESS AUDIT SCORE
                        </span>
                        <div style={{ fontSize: windowWidth <= 640 ? '1.5rem' : '1.85rem', fontWeight: '900', color: scorePercent >= 80 ? '#22c55e' : scorePercent >= 50 ? (isLight ? '#0f172a' : '#ffffff') : '#ef4444', lineHeight: 1.1, marginTop: '2px' }}>
                          {scorePercent}% COMPLETE
                        </div>
                        <div style={{ fontSize: windowWidth <= 640 ? '0.7rem' : '0.74rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px', lineHeight: '1.4' }}>
                          {scorePercent >= 80 
                            ? 'High quality profile ready for instant AI & property matching handoff.'
                            : 'Partial qualification profile. Fill missing BHK, Location, or Budget details for higher match accuracy.'}
                        </div>
                      </div>

                      <span style={{
                        background: scorePercent >= 80 ? '#22c55e' : '#ef4444',
                        color: '#ffffff',
                        fontWeight: '900',
                        fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem',
                        padding: windowWidth <= 640 ? '5px 12px' : '6px 14px',
                        borderRadius: '20px',
                        letterSpacing: '0.5px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        alignSelf: windowWidth <= 640 ? 'flex-start' : 'center'
                      }}>
                        {scorePercent >= 80 ? 'HIGH ACCURACY INTAKE' : 'BASIC INTAKE'}
                      </span>
                    </div>

                    {/* 2. REQUIREMENT COMPLETENESS AUDIT BREAKDOWN */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box'
                    }}>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: windowWidth <= 540 ? 'flex-start' : 'center',
                        flexDirection: windowWidth <= 540 ? 'column' : 'row',
                        gap: '8px',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}>
                        <span style={{ fontSize: windowWidth <= 640 ? '0.76rem' : '0.82rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          📊 REQUIREMENT COMPLETENESS AUDIT BREAKDOWN
                        </span>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ background: isLight ? '#dcfce7' : '#064e3b', color: isLight ? '#15803d' : '#34d399', padding: '3px 8px', borderRadius: '12px', fontSize: '0.68rem', fontWeight: '900', whiteSpace: 'nowrap' }}>
                            ✓ {filledItems.length} Filled
                          </span>
                          <span style={{ background: isLight ? '#fee2e2' : '#7f1d1d', color: isLight ? '#b91c1c' : '#f87171', padding: '3px 8px', borderRadius: '12px', fontSize: '0.68rem', fontWeight: '900', whiteSpace: 'nowrap' }}>
                            ⚠️ {missingItems.length} Needs Filling
                          </span>
                        </div>
                      </div>

                      {/* 2-COLUMN AUDIT ITEMS GRID */}
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: windowWidth <= 720 ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                        gap: '8px',
                        width: '100%',
                        maxWidth: '100%',
                        minWidth: 0,
                        boxSizing: 'border-box'
                      }}>
                        {auditItems.map(item => {
                          const isFilled = Boolean(item.value && String(item.value).trim());

                          return (
                            <div
                              key={item.key}
                              style={{
                                background: isFilled ? (isLight ? '#f8fafc' : '#0f172a') : (isLight ? '#fef2f2' : 'rgba(239, 68, 68, 0.08)'),
                                border: isFilled ? (isLight ? '1px solid #cbd5e1' : '1px solid #1e293b') : '1.5px solid #0284c7',
                                borderRadius: '8px',
                                padding: '8px 10px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '3px',
                                minWidth: 0,
                                maxWidth: '100%',
                                boxSizing: 'border-box',
                                overflow: 'hidden'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                <span style={{
                                  fontSize: '0.71rem',
                                  fontWeight: '800',
                                  color: isLight ? '#64748b' : '#94a3b8',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  minWidth: 0,
                                  flex: '1 1 auto'
                                }}>
                                  {item.label}
                                </span>
                                <span style={{
                                  fontSize: '0.66rem',
                                  fontWeight: '900',
                                  color: isFilled ? '#22c55e' : '#ef4444',
                                  background: isFilled ? (isLight ? 'rgba(34, 197, 94, 0.12)' : 'rgba(34, 197, 94, 0.18)') : (isLight ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.18)'),
                                  padding: '1px 6px',
                                  borderRadius: '4px',
                                  flexShrink: 0,
                                  whiteSpace: 'nowrap'
                                }}>
                                  {isFilled ? '✓ Filled' : '⚠️ Missing'}
                                </span>
                              </div>

                              {isFilled ? (
                                <div
                                  style={{
                                    fontSize: '0.82rem',
                                    fontWeight: '800',
                                    color: isLight ? '#0f172a' : '#ffffff',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    minWidth: 0,
                                    lineHeight: '1.3'
                                  }}
                                  title={String(item.value)}
                                >
                                  {String(item.value)}
                                </div>
                              ) : (
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#fbbf24', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    Pending (Step {item.step})
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setLeadIntakeStep(item.step)}
                                    style={{
                                      width: '100%',
                                      marginTop: '4px',
                                      background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                                      color: '#ffffff',
                                      border: 'none',
                                      padding: '5px 8px',
                                      borderRadius: '6px',
                                      fontSize: '0.72rem',
                                      fontWeight: '900',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '4px',
                                      boxShadow: '0 2px 6px rgba(2, 132, 199, 0.3)',
                                      boxSizing: 'border-box',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis'
                                    }}
                                  >
                                    ✍️ Go to Step {item.step} to Fill
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. CUSTOMER SNAPSHOT BAR */}
                    <div style={{
                      background: isLight ? '#f1f5f9' : '#0b1329',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b',
                      borderRadius: '10px',
                      padding: windowWidth <= 640 ? '10px 12px' : '12px 14px',
                      display: 'grid',
                      gridTemplateColumns: windowWidth <= 520 
                        ? '1fr' 
                        : windowWidth <= 768 
                        ? 'repeat(2, minmax(0, 1fr))' 
                        : windowWidth <= 1024 
                        ? 'repeat(3, minmax(0, 1fr))' 
                        : 'repeat(6, minmax(0, 1fr))',
                      gap: '8px',
                      fontSize: '0.72rem',
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box'
                    }}>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.68rem' }}>Customer Name:</span>
                        <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.8rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={newCustomerForm.name || '-'}>{newCustomerForm.name || '-'}</strong>
                      </div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.68rem' }}>Mobile Phone:</span>
                        <strong style={{ color: '#38bdf8', fontFamily: 'monospace', fontSize: '0.8rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{newCustomerForm.mobile || '-'}</strong>
                      </div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.68rem' }}>Assigned Exec:</span>
                        <strong style={{ color: '#38bdf8', fontSize: '0.8rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={newCustomerForm.assigned_employee_name || 'Priya Nair (Sales Exec)'}>{newCustomerForm.assigned_employee_name || 'Priya Nair (Sales Exec)'}</strong>
                      </div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.68rem' }}>Budget Range:</span>
                        <strong style={{ color: '#22c55e', fontSize: '0.8rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{newCustomerForm.budget_min ? formatBudgetSummaryText(newCustomerForm.budget_min, newCustomerForm.budget_max, newCustomerForm.budget_min_unit || newCustomerForm.budget_unit, newCustomerForm.budget_max_unit || newCustomerForm.budget_unit, '-') : '-'}</strong>
                      </div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.68rem' }}>Preferred Area:</span>
                        <strong style={{ color: '#fbbf24', fontSize: '0.8rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={newCustomerForm.preferredArea || '(2BHK)'}>{newCustomerForm.preferredArea || '(2BHK)'}</strong>
                      </div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.68rem' }}>Agreed Brokerage:</span>
                        <strong style={{ color: '#22c55e', fontSize: '0.8rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>💰 {newCustomerForm.brokerage_rate || '2.0% (CUSTOMER)'}</strong>
                      </div>
                    </div>

                    {/* 4. ASSIGN SALES EXECUTIVE / CRM BOX */}
                    <div style={{
                      background: isLight ? '#f0f9ff' : '#0b1329',
                      border: '1.5px solid #0284c7',
                      borderRadius: '10px',
                      padding: windowWidth <= 640 ? '10px 12px' : '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box'
                    }}>
                      <label style={{ fontSize: windowWidth <= 640 ? '0.74rem' : '0.78rem', fontWeight: '900', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        👤 ASSIGN SALES EXECUTIVE / CLIENT RELATIONSHIP MANAGER *
                      </label>
                      <select
                        value={newCustomerForm.assigned_employee_id || getLoggedInExecutiveName()}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, assigned_employee_id: e.target.value, assigned_employee_name: e.target.value })}
                        style={{
                          width: '100%',
                          maxWidth: '100%',
                          boxSizing: 'border-box',
                          padding: windowWidth <= 640 ? '8px 10px' : '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #0284c7',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: '#38bdf8',
                          fontWeight: '900',
                          fontSize: windowWidth <= 640 ? '0.8rem' : '0.88rem',
                          minWidth: 0
                        }}
                      >
                        {dynamicSalesExecutives.map((exec: any) => (
                          <option key={exec.id || exec.name} value={exec.name}>
                            👤 {exec.name} — {exec.designation || 'Managing Director & Founder (Head Office (Kolkata))'}
                          </option>
                        ))}
                      </select>
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                        📌 Assign the designated Sales Executive / CRM for property matching hand-off and client relationship management.
                      </div>
                    </div>

                    {/* 5. NOTES / SPECIAL INSTRUCTIONS */}
                    <div style={{
                      background: isLight ? '#f8fafc' : '#0b1329',
                      border: isLight ? '1.5px solid #cbd5e1' : '1.5px solid #334155',
                      borderRadius: '10px',
                      padding: windowWidth <= 640 ? '10px 12px' : '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box'
                    }}>
                      <label style={{ fontSize: windowWidth <= 640 ? '0.74rem' : '0.78rem', fontWeight: '900', color: isLight ? '#334155' : '#e2e8f0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        📝 NOTES / SPECIAL INSTRUCTIONS (OPTIONAL)
                      </label>
                      <textarea
                        rows={3}
                        value={newCustomerForm.notes || ''}
                        onChange={e => setNewCustomerForm({ ...newCustomerForm, notes: e.target.value })}
                        placeholder="Enter key consultation notes, specific customer requirements, site visit timings, or instructions for the sales executive..."
                        style={{
                          width: '100%',
                          maxWidth: '100%',
                          boxSizing: 'border-box',
                          padding: windowWidth <= 640 ? '8px 10px' : '10px 14px',
                          borderRadius: '8px',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          background: isLight ? '#ffffff' : '#0f172a',
                          color: isLight ? '#0f172a' : '#f8fafc',
                          fontSize: windowWidth <= 640 ? '0.8rem' : '0.85rem',
                          fontFamily: 'inherit',
                          lineHeight: '1.4',
                          outline: 'none',
                          resize: 'vertical',
                          minHeight: '75px'
                        }}
                      />
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                        📌 These notes will be saved with the lead profile and matching request for CRM tracking and executive briefing.
                      </div>
                    </div>

                  </div>
                );
              })()}

              {/* MODAL FOOTER ACTION BAR */}
              <div style={{
                display: 'flex',
                gap: '10px',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                paddingTop: '14px',
                marginTop: '10px',
                flexWrap: 'wrap',
                width: '100%',
                maxWidth: '100%',
                minWidth: 0,
                boxSizing: 'border-box'
              }}>
                <div style={{
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  width: windowWidth <= 640 ? '100%' : 'auto'
                }}>
                  <button
                    type="button"
                    onClick={() => { setShowLeadModal(false); setShowAddCustomerModal(false); }}
                    style={{
                      background: isLight ? '#e2e8f0' : '#334155',
                      color: isLight ? '#0f172a' : '#ffffff',
                      border: 'none',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontWeight: '800',
                      fontSize: '0.8rem',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flex: windowWidth <= 640 ? '1 1 auto' : 'initial'
                    }}
                  >
                    ✕ Cancel
                  </button>

                  {leadIntakeStep > 1 && (
                    <button
                      type="button"
                      onClick={() => setLeadIntakeStep(leadIntakeStep - 1)}
                      style={{
                        background: isLight ? '#f1f5f9' : '#0f172a',
                        color: isLight ? '#0f172a' : '#ffffff',
                        border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        fontWeight: '800',
                        fontSize: '0.8rem',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        flex: windowWidth <= 640 ? '1 1 auto' : 'initial'
                      }}
                    >
                      ← Previous Step
                    </button>
                  )}
                </div>

                <div style={{
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  justifyContent: windowWidth <= 768 ? 'stretch' : 'flex-end',
                  flex: windowWidth <= 768 ? '1 1 100%' : 'initial',
                  width: windowWidth <= 640 ? '100%' : 'auto'
                }}>
                  <button
                    type="button"
                    onClick={() => handleSaveQualificationDraft()}
                    style={{
                      background: isLight ? '#f59e0b' : '#d97706',
                      color: '#0f172a',
                      border: 'none',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontWeight: '900',
                      fontSize: '0.8rem',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flex: windowWidth <= 640 ? '1 1 100%' : 'initial'
                    }}
                  >
                    💾 Save Draft (Step {leadIntakeStep})
                  </button>

                  {leadIntakeStep === 2 && newLeadForm.call_disposition && newLeadForm.call_disposition !== 'CONNECTED_INTERESTED' ? (
                    <button
                      type="button"
                      onClick={() => handleSaveBypassedLead(newLeadForm.call_disposition)}
                      style={{
                        background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        fontWeight: '900',
                        fontSize: '0.82rem',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        boxShadow: '0 4px 12px rgba(34, 197, 94, 0.4)',
                        flex: windowWidth <= 640 ? '1 1 100%' : 'initial'
                      }}
                    >
                      💾 Save Lead & Exit (Bypass Steps 3-9)
                    </button>
                  ) : leadIntakeStep < 9 ? (
                    <button
                      key="btn-step-next"
                      type="button"
                      onClick={() => setLeadIntakeStep(leadIntakeStep + 1)}
                      style={{
                        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        fontWeight: '900',
                        fontSize: '0.82rem',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        boxShadow: '0 4px 12px rgba(2, 132, 199, 0.4)',
                        flex: windowWidth <= 640 ? '1 1 auto' : 'initial'
                      }}
                    >
                      Next Step →
                    </button>
                  ) : (
                    <button
                      key="btn-step-submit"
                      type="button"
                      onClick={handleCreateCustomerSubmit}
                      style={{
                        background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                        color: '#ffffff',
                        border: 'none',
                        padding: windowWidth <= 640 ? '10px 14px' : '9px 18px',
                        borderRadius: '8px',
                        fontWeight: '900',
                        fontSize: windowWidth <= 640 ? '0.78rem' : '0.84rem',
                        cursor: 'pointer',
                        boxShadow: '0 4px 14px rgba(34, 197, 94, 0.4)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        flex: windowWidth <= 768 ? '1 1 100%' : 'initial',
                        textAlign: 'center',
                        whiteSpace: windowWidth <= 640 ? 'normal' : 'nowrap',
                        lineHeight: '1.25',
                        maxWidth: '100%',
                        boxSizing: 'border-box'
                      }}
                    >
                      🚀 GENERATE MATCHING ID & SEND TO MATCHING MANAGEMENT
                    </button>
                  )}
                </div>
              </div>

            </form>

          </div>
        </div>
      )}
    </>
  );
};

export interface NotInterestedModalState {
  open: boolean;
  source: 'cost_sheet' | 'visit';
  customerName: string;
  customerNumber?: string;
  mobile?: string;
  matchId?: string;
  propertyTitle?: string;
  costSheetIds?: string[];
  visitIds?: string[];
}

interface NotInterestedModalProps {
  modal: NotInterestedModalState | null;
  onClose: () => void;
  isLight: boolean;
  leadsList: any[];
  setLeadsList: React.Dispatch<React.SetStateAction<any[]>>;
  customers: any[];
  setCustomers: React.Dispatch<React.SetStateAction<any[]>>;
  individualCostSheets: any[];
  setIndividualCostSheets: React.Dispatch<React.SetStateAction<any[]>>;
  scheduledVisits: any[];
  setScheduledVisits: React.Dispatch<React.SetStateAction<any[]>>;
  visitPlans: any[];
  setVisitPlans: React.Dispatch<React.SetStateAction<any[]>>;
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  setActiveTab?: (tab: any) => void;
  setLeadInboxTab?: (tab: any) => void;
}

export const NotInterestedModal: React.FC<NotInterestedModalProps> = ({
  modal,
  onClose,
  isLight,
  leadsList,
  setLeadsList,
  customers,
  setCustomers,
  individualCostSheets,
  setIndividualCostSheets,
  scheduledVisits,
  setScheduledVisits,
  visitPlans,
  setVisitPlans,
  syncAllToMongoDB,
  setActiveTab,
  setLeadInboxTab
}) => {
  const [reason, setReason] = useState('');
  const [goToLeadTab, setGoToLeadTab] = useState(true);

  useEffect(() => {
    if (modal?.open) {
      setReason('');
    }
  }, [modal?.open, modal?.customerNumber, modal?.customerName]);

  if (!modal || !modal.open) return null;

  const custName = (modal.customerName || 'Customer').trim();
  const custNum = (modal.customerNumber || '').trim();
  const custNumLower = custNum.toLowerCase();
  const rawMob = (modal.mobile || '').trim();
  const cleanMob = rawMob.replace(/\D/g, '');
  const matchId = (modal.matchId || '').trim();
  const matchIdLower = matchId.toLowerCase();

  const targetCsSet = new Set(
    (modal.costSheetIds || []).map(id => String(id).trim().toLowerCase()).filter(Boolean)
  );
  const targetVisitSet = new Set(
    (modal.visitIds || []).map(id => String(id).trim().toLowerCase()).filter(Boolean)
  );

  const matchesCustomer = (item: {
    custNo?: string;
    custId?: string;
    leadNo?: string;
    mobile?: string;
    name?: string;
  }) => {
    const iNo = String(item.custNo || '').trim().toLowerCase();
    const iId = String(item.custId || '').trim().toLowerCase();
    const iLead = String(item.leadNo || '').trim().toLowerCase();
    const iMob = String(item.mobile || '').replace(/\D/g, '');
    const iName = String(item.name || '').trim().toLowerCase();

    if (custNumLower && ((iNo && iNo === custNumLower) || (iId && iId === custNumLower) || (iLead && iLead === custNumLower))) {
      return true;
    }
    if (cleanMob && cleanMob.length >= 7 && iMob && (iMob === cleanMob || iMob.endsWith(cleanMob.slice(-10)) || cleanMob.endsWith(iMob.slice(-10)))) {
      return true;
    }
    if (!custNumLower && !cleanMob && custName && custName.toLowerCase() !== 'customer' && iName === custName.toLowerCase()) {
      return true;
    }
    return false;
  };

  const handleConfirm = () => {
    const sourceLabel = modal.source === 'visit' ? 'Visit Management' : 'Cost Sheet Sharing';
    const trimmedReason = reason.trim();
    const auditNote = trimmedReason
      ? `Marked Not Interested from ${sourceLabel}: ${trimmedReason}`
      : `Marked Not Interested from ${sourceLabel}`;
    const nowIso = new Date().toISOString();

    // 1. Update or create Lead in leadsList -> Lead Management -> Not Interested
    let foundLead = false;
    const nextLeads = (leadsList || []).map((l: any) => {
      const isMatch = matchesCustomer({
        custNo: l.customer_number,
        custId: l.customer_id || l.id,
        leadNo: l.lead_number,
        mobile: l.mobile || l.phone,
        name: l.customer_name || l.name
      });
      if (!isMatch) return l;
      foundLead = true;
      const updatedNotes = auditNote;
      return {
        ...l,
        lead_status: 'NOT_INTERESTED',
        call_disposition: 'NOT_INTERESTED',
        status: 'NOT_INTERESTED',
        is_pending_call: false,
        next_action: 'Nurture / Re-engage',
        followup_remarks: trimmedReason || l.followup_remarks || auditNote,
        not_interested_reason: trimmedReason || sourceLabel,
        not_interested_source: sourceLabel,
        notes: updatedNotes,
        updated_at: nowIso
      };
    });

    if (!foundLead) {
      const matchedCust = (customers || []).find((c: any) =>
        matchesCustomer({
          custNo: c.customer_number,
          custId: c.id,
          mobile: c.mobile || c.phone,
          name: c.full_name || c.name
        })
      );
      const maxLeadSeq = (leadsList || []).reduce((max: number, l: any) => {
        const m = String(l?.lead_number || '').match(/(\d+)$/);
        const n = m ? parseInt(m[1], 10) : 0;
        return (n > max && n < 100000) ? n : max;
      }, 0);
      const fallbackLeadNo = `SRM-LEAD-${new Date().getFullYear()}-${String(maxLeadSeq + 1).padStart(6, '0')}`;
      const fallbackCustNo = custNum || matchedCust?.customer_number || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : `SRM-CUS-2026-${String(Date.now()).slice(-6)}`);
      const newLeadObj = {
        id: `LD-NI-${Date.now()}`,
        lead_number: matchedCust?.lead_number || fallbackLeadNo,
        customer_number: fallbackCustNo,
        customer_name: custName,
        name: custName,
        mobile: rawMob || matchedCust?.mobile || '',
        phone: rawMob || matchedCust?.phone || '',
        email: matchedCust?.email || '',
        city: matchedCust?.city || 'Kolkata',
        locality: matchedCust?.preferredArea || matchedCust?.locality || '',
        preferredArea: matchedCust?.preferredArea || matchedCust?.preferred_location || '',
        preferred_location: matchedCust?.preferred_location || matchedCust?.preferredArea || '',
        configuration: matchedCust?.configuration || matchedCust?.bhk || '',
        budget_min: matchedCust?.budget_min || '',
        budget_max: matchedCust?.budget_max || '',
        source: matchedCust?.source || matchedCust?.lead_source || sourceLabel,
        lead_source: matchedCust?.lead_source || matchedCust?.source || sourceLabel,
        assigned_employee_id: matchedCust?.assigned_employee_id || 'USR-01',
        assigned_employee_name: matchedCust?.assigned_salesperson || matchedCust?.assignedExecutive || 'Avishek Das',
        assigned_salesperson: matchedCust?.assigned_salesperson || matchedCust?.assignedExecutive || 'Avishek Das',
        lead_status: 'NOT_INTERESTED',
        call_disposition: 'NOT_INTERESTED',
        status: 'NOT_INTERESTED',
        is_pending_call: false,
        next_action: 'Nurture / Re-engage',
        followup_remarks: trimmedReason || auditNote,
        not_interested_reason: trimmedReason || sourceLabel,
        not_interested_source: sourceLabel,
        notes: auditNote,
        created_at: nowIso,
        updated_at: nowIso
      };
      nextLeads.unshift(newLeadObj);
    }
    setLeadsList(nextLeads);

    // 2. Update customers state for consistency
    const nextCustomers = (customers || []).map((c: any) => {
      const isMatch = matchesCustomer({
        custNo: c.customer_number,
        custId: c.id,
        mobile: c.mobile || c.phone,
        name: c.full_name || c.name
      });
      if (!isMatch) return c;
      return {
        ...c,
        call_disposition: 'NOT_INTERESTED',
        status: 'NOT_INTERESTED',
        not_interested_reason: trimmedReason || sourceLabel,
        updated_at: nowIso
      };
    });
    setCustomers(nextCustomers);

    // 3. Mark linked Cost Sheets as NOT_INTERESTED so they leave Active Cost Sheets
    const nextCostSheets = (individualCostSheets || []).map((cs: any) => {
      if (!cs) return cs;
      const csId = String(cs.costSheetId || cs.id || '').trim().toLowerCase();
      const csMatchId = String(cs.matchId || cs.matchingId || cs.requestId || '').trim().toLowerCase();
      const byCsId = Boolean(csId && targetCsSet.has(csId));
      const byMatchId = Boolean(matchIdLower && csMatchId && csMatchId === matchIdLower);
      const byCust = matchesCustomer({
        custNo: cs.customerNumber || cs.customerSnapshot?.customerNumber,
        custId: cs.customerId || cs.customerSnapshot?.customerId,
        mobile: cs.customerSnapshot?.mobile || cs.mobile,
        name: cs.customerSnapshot?.fullName || cs.customerSnapshot?.name || cs.customerName
      });
      if (byCsId || byMatchId || byCust) {
        return {
          ...cs,
          status: 'NOT_INTERESTED',
          visitId: undefined,
          notInterestedReason: trimmedReason || sourceLabel,
          updatedAt: nowIso
        };
      }
      return cs;
    });
    setIndividualCostSheets(nextCostSheets);

    // 4. Remove linked Visits from scheduledVisits & visitPlans
    const removedVisitIdsSet = new Set<string>();
    const nextVisits = (scheduledVisits || []).filter((sv: any) => {
      const svId = String(sv.visitId || sv.visitScheduleId || sv.id || '').trim().toLowerCase();
      const svCsId = String(sv.costSheetId || '').trim().toLowerCase();
      const svMatchId = String(sv.matchId || '').trim().toLowerCase();
      const isTarget =
        (svId && targetVisitSet.has(svId)) ||
        (svCsId && targetCsSet.has(svCsId)) ||
        (matchIdLower && svMatchId && svMatchId === matchIdLower) ||
        matchesCustomer({
          custNo: sv.customerNumber,
          custId: sv.customerId,
          mobile: sv.mobile || sv.customerMobile,
          name: sv.customerName || sv.name
        });
      if (isTarget) {
        [sv.visitId, sv.visitScheduleId, sv.id].filter(Boolean).forEach((id: any) => removedVisitIdsSet.add(String(id)));
        return false;
      }
      return true;
    });
    setScheduledVisits(nextVisits);

    const nextVisitPlans = (visitPlans || []).filter((vp: any) => {
      const vpId = String(vp.visitPlanId || vp.visitScheduleId || vp.id || '').trim().toLowerCase();
      const isTarget =
        (vpId && targetVisitSet.has(vpId)) ||
        matchesCustomer({
          custNo: vp.customerNumber,
          custId: vp.customerId,
          mobile: vp.mobile || vp.customerMobile,
          name: vp.customerName || vp.name
        });
      if (isTarget) {
        [vp.visitPlanId, vp.visitScheduleId, vp.id].filter(Boolean).forEach((id: any) => removedVisitIdsSet.add(String(id)));
        return false;
      }
      return true;
    });
    setVisitPlans(nextVisitPlans);

    (modal.visitIds || []).forEach(id => {
      if (id) removedVisitIdsSet.add(String(id));
    });
    const deletedVisitIds = Array.from(removedVisitIdsSet);

    // 5. Persist all changes to MongoDB
    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        leads: nextLeads,
        customers: nextCustomers,
        cost_sheets: nextCostSheets,
        site_visits: nextVisits,
        ...(deletedVisitIds.length > 0 ? { deleted_visit_ids: deletedVisitIds } : {})
      });
    }

    onClose();
    if (goToLeadTab && setActiveTab) {
      if (setLeadInboxTab) setLeadInboxTab('not_interested');
      setActiveTab('lead_management');
    }

    alert(`🚫 "${custName}" marked as NOT INTERESTED.\n\n• Moved to Lead Management → ❌ Not Interested\n• Removed from ${sourceLabel}`);
  };

  const quickReasons = [
    'Budget Mismatch',
    'Location Not Suitable',
    'Bought Elsewhere',
    'Postponed Plan',
    'Price Too High'
  ];

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}>
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', width: '100%', maxWidth: '480px', padding: '22px', boxShadow: '0 20px 45px rgba(0,0,0,0.45)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: '900', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '8px' }}>
            🚫 Mark Customer Not Interested
          </h3>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ background: isLight ? '#fef2f2' : 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '10px', padding: '12px', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>
            👤 Customer: {custName} {custNum ? `(${custNum})` : ''}
          </div>
          {rawMob && (
            <div style={{ color: isLight ? '#475569' : '#cbd5e1', fontSize: '0.78rem' }}>
              📞 Mobile: {rawMob}
            </div>
          )}
          {modal.propertyTitle && (
            <div style={{ color: isLight ? '#475569' : '#cbd5e1', fontSize: '0.78rem' }}>
              🏢 Property: {modal.propertyTitle}
            </div>
          )}
          <div style={{ color: '#ef4444', fontWeight: '700', fontSize: '0.75rem', marginTop: '4px' }}>
            This will move the customer to Lead Management → ❌ Not Interested and remove them from {modal.source === 'visit' ? 'Visit Management' : 'Cost Sheet Sharing'}.
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
            Reason / Remarks (Optional)
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
            {quickReasons.map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                style={{
                  padding: '4px 9px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  border: reason === r ? '1px solid #ef4444' : (isLight ? '1px solid #cbd5e1' : '1px solid #475569'),
                  background: reason === r ? 'rgba(239, 68, 68, 0.15)' : (isLight ? '#f8fafc' : '#0f172a'),
                  color: reason === r ? '#ef4444' : (isLight ? '#334155' : '#cbd5e1')
                }}
              >
                {r}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Enter why the customer is not interested..."
            style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 12px', borderRadius: '8px', fontSize: '0.84rem', resize: 'vertical' }}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', fontWeight: '700', color: isLight ? '#334155' : '#cbd5e1', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={goToLeadTab}
            onChange={(e) => setGoToLeadTab(e.target.checked)}
          />
          Open Lead Management → ❌ Not Interested after confirming
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
          <button
            type="button"
            onClick={onClose}
            style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', color: '#ffffff', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.35)' }}
          >
            🚫 Confirm Not Interested
          </button>
        </div>
      </div>
    </div>
  );
};
