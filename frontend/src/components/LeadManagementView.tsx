import React from 'react';
import { GitMerge, Calendar, Sparkles, UserPlus, Search, X, ArrowDown } from 'lucide-react';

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

  return {
    lead_status: disp,
    call_disposition: disp,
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
  const nf = String(l.next_followup || '').trim();
  const isToday = Boolean(nf && nf.startsWith(todayStr));
  const nfDate = nf ? nf.slice(0, 10) : '';
  const isOverdue = Boolean(nf && !isToday && (nfDate < todayStr || (!isNaN(new Date(nf).getTime()) && new Date(nf) < new Date())));

  switch (tabId) {
    case 'unassigned':
      return !l.assigned_employee_id || l.assigned_employee_id === 'Unassigned';
    case 'my_leads':
      return l.assigned_employee_id === 'USR-01' || Boolean(l.assigned_employee_name?.includes('Avishek'));
    case 'today_followups':
      return isToday;
    case 'overdue_followups':
      return isOverdue;
    case 'nurture':
      return st === 'NURTURE' || st === 'RECYCLE';
    case 'interested':
      return ['INTERESTED', 'CONNECTED_INTERESTED'].includes(st) || ['INTERESTED', 'CONNECTED_INTERESTED'].includes(disp);
    case 'not_interested':
      return st === 'NOT_INTERESTED' || disp === 'NOT_INTERESTED';
    case 'no_response':
      return st === 'NO_RESPONSE' || disp === 'NO_RESPONSE';
    case 'call_back_later':
      return st === 'CALL_BACK_LATER' || disp === 'CALL_BACK_LATER';
    case 'matching':
      return ['MATCHING_PENDING', 'MATCHING_DONE'].includes(st);
    case 'pending_call':
      return st === 'PENDING_CALL' || disp === 'PENDING_CALL';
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
    return uniqueLeadsList.filter((l: any) => !(l.last_completed_step >= 9 || l.lead_status === 'MATCHING_PENDING' || l.lead_status === 'MATCHING_DONE'));
  }, [uniqueLeadsList]);

  // DYNAMIC LEAD SOURCE PERFORMANCE & CONVERSION ANALYTICS (LIVE FROM LEADS, CUSTOMERS, VISITS & BOOKINGS)
  const leadSourceAnalytics = React.useMemo(() => {
    const CHANNELS = ['Facebook', 'Google Ads', 'Website', '99acres', 'Referral', 'Others'] as const;
    type Channel = typeof CHANNELS[number];

    const normalizeSourceChannel = (rawSource?: string): Channel => {
      const s = String(rawSource || '').trim().toLowerCase();
      if (!s) return 'Others';
      if (s.includes('facebook') || s.includes('meta') || s.includes('instagram') || s === 'fb') return 'Facebook';
      if (s.includes('google') || s.includes('adwords') || s.includes('gads')) return 'Google Ads';
      if (s.includes('website') || s === 'web' || s.includes('web portal') || s.includes('swaramayi.com')) return 'Website';
      if (s.includes('99acres') || s.includes('99acrs') || s.includes('99 acres')) return '99acres';
      if (s.includes('referral') || s.includes('partner') || s.includes('developer')) return 'Referral';
      return 'Others';
    };

    const normalizePhone10 = (val: any): string => {
      const digits = String(val || '').replace(/\D/g, '');
      return digits.length >= 10 ? digits.slice(-10) : digits;
    };

    const normalizeId = (val: any): string => String(val || '').trim().toLowerCase();

    const stats: Record<Channel, { src: Channel; total: number; interested: number; visits: number; bookings: number; subSources: Set<string> }> = {
      'Facebook': { src: 'Facebook', total: 0, interested: 0, visits: 0, bookings: 0, subSources: new Set() },
      'Google Ads': { src: 'Google Ads', total: 0, interested: 0, visits: 0, bookings: 0, subSources: new Set() },
      'Website': { src: 'Website', total: 0, interested: 0, visits: 0, bookings: 0, subSources: new Set() },
      '99acres': { src: '99acres', total: 0, interested: 0, visits: 0, bookings: 0, subSources: new Set() },
      'Referral': { src: 'Referral', total: 0, interested: 0, visits: 0, bookings: 0, subSources: new Set() },
      'Others': { src: 'Others', total: 0, interested: 0, visits: 0, bookings: 0, subSources: new Set() }
    };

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
    if (setShowCallDispositionModal) {
      setShowCallDispositionModal({ open: true, lead });
    }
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

    const updatedNoteText = callLogModal.remarks?.trim()
      ? (targetLead.notes && !String(targetLead.notes).includes(callLogModal.remarks.trim())
          ? `${targetLead.notes} | ${callLogModal.remarks.trim()}`
          : (targetLead.notes || callLogModal.remarks.trim()))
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
              { id: 'today_followups', label: "Today's Follow-ups", count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'today_followups', localTodayStr)).length, color: '#fbbf24', badgeBg: '#eab308' },
              { id: 'overdue_followups', label: 'Overdue Follow-ups', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'overdue_followups', localTodayStr)).length, color: '#ef4444', badgeBg: '#ef4444' },
              { id: 'interested', label: 'Interested Leads', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'interested', localTodayStr)).length, color: '#4ade80' },
              { id: 'not_interested', label: '❌ Not Interested', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'not_interested', localTodayStr)).length, color: '#ef4444', badgeBg: '#ef4444' },
              { id: 'no_response', label: '📵 No Response', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'no_response', localTodayStr)).length, color: '#eab308', badgeBg: '#eab308' },
              { id: 'call_back_later', label: '⏳ Call Back Later', count: activeVaultLeadsList.filter(l => matchesLeadInboxTab(l, 'call_back_later', localTodayStr)).length, color: '#38bdf8', badgeBg: '#0284c7' },
              { id: 'matching', label: 'Matching Pending', count: uniqueLeadsList.filter(l => matchesLeadInboxTab(l, 'matching', localTodayStr)).length, color: '#c084fc' },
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
                  <option value="ALL" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Sources</option>
                  <option value="Facebook" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Facebook Ads</option>
                  <option value="Google Ads" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Google Ads</option>
                  <option value="Website" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Website</option>
                  <option value="Walk-in" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Walk-in</option>
                  <option value="Referral" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Referral</option>
                  <option value="Developer" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Developer Reference</option>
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
                📋 Central Lead Master Vault ({(leadInboxTab === 'matching' ? uniqueLeadsList : activeVaultLeadsList).filter(l => matchesLeadInboxTab(l, leadInboxTab, localTodayStr)).filter(l => leadSourceFilter === 'ALL' || l.source === leadSourceFilter).filter(l => leadPriorityFilter === 'ALL' || l.priority === leadPriorityFilter).filter(l => matchesSearchQuery(l, searchQuery)).length} Leads)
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
                    .filter(l => leadSourceFilter === 'ALL' || l.source === leadSourceFilter)
                    .filter(l => leadPriorityFilter === 'ALL' || l.priority === leadPriorityFilter)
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
                            {(lead.notes || matchedCust?.notes) && (
                              <div style={{ marginTop: '4px', background: isLight ? '#fefce8' : 'rgba(251, 191, 36, 0.12)', border: isLight ? '1px solid #fef08a' : '1px solid rgba(251, 191, 36, 0.3)', borderRadius: '4px', padding: '3px 6px', fontSize: '0.72rem', color: isLight ? '#b45309' : '#fbbf24', fontWeight: '700', maxWidth: '280px', wordBreak: 'break-word' }} title={lead.notes || matchedCust?.notes}>
                                📝 Notes: {lead.notes || matchedCust?.notes}
                              </div>
                            )}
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
                                {new Date(lead.next_followup).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} • {new Date(lead.next_followup).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            ) : (
                              <span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>No follow-up set</span>
                            )}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.78rem' }}>{cleanExecutiveName(lead.assigned_employee_name || 'Avishek Das (Super Admin)')}</span>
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
            <h3 style={{ fontSize: windowWidth <= 640 ? '0.95rem' : '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>📊 LEAD SOURCE PERFORMANCE & CONVERSION ANALYTICS</h3>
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
                  <input
                    type="date"
                    value={callLogModal.nextFollowupDate}
                    onChange={e => setCallLogModal({ ...callLogModal, nextFollowupDate: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569', background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', fontSize: '0.82rem', boxSizing: 'border-box' }}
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
