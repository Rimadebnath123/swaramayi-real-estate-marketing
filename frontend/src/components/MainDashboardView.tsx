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
import { getLocalTodayDateStr } from './LeadManagementView';
import { calculatePropertyMatchScore } from './MatchingManagementView';
import { extractAllIdentifiers, isItemInRecycledSet } from './RecycleBinView';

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
    setPropertyStatusFilter,
    setBillingStatusFilter
  } = props;

  const cleanExec = (v: any) => String(v || '').split(/\s+[—\-]\s+/)[0].trim().toLowerCase();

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
    filteredExecList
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
      const rawDate = rec?.created_at || rec?.createdAt || rec?.booking_date || rec?.visitDate || rec?.followupDate || rec?.date || rec?.updated_at;
      if (!rawDate) return false;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return false;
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
      return true;
    };

    const branchNorm = String(branchFilter || 'ALL').toLowerCase().replace(/\s*branch\b/g, '').trim();
    const matchesBranchFilter = (rec: any): boolean => {
      if (!branchFilter || branchFilter === 'ALL' || !branchNorm) return true;
      const val = String(rec?.branch || rec?.branch_name || rec?.locality || rec?.city || '').toLowerCase();
      if (!val) return true;
      return val.includes(branchNorm);
    };

    const selectedTeam = teamFilter && teamFilter !== 'ALL'
      ? (teams || []).find((t: any) => String(t?.name || t?.team_name || '').trim().toLowerCase() === String(teamFilter).trim().toLowerCase())
      : null;

    const teamMembersSet = new Set<string>();
    if (selectedTeam) {
      const leader = cleanExec(selectedTeam.leader || selectedTeam.team_leader || '');
      if (leader) teamMembersSet.add(leader);
      const members = Array.isArray(selectedTeam.members) ? selectedTeam.members : (Array.isArray(selectedTeam.member_names) ? selectedTeam.member_names : []);
      members.forEach((m: any) => {
        const n = cleanExec(typeof m === 'string' ? m : (m?.name || m?.username || ''));
        if (n) teamMembersSet.add(n);
      });
    }

    const matchesTeamFilter = (rec: any): boolean => {
      if (!teamFilter || teamFilter === 'ALL') return true;
      const recTeam = String(rec?.team_name || rec?.team || '').trim().toLowerCase();
      if (recTeam && recTeam === String(teamFilter).trim().toLowerCase()) return true;
      if (teamMembersSet.size > 0) {
        const exec = cleanExec(rec?.assigned_salesperson || rec?.assigned_to || rec?.assigned_employee_name || rec?.salesPersonName || rec?.sales_executive || rec?.assignedExecutive || '');
        if (exec && teamMembersSet.has(exec)) return true;
      }
      return false;
    };

    const spNorm = String(salespersonFilter || 'ALL').toLowerCase().trim();
    const matchesSalespersonFilter = (rec: any): boolean => {
      if (!salespersonFilter || salespersonFilter === 'ALL' || !spNorm) return true;
      const assigned = [
        rec?.assigned_salesperson,
        rec?.assigned_to,
        rec?.assigned_employee_name,
        rec?.salesPersonName,
        rec?.sales_executive,
        rec?.assignedExecutive,
        rec?.assigned_employee_id
      ].filter(Boolean).join(' ').toLowerCase();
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
      filteredExecList: fExecs
    };
  }, [
    recycledItems, dateFilter, branchFilter, teamFilter, salespersonFilter,
    customers, leadsList, properties, bookings, invoices, siteVisits,
    scheduledVisits, visitPlans, followups, matchingRequestsQueue,
    costSheetShares, individualCostSheets, teams, dynamicSalesExecutives
  ]);

  return (            <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              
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
                      <option value="all" style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff' }}>All Time</option>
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

                const filteredActiveLeads = dashLeads.filter((l: any) =>
                  l && l.status !== 'CLOSED' && l.status !== 'DEAL_CLOSED' && l.status !== 'LOST' && l.status !== 'CANCELLED'
                );
                const totalActiveLeads = filteredActiveLeads.length;

                const localTodayStr = getLocalTodayDateStr();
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

                const filteredHotLeads = dashLeads.filter((l: any) =>
                  l && (l.priority === 'HOT' || Number(l.lead_score || l.score || 0) >= 80 || l.intent === 'HIGH' || l.lead_stage === 'HOT' || l.status === 'HOT' || l.status === 'HOT_LEAD')
                );
                const totalHotLeads = filteredHotLeads.length;

                // Filter dashProperties dynamically
                const filteredProps = dashProperties.filter(p => {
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
                  ...dashSiteVisits,
                  ...dashVisitPlans.flatMap(vp => vp.stops || []),
                  ...dashScheduledVisits
                ].filter(v => {
                  if (salespersonFilter !== 'ALL' && v.assignedExecutive !== salespersonFilter && v.salesPersonName !== salespersonFilter) return false;
                  if (v.customerName === 'Avishek Das' || v.visitId === 'SRM-VS-2026-000089' || v.stopId === 'SRM-VSTOP-2026-000089') return false;
                  return true;
                });
                const totalSiteVisits = allVisits.length;

                // Filter dashBookings dynamically
                const filteredBookings = dashBookings.filter(b => {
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
                }, 0) + dashInvoices.filter(i => i.payment_status === 'PAID_SETTLED').reduce((sum, i) => sum + (i.taxable_value || i.total_invoice_amount || 0), 0);

                const displayReceivedBrokerage = `₹${(sumRecBrokerage / 100000).toFixed(2)}L`;

                const sumPendBrokerage = Math.max(0, sumExpBrokerage - sumRecBrokerage);
                const displayPendingBrokerage = `₹${(sumPendBrokerage / 100000).toFixed(2)}L`;

                const sumReceivables = dashInvoices.filter(i => i.payment_status !== 'PAID_SETTLED').reduce((sum, i) => sum + (i.total_invoice_amount || i.taxable_value || 0), 0);
                const displayReceivables = `₹${(sumReceivables / 100000).toFixed(2)}L`;

              return (
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Activity size={18} color="#0284c7" /> BUSINESS CONTROL CENTER - KEY PERFORMANCE INDICATORS
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? 'repeat(2, 1fr)' : windowWidth <= 1024 ? 'repeat(3, 1fr)' : 'repeat(6, 1fr)', gap: '12px' }}>
                      
                      {/* CARD 1: CUSTOMERS */}
                      <div onClick={() => { setActiveTab('customer_management'); setActiveCustomerSubTab('customer_master_vault'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', transition: 'all 0.2s', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>CUSTOMERS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>{totalCustomers}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; 360° List</span>
                      </div>

                      {/* CARD 2: ACTIVE LEADS */}
                      <div onClick={() => { setActiveTab('lead_management'); setActiveLeadSubTab?.('lead_ingestion'); setLeadInboxTab?.('all'); setLeadPriorityFilter?.('ALL'); setLeadStatusFilter?.('ALL'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>ACTIVE LEADS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', marginTop: '2px' }}>{totalActiveLeads}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; View Leads</span>
                      </div>

                      {/* CARD 3: NEW LEADS TODAY */}
                      <div onClick={() => { setActiveTab('lead_management'); setActiveLeadSubTab?.('lead_ingestion'); setLeadInboxTab?.('created_today'); setLeadPriorityFilter?.('ALL'); setLeadStatusFilter?.('ALL'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>NEW LEADS TODAY</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#d97706' : '#fbbf24', marginTop: '2px' }}>{totalNewLeadsToday}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#d97706' : '#fbbf24', fontWeight: '700' }}>Click &rarr; Fresh Leads</span>
                      </div>

                      {/* CARD 4: HOT LEADS */}
                      <div onClick={() => { setActiveTab('lead_management'); setActiveLeadSubTab?.('lead_ingestion'); setLeadInboxTab?.('all'); setLeadPriorityFilter?.('HOT'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #ef4444', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: '#dc2626', textTransform: 'uppercase', fontWeight: '800' }}>🔥 HOT LEADS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#dc2626', marginTop: '2px' }}>{totalHotLeads}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#dc2626', fontWeight: '700' }}>Click &rarr; High Intent</span>
                      </div>

                      {/* CARD 5: PROPERTY STOCK */}
                      <div onClick={() => { setPropertyStatusFilter?.('ALL'); setActiveTab('project_management'); setActiveProjectSubTab('property_master'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>PROPERTY STOCK</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>{totalPropertyStock.toLocaleString()}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; Inventory</span>
                      </div>

                      {/* CARD 6: AVAILABLE */}
                      <div onClick={() => { setPropertyStatusFilter?.('AVAILABLE'); setActiveTab('project_management'); setActiveProjectSubTab('property_master'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>AVAILABLE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#16a34a' : '#4ade80', marginTop: '2px' }}>{totalAvailable.toLocaleString()}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '700' }}>Click &rarr; Live Stock</span>
                      </div>

                      {/* CARD 6: SITE VISITS */}
                      <div onClick={() => { setActiveTab('visit_management'); setActiveVisitSubTab?.('visit_scheduler'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>SITE VISITS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0284c7' : '#38bdf8', marginTop: '2px' }}>{totalSiteVisits}</h4>
                        <span style={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: '700' }}>Click &rarr; Visit Logs</span>
                      </div>

                      {/* CARD 7: BOOKINGS */}
                      <div onClick={() => setActiveTab('booking_management')} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>BOOKINGS</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#16a34a' : '#4ade80', marginTop: '2px' }}>{totalBookingsCount}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '700' }}>Click &rarr; Bookings</span>
                      </div>

                      {/* CARD 8: EXPECTED BROKERAGE */}
                      <div onClick={() => setActiveTab('booking_management')} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', fontWeight: '800' }}>EXPECTED BROKERAGE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>{displayExpectedBrokerage}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>Pipeline Deals</span>
                      </div>

                      {/* CARD 9: RECEIVED BROKERAGE */}
                      <div onClick={() => { setBillingStatusFilter?.('PAID_SETTLED'); setActiveTab('billing_management'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#16a34a' : '#4ade80', textTransform: 'uppercase', fontWeight: '800' }}>RECEIVED BROKERAGE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#16a34a' : '#4ade80', marginTop: '2px' }}>{displayReceivedBrokerage}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#16a34a' : '#4ade80', fontWeight: '700' }}>✓ Invoiced & Paid</span>
                      </div>

                      {/* CARD 10: PENDING BROKERAGE */}
                      <div onClick={() => { setBillingStatusFilter?.('UNPAID_PENDING'); setActiveTab('billing_management'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #f59e0b', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                        <span style={{ fontSize: '0.7rem', color: isLight ? '#d97706' : '#fbbf24', textTransform: 'uppercase', fontWeight: '800' }}>PENDING BROKERAGE</span>
                        <h4 style={{ fontSize: '1.4rem', fontWeight: '900', color: isLight ? '#d97706' : '#fbbf24', marginTop: '2px' }}>{displayPendingBrokerage}</h4>
                        <span style={{ fontSize: '0.65rem', color: isLight ? '#d97706' : '#fbbf24', fontWeight: '700' }}>Invoiced & Awaiting</span>
                      </div>

                      {/* CARD 11: RECEIVABLES */}
                      <div onClick={() => { setBillingStatusFilter?.('DUE_RECEIVABLES'); setActiveTab('billing_management'); }} style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '14px', borderRadius: '12px', cursor: 'pointer', boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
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
                    const uniqueDevs = Array.from(new Set(dashProperties.map(p => p.developer || p.project_name || p.project || p.builder).filter(Boolean))).length;

                    const totalStockVal = dashProperties.reduce((sum, p) => sum + parsePriceToNumeric(p.final_price || p.base_price), 0);
                    const displayTotalStockVal = totalStockVal >= 10000000
                      ? `₹${(totalStockVal / 10000000).toFixed(2)} Cr`
                      : `₹${(totalStockVal / 100000).toFixed(2)} L`;

                    const availableUnits = dashProperties.filter(p => p.status === 'LIVE' || p.status === 'AVAILABLE' || p.status === 'READY_TO_MOVE' || p.status === 'ACTIVE' || !p.status).length;
                    const underNegUnits = dashProperties.filter(p => p.status === 'UNDER_NEGOTIATION' || p.status === 'TOKEN_LOCKED' || p.status === 'BLOCKED').length;
                    const confirmedBookedUnits = dashProperties.filter(p => p.status === 'BOOKED' || p.status === 'SOLD' || p.status === 'CONFIRMED').length || dashBookings.length;

                    const pipelineVal = dashProperties.reduce((sum, p) => {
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

                    const addedTodayList = dashProperties.filter(p => p.added_date === todayStr || p.created_at?.includes(todayStr));
                    const addedTodayCount = addedTodayList.length;
                    const addedTodayVal = addedTodayList.reduce((sum, p) => sum + parsePriceToNumeric(p.final_price || p.base_price), 0);
                    const displayTodayVal = addedTodayVal >= 10000000 ? `₹${(addedTodayVal / 10000000).toFixed(2)} Cr` : `₹${(addedTodayVal / 100000).toFixed(2)} L`;

                    const addedThisWeekList = dashProperties.filter(p => p.added_date ? new Date(p.added_date) >= startOfWeek : dashProperties.length > 0);
                    const addedThisWeekCount = addedThisWeekList.length;
                    const avgThisWeekPerDay = (addedThisWeekCount / 7).toFixed(1);

                    const addedThisMonthList = dashProperties.filter(p => p.added_date ? new Date(p.added_date) >= startOfMonth : dashProperties.length > 0);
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
                const allLeads = [...dashLeads, ...dashCustomers.filter(c => !dashLeads.some(l => l.customer_number === c.customer_number))];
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
                const stage5Records = dashMatchingRequests;
                const stage5Count = stage5Records.length;

                // Stage 6: Property Sent
                const stage6Records = dashCostSheetShares;
                const stage6Count = stage6Records.length;

                // Stage 7: Interested
                const stage7Records = allLeads.filter(l => l.lead_status === 'INTERESTED' || l.priority === 'HOT');
                const stage7Count = stage7Records.length;

                // Stage 8: Site Visit
                const stage8Records = dashScheduledVisits;
                const stage8Count = stage8Records.length;

                // Stage 9: Negotiation
                const stage9Records = allLeads.filter(l => l.lead_status === 'NEGOTIATION' || l.status === 'UNDER_NEGOTIATION');
                const stage9Count = stage9Records.length;

                // Stage 10: Booking
                const stage10Records = dashBookings;
                const stage10Count = stage10Records.length;

                // Stage 11: Brokerage Generated (Customer brokerage invoices only)
                const stage11Records = dashInvoices.filter(
                  (i: any) =>
                    i &&
                    (i.invoice_category === 'CUSTOMER' || !i.invoice_category) &&
                    String(i.status || '').toUpperCase() !== 'CANCELLED'
                );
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
                  if (!dashProperties || dashProperties.length === 0) return 0;
                  let maxScore = 0;
                  const cPrice = parsePriceToNumeric(c.budget);
                  const cReq = `${c.configuration || ''} ${c.bhk || ''} ${c.preferredArea || ''} ${c.locality || ''}`.toLowerCase();

                  dashProperties.forEach((p: any) => {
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

                const activeReqsCount = dashCustomers.length;
                const match90 = dashCustomers.filter(c => evaluateMatchScore(c) >= 90).length;
                const match75_89 = dashCustomers.filter(c => { const s = evaluateMatchScore(c); return s >= 75 && s < 90; }).length;
                const match60_74 = dashCustomers.filter(c => { const s = evaluateMatchScore(c); return s >= 60 && s < 75; }).length;
                const matchNoMatch = dashCustomers.filter(c => evaluateMatchScore(c) < 60).length;

                const waitingCustomers = dashCustomers.filter(c => c.status !== 'CLOSED' && c.status !== 'DEAL_CLOSED');

                // Dynamic property stock aging calculation
                const totalStockCount = dashProperties.length;
                const getStockAgeDays = (p: any) => {
                  if (typeof p.days_on_market === 'number') return p.days_on_market;
                  const dateStr = p.created_at || p.added_date || p.createdAt;
                  if (!dateStr) return 0;
                  const d = new Date(dateStr);
                  if (isNaN(d.getTime())) return 0;
                  return Math.floor(Math.abs(Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
                };

                const freshStock = dashProperties.filter(p => getStockAgeDays(p) <= 30).length;
                const activeStock = dashProperties.filter(p => { const d = getStockAgeDays(p); return d > 30 && d <= 60; }).length;
                const agingStock = dashProperties.filter(p => { const d = getStockAgeDays(p); return d > 60 && d <= 90; }).length;
                const slowStock = dashProperties.filter(p => { const d = getStockAgeDays(p); return d > 90 && d <= 180; }).length;
                const deadStock = dashProperties.filter(p => getStockAgeDays(p) > 180).length;

                // Compute follow-ups dynamically from live customer records
                const todayStr = getLocalTodayDateStr();
                const tomorrowDate = new Date();
                tomorrowDate.setDate(tomorrowDate.getDate() + 1);
                const tomorrowStr = tomorrowDate.toISOString().split('T')[0];

                const activeCustomersList = dashCustomers.filter(c => c.status !== 'CLOSED' && c.status !== 'DEAL_CLOSED' && c.status !== 'REJECTED');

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
                          <div onClick={() => openDrillDown('EXCELLENT 90%+ MATCHES', dashCustomers.filter(c => evaluateMatchScore(c) >= 90))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #22c55e', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                            <span style={{ fontSize: '0.68rem', color: '#4ade80', fontWeight: '800' }}>90%+ MATCH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#4ade80' }}>{match90}</h4>
                          </div>
                          <div onClick={() => openDrillDown('GOOD 75-89% MATCHES', dashCustomers.filter(c => { const s = evaluateMatchScore(c); return s >= 75 && s < 90; }))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #38bdf8', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                            <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: '800' }}>75–89% MATCH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#38bdf8' }}>{match75_89}</h4>
                          </div>
                          <div onClick={() => openDrillDown('ALTERNATIVE 60-74% MATCHES', dashCustomers.filter(c => { const s = evaluateMatchScore(c); return s >= 60 && s < 75; }))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #fbbf24', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                            <span style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: '800' }}>60–74% MATCH</span>
                            <h4 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#fbbf24' }}>{match60_74}</h4>
                          </div>
                          <div onClick={() => openDrillDown('NO MATCH REQUIREMENTS', dashCustomers.filter(c => evaluateMatchScore(c) < 60))} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #ef4444', padding: '12px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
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
                                    <br /><span style={{ color: '#4ade80', fontWeight: '700' }}>{dashProperties.length} Matched Properties Available</span>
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
                            <div key={idx} onClick={() => openDrillDown(`STOCK AGING: ${a.range}`, dashProperties)} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: `1px solid ${a.color}`, padding: isMobile ? '8px 6px' : '10px', borderRadius: '8px', textAlign: 'center', cursor: 'pointer' }}>
                              <span style={{ fontSize: isMobile ? '0.72rem' : '0.65rem', color: a.color, fontWeight: '800', display: 'block', whiteSpace: 'nowrap' }}>{a.range}</span>
                              <h4 style={{ fontSize: isMobile ? '1.3rem' : '1.2rem', fontWeight: '900', color: a.color, margin: isMobile ? '2px 0' : '0' }}>{a.count}</h4>
                              <span style={{ fontSize: isMobile ? '0.68rem' : '0.6rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>{a.label}</span>
                            </div>
                          ))}
                        </div>

                        {/* PRICE DROP & NEW PROPERTY AUTOMATED ALERTS */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {dashProperties.length === 0 ? (
                            <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', padding: '12px 14px', borderRadius: '8px', fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                              ℹ️ No active property stock in database. Ingest dashProperties to trigger real-time price drop & automated customer match alerts.
                            </div>
                          ) : (
                            <>
                              <div style={{ background: 'rgba(234, 179, 8, 0.1)', border: '1px solid rgba(234, 179, 8, 0.4)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: '800' }}>🚨 PRICE DROP ALERT → NEW CUSTOMER MATCHES</span>
                                  <p style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff' }}>{dashProperties[0]?.title || dashProperties[0]?.property_title || 'Active Inventory Unit'} • Budget matches active!</p>
                                </div>
                                <button onClick={() => alert('Notifying matched budget dashCustomers of price drop!')} style={{ background: '#f59e0b', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '4px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer' }}>
                                  Notify Customers
                                </button>
                              </div>

                              <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.4)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '800' }}>✨ NEW PROPERTY ADDED → MATCH FOUND</span>
                                  <p style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff' }}>{dashProperties[0]?.title || 'Property Master'} • Matched with active buyers</p>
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
                                  <div><span style={{ color: '#64748b' }}>Property:</span> <strong style={{ color: isLight ? '#0f172a' : '#e2e8f0', display: 'block' }}>{c.preferred_project || c.matchedProperty || (dashProperties.length > 0 ? dashProperties[0]?.title : 'Master Stock')}</strong></div>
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
                                    <td style={{ padding: '10px' }}>{c.preferred_project || c.matchedProperty || (dashProperties.length > 0 ? dashProperties[0]?.title : 'Master Stock')}</td>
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
                    ...dashCustomers.map(c => c.assigned_salesperson || c.assigned_to).filter(Boolean),
                    ...dashLeads.map(l => l.assigned_salesperson || l.assignedTo).filter(Boolean),
                    ...dashBookings.map(b => b.sales_executive).filter(Boolean)
                  ]));

                  const salesData = uniqueSalespeople.map(name => {
                    const spLeads = dashCustomers.filter(c => c.assigned_salesperson === name || c.assigned_to === name).length;
                    const spQual = dashCustomers.filter(c => (c.assigned_salesperson === name || c.assigned_to === name) && (c.priority === 'HOT' || c.status === 'QUALIFIED')).length;
                    const spMatch = dashMatchingRequests.filter(r => r.assignedExecutive === name).length;
                    const spVisit = dashScheduledVisits.filter(v => v.assignedExecutive === name || v.salesPersonName === name).length;
                    const spBkgList = dashBookings.filter(b => b.sales_executive === name);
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

              {/* 7. DEVELOPER PERFORMANCE & MARKETING ROI */}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 1024 ? '1fr' : '1fr 1fr', gap: '20px' }}>
                {(() => {
                  const uniqueDevs = Array.from(new Set(dashProperties.map(p => p.developer || p.project_name || p.project || p.builder).filter(Boolean)));
                  const devData = uniqueDevs.map(dev => {
                    const stock = dashProperties.filter(p => p.developer === dev || p.project_name === dev || p.project === dev || p.builder === dev).length;
                    const visits = dashScheduledVisits.filter(v => v.developer === dev || v.propertyTitle?.includes(dev)).length;
                    const devBkgs = dashBookings.filter(b => b.developer === dev || b.project_name === dev);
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

                  (dashCustomers || []).forEach((c: any) => {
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
                    const leadsCount = leadCounts[ch.name];
                    const chBkgs = (dashBookings || []).filter((b: any) => {
                      const st = normalizeId(b?.status);
                      if (st === 'cancelled' || st === 'rejected') return false;
                      return resolveChannelForRecord(b) === ch.name;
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
                const hotLeadsNoFollowup = dashCustomers.filter(c => (c.priority === 'HOT' || (c.lead_score && c.lead_score >= 80)) && !c.next_followup);
                const overdueInvoices = dashInvoices.filter(i => i.payment_status !== 'PAID_SETTLED');
                const overdueBrkVal = overdueInvoices.reduce((sum, i) => sum + (i.total_invoice_amount || i.taxable_value || 0), 0);
                const displayOverdueBrk = overdueBrkVal >= 10000000 ? `₹${(overdueBrkVal / 10000000).toFixed(2)} Cr` : `₹${(overdueBrkVal / 100000).toFixed(2)} Lakhs`;

                const waitingCusts = dashCustomers.filter(c => c.status !== 'CLOSED' && c.status !== 'DEAL_CLOSED' && c.status !== 'REJECTED');
                const pendingBookings = dashBookings.filter(b => b.status === 'PENDING' || b.status === 'UNDER_APPROVAL' || !b.status);
                const agingInventory = dashProperties.filter(p => (p.days_on_market && p.days_on_market >= 90) || p.status === 'STALE');
                const pendingMatchReqs = dashMatchingRequests.filter(r => r.status === 'PENDING' || !r.status);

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
                    desc: `${overdueInvoices.length} dashInvoices pending payment settlement past due date.`, 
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
                const hotLeadsCount = dashCustomers.filter(c => c.priority === 'HOT' || c.status === 'QUALIFIED').length;
                const expectedBookingsCount = Math.max(dashBookings.length, Math.round(hotLeadsCount * 0.4));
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
  );
};
