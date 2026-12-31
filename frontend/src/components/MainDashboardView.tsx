import React from 'react';
import {
  Activity, AlertCircle, AlertTriangle, ArrowDown, ArrowRight, ArrowRightLeft,
  ArrowUpRight, Award, BarChart2, BookmarkCheck, Briefcase, Building, Building2,
  Calculator, Calendar, Camera, Check, CheckCircle, CheckCircle2, CheckSquare,
  CheckSquare2, ChevronDown, ChevronRight, Clock, Columns, Compass, Cpu,
  CreditCard, DollarSign, Download, Edit3, ExternalLink, Eye, EyeOff, FileCheck,
  FileCode, FileDown, FileSignature, FileSpreadsheet, FileText, FileUp, Filter,
  GitMerge, Globe, Grid, Hash, Image as ImageIcon, Key, Landmark, Layers,
  Layers2, Layers3, LayoutDashboard, LifeBuoy, List, Lock, LogOut, Map as MapIcon,
  MapPin, Menu, MessageCircle, MessageSquare, Moon, Navigation, PenTool, Phone,
  PhoneCall, PieChart, Play, Plus, Printer, QrCode, Radio, Receipt, ReceiptText,
  RefreshCw, Repeat, RotateCw, Scale, Search, SearchCode, Send, Share2, Shield,
  ShieldAlert, ShieldCheck, Sliders, Sparkles, Star, Sun, Table, Tag, Target,
  ThumbsDown, ThumbsUp, Trash2, TrendingUp, Unlock, Upload, User, UserCheck,
  UserCheck2, UserCog, UserPlus, Users, UserX, X, XCircle, Zap
} from 'lucide-react';
import { parsePriceToNumeric, parseSqftToNumeric, formatIndianRupees } from './CostSheetSharingView';
import { getLocalTodayDateStr, matchesLeadInboxTab } from './LeadManagementView';
import { calculatePropertyMatchScore } from './MatchingManagementView';
import { extractAllIdentifiers, isItemInRecycledSet } from './RecycleBinView';
import { parseFlexibleDate } from '../utils/dateFormat';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';

export interface MainDashboardViewProps {
  isLight: boolean;
  windowWidth: number;
  isMobile: boolean;
  currentRole: string;
  dateFilter: string;
  setDateFilter: (val: any) => void;
  branchFilter: string;
  setBranchFilter: (val: string) => void;
  teamFilter: string;
  setTeamFilter: (val: string) => void;
  salespersonFilter: string;
  setSalespersonFilter: (val: string) => void;
  followupSubTab: string;
  setFollowupSubTab: (val: any) => void;
  customers: any[];
  leadsList: any[];
  properties: any[];
  developers: any[];
  bookings: any[];
  invoices: any[];
  siteVisits: any[];
  visitPlans: any[];
  scheduledVisits: any[];
  followups: any[];
  recycledItems: any[];
  costSheetShares?: any[];
  individualCostSheets?: any[];
  matchingRequestsQueue?: any[];
  agreements?: any[];
  projectVisitAgreements?: any[];
  sourcingRequests?: any[];
  dynamicSalesExecutives?: any[];
  branches?: any[];
  teams?: any[];
  users?: any[];
  handleOpenLeadModal: () => void;
  openDrillDown: (title: string, records: any[]) => void;
  dedupeCustomerList: (list: any[]) => any[];
  setActiveTab: (tab: any) => void;
  setActiveProjectSubTab: (tab: any) => void;
  setActiveLeadSubTab?: (tab: any) => void;
  setActiveCustomerSubTab: (tab: any) => void;
  setActiveVisitSubTab?: (tab: any) => void;
  setVisitDonePriorityFilter?: (val: 'ALL' | 'HOT' | 'MEDIUM' | 'COLD') => void;
  setActiveAgreementSubTab?: (tab: any) => void;
  setActiveBillingSubTab?: (tab: any) => void;
  setActiveBookingSubTab?: (tab: any) => void;
  setActiveCostSheetShareSubTab?: (tab: any) => void;
  setActiveMatchingSubTab: (tab: any) => void;
  setSelectedCustomer?: (c: any) => void;
  setShowCustomerModal?: (v: boolean) => void;
  setSelectedMatchingId?: (id: any) => void;
  setLeadPriorityFilter?: (val: any) => void;
  setLeadStatusFilter?: (val: any) => void;
  setLeadInboxTab?: (val: any) => void;
  getAllMasterProjects?: () => any[];
  cleanExecutiveName?: (val?: string) => string;
  parsePct?: (val: any, fallback?: number) => number;
  [key: string]: any;
}

export const MainDashboardView: React.FC<MainDashboardViewProps> = (props) => {
  const {
    isLight,
    windowWidth,
    isMobile,
    currentRole,
    dateFilter,
    setDateFilter,
    branchFilter,
    setBranchFilter,
    teamFilter,
    setTeamFilter,
    salespersonFilter,
    setSalespersonFilter,
    followupSubTab,
    setFollowupSubTab,
    customers,
    leadsList,
    properties,
    developers,
    bookings,
    invoices,
    siteVisits,
    visitPlans,
    scheduledVisits,
    followups,
    recycledItems,
    branches = [],
    teams = [],
    users = [],
    dynamicSalesExecutives = [],
    matchingRequestsQueue = [],
    individualCostSheets = [],
    costSheetShares = [],
    sourcingRequests = [],
    handleOpenLeadModal,
    openDrillDown,
    dedupeCustomerList,
    setActiveTab,
    setActiveProjectSubTab,
    setActiveCustomerSubTab,
    setActiveMatchingSubTab,
    setActiveLeadSubTab,
    setLeadInboxTab,
    setLeadPriorityFilter,
    setLeadStatusFilter,
    setActiveVisitSubTab,
    setVisitDonePriorityFilter,
    setPropertyStatusFilter,
    setBillingStatusFilter
  } = props;

  const cleanExec = (v: any) => String(v || '').split(/\s+[—\-]\s+/)[0].trim().toLowerCase();
  const [customStartDate, setCustomStartDate] = React.useState<string>('');
  const [customEndDate, setCustomEndDate] = React.useState<string>('');

  const {
    dashCustomers,
    dashLeads,
    dashProperties,
    dashBookings,
    dashInvoices,
    dashSiteVisits,
    dashScheduledVisits,
    dashVisitPlans,
    dashFollowups,
    dashMatchingRequests,
    dashCostSheetShares,
    dashIndividualCostSheets,
    filteredTeamList,
    filteredExecList,
    matchesSalespersonRecord
  } = React.useMemo(() => {
    const recycledSet = new Set<string>();
    (recycledItems || []).forEach((r: any) => {
      extractAllIdentifiers(r).forEach(id => recycledSet.add(id));
    });

    const now = new Date();
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const todayStart = startOfDay(now);

    const matchesDateFilter = (rec: any): boolean => {
      if (!dateFilter || dateFilter === 'all') return true;
      const rawDate = rec?.created_at || rec?.createdAt || rec?.lead_date || rec?.added_date || rec?.invoice_date || rec?.booking_date || rec?.visitDate || rec?.followupDate || rec?.date || rec?.updated_at;
      if (!rawDate) return false;
      const d = parseFlexibleDate(rawDate);
      if (!d) return false;
      const dDay = startOfDay(d);

      if (dateFilter === 'today') {
        return dDay.getTime() === todayStart.getTime();
      }
      if (dateFilter === 'yesterday') {
        const y = new Date(todayStart);
        y.setDate(y.getDate() - 1);
        return dDay.getTime() === y.getTime();
      }
      if (dateFilter === 'this_week') {
        const wStart = new Date(todayStart);
        wStart.setDate(wStart.getDate() - wStart.getDay());
        return dDay >= wStart && dDay <= todayStart;
      }
      if (dateFilter === 'last_week') {
        const thisWStart = new Date(todayStart);
        thisWStart.setDate(thisWStart.getDate() - thisWStart.getDay());
        const lastWStart = new Date(thisWStart);
        lastWStart.setDate(lastWStart.getDate() - 7);
        return dDay >= lastWStart && dDay < thisWStart;
      }
      if (dateFilter === 'this_month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (dateFilter === 'last_month') {
        const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return d.getFullYear() === lm.getFullYear() && d.getMonth() === lm.getMonth();
      }
      if (dateFilter === 'this_quarter') {
        const qNow = Math.floor(now.getMonth() / 3);
        const qRec = Math.floor(d.getMonth() / 3);
        return d.getFullYear() === now.getFullYear() && qRec === qNow;
      }
      if (dateFilter === 'this_year') {
        return d.getFullYear() === now.getFullYear();
      }
      if (dateFilter === 'custom') {
        const startD = customStartDate ? parseFlexibleDate(customStartDate) : null;
        const endD = customEndDate ? parseFlexibleDate(customEndDate) : null;
        if (!startD && !endD) return true;
        if (startD && dDay < startOfDay(startD)) return false;
        if (endD && dDay > startOfDay(endD)) return false;
        return true;
      }
      return true;
    };

    const branchNorm = String(branchFilter || 'ALL').toLowerCase().replace(/\s*branch\b/g, '').trim();
    const isHeadOfficeFilter = branchNorm.includes('head office');
    const matchesBranchFilter = (rec: any): boolean => {
      if (!branchFilter || branchFilter === 'ALL' || !branchNorm) return true;
      const recBranch = String(rec?.branch || rec?.branch_name || '').toLowerCase().trim();
      // Records without an explicit branch default to Head Office
      if (!recBranch) return isHeadOfficeFilter;
      return recBranch.includes(branchNorm);
    };

    const selectedTeam = teamFilter && teamFilter !== 'ALL'
      ? (teams || []).find((t: any) => String(t?.name || t?.team_name || '').trim().toLowerCase() === String(teamFilter).trim().toLowerCase())
      : null;

    const teamMembersSet = new Set<string>();
    const teamMemberIdsSet = new Set<string>();
    if (selectedTeam) {
      const addTeamMemberToken = (raw: any) => {
        if (!raw) return;
        if (typeof raw === 'object') {
          const id = String(raw.id || raw.user_id || '').trim().toLowerCase();
          const name = cleanExec(raw.full_name || raw.name || raw.username || '');
          if (id) teamMemberIdsSet.add(id);
          if (name) teamMembersSet.add(name);
          return;
        }
        const s = String(raw).trim();
        if (!s) return;
        teamMemberIdsSet.add(s.toLowerCase());
        const cleaned = cleanExec(s);
        if (cleaned) teamMembersSet.add(cleaned);
        const matchedU = (users || []).find((u: any) =>
          String(u?.id || '').trim().toLowerCase() === s.toLowerCase() ||
          cleanExec(u?.full_name || u?.name || u?.username || '') === cleaned
        );
        if (matchedU) {
          if (matchedU.id) teamMemberIdsSet.add(String(matchedU.id).trim().toLowerCase());
          const uName = cleanExec(matchedU.full_name || matchedU.name || matchedU.username || '');
          if (uName) teamMembersSet.add(uName);
        }
      };

      addTeamMemberToken(selectedTeam.leader || selectedTeam.team_leader || selectedTeam.leader_id);
      const members = [
        ...(Array.isArray(selectedTeam.members) ? selectedTeam.members : []),
        ...(Array.isArray(selectedTeam.member_names) ? selectedTeam.member_names : []),
        ...(Array.isArray(selectedTeam.member_ids) ? selectedTeam.member_ids : [])
      ];
      members.forEach(addTeamMemberToken);
    }

    const matchesTeamFilter = (rec: any): boolean => {
      if (!teamFilter || teamFilter === 'ALL') return true;
      const recTeam = String(rec?.team_name || rec?.team || '').trim().toLowerCase();
      if (recTeam) return recTeam === String(teamFilter).trim().toLowerCase();
      const execId = String(rec?.assigned_employee_id || '').trim().toLowerCase();
      if (execId && teamMemberIdsSet.has(execId)) return true;
      const exec = cleanExec(rec?.assigned_salesperson || rec?.assigned_to || rec?.assigned_employee_name || rec?.salesPersonName || rec?.sales_executive || rec?.assignedExecutive || '');
      if (exec && (teamMembersSet.has(exec) || teamMemberIdsSet.has(exec))) return true;
      // When only one team exists in the CRM, unassigned records belong to it
      if ((teams || []).length <= 1) return true;
      return false;
    };

    const spNorm = cleanExec(salespersonFilter === 'ALL' ? '' : salespersonFilter);
    const spIdsSet = new Set<string>();
    if (salespersonFilter && salespersonFilter !== 'ALL' && spNorm) {
      [...(users || []), ...(dynamicSalesExecutives || [])].forEach((u: any) => {
        if (!u || typeof u !== 'object') return;
        const uName = cleanExec(u.full_name || u.name || u.username || '');
        if (uName && (uName === spNorm || uName.includes(spNorm) || spNorm.includes(uName))) {
          if (u.id) spIdsSet.add(String(u.id).trim().toLowerCase());
          if (u.username) spIdsSet.add(String(u.username).trim().toLowerCase());
        }
      });
    }
    const matchesSalespersonFilter = (rec: any): boolean => {
      if (!salespersonFilter || salespersonFilter === 'ALL' || !spNorm) return true;
      const execId = String(rec?.assigned_employee_id || '').trim().toLowerCase();
      if (execId && spIdsSet.has(execId)) return true;
      const assigned = [
        rec?.assigned_salesperson,
        rec?.assigned_to,
        rec?.assigned_employee_name,
        rec?.salesPersonName,
        rec?.sales_executive,
        rec?.assignedExecutive,
        rec?.assigned_employee_id
      ].filter(Boolean).map(v => cleanExec(v)).join(' ');
      return assigned.includes(spNorm);
    };

    const filterRecord = (rec: any, checkExecAndTeam = true): boolean => {
      if (!rec || typeof rec !== 'object') return false;
      if (isItemInRecycledSet(rec, recycledSet)) return false;
      if (!matchesDateFilter(rec)) return false;
      if (!matchesBranchFilter(rec)) return false;
      if (checkExecAndTeam) {
        if (!matchesTeamFilter(rec)) return false;
        if (!matchesSalespersonFilter(rec)) return false;
      }
      return true;
    };

    const fTeams = (teams || []).filter((t: any) => {
      if (!t) return false;
      if (branchFilter !== 'ALL') {
        const tb = String(t.branch_name || t.branch || '').toLowerCase();
        if (tb && !tb.includes(branchNorm)) return false;
      }
      if (teamFilter !== 'ALL') {
        const tn = String(t.name || t.team_name || '').trim().toLowerCase();
        if (tn !== String(teamFilter).trim().toLowerCase()) return false;
      }
      return true;
    });

    const fExecs = (dynamicSalesExecutives || []).filter((ex: any) => {
      const name = cleanExec(typeof ex === 'string' ? ex : (ex?.name || ex?.full_name || ex?.username || ''));
      if (salespersonFilter !== 'ALL' && !name.includes(spNorm)) return false;
      if (teamFilter !== 'ALL' && teamMembersSet.size > 0 && !teamMembersSet.has(name)) return false;
      return true;
    });

    return {
      dashCustomers: (customers || []).filter(r => filterRecord(r, true)),
      dashLeads: (leadsList || []).filter(r => filterRecord(r, true)),
      dashProperties: (properties || []).filter(r => filterRecord(r, false)),
      dashBookings: (bookings || []).filter(r => filterRecord(r, true)),
      dashInvoices: (invoices || []).filter(r => filterRecord(r, true)),
      dashSiteVisits: (siteVisits || []).filter(r => filterRecord(r, true)),
      dashScheduledVisits: (scheduledVisits || []).filter(r => filterRecord(r, true)),
      dashVisitPlans: (visitPlans || []).filter(r => filterRecord(r, true)),
      dashFollowups: (followups || []).filter(r => filterRecord(r, true)),
      dashMatchingRequests: (matchingRequestsQueue || []).filter(r => filterRecord(r, true)),
      dashCostSheetShares: (costSheetShares || []).filter(r => filterRecord(r, true)),
      dashIndividualCostSheets: (individualCostSheets || []).filter(r => filterRecord(r, true)),
      filteredTeamList: fTeams,
      filteredExecList: fExecs,
      matchesSalespersonRecord: matchesSalespersonFilter
    };
  }, [
    recycledItems, dateFilter, customStartDate, customEndDate, branchFilter, teamFilter, salespersonFilter,
    customers, leadsList, properties, bookings, invoices, siteVisits,
    scheduledVisits, visitPlans, followups, matchingRequestsQueue,
    costSheetShares, individualCostSheets, teams, users, dynamicSalesExecutives
  ]);

  const handleDownloadDashboardPdf = () => {
    const sourceEl = document.getElementById('main-dashboard-printable');
    if (!sourceEl) return;

    const clone = sourceEl.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.no-print').forEach((el) => el.remove());

    // Force crisp white background & dark readable text for PDF output even in Dark Mode
    clone.querySelectorAll<HTMLElement>('*').forEach((el) => {
      const bg = el.style.background || el.style.backgroundColor || '';
      if (bg.includes('#0f172a') || bg.includes('rgb(15, 23, 42)')) {
        el.style.background = '#f8fafc';
        el.style.backgroundColor = '#f8fafc';
      } else if (bg.includes('#1e293b') || bg.includes('rgb(30, 41, 59)')) {
        el.style.background = '#ffffff';
        el.style.backgroundColor = '#ffffff';
      }

      const col = el.style.color || '';
      if (col === '#ffffff' || col === 'rgb(255, 255, 255)' || col === '#e2e8f0' || col === 'rgb(226, 232, 240)') {
        el.style.color = '#0f172a';
      } else if (col === '#94a3b8' || col === 'rgb(148, 163, 184)' || col === '#cbd5e1' || col === 'rgb(203, 213, 225)') {
        el.style.color = '#475569';
      }

      const border = el.style.border || '';
      if (border.includes('#334155') || border.includes('rgb(51, 65, 85)') || border.includes('#1e293b')) {
        el.style.border = border
          .replace(/#334155|rgb\(51,\s*65,\s*85\)|#1e293b/g, '#cbd5e1');
      }
      const borderBottom = el.style.borderBottom || '';
      if (borderBottom.includes('#334155') || borderBottom.includes('rgb(51, 65, 85)')) {
        el.style.borderBottom = borderBottom.replace(/#334155|rgb\(51,\s*65,\s*85\)/g, '#cbd5e1');
      }
      const borderTop = el.style.borderTop || '';
      if (borderTop.includes('#334155') || borderTop.includes('rgb(51, 65, 85)')) {
        el.style.borderTop = borderTop.replace(/#334155|rgb\(51,\s*65,\s*85\)/g, '#e2e8f0');
      }
    });

    // Replace <select> controls with their selected option text for clean PDF output
    const origSelects = Array.from(sourceEl.querySelectorAll('select'));
    const cloneSelects = Array.from(clone.querySelectorAll('select'));
    cloneSelects.forEach((sel, idx) => {
      const orig = origSelects[idx];
      const text = orig ? (orig.options[orig.selectedIndex]?.text || orig.value) : sel.value;
      const span = document.createElement('span');
      span.textContent = text;
      span.style.fontWeight = '700';
      span.style.fontSize = '0.75rem';
      span.style.color = '#0f172a';
      sel.replaceWith(span);
    });

    const existingFrame = document.getElementById('main-dashboard-print-frame');
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'main-dashboard-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const bgColor = '#ffffff';
    const textColor = '#0f172a';

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Swaramayi Main Dashboard</title>
  <style>
    @page { size: landscape; margin: 6mm; }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: ${bgColor};
      color: ${textColor};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    #main-dashboard-printable {
      width: 100%;
      padding: 4px;
      gap: 12px !important;
      zoom: 0.84;
    }
    #main-dashboard-printable > div {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    #main-dashboard-printable table th,
    #main-dashboard-printable table td {
      padding: 4px 6px !important;
      font-size: 0.72rem !important;
    }
    img { max-width: 100%; }
  </style>
</head>
<body>${clone.outerHTML}</body>
</html>`);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 2000);
    }, 300);
  };

  return (            <div id="main-dashboard-printable" style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              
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
                  <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={handleDownloadDashboardPdf} style={{ background: '#16a34a', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileDown size={14} /> Download PDF
                    </button>
                    <button onClick={handleOpenLeadModal} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <UserPlus size={14} /> + Add Customer
                    </button>
                    <button onClick={() => { setActiveTab('project_management'); setActiveProjectSubTab('add_property_master'); }} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Building2 size={14} /> + Add Property
                    </button>
                  </div>
                </div>

                {/* GLOBAL DASHBOARD FILTERS TOOLBAR */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : windowWidth <= 1024 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: windowWidth <= 640 ? '6px' : '8px', alignItems: 'center', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '10px', width: '100%', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', width: windowWidth <= 640 ? 'fit-content' : '100%', maxWidth: windowWidth <= 640 ? '300px' : '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: windowWidth <= 640 ? '3px 8px' : '4px 8px', borderRadius: '6px', boxSizing: 'border-box' }}>
                    <Calendar size={13} color={isLight ? '#64748b' : '#94a3b8'} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: windowWidth <= 640 ? '0.68rem' : '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap', flexShrink: 0 }}>Date Range:</span>
                    <select value={dateFilter} onChange={(e: any) => setDateFilter(e.target.value)} style={{ background: 'transparent', color: isLight ? '#0f172a' : '#ffffff', border: 'none', fontSize: windowWidth <= 640 ? '0.7rem' : '0.75rem', fontWeight: '700', flex: '1', minWidth: '0', cursor: 'pointer', outline: 'none', padding: '1px 0' }}>
                      <option value="all" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Time</option>
                      <option value="today" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Today</option>
                      <option value="yesterday" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Yesterday</option>
                      <option value="this_week" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Week</option>
                      <option value="last_week" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Last Week</option>
                      <option value="this_month" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Month</option>
                      <option value="last_month" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Last Month</option>
                      <option value="this_quarter" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Quarter</option>
                      <option value="this_year" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>This Year</option>
                      <option value="custom" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>Custom Date</option>
                    </select>
                  </div>

                  {dateFilter === 'custom' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', gridColumn: windowWidth <= 640 ? '1 / -1' : '1 / -1', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '5px 10px', borderRadius: '6px', boxSizing: 'border-box' }}>
                      <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>From:</span>
                      <DateInputDDMMYYYY
                        value={customStartDate}
                        onChange={(val) => setCustomStartDate(val)}
                        style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '5px', padding: '3px 8px', fontSize: '0.73rem', width: '130px' }}
                      />
                      <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>To:</span>
                      <DateInputDDMMYYYY
                        value={customEndDate}
                        onChange={(val) => setCustomEndDate(val)}
                        style={{ background: isLight ? '#ffffff' : '#1e293b', color: isLight ? '#0f172a' : '#ffffff', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '5px', padding: '3px 8px', fontSize: '0.73rem', width: '130px' }}
                      />
                      {(customStartDate || customEndDate) && (
                        <button
                          type="button"
                          onClick={() => { setCustomStartDate(''); setCustomEndDate(''); }}
                          style={{ background: 'transparent', color: '#ef4444', border: '1px solid rgba(239,68,68,0.4)', borderRadius: '4px', padding: '2px 8px', fontSize: '0.7rem', fontWeight: '700', cursor: 'pointer' }}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}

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
                // Combine dashCustomers, dashLeads, dashMatchingRequests, cost sheets, visits, dashBookings, agreements, and dashInvoices to form complete customer pool
                const matchingCusts = (dashMatchingRequests || []).map((m: any) => ({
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

                const costSheetCusts = (dashIndividualCostSheets || []).map((cs: any) => {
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

                const visitCusts = (dashScheduledVisits || []).map((v: any) => {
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

                const bookingCusts = (dashBookings || []).map((b: any) => {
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

                // Uncompleted leads in dashLeads are NOT dashCustomers until 9 steps are completed
                const combinedPool = [
                  ...dashCustomers, 
                  ...matchingCusts, 
                  ...costSheetCusts, 
                  ...visitCusts, 
                  ...bookingCusts
                ].filter(c => !isItemInRecycledSet(c, dashboardRecycledSet));

                const deduplicatedPool = dedupeCustomerList(combinedPool);

                // Filter dashCustomers dynamically based on active filters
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

                const localTodayStr = getLocalTodayDateStr();
                const uniqueDashLeads = Array.from(
                  dashLeads.reduce((map: Map<string, any>, item: any) => {
                    const key = item.customer_number || item.customer_id || (item.mobile ? String(item.mobile).replace(/[^0-9]/g, '') : item.id);
                    if (!map.has(key)) map.set(key, item);
                    return map;
                  }, new Map<string, any>()).values()
                );
                const vaultCustNums = new Set<string>();
                const vaultCustMobs = new Set<string>();
                (customers || []).forEach((c: any) => {
                  if (!c) return;
                  const cn = String(c.customer_number || '').trim().toLowerCase();
                  const cm = String(c.mobile || c.phone || '').replace(/\D/g, '');
                  if (cn) vaultCustNums.add(cn);
                  if (cm.length >= 10) vaultCustMobs.add(cm.slice(-10));
                });
                const activeVaultDashLeads = uniqueDashLeads.filter((l: any) => {
                  const st = String(l.lead_status || '').toUpperCase();
                  if (st === 'MATCHING_DONE') return false;
                  if (st === 'MATCHING_PENDING' && l.matching_id) {
                    const lCn = String(l.customer_number || '').trim().toLowerCase();
                    const lMob = String(l.mobile || l.phone || '').replace(/\D/g, '');
                    const lMob10 = lMob.length >= 10 ? lMob.slice(-10) : lMob;
                    if ((lCn && vaultCustNums.has(lCn)) || (lMob10.length >= 7 && vaultCustMobs.has(lMob10))) return false;
                  }
                  return true;
                });
                const filteredActiveLeads = activeVaultDashLeads.filter((l: any) =>
                  l && (
                    matchesLeadInboxTab(l, 'not_interested', localTodayStr) ||
                    matchesLeadInboxTab(l, 'call_back_later', localTodayStr) ||
                    matchesLeadInboxTab(l, 'no_response', localTodayStr) ||
                    matchesLeadInboxTab(l, 'pending_call', localTodayStr)
                  )
                );
                const totalActiveLeads = filteredActiveLeads.length;
                const filteredTodayLeads = dashLeads.filter((l: any) => {
                  if (!l) return false;
                  const st = String(l.lead_status || l.status || '').toUpperCase();
                  if (l.is_new_today || st === 'NEW_LEAD' || st === 'NEW' || st === 'FRESH') return true;
                  const createdAt = l.created_at || l.createdAt || l.created_date || l.date;
                  if (createdAt) {
                    const createdAtStr = String(createdAt);
                    if (createdAtStr.includes(localTodayStr)) return true;
                    try {
                      const parsed = new Date(createdAt);
                      if (!isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === localTodayStr) return true;
                    } catch (e) {}
                  }
                  return false;
                });
                const totalNewLeadsToday = filteredTodayLeads.length;

                // Filter dashProperties dynamically (already branch-filtered via matchesBranchFilter)
                const filteredProps = dashProperties;
                const totalPropertyStock = filteredProps.length;

                const availableProperties = filteredProps.filter(p => {
                  const st = String(p?.status || '').trim().toUpperCase().replace(/[\s\-]+/g, '_');
                  return !st || st === 'LIVE' || st === 'AVAILABLE' || st === 'READY_TO_MOVE' || st === 'ACTIVE' || st === 'UNDER_CONSTRUCTION';
                });
                const totalAvailable = availableProperties.length;

                // Site Visits KPI = Single Site Visit Scheduler + Visit Done + Need to Followup (Visit Management)
                const visitFollowups = (dashFollowups || []).filter((f: any) =>
                  f &&
                  !isItemInRecycledSet(f, dashboardRecycledSet) &&
                  String(f.visitScheduleId || '').trim() !== 'N/A (Cost Sheet)' &&
                  (f.followup_category === 'SITE_VISIT' || (!f.followup_category && !String(f.id || '').toUpperCase().startsWith('FOL-CS-')))
                );

                const isVisitInFollowup = (v: any) => {
                  if (!v) return false;
                  const vIds = [v.visitId, v.visitScheduleId, v.visitPlanId, v.id, v.costSheetId]
                    .filter(Boolean).map((x: any) => String(x).trim().toLowerCase());
                  const vCustNo = String(v.customerNumber || v.customerId || '').trim().toLowerCase();
                  const vMob = String(v.mobile || v.customerMobile || '').replace(/\D/g, '');
                  return visitFollowups.some((f: any) => {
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
                };

                const isVisitDoneRec = (v: any) => {
                  if (!v) return false;
                  const st = String(v.status || '').toUpperCase().trim();
                  const vst = String(v.visit_status || '').toUpperCase().trim();
                  if (
                    st === 'RETURNED_TO_COST_SHEET' || st === 'SHIFTED_TO_MATCHING' || st === 'CANCELLED' || st === 'BOOKED' ||
                    vst === 'RETURNED_TO_COST_SHEET' || vst === 'SHIFTED_TO_MATCHING' || vst === 'CANCELLED' || vst === 'BOOKED' ||
                    v.bookingStatus === 'BOOKED'
                  ) return false;
                  return Boolean(v.sent_to_visit_done === true || st === 'SENT_TO_VISIT_DONE' || vst === 'SENT_TO_VISIT_DONE');
                };

                const seenDoneKeys = new Set<string>();
                const visitDoneList: any[] = [];
                const doneCustNums = new Set<string>();
                const doneMobs = new Set<string>();
                [...(dashScheduledVisits || []), ...(dashVisitPlans || [])].forEach((raw: any) => {
                  if (!raw || isItemInRecycledSet(raw, dashboardRecycledSet) || isVisitInFollowup(raw)) return;
                  if (String(raw.visitScheduleId || raw.visitId || raw.id || '').trim() === 'N/A (Cost Sheet)') return;
                  if (!isVisitDoneRec(raw)) return;
                  const vId = String(raw.visitId || raw.visitScheduleId || raw.visitPlanId || raw.id || '').trim();
                  const custNo = String(raw.customerNumber || raw.customerId || '').trim().toLowerCase();
                  const mob = String(raw.mobile || raw.customerMobile || '').replace(/\D/g, '').slice(-10);
                  const dedupeKey = vId ? `id:${vId.toLowerCase()}` : (custNo ? `cust:${custNo}` : (mob ? `mob:${mob}` : ''));
                  if (dedupeKey && seenDoneKeys.has(dedupeKey)) return;
                  if (dedupeKey) seenDoneKeys.add(dedupeKey);
                  if (custNo) doneCustNums.add(custNo);
                  if (mob.length >= 7) doneMobs.add(mob);
                  visitDoneList.push(raw);
                });

                const getVisitDonePriorityCode = (v: any): 'HOT' | 'MEDIUM' | 'COLD' | '' => {
                  const raw = String(v?.visit_priority || v?.priority || '').trim().toUpperCase();
                  if (raw === 'HOT') return 'HOT';
                  if (raw === 'MEDIUM' || raw === 'WARM') return 'MEDIUM';
                  if (raw === 'COLD') return 'COLD';
                  return '';
                };
                const visitDoneHotCount = visitDoneList.filter(v => getVisitDonePriorityCode(v) === 'HOT').length;
                const visitDoneMediumCount = visitDoneList.filter(v => getVisitDonePriorityCode(v) === 'MEDIUM').length;
                const visitDoneColdCount = visitDoneList.filter(v => getVisitDonePriorityCode(v) === 'COLD').length;

                const getFollowupPriorityCode = (f: any): 'HOT' | 'MEDIUM' | 'COLD' | '' => {
                  const raw = String(f?.priority || '').trim().toUpperCase();
                  if (raw === 'HIGH' || raw === 'HOT') return 'HOT';
                  if (raw === 'MEDIUM' || raw === 'WARM') return 'MEDIUM';
                  if (raw === 'LOW' || raw === 'COLD') return 'COLD';
                  return '';
                };
                const activeFollowupsForPriority = (visitFollowups || []).filter((f: any) => {
                  if (!f || String(f.status || '').toUpperCase() === 'COMPLETED') return false;
                  const fCust = String(f.customerNumber || '').trim().toLowerCase();
                  const fMob = String(f.customerMobile || '').replace(/\D/g, '').slice(-10);
                  return !((fCust && doneCustNums.has(fCust)) || (fMob.length >= 7 && doneMobs.has(fMob)));
                });

                const totalHotLeads = visitDoneHotCount + activeFollowupsForPriority.filter(f => getFollowupPriorityCode(f) === 'HOT').length;
                const totalMediumLeads = visitDoneMediumCount + activeFollowupsForPriority.filter(f => getFollowupPriorityCode(f) === 'MEDIUM').length;
                const totalColdLeads = visitDoneColdCount + activeFollowupsForPriority.filter(f => getFollowupPriorityCode(f) === 'COLD').length;

                const scheduledQueueVisits = (dashScheduledVisits || []).filter((v: any) => {
                  if (!v || isItemInRecycledSet(v, dashboardRecycledSet)) return false;
                  if (String(v.visitScheduleId || v.visitId || v.id || '').trim() === 'N/A (Cost Sheet)') return false;
                  if (isVisitInFollowup(v) || isVisitDoneRec(v)) return false;
                  const vCustNo = String(v.customerNumber || v.customerId || '').trim().toLowerCase();
                  const vMob = String(v.mobile || v.customerMobile || '').replace(/\D/g, '').slice(-10);
                  if ((vCustNo && doneCustNums.has(vCustNo)) || (vMob.length >= 7 && doneMobs.has(vMob))) return false;
                  const st = String(v.status || '').toUpperCase().trim();
                  const vst = String(v.visit_status || '').toUpperCase().trim();
                  if (st === 'SHIFTED_TO_MATCHING' || st === 'RETURNED_TO_COST_SHEET' || st === 'CANCELLED') return false;
                  if (v.bookingStatus === 'BOOKED' || st === 'BOOKED' || vst === 'BOOKED') return false;
                  const isAlreadyBooked = (bookings || []).some((b: any) => {
                    const bMob = String(b.customer_mobile || '').replace(/\D/g, '');
                    const bCustNo = String(b.customer_number || '').trim().toLowerCase();
                    if (vCustNo && bCustNo && vCustNo === bCustNo) return true;
                    if (vMob && bMob && vMob.length >= 7 && bMob.endsWith(vMob)) return true;
                    if (v.bookingCode && b.booking_code && v.bookingCode === b.booking_code) return true;
                    return false;
                  });
                  return !isAlreadyBooked;
                });

                const allVisits = [...scheduledQueueVisits, ...visitDoneList, ...visitFollowups].filter((v: any) =>
                  matchesSalespersonRecord(v)
                );
                const totalSiteVisits = allVisits.length;

                // Filter dashBookings dynamically
                const filteredBookings = dashBookings.filter(b => matchesSalespersonRecord(b));
                const totalBookingsCount = filteredBookings.length;

                // Expected Brokerage = Total Billed Amount across Customer & Developer Invoices
                const sumExpBrokerage = (dashInvoices || [])
                  .filter((i: any) => i && String(i.status || '').toUpperCase() !== 'CANCELLED')
                  .reduce((sum: number, i: any) => sum + Number(i.total_invoice_amount || i.taxable_value || 0), 0);
                const displayExpectedBrokerage = `₹${(sumExpBrokerage / 100000).toFixed(2)}L`;

                const sumRecBrokerage = filteredBookings.reduce((sum, b) => {
                  return sum + parsePriceToNumeric(b.brokerage_received || b.received_amount || 0);
                }, 0) + dashInvoices.filter(i => i.payment_status === 'PAID_SETTLED').reduce((sum, i) => sum + (i.taxable_value || i.total_invoice_amount || 0), 0);

                const displayReceivedBrokerage = `₹${(sumRecBrokerage / 100000).toFixed(2)}L`;

                const sumPendBrokerage = Math.max(0, sumExpBrokerage - sumRecBrokerage);
                const displayPendingBrokerage = `₹${(sumPendBrokerage / 100000).toFixed(2)}L`;

              return (
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Activity size={18} color="#0284c7" /> BUSINESS CONTROL CENTER - KEY PERFORMANCE INDICATORS
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 1024 ? 'repeat(4, 1fr)' : 'repeat(7, 1fr)', gap: '10px' }}>
                      {[
                        {
                          label: 'ACTIVE CUSTOMERS',
                          value: totalCustomers,
                          sub: 'Click → 360° List',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#0f172a' : '#ffffff',
                          subColor: '#0284c7',
                          onClick: () => { setActiveTab('customer_management'); setActiveCustomerSubTab('customer_master_vault'); }
                        },
                        {
                          label: 'AWAITING LEAD',
                          value: totalActiveLeads,
                          sub: 'Click → View Leads',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#0284c7' : '#38bdf8',
                          subColor: '#0284c7',
                          onClick: () => { setActiveTab('lead_management'); setActiveLeadSubTab?.('lead_ingestion'); setLeadInboxTab?.('all'); setLeadPriorityFilter?.('ALL'); setLeadStatusFilter?.('ALL'); }
                        },
                        {
                          label: 'NEW LEADS TODAY',
                          value: totalNewLeadsToday,
                          sub: 'Click → Fresh Leads',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#d97706' : '#fbbf24',
                          subColor: isLight ? '#d97706' : '#fbbf24',
                          onClick: () => { setActiveTab('lead_management'); setActiveLeadSubTab?.('lead_ingestion'); setLeadInboxTab?.('created_today'); setLeadPriorityFilter?.('ALL'); setLeadStatusFilter?.('ALL'); }
                        },
                        {
                          label: '🔥 HOT LEADS',
                          value: totalHotLeads,
                          sub: 'Click → High Intent',
                          border: '1px solid #ef4444',
                          labelColor: '#dc2626',
                          valColor: '#dc2626',
                          subColor: '#dc2626',
                          onClick: () => {
                            setVisitDonePriorityFilter?.('HOT');
                            setActiveTab('visit_management');
                            setActiveVisitSubTab?.('visit_done');
                          }
                        },
                        {
                          label: '⚡ MEDIUM LEADS',
                          value: totalMediumLeads,
                          sub: 'Click → Warm Leads',
                          border: '1px solid #f59e0b',
                          labelColor: isLight ? '#d97706' : '#fbbf24',
                          valColor: isLight ? '#d97706' : '#fbbf24',
                          subColor: isLight ? '#d97706' : '#fbbf24',
                          onClick: () => {
                            setVisitDonePriorityFilter?.('MEDIUM');
                            setActiveTab('visit_management');
                            setActiveVisitSubTab?.('visit_done');
                          }
                        },
                        {
                          label: '❄️ COLD LEADS',
                          value: totalColdLeads,
                          sub: 'Click → Cold Leads',
                          border: '1px solid #38bdf8',
                          labelColor: isLight ? '#0284c7' : '#38bdf8',
                          valColor: isLight ? '#0284c7' : '#38bdf8',
                          subColor: isLight ? '#0284c7' : '#38bdf8',
                          onClick: () => {
                            setVisitDonePriorityFilter?.('COLD');
                            setActiveTab('visit_management');
                            setActiveVisitSubTab?.('visit_done');
                          }
                        },
                        {
                          label: 'PROPERTY STOCK',
                          value: totalPropertyStock.toLocaleString(),
                          sub: 'Click → Inventory',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#0f172a' : '#ffffff',
                          subColor: '#0284c7',
                          onClick: () => { setPropertyStatusFilter?.('ALL'); setActiveTab('project_management'); setActiveProjectSubTab('property_master'); }
                        },
                        {
                          label: 'AVAILABLE',
                          value: totalAvailable.toLocaleString(),
                          sub: 'Click → Live Stock',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#16a34a' : '#4ade80',
                          subColor: isLight ? '#16a34a' : '#4ade80',
                          onClick: () => { setPropertyStatusFilter?.('AVAILABLE'); setActiveTab('project_management'); setActiveProjectSubTab('property_master'); }
                        },
                        {
                          label: 'SITE VISITS',
                          value: totalSiteVisits,
                          sub: 'Click → Visit Logs',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#0284c7' : '#38bdf8',
                          subColor: '#0284c7',
                          onClick: () => { setActiveTab('visit_management'); setActiveVisitSubTab?.('visit_scheduler'); }
                        },
                        {
                          label: 'BOOKINGS',
                          value: totalBookingsCount,
                          sub: 'Click → Bookings',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#16a34a' : '#4ade80',
                          subColor: isLight ? '#16a34a' : '#4ade80',
                          onClick: () => { setActiveTab('booking_management'); }
                        },
                        {
                          label: 'EXPECTED BROKERAGE',
                          value: displayExpectedBrokerage,
                          sub: 'Pipeline Deals',
                          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                          labelColor: isLight ? '#64748b' : '#94a3b8',
                          valColor: isLight ? '#0f172a' : '#ffffff',
                          subColor: isLight ? '#64748b' : '#94a3b8',
                          onClick: () => { setActiveTab('booking_management'); }
                        },
                        {
                          label: 'RECEIVED BROKERAGE',
                          value: displayReceivedBrokerage,
                          sub: '✓ Invoiced & Paid',
                          border: '1px solid #22c55e',
                          labelColor: isLight ? '#16a34a' : '#4ade80',
                          valColor: isLight ? '#16a34a' : '#4ade80',
                          subColor: isLight ? '#16a34a' : '#4ade80',
                          onClick: () => { setBillingStatusFilter?.('PAID_SETTLED'); setActiveTab('billing_management'); }
                        },
                        {
                          label: 'PENDING BROKERAGE',
                          value: displayPendingBrokerage,
                          sub: 'Invoiced & Awaiting',
                          border: '1px solid #f59e0b',
                          labelColor: isLight ? '#d97706' : '#fbbf24',
                          valColor: isLight ? '#d97706' : '#fbbf24',
                          subColor: isLight ? '#d97706' : '#fbbf24',
                          onClick: () => { setBillingStatusFilter?.('UNPAID_PENDING'); setActiveTab('billing_management'); }
                        }
                      ].map((card, idx) => (
                        <div
                          key={idx}
                          onClick={card.onClick}
                          style={{
                            background: isLight ? '#ffffff' : '#1e293b',
                            border: card.border,
                            padding: '10px 12px',
                            borderRadius: '10px',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none',
                            minWidth: 0
                          }}
                        >
                          <span style={{ fontSize: '0.64rem', color: card.labelColor, textTransform: 'uppercase', fontWeight: '800', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {card.label}
                          </span>
                          <h4 style={{ fontSize: '1.2rem', fontWeight: '900', color: card.valColor, marginTop: '2px', lineHeight: 1.2 }}>
                            {card.value}
                          </h4>
                          <span style={{ fontSize: '0.6rem', color: card.subColor, fontWeight: '700', display: 'block', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {card.sub}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* SHIFTED PROJECT & PROPERTY INVENTORY SUMMARY METRICS (FULL WIDTH) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Building2 size={18} color="#0284c7" /> PROPERTY INVENTORY & DAILY INGESTION TRACKER
                </h3>

                {/* KPI EXECUTIVE SUMMARY METRICS GRID */}
                  {(() => {
                    const uniqueDevs = Array.from(new Set(dashProperties.map(p => p.project_id).filter(Boolean))).length;

                    const totalStockVal = dashProperties.reduce((sum, p) => sum + parsePriceToNumeric(p.final_price || p.base_price), 0);
                    const displayTotalStockVal = totalStockVal >= 10000000
                      ? `₹${(totalStockVal / 10000000).toFixed(2)} Cr`
                      : `₹${(totalStockVal / 100000).toFixed(2)} L`;

                    const availableUnits = dashProperties.filter(p => {
                      const st = String(p.status || '').trim().toUpperCase();
                      return !st || ['LIVE', 'AVAILABLE', 'READY_TO_MOVE', 'ACTIVE', 'UNDER_CONSTRUCTION', 'UNDERCONSTRUCTION'].includes(st);
                    }).length;

                  return (
                      <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(1, 1fr)' : 'repeat(3, 1fr)', gap: '12px' }}>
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
                      </div>
                    );
                  })()}
              </div>

              {/* 1-ROW 2-COL: 7-STAGE ENTERPRISE SALES FUNNEL (LEFT) & MARKETING CAMPAIGN ROI TRACKER (RIGHT) */}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 1024 ? '1fr' : '1.35fr 1fr', gap: '20px', alignItems: 'stretch' }}>
                {/* 2. VISUAL 7-STAGE SALES FUNNEL (DYNAMIC UNIQUE CUSTOMER ID COMPUTATION) */}
                {(() => {
                  const getCustomerKey = (rec: any, fallbackPrefix = 'rec'): string => {
                    if (!rec) return '';
                    const cn = String(rec.customer_number || rec.customerNumber || rec.customer_id || rec.customerId || '').trim().toLowerCase();
                    if (cn && cn !== 'n/a') return `cn:${cn}`;
                    const mob = String(rec.mobile || rec.phone || rec.customer_mobile || rec.customerMobile || '').replace(/\D/g, '').slice(-10);
                    if (mob.length >= 7) return `mob:${mob}`;
                    const id = String(rec.id || '').trim().toLowerCase();
                    return id ? `${fallbackPrefix}:${id}` : '';
                  };

                  const dedupeByCustomer = (items: any[], prefix = 'rec') => {
                    const map = new Map<string, any>();
                    (items || []).forEach((item: any) => {
                      if (!item) return;
                      const key = getCustomerKey(item, prefix);
                      if (!key || map.has(key)) return;
                      map.set(key, item);
                    });
                    return Array.from(map.values());
                  };

                  // 1. TOTAL LEAD: Total created Customer IDs in CRM
                  const stage1Records = dedupeByCustomer([
                    ...(dashLeads || []),
                    ...(dashCustomers || []),
                    ...(dashMatchingRequests || []),
                    ...(dashIndividualCostSheets || []),
                    ...(dashScheduledVisits || []),
                    ...(dashBookings || []),
                    ...(dashInvoices || [])
                  ], 'lead');
                  const stage1Count = stage1Records.length;

                  // 2. CONTACTED: 9-step qualification completed Customer ID count
                  const qualified9StepLeads = (dashLeads || []).filter((l: any) => {
                    if (!l) return false;
                    const st = String(l.lead_status || l.status || '').toUpperCase();
                    return Number(l.last_completed_step || 0) >= 9 || st === 'MATCHING_PENDING' || st === 'MATCHING_DONE';
                  });
                  const stage2Records = dedupeByCustomer([
                    ...qualified9StepLeads,
                    ...(dashCustomers || []),
                    ...(dashMatchingRequests || []),
                    ...(dashIndividualCostSheets || []),
                    ...(dashScheduledVisits || []),
                    ...(dashBookings || [])
                  ], 'contacted');
                  const stage2Count = stage2Records.length;

                  // 3. PROPERTY MATCHED: Customers who completed matching
                  const matchedReqs = (dashMatchingRequests || []).filter((r: any) => {
                    if (!r) return false;
                    const st = String(r.status || '').toUpperCase();
                    return Boolean(r.costSheetId || st === 'MATCHED' || st === 'COST_SHEET_CREATED' || st === 'CONVERTED_TO_VISIT');
                  });
                  const stage3Records = dedupeByCustomer([
                    ...matchedReqs,
                    ...(dashIndividualCostSheets || []).filter((cs: any) => cs && !['CANCELLED', 'DELETED'].includes(String(cs.status || '').toUpperCase())),
                    ...(dashScheduledVisits || []).filter((v: any) => v && String(v.status || '').toUpperCase() !== 'CANCELLED'),
                    ...(dashBookings || []).filter((b: any) => b && !['CANCELLED', 'REJECTED'].includes(String(b.status || '').toUpperCase()))
                  ], 'matched');
                  const stage3Count = stage3Records.length;

                  // 4. COSTSHEET: Customers with created Cost Sheet
                  const stage4Records = dedupeByCustomer([
                    ...(dashIndividualCostSheets || []).filter((cs: any) => cs && !['CANCELLED', 'DELETED'].includes(String(cs.status || '').toUpperCase())),
                    ...(dashCostSheetShares || []).filter((cs: any) => cs && !['CANCELLED', 'DELETED'].includes(String(cs.status || '').toUpperCase()))
                  ], 'costsheet');
                  const stage4Count = stage4Records.length;

                  // 5. SITE VISIT: Customers with Visit Done
                  const visitDoneRecs = [...(dashScheduledVisits || []), ...(dashVisitPlans || [])].filter((v: any) => {
                    if (!v) return false;
                    const st = String(v.status || '').toUpperCase();
                    const vst = String(v.visit_status || '').toUpperCase();
                    return Boolean(v.sent_to_visit_done === true || st === 'SENT_TO_VISIT_DONE' || vst === 'SENT_TO_VISIT_DONE' || st === 'VISIT_COMPLETED' || st === 'COMPLETED');
                  });
                  const stage5Records = dedupeByCustomer(visitDoneRecs, 'visit');
                  const stage5Count = stage5Records.length;

                  // 6. BOOKING: Customers who completed Booking
                  const stage6Records = dedupeByCustomer(
                    (dashBookings || []).filter((b: any) => b && !['CANCELLED', 'REJECTED'].includes(String(b.status || '').toUpperCase())),
                    'booking'
                  );
                  const stage6Count = stage6Records.length;

                  // 7. REGISTRATION: Customers from Billing
                  const stage7Records = dedupeByCustomer(
                    (dashInvoices || []).filter((i: any) => i && String(i.status || '').toUpperCase() !== 'CANCELLED'),
                    'billing'
                  );
                  const stage7Count = stage7Records.length;

                  const funnelData = [
                    { stage: '1. TOTAL LEAD', count: stage1Count, records: stage1Records, color: '#38bdf8' },
                    { stage: '2. CONTACTED', count: stage2Count, records: stage2Records, color: '#0284c7' },
                    { stage: '3. PROPERTY MATCHED', count: stage3Count, records: stage3Records, color: '#6366f1' },
                    { stage: '4. COSTSHEET', count: stage4Count, records: stage4Records, color: '#8b5cf6' },
                    { stage: '5. SITE VISIT', count: stage5Count, records: stage5Records, color: '#ec4899' },
                    { stage: '6. BOOKING', count: stage6Count, records: stage6Records, color: '#22c55e' },
                    { stage: '7. REGISTRATION', count: stage7Count, records: stage7Records, color: '#16a34a' }
                  ];

                  const overallConversionPct = stage1Count > 0 ? ((stage6Count / stage1Count) * 100).toFixed(1) : '0.0';
                  const maxFunnelCount = Math.max(1, stage1Count, stage2Count, stage3Count, stage4Count, stage5Count, stage6Count, stage7Count);

                return (
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <TrendingUp size={18} color="#38bdf8" /> 7-STAGE ENTERPRISE SALES FUNNEL
                          </h3>
                          <p style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8' }}>Click any stage bar to drill down into stage CRM records &amp; conversion analysis.</p>
                        </div>
                        <span style={{ background: 'rgba(74, 222, 128, 0.15)', color: '#4ade80', padding: '5px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '800', border: '1px solid rgba(74, 222, 128, 0.3)' }}>
                          Overall Lead Conversion: {overallConversionPct}% ({stage6Count} Bookings / {stage1Count.toLocaleString()} Leads)
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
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
                                gridTemplateColumns: windowWidth <= 768 ? '1fr' : '170px 1fr 115px 80px', 
                                alignItems: 'center', 
                                gap: '10px', 
                                padding: '7px 12px', 
                                background: isLight ? '#f8fafc' : '#0f172a', 
                                borderRadius: '8px', 
                                cursor: 'pointer',
                                border: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b',
                                transition: 'transform 0.15s ease, background 0.15s ease'
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = isLight ? '#f1f5f9' : '#1e293b')}
                              onMouseLeave={(e) => (e.currentTarget.style.background = isLight ? '#f8fafc' : '#0f172a')}
                            >
                              <span style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{s.stage}</span>
                              <div style={{ background: isLight ? '#e2e8f0' : '#1e293b', height: '12px', borderRadius: '6px', overflow: 'hidden', width: '100%' }}>
                                <div style={{ width: `${barPct}%`, background: s.color, height: '100%', borderRadius: '6px', transition: 'width 0.4s ease' }} />
                              </div>
                              <span style={{ fontSize: '0.74rem', fontWeight: '800', color: s.color }}>{s.count.toLocaleString()} Leads ({pct}%)</span>
                              <span style={{ fontSize: '0.72rem', fontWeight: '700', color: isLight ? '#64748b' : '#94a3b8' }}>Conv: {convRate}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* MARKETING CAMPAIGN ROI TRACKER (RIGHT COLUMN) */}
                {(() => {
                  type RoiChannel =
                    | 'Meta / Facebook'
                    | 'Google Ads'
                    | 'Website'
                    | '99acres'
                    | 'MagicBricks'
                    | 'Housing.com'
                    | 'Referral'
                    | 'Others';
                  const CHANNELS: RoiChannel[] = [
                    'Meta / Facebook',
                    'Google Ads',
                    'Website',
                    '99acres',
                    'MagicBricks',
                    'Housing.com',
                    'Referral',
                    'Others'
                  ];

                  const normalizeSourceChannel = (rawSource?: string): RoiChannel => {
                    const s = String(rawSource || '').trim().toLowerCase();
                    if (!s) return 'Others';
                    if (s.includes('facebook') || s.includes('meta') || s.includes('instagram') || s === 'fb') return 'Meta / Facebook';
                    if (s.includes('google') || s.includes('adwords') || s.includes('gads')) return 'Google Ads';
                    if (s.includes('website') || s === 'web' || s.includes('web portal') || s.includes('swaramayi')) return 'Website';
                    if (s.includes('99acres') || s.includes('99acrs') || s.includes('99 acres') || s.includes('portal')) return '99acres';
                    if (s.includes('magicbricks') || s.includes('magic bricks')) return 'MagicBricks';
                    if (s.includes('housing')) return 'Housing.com';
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

                  (dashCustomers || []).forEach((c: any) => {
                    const cNum = normalizeId(c.customer_number || c.customer_id || c.customerNumber);
                    const cMob = normalizePhone10(c.mobile || c.phone);
                    if (cNum) custMapByNum.set(cNum, c);
                    if (cMob && cMob.length >= 7) custMapByPhone.set(cMob, c);
                  });

                  const leadCounts = CHANNELS.reduce((acc, ch) => {
                    acc[ch] = 0;
                    return acc;
                  }, {} as Record<RoiChannel, number>);
                  const spendByChannel = CHANNELS.reduce((acc, ch) => {
                    acc[ch] = 0;
                    return acc;
                  }, {} as Record<RoiChannel, number>);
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
                    const itemSpend = parsePriceToNumeric(item.ad_spend || item.campaign_spend || item.cost_per_lead || item.cpl || item.marketing_cost || 0);
                    if (itemSpend > 0) spendByChannel[ch] += itemSpend;
                    if (cNum) sourceByCustNum.set(cNum, ch);
                    if (cMob && cMob.length >= 7) sourceByPhone.set(cMob, ch);
                    if (cName && cName.length > 2) sourceByName.set(cName, ch);
                  };

                  (dashLeads || []).forEach((l: any) => {
                    const cNum = normalizeId(l.customer_number || l.customer_id);
                    const cMob = normalizePhone10(l.mobile || l.phone || l.customer_mobile);
                    const linked = (cNum && custMapByNum.get(cNum)) || (cMob && custMapByPhone.get(cMob));
                    registerLeadSource(l, linked?.lead_source || linked?.source);
                  });
                  (dashCustomers || []).forEach((c: any) => registerLeadSource(c));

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
                    const leadsCount = leadCounts[ch];
                    const chBkgs = (dashBookings || []).filter((b: any) => {
                      const st = normalizeId(b?.status);
                      if (st === 'cancelled' || st === 'rejected') return false;
                      return resolveChannelForRecord(b) === ch;
                    });
                    const bkgCount = chBkgs.length;
                    let brkVal = chBkgs.reduce((sum: number, b: any) => sum + parsePriceToNumeric(b.brokerage_amount || b.commission_amount || 0), 0);
                    if (brkVal === 0 && bkgCount > 0) {
                      const bkgCustNums = new Set(chBkgs.map((b: any) => normalizeId(b.customer_number || b.customerNumber)).filter(Boolean));
                      const bkgPropCodes = new Set(chBkgs.map((b: any) => normalizeId(b.property_code || b.propertyCode)).filter(Boolean));
                      brkVal = (dashInvoices || [])
                        .filter((inv: any) => {
                          if (normalizeId(inv?.status) === 'cancelled') return false;
                          const cN = normalizeId(inv.customer_number || inv.customerNumber);
                          const pC = normalizeId(inv.property_code || inv.propertyCode);
                          return (cN && bkgCustNums.has(cN)) || (pC && bkgPropCodes.has(pC));
                        })
                        .reduce((sum: number, inv: any) => sum + parsePriceToNumeric(inv.total_invoice_amount || inv.taxable_value || 0), 0);
                    }
                    const brk = `₹${(brkVal / 100000).toFixed(2)}L`;
                    const spendVal = spendByChannel[ch] || 0;
                    const spend = spendVal > 0 ? `₹${spendVal.toLocaleString('en-IN')}` : '₹0';
                    const roi = spendVal > 0 && brkVal > 0
                      ? `${Math.round(((brkVal - spendVal) / spendVal) * 100)}%`
                      : brkVal > 0 ? 'Organic' : '0%';

                    return { ch, spend, leads: leadsCount, bkg: bkgCount, brk, roi };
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
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', fontSize: '0.75rem', textAlign: 'center' }}>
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
                                <th style={{ padding: '8px' }}>Leads</th>
                                <th style={{ padding: '8px' }}>Bookings</th>
                                <th style={{ padding: '8px' }}>Brokerage</th>
                              </tr>
                            </thead>
                            <tbody>
                              {campaignData.map((m, i) => (
                                <tr key={i} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                                  <td style={{ padding: '8px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>{m.ch}</td>
                                  <td style={{ padding: '8px' }}>{m.leads}</td>
                                  <td style={{ padding: '8px', color: '#4ade80' }}>{m.bkg}</td>
                                  <td style={{ padding: '8px', color: '#4ade80', fontWeight: '800' }}>{m.brk}</td>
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

              {/* 6. SALESPERSON PERFORMANCE & TEAM COMPARISON */}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 1024 ? '1fr' : '2fr 1fr', gap: '20px' }}>
                {(() => {
                  const execRosterMap = new Map<string, { name: string; tokens: Set<string> }>();
                  const registerExec = (rawName: any, extraObj?: any) => {
                    const cleaned = cleanExec(rawName);
                    if (!cleaned || cleaned === 'unassigned') return;
                    const displayName = String(rawName || '').split(/\s+[—\-]\s+/)[0].replace(/\s*\([^)]*\)\s*/g, '').trim();
                    if (!displayName) return;
                    if (!execRosterMap.has(cleaned)) {
                      execRosterMap.set(cleaned, { name: displayName, tokens: new Set<string>([cleaned]) });
                    }
                    const entry = execRosterMap.get(cleaned)!;
                    if (extraObj && typeof extraObj === 'object') {
                      if (extraObj.id) entry.tokens.add(String(extraObj.id).trim().toLowerCase());
                      if (extraObj.username) entry.tokens.add(String(extraObj.username).trim().toLowerCase());
                      if (extraObj.full_name) entry.tokens.add(cleanExec(extraObj.full_name));
                      if (extraObj.name) entry.tokens.add(cleanExec(extraObj.name));
                    }
                  };

                  (filteredExecList || []).forEach((ex: any) => {
                    if (typeof ex === 'string') registerExec(ex);
                    else if (ex && typeof ex === 'object') registerExec(ex.full_name || ex.name || ex.username, ex);
                  });
                  (users || []).forEach((u: any) => {
                    const cleaned = cleanExec(u?.full_name || u?.name || u?.username || '');
                    if (cleaned && execRosterMap.has(cleaned)) registerExec(u.full_name || u.name || u.username, u);
                  });
                  [...(dashCustomers || []), ...(dashLeads || []), ...(dashMatchingRequests || []), ...(dashScheduledVisits || []), ...(dashBookings || [])].forEach((rec: any) => {
                    const raw = rec?.assigned_salesperson || rec?.assigned_to || rec?.assigned_employee_name || rec?.salesPersonName || rec?.sales_executive || rec?.assignedExecutive;
                    if (raw && !String(raw).toUpperCase().startsWith('USR-')) registerExec(raw);
                  });

                  const belongsToExec = (rec: any, tokens: Set<string>): boolean => {
                    if (!rec) return false;
                    const fields = [
                      rec.assigned_salesperson,
                      rec.assigned_to,
                      rec.assigned_employee_name,
                      rec.assigned_employee_id,
                      rec.salesPersonName,
                      rec.sales_executive,
                      rec.assignedExecutive
                    ];
                    return fields.some((f) => {
                      if (!f) return false;
                      const rawLow = String(f).trim().toLowerCase();
                      const cleanLow = cleanExec(f);
                      return tokens.has(rawLow) || tokens.has(cleanLow);
                    });
                  };

                  const matchCustKeys = new Set<string>();
                  (dashMatchingRequests || []).forEach((r: any) => {
                    const cn = String(r?.customerNumber || r?.customer_number || '').trim().toLowerCase();
                    const mb = String(r?.mobile || '').replace(/\D/g, '').slice(-10);
                    if (cn) matchCustKeys.add(`cn:${cn}`);
                    if (mb.length >= 7) matchCustKeys.add(`mb:${mb}`);
                  });

                  const salesData = Array.from(execRosterMap.values()).map(({ name, tokens }) => {
                    const spPoolMap = new Map<string, any>();
                    [...(dashLeads || []), ...(dashCustomers || [])].forEach((item: any) => {
                      if (!belongsToExec(item, tokens)) return;
                      const cn = String(item.customer_number || item.customer_id || item.customerNumber || '').trim().toLowerCase();
                      const mb = String(item.mobile || item.phone || item.customer_mobile || '').replace(/\D/g, '').slice(-10);
                      const key = cn ? `cn:${cn}` : (mb.length >= 7 ? `mb:${mb}` : `id:${item.id || Math.random()}`);
                      const existing = spPoolMap.get(key);
                      spPoolMap.set(key, existing ? { ...existing, ...item } : item);
                    });
                    const spPool = Array.from(spPoolMap.values());
                    const spLeads = spPool.length;

                    const spQual = spPool.filter((c: any) => {
                      const pr = String(c.priority || '').toUpperCase();
                      const st = String(c.status || c.lead_status || '').toUpperCase();
                      const cn = String(c.customer_number || c.customer_id || '').trim().toLowerCase();
                      const mb = String(c.mobile || c.phone || '').replace(/\D/g, '').slice(-10);
                      const hasMatch = (cn && matchCustKeys.has(`cn:${cn}`)) || (mb.length >= 7 && matchCustKeys.has(`mb:${mb}`));
                      return pr === 'HOT' || st === 'QUALIFIED' || st === 'MATCHING_PENDING' || st === 'MATCHING_DONE' || Number(c.last_completed_step || 0) >= 9 || hasMatch;
                    }).length;

                    const spMatch = (dashMatchingRequests || []).filter((r: any) => belongsToExec(r, tokens)).length;
                    const spVisit = (dashScheduledVisits || []).filter((v: any) => {
                      const st = String(v?.status || '').toUpperCase().trim();
                      if (st === 'CANCELLED' || st === 'RETURNED_TO_COST_SHEET' || st === 'SHIFTED_TO_MATCHING') return false;
                      return belongsToExec(v, tokens);
                    }).length;
                    const spBkgList = (dashBookings || []).filter((b: any) => {
                      const st = String(b?.status || '').toUpperCase();
                      if (st === 'CANCELLED' || st === 'REJECTED') return false;
                      return belongsToExec(b, tokens);
                    });
                    const spBkg = spBkgList.length;

                    let spBrkVal = spBkgList.reduce((sum: number, b: any) => sum + parsePriceToNumeric(b.brokerage_amount || b.commission_amount || 0), 0);
                    if (spBrkVal === 0 && spBkg > 0) {
                      const bkgCusts = new Set(spBkgList.map((b: any) => String(b.customer_number || b.customerNumber || '').trim().toLowerCase()).filter(Boolean));
                      const bkgProps = new Set(spBkgList.map((b: any) => String(b.property_code || b.propertyCode || '').trim().toLowerCase()).filter(Boolean));
                      spBrkVal = (dashInvoices || [])
                        .filter((inv: any) => {
                          if (String(inv?.status || '').toUpperCase() === 'CANCELLED') return false;
                          const ic = String(inv.customer_number || inv.customerNumber || '').trim().toLowerCase();
                          const ip = String(inv.property_code || inv.propertyCode || '').trim().toLowerCase();
                          return (ic && bkgCusts.has(ic)) || (ip && bkgProps.has(ip));
                        })
                        .reduce((sum: number, inv: any) => sum + parsePriceToNumeric(inv.total_invoice_amount || inv.taxable_value || 0), 0);
                    }
                    const spBrk = `₹${(spBrkVal / 100000).toFixed(2)}L`;
                    const spConv = spLeads > 0 ? ((spBkg / spLeads) * 100).toFixed(1) + '%' : '0.0%';

                    return { name, leads: spLeads, qual: spQual, match: spMatch, visit: spVisit, bkg: spBkg, brk: spBrk, brkVal: spBrkVal, conv: spConv };
                  }).sort((a, b) => (b.bkg - a.bkg) || (b.brkVal - a.brkVal) || (b.visit - a.visit) || (b.leads - a.leads));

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

                  const activeTeams = Array.isArray(filteredTeamList) ? filteredTeamList : [];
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

                    // Deduplicate leads + dashCustomers for this team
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

                    (dashLeads || []).filter(matchesTeam).forEach(addLeadIfUnique);
                    (dashCustomers || []).filter(matchesTeam).forEach(addLeadIfUnique);

                    const allVisits = [...(dashScheduledVisits || []), ...(dashSiteVisits || [])];
                    const seenVisitIds = new Set<string>();
                    const visitsCount = allVisits.filter((v: any) => {
                      if (!matchesTeam(v)) return false;
                      const vKey = normalizeStr(v.id || `${v.customer_number || v.customerName || ''}-${v.visit_date || v.date || ''}`);
                      if (vKey && seenVisitIds.has(vKey)) return false;
                      if (vKey) seenVisitIds.add(vKey);
                      return true;
                    }).length;

                    const teamBkgs = (dashBookings || []).filter((b: any) => {
                      const st = normalizeStr(b?.status);
                      if (st === 'cancelled' || st === 'rejected') return false;
                      return matchesTeam(b);
                    });
                    const bkgCount = teamBkgs.length;

                    let brkVal = teamBkgs.reduce((sum: number, b: any) => sum + parsePriceToNumeric(b.brokerage_amount || b.commission_amount || 0), 0);
                    if (brkVal === 0 && bkgCount > 0) {
                      const bkgCustNums = new Set(teamBkgs.map((b: any) => normalizeStr(b.customer_number || b.customerNumber)).filter(Boolean));
                      const bkgPropCodes = new Set(teamBkgs.map((b: any) => normalizeStr(b.property_code || b.propertyCode)).filter(Boolean));
                      brkVal = (dashInvoices || [])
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
                          No filteredTeamList configured yet. Add filteredTeamList in Role &amp; Management.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

            </div>
  );
};
