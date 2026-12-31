import React, { useState, useMemo } from 'react';
import { Share2, Plus, Trash2, Printer, Search, Eye, Clock, Calendar, CheckCircle2, MessageSquare, AlertCircle, X, LayoutGrid, List } from 'lucide-react';
import { getCustomerUsedPropertyCodes } from './MatchingManagementView';
import { computeTotalBaseWithOtherCharges } from './ProjectManagementView';
import { previewNextCode } from '../utils/sequenceService';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '../utils/dateFormat';

interface CostSheetSharingViewProps {
  currentRole?: string;
  isLight: boolean;
  windowWidth: number;
  setShowCreateShareModal: (val: boolean) => void;
  handleDeleteAllCurrentInside: () => void;
  newShareForm: any;
  setNewShareForm: React.Dispatch<React.SetStateAction<any>>;
  activeCostSheetShareSubTab: string;
  setActiveCostSheetShareSubTab: (tab: any) => void;
  individualCostSheets: any[];
  setIndividualCostSheets: React.Dispatch<React.SetStateAction<any[]>>;
  formatIndianRupees: (amount: number) => string;
  individualCostSheetsSearch: string;
  setIndividualCostSheetsSearch: (val: string) => void;
  individualCostSheetsStatusFilter: string;
  setIndividualCostSheetsStatusFilter: (val: string) => void;
  matchesSearchQuery: (item: any, query: string) => boolean;
  searchQuery: string;
  setSearchQuery?: (val: string) => void;
  setShowViewIndividualCostSheetModal: (val: any) => void;
  handleOpenRevisionModal: (item: any) => void;
  downloadCostSheetPDF: (item: any) => void;
  setShowScheduleVisitModal: (val: any) => void;
  costSheetShares: any[];
  setActiveTab?: (tab: string) => void;
  setActiveVisitSubTab?: (subTab: string) => void;
  scheduledVisits?: any[];
  visitPlans?: any[];
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  upsertSingleRecord?: (endpoint: string, record: any) => Promise<{ ok: boolean; error?: string }>;
  selectedMatchingId?: string;
  setSelectedMatchingId?: (id: string) => void;
  customers?: any[];
  properties?: any[];
  setSelectedCust?: (cust: any) => void;
  setShowShiftToMatchingModal?: (val: any) => void;
  setShowNotInterestedModal?: (val: any) => void;
  onRecycleItem?: (itemData: any) => void;
  recycledItems?: any[];
  setUpdateReqForm?: (val: any) => void;
  setShowUpdateRequirementModal?: (val: any) => void;
  matchingRequestsQueue?: any[];
  calculatePropertyMatchScore?: (cust: any, prop: any) => any;
  followups?: any[];
  setFollowups?: React.Dispatch<React.SetStateAction<any[]>>;
}

const formatDisplayDateTime = (raw: any): string => {
  if (!raw || raw === 'Just Now') return raw || 'Just Now';
  if (typeof raw === 'string' && !raw.includes('T') && !raw.endsWith('Z') && (raw.includes('AM') || raw.includes('PM'))) {
    return raw;
  }
  const d = new Date(raw);
  if (!isNaN(d.getTime())) {
    return formatDateTimeDDMMYYYY(d);
  }
  return String(raw);
};

export const CostSheetSharingView: React.FC<CostSheetSharingViewProps> = ({
  currentRole,
  isLight,
  windowWidth,
  setShowCreateShareModal,
  onRecycleItem,
  handleDeleteAllCurrentInside,
  newShareForm,
  setNewShareForm,
  activeCostSheetShareSubTab,
  setActiveCostSheetShareSubTab,
  individualCostSheets = [],
  setIndividualCostSheets,
  formatIndianRupees,
  individualCostSheetsSearch,
  setIndividualCostSheetsSearch,
  individualCostSheetsStatusFilter,
  setIndividualCostSheetsStatusFilter,
  matchesSearchQuery,
  searchQuery,
  setSearchQuery,
  setShowViewIndividualCostSheetModal,
  handleOpenRevisionModal,
  downloadCostSheetPDF,
  setShowScheduleVisitModal,
  costSheetShares = [],
  setActiveTab,
  setActiveVisitSubTab,
  scheduledVisits = [],
  visitPlans = [],
  syncAllToMongoDB,
  upsertSingleRecord,
  selectedMatchingId,
  setSelectedMatchingId,
  customers = [],
  properties = [],
  setSelectedCust,
  setShowShiftToMatchingModal,
  setShowNotInterestedModal,
  setUpdateReqForm,
  setShowUpdateRequirementModal,
  matchingRequestsQueue = [],
  calculatePropertyMatchScore,
  followups = [],
  setFollowups,
  recycledItems = [],
}) => {
  const roleUpper = (currentRole || '').toUpperCase().replace(/_/g, ' ');
  const isStrictSuperAdmin = !currentRole || roleUpper.includes('SUPER') || roleUpper.includes('OWNER');
  const isSuperAdmin = isStrictSuperAdmin;

  const resolveDisplayMatchScore = (itemsList: any[], matchedCust?: any): number => {
    const list = (itemsList || []).filter(Boolean);
    if (list.length === 0) return matchedCust?.quality_score || 88;

    const liveScores: number[] = [];
    if (typeof calculatePropertyMatchScore === 'function') {
      for (const it of list) {
        const itPropCode = it.propertyCode || it.propertySnapshot?.propertyCode || it.propertyId;
        const prop = (properties || []).find((p: any) =>
          (p.property_code && itPropCode && p.property_code === itPropCode) ||
          (p.id && itPropCode && p.id === itPropCode)
        );
        const itMatchId = (it.matchId || it.matchingId || '').toString().trim().toLowerCase();
        const itCustId = (it.customerId || it.customerSnapshot?.customerNumber || '').toString().trim().toLowerCase();
        const req = (matchingRequestsQueue || []).find((r: any) =>
          (itMatchId && ((r.requestId || '').toLowerCase() === itMatchId || (r.id || '').toLowerCase() === itMatchId)) ||
          (itCustId && (r.customerNumber || '').toLowerCase() === itCustId)
        );
        if (prop && (req || matchedCust)) {
          try {
            const custCtx = {
              ...(matchedCust || {}),
              ...(req || {}),
              carpet_area_min: req?.carpet_area_min || req?.super_builtup_area_min || matchedCust?.carpet_area_min,
              carpet_area_max: req?.carpet_area_max || req?.super_builtup_area_max || matchedCust?.carpet_area_max,
              super_builtup_area_min: req?.super_builtup_area_min || req?.carpet_area_min || matchedCust?.super_builtup_area_min,
              super_builtup_area_max: req?.super_builtup_area_max || req?.carpet_area_max || matchedCust?.super_builtup_area_max,
              avoided_floors: req?.avoided_floors || req?.non_preferred_floor || matchedCust?.avoided_floors,
              preferred_floors: req?.preferred_floors || req?.floor_pref || matchedCust?.preferred_floors
            };
            const res = calculatePropertyMatchScore(custCtx, prop);
            if (res && res.isStrictMatch !== false && typeof res.total === 'number' && res.total > 0) {
              liveScores.push(res.total);
            }
          } catch (_e) {}
        }
      }
    }
    if (liveScores.length > 0) {
      return Math.max(...liveScores);
    }
    const storedScores = list
      .map((it: any) => Number(it.matchSnapshot?.matchScore || it.matchScore || 0))
      .filter((n: number) => n > 0);
    if (storedScores.length > 0) return Math.max(...storedScores);
    return matchedCust?.quality_score || 88;
  };

  const isMobile = (windowWidth || 1024) <= 768;
  const isSmallMobile = (windowWidth || 1024) <= 480;

  const [viewMode, setViewMode] = React.useState<'auto' | 'cards' | 'table'>('auto');
  const effectiveView = viewMode === 'auto' ? (isMobile ? 'cards' : 'table') : viewMode;

  const handleDeleteSingle = (item: any, custName: string) => {
    if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Cost Sheet record ${item.costSheetId} for ${custName}? It will be moved to Recycle Bin.`)) {
      if (onRecycleItem) {
        onRecycleItem({
          id: item.id || item.costSheetId || `CS-${Date.now()}`,
          title: `Cost Sheet - ${custName} (${item.costSheetId})`,
          category: 'Cost Sheet',
          originalLocation: 'Cost Sheet Sharing Engine',
          details: `Project: ${item.propertySnapshot?.title || item.propertySnapshot?.propertyTitle || item.propertySnapshot?.projectName || item.propertyTitle || 'N/A'}, Total: ${item.formattedPriceBreakup?.totalEstimatedCostStr || item.grandTotalFormatted || 'N/A'}`,
          originalData: item
        });
      }
      const updatedCostSheets = (individualCostSheets || []).filter((c: any) => 
        c.costSheetId !== item.costSheetId && 
        (!item.id || c.id !== item.id) &&
        (!item.costSheetId || c.costSheetId !== item.costSheetId)
      );
      if (setIndividualCostSheets) {
        setIndividualCostSheets(updatedCostSheets);
      }
      setSelectedCostSheetIds(prev => prev.filter(id => id !== item.costSheetId && id !== item.id));

      if (syncAllToMongoDB) {
        syncAllToMongoDB({
          cost_sheets: updatedCostSheets
        });
      }
      alert(`🗑️ Cost Sheet ${item.costSheetId} moved to Recycle Bin.`);
    }
  };

  const handleDeleteGroup = (group: any, custName: string) => {
    const groupSheetIds = group.items.map((it: any) => it.costSheetId);
    if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete all ${group.items.length} Cost Sheet records for ${custName}? They will be moved to Recycle Bin.`)) {
      if (onRecycleItem) {
        group.items.forEach((it: any) => {
          onRecycleItem({
            id: it.id || it.costSheetId || `CS-${Date.now()}`,
            title: `Cost Sheet - ${custName} (${it.costSheetId})`,
            category: 'Cost Sheet',
            originalLocation: 'Cost Sheet Sharing Engine',
            details: `Project: ${it.propertySnapshot?.title || it.propertySnapshot?.propertyTitle || it.propertySnapshot?.projectName || it.propertyTitle || 'N/A'}, Total: ${it.formattedPriceBreakup?.totalEstimatedCostStr || it.grandTotalFormatted || 'N/A'}`,
            originalData: it
          });
        });
      }
      const updatedCostSheets = (individualCostSheets || []).filter((c: any) => 
        !groupSheetIds.includes(c.costSheetId) && (!c.id || !groupSheetIds.includes(c.id))
      );
      if (setIndividualCostSheets) {
        setIndividualCostSheets(updatedCostSheets);
      }
      setSelectedCostSheetIds(prev => prev.filter(id => !groupSheetIds.includes(id)));

      if (syncAllToMongoDB) {
        syncAllToMongoDB({ cost_sheets: updatedCostSheets });
      }
      alert(`🗑️ All ${group.items.length} Cost Sheets for ${custName} moved to Recycle Bin.`);
    }
  };

  // Shared full action button set for each individual Cost Sheet (used in both single & multi-cost-sheet views)
  const renderPerCostSheetActions = (
    targetItem: any,
    opts: {
      custName: string;
      custNum: string;
      custMobile: string;
      matchId: string;
      propTitle: string;
      propCode: string;
      followupGroupItems?: any[];
      layout?: 'table_single' | 'table_stop' | 'card_single' | 'card_stop';
    }
  ) => {
    const { custName, custNum, custMobile, matchId, propTitle, propCode, followupGroupItems, layout = 'table_single' } = opts;
    const isCardSingle = layout === 'card_single';
    const isCardStop = layout === 'card_stop';
    const isTableStop = layout === 'table_stop';
    const isStopLayout = isCardStop || isTableStop;
    
    const basePad = isCardSingle ? '7px 8px' : (isCardStop ? '5px 6px' : (isTableStop ? '3px 6px' : '4px 8px'));
    const baseFont = isCardSingle ? '0.74rem' : (isTableStop || isCardStop ? '0.68rem' : '0.72rem');
    const baseRadius = isCardSingle ? '6px' : '4px';
    const iconSize = isCardSingle ? 13 : (isTableStop || isCardStop ? 10 : 12);

    const followupTargetItems = (followupGroupItems && followupGroupItems.length > 1)
      ? [targetItem, ...followupGroupItems.filter((x: any) => x !== targetItem && x?.costSheetId !== targetItem?.costSheetId)]
      : [targetItem];

    const containerStyle: React.CSSProperties = isCardSingle
      ? { display: 'grid', gridTemplateColumns: isSmallMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '6px' }
      : { display: 'flex', gap: '4px', justifyContent: isCardStop ? 'flex-start' : 'center', flexWrap: 'wrap' };

    return (
      <div style={containerStyle}>
        <button
          onClick={() => setShowViewIndividualCostSheetModal({ open: true, costSheet: targetItem })}
          style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '800', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
          title={`View Cost Sheet ${targetItem.costSheetId}`}
        >
          <Eye size={iconSize} /> View
        </button>
        <button
          onClick={() => handleOpenRevisionModal(targetItem)}
          style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '800', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
          title={`Edit Cost Sheet ${targetItem.costSheetId} or Pricing & Create Revisions`}
        >
          ✏️ Edit
        </button>
        <button
          onClick={() => sendCostSheetWhatsApp(targetItem)}
          style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '800', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
          title={`Send Cost Sheet ${targetItem.costSheetId} directly to customer WhatsApp`}
        >
          📲 Send
        </button>
        <button
          onClick={() => downloadCostSheetPDF(targetItem)}
          style={{ background: '#334155', color: '#38bdf8', border: '1px solid #38bdf8', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '800', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
          title={`Download PDF for ${targetItem.costSheetId}`}
        >
          📥 PDF
        </button>
        {!isStopLayout && (
          <>
            <button
              onClick={() => {
                if (setActiveTab) setActiveTab('visit_management');
                if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
                setShowScheduleVisitModal({ open: true, costSheet: targetItem });
              }}
              style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '900', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
              title={`Schedule Site Visit for ${targetItem.costSheetId}`}
            >
              {isCardSingle ? '🚘 Visit' : '🚘 Visit Schedule'}
            </button>
            <button
              onClick={() => openSendToFollowupForCostSheets(followupTargetItems, custName, custNum, custMobile, matchId)}
              style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff', border: 'none', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '900', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
              title={followupTargetItems.length > 1 ? `Send all ${followupTargetItems.length} cost sheets for ${custName} to Need to Followup` : 'Send Cost Sheet to Need to Followup management list with remarks, date & time'}
            >
              {isCardSingle ? '📌 Followup' : '📌 Send to Followup'}
            </button>
            <button
              onClick={() => {
                if (setShowShiftToMatchingModal) {
                  setShowShiftToMatchingModal({
                    open: true,
                    item: targetItem,
                    customerName: custName,
                    customerNumber: custNum,
                    mobile: custMobile,
                    matchId: matchId,
                    propertyTitle: propTitle,
                    note: ''
                  });
                } else {
                  if (setSelectedMatchingId) setSelectedMatchingId(matchId);
                  if (setActiveTab) setActiveTab('matching_management');
                }
              }}
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '900', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
              title={`Shift ${targetItem.costSheetId} to Matching Management`}
            >
              {isCardSingle ? '⚡ Matching' : '⚡ Shift to Matching'}
            </button>
            {setShowNotInterestedModal && (
              <button
                onClick={() => {
                  setShowNotInterestedModal({
                    open: true,
                    source: 'cost_sheet',
                    customerName: custName,
                    customerNumber: custNum,
                    mobile: custMobile,
                    matchId: matchId,
                    propertyTitle: propTitle,
                    costSheetIds: followupTargetItems.map((fi: any) => fi.costSheetId || fi.id).filter(Boolean)
                  });
                }}
                style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', color: '#ffffff', border: '1px solid #f87171', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '900', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                title={`Mark ${custName} as Not Interested & move to Lead Management`}
              >
                {isCardSingle ? '🚫 Not Int.' : '🚫 Not Interested'}
              </button>
            )}
            {setShowUpdateRequirementModal && (
              <button
                onClick={() => {
                  if (setUpdateReqForm) {
                    setUpdateReqForm({
                      budget_min: '₹50 Lakhs',
                      budget_max: '₹1.5 Crores',
                      preferredArea: propTitle || 'Barasat, Kolkata',
                      configuration: '3BHK',
                      dislike_reason: 'Over Budget',
                      remarks: ''
                    });
                  }
                  setShowUpdateRequirementModal({
                    open: true,
                    customer: {
                      custName,
                      custCode: custNum,
                      mobile: custMobile,
                      propertyCode: propCode,
                      costSheetId: targetItem.costSheetId,
                      matchId: matchId
                    }
                  });
                }}
                style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '900', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                title="Update buyer preferences & requirements on-the-spot"
              >
                {isCardSingle ? '✏️ Update Req' : '✏️ Update Requirement'}
              </button>
            )}
          </>
        )}
        {isSuperAdmin && (
          <button
            onClick={() => handleDeleteSingle(targetItem, custName)}
            style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: basePad, borderRadius: baseRadius, cursor: 'pointer', fontWeight: '900', fontSize: baseFont, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', whiteSpace: 'nowrap' }}
            title={`Move Cost Sheet ${targetItem.costSheetId} to Recycle Bin`}
          >
            🗑️ Delete
          </button>
        )}
      </div>
    );
  };

  const [localCostSheetSubTab, setLocalCostSheetSubTab] = React.useState<'active_cost_sheets' | 'need_to_followup'>('active_cost_sheets');

  React.useEffect(() => {
    const qUp = String(searchQuery || '').trim().toUpperCase();
    if (activeCostSheetShareSubTab === 'need_to_followup' || qUp.startsWith('FOL-CS-')) {
      setLocalCostSheetSubTab('need_to_followup');
    } else if (activeCostSheetShareSubTab === 'individual_cost_sheets' && !qUp.startsWith('FOL-CS-')) {
      setLocalCostSheetSubTab('active_cost_sheets');
    }
  }, [activeCostSheetShareSubTab, searchQuery]);

  const [showSendToFollowupModal, setShowSendToFollowupModal] = React.useState<any>(null);
  const [sendFollowupForm, setSendFollowupForm] = React.useState<any>({
    followupDate: new Date().toISOString().split('T')[0],
    followupTime: '17:00',
    priority: 'HIGH',
    remarks: 'Customer requested callback regarding cost sheet quotation, payment schedule revision, and discount.'
  });

  const [showEditFollowupModal, setShowEditFollowupModal] = React.useState<any>(null);
  const [editFollowupForm, setEditFollowupForm] = React.useState<any>({
    followupDate: '',
    followupTime: '',
    priority: 'HIGH',
    remarks: ''
  });

  const localCostSheetFollowups = React.useMemo(() => {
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
        f && (
          f.followup_category === 'COST_SHEET' ||
          String(f.visitScheduleId || '').trim() === 'N/A (Cost Sheet)' ||
          (!f.followup_category && String(f.id || '').toUpperCase().startsWith('FOL-CS-'))
        )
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

  const filteredCostSheetFollowups = React.useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    if (!q) return localCostSheetFollowups;
    const cleanQDigits = q.replace(/\D/g, '');
    return localCostSheetFollowups.filter((fol: any) => {
      const fields = [
        fol.id,
        fol.linkedVisitFollowupId,
        fol.customerName,
        fol.customerNumber,
        fol.customerMobile,
        fol.propertyTitle,
        fol.propertyCode,
        fol.costSheetId,
        Array.isArray(fol.costSheetIds) ? fol.costSheetIds.join(' ') : '',
        fol.remarks,
        fol.notes,
        fol.status
      ];
      const textMatch = fields.some((v: any) => String(v || '').toLowerCase().includes(q));
      const phoneMatch = cleanQDigits.length >= 6 && String(fol.customerMobile || '').replace(/\D/g, '').includes(cleanQDigits);
      return textMatch || phoneMatch;
    });
  }, [localCostSheetFollowups, searchQuery]);

  const generateUniqueFollowupId = (prefix: 'FOL-CS' | 'FOL'): string => {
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
    const rx = prefix === 'FOL-CS' ? /^FOL-CS-(?:20\d{2}-)?(\d+)$/i : /^FOL-(?:20\d{2}-)?(\d+)$/i;
    existingIds.forEach((idStr) => {
      const m = idStr.match(rx);
      if (m && m[1]) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > 0 && n < 1000000) usedNums.push(n);
      }
    });
    let next = (usedNums.length > 0 ? Math.max(...usedNums) : 0) + 1;
    let candidate = `${prefix}-2026-${String(next).padStart(6, '0')}`;
    while (existingIds.has(candidate.toLowerCase())) {
      next += 1;
      candidate = `${prefix}-2026-${String(next).padStart(6, '0')}`;
    }
    return candidate;
  };

  const saveCostSheetFollowups = (newList: any[], overrideAllFollowups?: any[], extraSyncPayload?: Record<string, any>) => {
    const taggedList = (newList || []).map((f: any) => ({ ...f, followup_category: 'COST_SHEET' }));
    const baseSource = overrideAllFollowups || followups || [];
    const otherFollowups = baseSource.filter((f: any) =>
      f && !(f.followup_category === 'COST_SHEET' || (!f.followup_category && String(f.id || '').startsWith('FOL-CS-')))
    );
    const merged = [...taggedList, ...otherFollowups];
    if (setFollowups) setFollowups(merged);
    if (syncAllToMongoDB) syncAllToMongoDB({ followups: merged, ...(extraSyncPayload || {}) });
  };

  const buildCostSheetSummaryEntry = (it: any) => {
    const csId = it.costSheetId || it.id || '';
    const itPropCode = it.propertyCode || it.propertySnapshot?.propertyCode || '';
    const matchedP = (properties || []).find((p: any) =>
      (p.property_code && itPropCode && p.property_code === itPropCode) ||
      (p.id && itPropCode && p.id === itPropCode) ||
      (p.property_code && it.propertyId && p.property_code === it.propertyId) ||
      (p.id && it.propertyId && p.id === it.propertyId)
    );
    const pTitle = it.propertySnapshot?.propertyTitle || it.propertySnapshot?.projectName || matchedP?.title || matchedP?.property_title || matchedP?.project_name || it.propertyTitle || 'Property Site';
    const bPriceNum = it.pricingSnapshot?.basePrice || it.base_price || 0;
    const tEstNum = it.pricingSnapshot?.totalEstimatedCost || it.final_estimated_price || 0;
    return {
      costSheetId: csId,
      version: it.version || 'V01',
      propertyCode: itPropCode || matchedP?.property_code || '',
      propertyTitle: pTitle,
      locality: it.propertySnapshot?.locality || matchedP?.locality || '',
      developer: it.propertySnapshot?.developerName || matchedP?.developer || matchedP?.developer_name || '',
      bhk: it.propertySnapshot?.bhk || it.propertySnapshot?.configuration || matchedP?.configuration || matchedP?.bhk || '',
      basePriceStr: it.formattedPriceBreakup?.basePriceStr || (bPriceNum ? `₹${Number(bPriceNum).toLocaleString('en-IN')}` : 'N/A'),
      totalEstimatedCostStr: it.formattedPriceBreakup?.totalEstimatedCostStr || (tEstNum ? `₹${Number(tEstNum).toLocaleString('en-IN')}` : 'N/A'),
      totalEstimatedCostNum: Number(tEstNum) || 0,
      prevStatus: it.status && it.status !== 'SENT_TO_FOLLOWUP' ? it.status : (it.versionNumber > 1 ? 'REVISED' : 'GENERATED')
    };
  };

  const openSendToFollowupForCostSheets = (
    items: any[],
    custName: string,
    custNum: string,
    custMobile: string,
    matchId?: string
  ) => {
    const safeItems = (Array.isArray(items) && items.length > 0) ? items : [];
    const details = safeItems.map(buildCostSheetSummaryEntry);
    const csIds = details.map(d => d.costSheetId).filter(Boolean);
    const combinedTotalNum = details.reduce((sum, d) => sum + (Number(d.totalEstimatedCostNum) || 0), 0);
    const combinedTotalStr = combinedTotalNum > 0 ? `₹${Number(combinedTotalNum).toLocaleString('en-IN')}` : '';
    const propTitles = details.map(d => d.propertyTitle).filter(Boolean).join(', ');
    const summaryTitle = details.length > 1
      ? `${details.length} Properties (${propTitles})`
      : (propTitles || 'Property Site');

    setShowSendToFollowupModal({
      costSheet: safeItems[0],
      costSheets: safeItems,
      costSheetIds: csIds,
      costSheetDetails: details,
      combinedTotalStr,
      matchId: matchId || safeItems[0]?.matchId || safeItems[0]?.matchingId || '',
      customerName: custName,
      customerNumber: custNum,
      mobile: custMobile,
      propertyTitle: summaryTitle
    });
    setSendFollowupForm({
      followupDate: new Date().toISOString().split('T')[0],
      followupTime: '17:00',
      priority: 'HIGH',
      remarks: details.length > 1
        ? `Follow up with ${custName} regarding ${details.length} cost sheets (${csIds.join(', ')}).`
        : `Follow up with ${custName} regarding cost sheet ${csIds[0] || ''} for ${propTitles || 'property'}.`
    });
  };

  const getFollowupCostSheetEntries = (fol: any) => {
    if (Array.isArray(fol?.costSheetDetails) && fol.costSheetDetails.length > 0) {
      return fol.costSheetDetails;
    }
    const rawIds: string[] = Array.isArray(fol?.costSheetIds) && fol.costSheetIds.length > 0
      ? fol.costSheetIds
      : String(fol?.costSheetId || '')
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);

    if (rawIds.length === 0) {
      return [{
        costSheetId: fol?.costSheetId || '',
        version: 'V01',
        propertyCode: '',
        propertyTitle: fol?.propertyTitle || 'Property Site',
        locality: '',
        developer: '',
        bhk: '',
        basePriceStr: '',
        totalEstimatedCostStr: ''
      }];
    }

    return rawIds.map((idStr: string) => {
      const liveCs = (individualCostSheets || []).find((c: any) => c.costSheetId === idStr || c.id === idStr);
      if (liveCs) return buildCostSheetSummaryEntry(liveCs);
      return {
        costSheetId: idStr,
        version: 'V01',
        propertyCode: '',
        propertyTitle: fol?.propertyTitle || 'Property Site',
        locality: '',
        developer: '',
        bhk: '',
        basePriceStr: '',
        totalEstimatedCostStr: ''
      };
    });
  };

  const restoreCostSheetsFromFollowup = (fol: any, options?: { switchToActive?: boolean; silent?: boolean }) => {
    const targetIdsSet = new Set<string>();
    const addId = (val: any) => {
      if (!val) return;
      String(val).split(',').forEach(part => {
        const t = part.trim().toLowerCase();
        if (t) targetIdsSet.add(t);
      });
    };
    if (Array.isArray(fol.costSheetIds)) fol.costSheetIds.forEach(addId);
    if (Array.isArray(fol.costSheetDetails)) fol.costSheetDetails.forEach((d: any) => addId(d?.costSheetId));
    addId(fol.costSheetId);

    const prevStatusById = new Map<string, string>();
    if (Array.isArray(fol.costSheetDetails)) {
      fol.costSheetDetails.forEach((d: any) => {
        if (d?.costSheetId && d?.prevStatus) {
          prevStatusById.set(String(d.costSheetId).trim().toLowerCase(), d.prevStatus);
        }
      });
    }

    const folCustNo = String(fol.customerNumber || '').trim().toLowerCase();
    const folMob = String(fol.customerMobile || '').replace(/\D/g, '');
    const hasFolCustIdentity = Boolean(folCustNo || folMob.length >= 7);

    const isSameFollowupCustomer = (c: any) => {
      const csCustNo = String(c.customerId || c.customerNumber || c.customerSnapshot?.customerNumber || c.customerSnapshot?.customerId || '').trim().toLowerCase();
      const csMob = String(c.mobile || c.customerMobile || c.customerSnapshot?.mobile || '').replace(/\D/g, '');
      const hasCsIdentity = Boolean(csCustNo || csMob.length >= 7);
      if (!hasFolCustIdentity || !hasCsIdentity) return true;
      if (folCustNo && csCustNo && folCustNo === csCustNo) return true;
      if (folMob.length >= 7 && csMob.length >= 7 && folMob === csMob) return true;
      return false;
    };

    const matchesFollowupSheet = (c: any) => {
      if (!isSameFollowupCustomer(c)) return false;
      const cId = String(c.costSheetId || c.id || '').trim().toLowerCase();
      if (cId && targetIdsSet.has(cId)) return true;
      if (c.status === 'SENT_TO_FOLLOWUP') {
        const csCustNo = String(c.customerId || c.customerNumber || c.customerSnapshot?.customerNumber || c.customerSnapshot?.customerId || '').trim().toLowerCase();
        const csMob = String(c.mobile || c.customerSnapshot?.mobile || '').replace(/\D/g, '');
        if (folCustNo && csCustNo && folCustNo === csCustNo) return true;
        if (folMob.length >= 7 && csMob.length >= 7 && folMob === csMob) return true;
      }
      return false;
    };

    const curList = Array.isArray(individualCostSheets) ? individualCostSheets : [];
    const matchedAny = curList.some(matchesFollowupSheet);
    let updatedCS: any[];

    if (matchedAny) {
      updatedCS = curList.map((c: any) => {
        if (!matchesFollowupSheet(c)) return c;
        const cIdLow = String(c.costSheetId || c.id || '').trim().toLowerCase();
        const restoredStatus =
          (c.prevStatus && c.prevStatus !== 'SENT_TO_FOLLOWUP' ? c.prevStatus : null) ||
          prevStatusById.get(cIdLow) ||
          (c.versionNumber && c.versionNumber > 1 ? 'REVISED' : 'GENERATED');
        const nextCs = {
          ...c,
          status: restoredStatus,
          ...(fol.remarks ? { followupRemarks: fol.remarks } : {})
        };
        delete nextCs.prevStatus;
        return nextCs;
      });
    } else {
      const entries = getFollowupCostSheetEntries(fol);
      const synthesized = entries.map((d: any, idx: number) => ({
        id: d.costSheetId || `${fol.id}-${idx}`,
        costSheetId: d.costSheetId || `COST-SHEET-2026-${Date.now().toString().slice(-6)}`,
        customerId: fol.customerNumber || '',
        customerName: fol.customerName || 'Customer',
        mobile: fol.customerMobile || '',
        customerSnapshot: {
          customerName: fol.customerName || 'Customer',
          customerNumber: fol.customerNumber || '',
          mobile: fol.customerMobile || '',
        },
        propertyCode: d.propertyCode || '',
        propertySnapshot: {
          propertyCode: d.propertyCode || '',
          propertyTitle: d.propertyTitle || fol.propertyTitle || 'Property Site',
          locality: d.locality || 'Kolkata',
          bhk: d.bhk || '2BHK'
        },
        status: 'GENERATED',
        createdAt: formatDateDDMMYYYY(new Date()),
        createdBy: 'Avishek Das (Super Admin)',
        version: d.version || 'V01',
        versionNumber: 1,
        ...(fol.remarks ? { followupRemarks: fol.remarks } : {})
      }));
      updatedCS = [...synthesized, ...curList];
    }

    if (setIndividualCostSheets) {
      setIndividualCostSheets(updatedCS);
    }

    const isDuplicateRestoredFollowup = (item: any) => {
      if (!item) return false;
      if (item.id === fol.id) return true;
      const itemCustNo = String(item.customerNumber || '').trim().toLowerCase();
      const itemMob = String(item.customerMobile || '').replace(/\D/g, '');
      const sameCust = (folCustNo && itemCustNo && folCustNo === itemCustNo) || (folMob.length >= 7 && itemMob.length >= 7 && folMob === itemMob);
      if (!sameCust) return false;
      const itemIds: string[] = Array.isArray(item.costSheetIds) && item.costSheetIds.length > 0
        ? item.costSheetIds
        : String(item.costSheetId || '').split(',').map((s: string) => s.trim()).filter(Boolean);
      return itemIds.length > 0 && itemIds.every((idStr: string) => targetIdsSet.has(idStr.trim().toLowerCase()));
    };

    const extraDeletedCsFolIds = localCostSheetFollowups
      .filter(isDuplicateRestoredFollowup)
      .flatMap((item: any) => [item.id, item.linkedVisitFollowupId].filter(Boolean));

    const updatedFol = localCostSheetFollowups.filter((item: any) => !isDuplicateRestoredFollowup(item));
    const cleanedOtherFollowups = (followups || []).filter((v: any) => {
      if (!v) return false;
      const isCsFol = v.followup_category === 'COST_SHEET' || (!v.followup_category && String(v.id || '').startsWith('FOL-CS-'));
      if (isCsFol) return false;
      if (v.id === fol.id || (fol.linkedVisitFollowupId && v.id === fol.linkedVisitFollowupId) || extraDeletedCsFolIds.includes(v.id)) return false;
      const vCustNo = String(v.customerNumber || '').trim().toLowerCase();
      const vMob = String(v.customerMobile || '').replace(/\D/g, '');
      const sameVisitCust = !hasFolCustIdentity || (folCustNo && vCustNo === folCustNo) || (folMob.length >= 7 && vMob === folMob);
      const vCsId = String(v.costSheetId || '').trim().toLowerCase();
      if (vCsId && targetIdsSet.has(vCsId) && sameVisitCust) return false;
      if (v.visitScheduleId === 'N/A (Cost Sheet)' && ((folCustNo && vCustNo === folCustNo) || (folMob.length >= 7 && vMob === folMob))) return false;
      return true;
    });

    const deletedFollowupIds = Array.from(new Set(
      [fol.id, fol.linkedVisitFollowupId, ...extraDeletedCsFolIds, ...(followups || []).filter((v: any) => {
        if (!v) return false;
        const isCsFol = v.followup_category === 'COST_SHEET' || (!v.followup_category && String(v.id || '').startsWith('FOL-CS-'));
        if (isCsFol) return false;
        if (v.id === fol.id || (fol.linkedVisitFollowupId && v.id === fol.linkedVisitFollowupId) || extraDeletedCsFolIds.includes(v.id)) return true;
        const vCustNo = String(v.customerNumber || '').trim().toLowerCase();
        const vMob = String(v.customerMobile || '').replace(/\D/g, '');
        const sameVisitCust = !hasFolCustIdentity || (folCustNo && vCustNo === folCustNo) || (folMob.length >= 7 && vMob === folMob);
        const vCsId = String(v.costSheetId || '').trim().toLowerCase();
        if (vCsId && targetIdsSet.has(vCsId) && sameVisitCust) return true;
        if (v.visitScheduleId === 'N/A (Cost Sheet)' && ((folCustNo && vCustNo === folCustNo) || (folMob.length >= 7 && vMob === folMob))) return true;
        return false;
      }).map((v: any) => v.id)].filter(Boolean).map(String)
    ));

    if (upsertSingleRecord) {
      const taggedList = (updatedFol || []).map((f: any) => ({ ...f, followup_category: 'COST_SHEET' }));
      const otherCleaned = (cleanedOtherFollowups || []).filter((f: any) =>
        f && !(f.followup_category === 'COST_SHEET' || (!f.followup_category && String(f.id || '').startsWith('FOL-CS-')))
      );
      if (setFollowups) setFollowups([...taggedList, ...otherCleaned]);
      const changedSheets = updatedCS.filter((c: any) => matchesFollowupSheet(c) || (!matchedAny && targetIdsSet.has(String(c.costSheetId || c.id || '').trim().toLowerCase())));
      changedSheets.forEach((cs: any) => {
        const csKey = cs.costSheetId || cs.id;
        if (csKey) upsertSingleRecord(`/api/v1/crm/cost-sheets/${encodeURIComponent(csKey)}`, cs);
      });
      if (syncAllToMongoDB && deletedFollowupIds.length > 0) {
        syncAllToMongoDB({ deleted_followup_ids: deletedFollowupIds });
      }
    } else {
      saveCostSheetFollowups(updatedFol, cleanedOtherFollowups, { cost_sheets: updatedCS, deleted_followup_ids: deletedFollowupIds });
    }

    if (options?.switchToActive) {
      setLocalCostSheetSubTab('active_cost_sheets');
    }
    if (!options?.silent) {
      const restoredLabel = Array.from(targetIdsSet).map(id => id.toUpperCase()).join(', ') || (fol.costSheetId || '');
      alert(`📄 Cost Sheet(s) ${restoredLabel} for ${fol.customerName || 'Customer'} restored to Active Cost Sheets!`);
    }
  };

  const allEffectiveCostSheets = React.useMemo(() => {
    return individualCostSheets || [];
  }, [individualCostSheets]);

  const convertedVisitsCount = Math.max(
    individualCostSheets.filter(c => c.status === 'CONVERTED_TO_VISIT').length,
    (scheduledVisits || []).filter(v => v.costSheetId || v.propertyCode).length,
    (visitPlans || []).length
  );

  // Active Cost Sheets pending in Vault (excluding records shifted to Followup, Matching, Cancelled, Booked,
  // or any customer who has an active/scheduled Site Visit in Visit Management — once scheduled, the whole customer moves to Visit Management)
  const pendingCostSheets = React.useMemo(() => {
    const isBookedVisit = (v: any) =>
      v && (v.bookingStatus === 'BOOKED' || v.status === 'BOOKED' || v.visit_status === 'BOOKED');

    const getCustIdentity = (c: any) => {
      const custNo = (c.customerId || c.customerNumber || c.customerSnapshot?.customerId || c.customerSnapshot?.customerNumber || '').toLowerCase().trim();
      const mob = (c.mobile || c.customerSnapshot?.mobile || '').replace(/\D/g, '');
      const name = (c.customerName || c.customerSnapshot?.customerName || '').toLowerCase().trim();
      return { custNo, mob, name };
    };

    const matchesVisitCustomer = (v: any, custNo: string, mob: string, name: string) => {
      const vCustNo = (v.customerNumber || v.customerId || '').toLowerCase().trim();
      const vMob = (v.mobile || '').replace(/\D/g, '');
      const vName = (v.customerName || v.name || '').toLowerCase().trim();
      if (custNo && vCustNo && custNo === vCustNo) return true;
      if (mob && vMob && mob.length >= 7 && mob === vMob) return true;
      if (name && vName && name.length > 2 && name === vName) return true;
      return false;
    };

    // Track every customer who has an active/booked visit or any CONVERTED_TO_VISIT cost sheet
    const visitCustNos = new Set<string>();
    const visitCustMobs = new Set<string>();
    const visitCustNames = new Set<string>();

    (scheduledVisits || []).forEach((v: any) => {
      if (!v || v.status === 'CANCELLED' || v.status === 'DELETED' || v.status === 'RETURNED_TO_COST_SHEET' || v.status === 'SHIFTED_TO_MATCHING' || v.status === 'NOT_INTERESTED') return;
      if (String(v.visitScheduleId || v.visitId || v.id || '').trim() === 'N/A (Cost Sheet)') return;
      const vCustNo = (v.customerNumber || v.customerId || '').toLowerCase().trim();
      const vMob = (v.mobile || '').replace(/\D/g, '');
      const vName = (v.customerName || v.name || '').toLowerCase().trim();
      if (vCustNo) visitCustNos.add(vCustNo);
      if (vMob.length >= 7) visitCustMobs.add(vMob);
      if (vName.length > 2) visitCustNames.add(vName);
    });

    (visitPlans || []).forEach((p: any) => {
      if (!p || p.status === 'CANCELLED' || p.status === 'DELETED' || p.status === 'RETURNED_TO_COST_SHEET' || p.status === 'SHIFTED_TO_MATCHING' || p.status === 'NOT_INTERESTED') return;
      if (String(p.visitScheduleId || p.visitPlanId || p.visitId || p.id || '').trim() === 'N/A (Cost Sheet)') return;
      const pCustNo = (p.customerNumber || p.customerId || '').toLowerCase().trim();
      const pMob = (p.mobile || '').replace(/\D/g, '');
      const pName = (p.customerName || p.name || '').toLowerCase().trim();
      if (pCustNo) visitCustNos.add(pCustNo);
      if (pMob.length >= 7) visitCustMobs.add(pMob);
      if (pName.length > 2) visitCustNames.add(pName);
    });

    const csFolCustNos = new Set<string>();
    const csFolCustMobs = new Set<string>();
    (localCostSheetFollowups || []).forEach((f: any) => {
      if (!f || String(f.status || '').toUpperCase() === 'COMPLETED') return;
      const fCustNo = String(f.customerNumber || '').toLowerCase().trim();
      const fMob = String(f.customerMobile || '').replace(/\D/g, '');
      if (fCustNo) csFolCustNos.add(fCustNo);
      if (fMob.length >= 7) csFolCustMobs.add(fMob);
    });

    const isCustomerBookedOrInVisit = (c: any) => {
      const { custNo: _cNo, mob: _cMob, name: _cName } = getCustIdentity(c);
      const hasActiveVisit = (_cNo && visitCustNos.has(_cNo)) || (_cMob.length >= 7 && visitCustMobs.has(_cMob)) || (_cName.length > 2 && visitCustNames.has(_cName));
      if (c.status === 'CONVERTED_TO_VISIT') return hasActiveVisit;
      const { custNo, mob, name } = getCustIdentity(c);
      if (custNo && visitCustNos.has(custNo)) return true;
      if (mob.length >= 7 && visitCustMobs.has(mob)) return true;
      if (name.length > 2 && visitCustNames.has(name)) return true;
      return (scheduledVisits || []).some((v: any) =>
        v && v.status !== 'CANCELLED' && v.status !== 'DELETED' && isBookedVisit(v) && matchesVisitCustomer(v, custNo, mob, name)
      ) || (visitPlans || []).some((p: any) =>
        p && p.status !== 'CANCELLED' && p.status !== 'DELETED' && isBookedVisit(p) && matchesVisitCustomer(p, custNo, mob, name)
      );
    };

    return (individualCostSheets || []).filter(c => {
      if (!c) return false;
      if (c.status === 'SENT_TO_FOLLOWUP' || c.status === 'SHIFTED_TO_MATCHING' || c.status === 'CANCELLED' || c.status === 'NOT_INTERESTED') return false;
      const { custNo, mob } = getCustIdentity(c);
      if ((custNo && csFolCustNos.has(custNo)) || (mob.length >= 7 && csFolCustMobs.has(mob))) return false;
      if (isCustomerBookedOrInVisit(c)) return false;
      return true;
    });
  }, [individualCostSheets, scheduledVisits, visitPlans, localCostSheetFollowups]);

  // Active Cost Sheets displayed in Vault
  const displayedCostSheets = React.useMemo(() => {
    if (individualCostSheetsStatusFilter === 'CONVERTED_TO_VISIT') {
      return (individualCostSheets || []).filter(c => c.status === 'CONVERTED_TO_VISIT');
    }
    if (individualCostSheetsStatusFilter === 'SENT_TO_FOLLOWUP') {
      return (individualCostSheets || []).filter(c => c.status === 'SENT_TO_FOLLOWUP');
    }
    if (individualCostSheetsStatusFilter === 'ALL_INCLUDING_CONVERTED') {
      return individualCostSheets || [];
    }
    if (individualCostSheetsStatusFilter !== 'ALL') {
      return (individualCostSheets || []).filter(c => c.status === individualCostSheetsStatusFilter);
    }
    // Default 'ALL': Display active pending cost sheets, auto-shifting converted & followup ones
    return pendingCostSheets;
  }, [individualCostSheets, individualCostSheetsStatusFilter, pendingCostSheets]);

  // Unique active customer count in displayedCostSheets
  const activeCustomerCount = React.useMemo(() => {
    const keys = new Set<string>();
    displayedCostSheets.forEach((item: any) => {
      const itemCustId = item.customerId || item.customerSnapshot?.customerNumber || item.customerSnapshot?.customerId || '';
      const itemCustMob = item.customerSnapshot?.mobile || item.mobile || '';
      const cleanMob = itemCustMob ? itemCustMob.replace(/\D/g, '') : '';
      const name = item.customerSnapshot?.customerName || item.customerName || '';
      const matchId = item.matchId || item.matchingId || '';
      const customerKey = itemCustId || (cleanMob.length >= 7 ? cleanMob : '') || matchId || name || item.costSheetId;
      if (customerKey) keys.add(customerKey);
    });
    return keys.size;
  }, [displayedCostSheets]);

  // Customer Filter State ('ALL' or a customer identifier key)
  const [selectedCustomerFilter, setSelectedCustomerFilter] = React.useState<string>('ALL');

  // Selected Cost Sheets IDs for deletion & bulk actions
  const [selectedCostSheetIds, setSelectedCostSheetIds] = React.useState<string[]>([]);

  // Unique list of customers extracted from all individualCostSheets
  const costSheetCustomers = React.useMemo(() => {
    const map = new Map<string, { key: string; name: string; mobile: string; customerId: string; count: number }>();
    (individualCostSheets || []).forEach((item: any) => {
      const custId = item.customerId || item.customerSnapshot?.customerNumber || item.customerSnapshot?.customerId || '';
      const custMob = item.customerSnapshot?.mobile || item.mobile || '';
      const cleanMob = custMob ? custMob.replace(/\D/g, '') : '';
      const name = item.customerSnapshot?.customerName || item.customerName || 'Customer';
      const key = custId || cleanMob || name;
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, { key, name, mobile: custMob, customerId: custId, count: 1 });
      } else {
        map.get(key)!.count += 1;
      }
    });
    return Array.from(map.values());
  }, [individualCostSheets]);

  const selectedCustomerObj = React.useMemo(() => {
    if (selectedCustomerFilter === 'ALL') return null;
    return costSheetCustomers.find(c => c.key === selectedCustomerFilter) || null;
  }, [selectedCustomerFilter, costSheetCustomers]);

  // Master filtered list of cost sheets respecting customer filter, status filter, and search
  const filteredCostSheets = React.useMemo(() => {
    return displayedCostSheets.filter((item: any) => {
      // 1. Customer Filter
      if (selectedCustomerFilter !== 'ALL') {
        const custId = item.customerId || item.customerSnapshot?.customerNumber || item.customerSnapshot?.customerId || '';
        const custMob = item.customerSnapshot?.mobile || item.mobile || '';
        const cleanMob = custMob ? custMob.replace(/\D/g, '') : '';
        const name = item.customerSnapshot?.customerName || item.customerName || '';
        const key = custId || cleanMob || name;
        if (key !== selectedCustomerFilter) return false;
      }

      // 2. Search Filter: prioritize individualCostSheetsSearch; if empty and searchQuery exists, check searchQuery
      const localQuery = (individualCostSheetsSearch || '').trim();
      if (localQuery) {
        return matchesSearchQuery(item, localQuery);
      }
      const globalQuery = (searchQuery || '').trim();
      if (globalQuery) {
        return matchesSearchQuery(item, globalQuery);
      }

      return true;
    });
  }, [displayedCostSheets, selectedCustomerFilter, individualCostSheetsSearch, searchQuery, matchesSearchQuery]);

  // Group cost sheets by customer when customer has more than 1 cost sheet (display like Visit Scheduler)
  const groupedCostSheets = React.useMemo(() => {
    const groups: Array<{
      groupKey: string;
      customerKey: string;
      items: any[];
    }> = [];

    const map = new Map<string, typeof groups[0]>();

    filteredCostSheets.forEach((item: any) => {
      const itemCustId = item.customerId || item.customerSnapshot?.customerNumber || item.customerSnapshot?.customerId || '';
      const itemCustMob = item.customerSnapshot?.mobile || item.mobile || '';
      const cleanMob = itemCustMob ? itemCustMob.replace(/\D/g, '') : '';
      const name = item.customerSnapshot?.customerName || item.customerName || '';
      const matchId = item.matchId || item.matchingId || '';

      const customerKey = itemCustId || (cleanMob.length >= 7 ? cleanMob : '') || matchId || name || item.costSheetId;

      if (!map.has(customerKey)) {
        const newGroup = {
          groupKey: customerKey,
          customerKey,
          items: [item]
        };
        map.set(customerKey, newGroup);
        groups.push(newGroup);
      } else {
        map.get(customerKey)!.items.push(item);
      }
    });

    return groups;
  }, [filteredCostSheets]);

  // Bulk Delete Selected Cost Sheets
  const handleDeleteSelectedCostSheets = () => {
    if (selectedCostSheetIds.length === 0) return;
    const count = selectedCostSheetIds.length;
    if (!window.confirm(`⚠️ CONFIRM BULK DELETION:\n\nAre you sure you want to delete ${count} selected Cost Sheet(s)?\n\nThey will be moved to the Recycle Bin and removed from MongoDB database.`)) {
      return;
    }

    const itemsToDelete = (individualCostSheets || []).filter((c: any) => 
      selectedCostSheetIds.includes(c.costSheetId) || (c.id && selectedCostSheetIds.includes(c.id))
    );

    if (onRecycleItem) {
      itemsToDelete.forEach((item: any) => {
        onRecycleItem({
          id: item.id || item.costSheetId || `CS-${Date.now()}`,
          title: `Cost Sheet - ${item.customerSnapshot?.customerName || item.customerName || 'Customer'} (${item.costSheetId})`,
          category: 'Cost Sheet',
          originalLocation: 'Cost Sheet Sharing Engine',
          details: `Project: ${item.propertySnapshot?.propertyTitle || item.propertySnapshot?.projectName || item.propertyTitle || 'N/A'}, Total: ${item.formattedPriceBreakup?.totalEstimatedCostStr || 'N/A'}`,
          originalData: item
        });
      });
    }

    const remaining = (individualCostSheets || []).filter((c: any) => 
      !selectedCostSheetIds.includes(c.costSheetId) && (!c.id || !selectedCostSheetIds.includes(c.id))
    );

    if (setIndividualCostSheets) {
      setIndividualCostSheets(remaining);
    }
    setSelectedCostSheetIds([]);

    if (syncAllToMongoDB) {
      syncAllToMongoDB({ cost_sheets: remaining });
    }

    alert(`🗑️ ${count} Cost Sheet(s) successfully deleted and moved to Recycle Bin.`);
  };

  const sendCostSheetWhatsApp = (item: any) => {
    if (!item) {
      alert('⚠️ Cost sheet data is missing.');
      return;
    }

    const itemPropCode = item.propertyCode || item.propertySnapshot?.propertyCode;
    const itemCustId = item.customerId || item.customerSnapshot?.customerNumber || item.customerSnapshot?.customerId;
    const itemCustMob = item.customerSnapshot?.mobile || item.mobile;

    const matchedProp = (properties || []).find((p: any) => 
      (p.property_code && itemPropCode && p.property_code === itemPropCode) ||
      (p.id && itemPropCode && p.id === itemPropCode) ||
      (p.property_code && item.propertyId && p.property_code === item.propertyId) ||
      (p.id && item.propertyId && p.id === item.propertyId)
    );

    const matchedCust = (customers || []).find((c: any) => 
      (c.customer_number && itemCustId && c.customer_number === itemCustId) ||
      (c.id && itemCustId && c.id === itemCustId) ||
      (itemCustMob && itemCustMob.replace(/\D/g, '').length >= 7 && c.mobile && c.mobile.replace(/\D/g, '') === itemCustMob.replace(/\D/g, ''))
    );

    const custName = item.customerSnapshot?.customerName || item.customerName || matchedCust?.full_name || matchedCust?.name || 'Valued Customer';
    const custMobile = item.customerSnapshot?.mobile || item.mobile || matchedCust?.mobile || '';

    let cleanPhone = custMobile.replace(/\D/g, '');
    if (!cleanPhone) {
      alert(`⚠️ Customer mobile number is missing for ${custName}. Please edit customer details first.`);
      return;
    }
    if (cleanPhone.length === 10) {
      cleanPhone = '91' + cleanPhone;
    }

    const rawPropTitle = item.propertySnapshot?.propertyTitle || item.propertySnapshot?.projectName || matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name;
    const propTitleStr = rawPropTitle && !rawPropTitle.startsWith('1 Properties') 
      ? rawPropTitle 
      : (matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name || 'Property Unit');

    const localityStr = item.propertySnapshot?.localityHub || item.propertySnapshot?.locality || item.propertySnapshot?.city || matchedProp?.locality || 'Locality Hub';
    const bhkStr = item.propertySnapshot?.configuration || item.propertySnapshot?.bhk || matchedProp?.configuration || matchedProp?.bhk || 'Standard Unit';
    const superBuiltStr = item.propertySnapshot?.superBuiltupArea || item.propertySnapshot?.super_builtup_area || matchedProp?.super_builtup_area || '1,283 Sq.Ft.';
    const basePriceNum = item.pricingSnapshot?.basePrice || (item.formattedPriceBreakup?.basePriceStr ? parseFloat(String(item.formattedPriceBreakup.basePriceStr).replace(/,/g, '').replace(/[^\d.]/g, '')) : 0) || item.base_price || matchedProp?.final_price || matchedProp?.base_price || 0;
    const superAreaNum = parseFloat(String(superBuiltStr).replace(/,/g, '').replace(/[^\d.]/g, '')) || 0;
    const computedRateSqft = (basePriceNum > 0 && superAreaNum > 0) ? Math.round(basePriceNum / superAreaNum) : (item.pricingSnapshot?.ratePerSqft || 0);
    const rateSqftStr = computedRateSqft > 0 ? `₹${computedRateSqft.toLocaleString('en-IN')}/Sq.Ft.` : (item.formattedPriceBreakup?.ratePerSqftStr || 'N/A');
    const basePriceStr = item.formattedPriceBreakup?.basePriceStr || (basePriceNum ? `₹${Number(basePriceNum).toLocaleString('en-IN')}` : 'N/A');
    const totalEstNum = item.pricingSnapshot?.totalEstimatedCost || item.pricingSnapshot?.grandTotal || item.final_estimated_price || item.totalEstimatedCost || matchedProp?.final_estimated_price;
    const totalEstStr = item.formattedPriceBreakup?.totalEstimatedCostStr || item.formattedPriceBreakup?.grandTotalStr || item.formattedPriceBreakup?.allInclusiveTotalStr || (totalEstNum ? `₹${Number(totalEstNum).toLocaleString('en-IN')}` : 'N/A');

    const waMsg = `Hello ${custName},\n\nGreetings from Swaramayi Real Estate Marketing! 🏡\n\nHere is your official Property Cost Sheet Breakdown & Investment Summary:\n\n📄 Cost Sheet ID: ${item.costSheetId} (${item.version || 'V01'})\n📍 Locality: ${localityStr}\n📐 Configuration: ${bhkStr}\n📐 Super Built-Up Area: ${superBuiltStr}\n🏷️ Asking Rate per Sq.Ft.: ${rateSqftStr}\n\n💰 Price Breakdown:\n• Asking Base Price: ${basePriceStr}\n• Total Estimated Cost (Incl. Taxes & Charges): ${totalEstStr}\n\n📋 Itemized official cost sheet summary is included above.\n\nPlease review the details. Reply to schedule a site visit or ask any questions!\n\nThank you,\nSwaramayi Real Estate Team`;

    const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(waMsg)}`;
    window.open(waUrl, '_blank');

    if (setIndividualCostSheets) {
      setIndividualCostSheets((prev: any[]) => {
        const updated = prev.map(c => c.costSheetId === item.costSheetId ? { ...c, status: 'SENT_TO_CUSTOMER' } : c);
        if (syncAllToMongoDB) {
          syncAllToMongoDB({ cost_sheets: updated });
        }
        return updated;
      });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '12px' : '20px', width: '100%', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0 }}>
      
      {/* SUB-NAVIGATION TABS */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px', flexWrap: 'wrap', width: '100%', boxSizing: 'border-box' }}>
        <button 
          onClick={() => setLocalCostSheetSubTab('active_cost_sheets')} 
          style={{ flex: isMobile ? '1 1 calc(50% - 4px)' : 'none', padding: isMobile ? '8px 10px' : '8px 18px', borderRadius: '8px', fontSize: isMobile ? '0.78rem' : '0.85rem', fontWeight: '800', cursor: 'pointer', background: localCostSheetSubTab === 'active_cost_sheets' ? '#0284c7' : (isLight ? '#f1f5f9' : '#1e293b'), color: localCostSheetSubTab === 'active_cost_sheets' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', whiteSpace: 'nowrap' }}
        >
          👥 Active Customer ({activeCustomerCount})
        </button>
        <button 
          onClick={() => setLocalCostSheetSubTab('need_to_followup')} 
          style={{ flex: isMobile ? '1 1 calc(50% - 4px)' : 'none', padding: isMobile ? '8px 10px' : '8px 18px', borderRadius: '8px', fontSize: isMobile ? '0.78rem' : '0.85rem', fontWeight: '800', cursor: 'pointer', background: localCostSheetSubTab === 'need_to_followup' ? '#0284c7' : (isLight ? '#f1f5f9' : '#1e293b'), color: localCostSheetSubTab === 'need_to_followup' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', whiteSpace: 'nowrap' }}
        >
          📌 Need to Followup ({localCostSheetFollowups.length})
        </button>
      </div>

      {/* SUB-TAB 1: ACTIVE COST SHEETS */}
      {localCostSheetSubTab === 'active_cost_sheets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0 }}>

          {/* SEARCH & STATUS / CUSTOMER FILTER STRIP */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: isMobile ? '10px' : '12px', padding: isMobile ? '12px' : '16px', display: 'flex', gap: isMobile ? '10px' : '14px', alignItems: 'stretch', flexWrap: 'wrap', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ flex: isMobile ? '1 1 100%' : '1 1 240px', minWidth: 0, display: 'flex', alignItems: 'center', gap: '8px', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '6px', padding: '6px 12px' }}>
              <Search size={15} color="#38bdf8" style={{ flexShrink: 0 }} />
              <input 
                type="text" 
                value={individualCostSheetsSearch} 
                onChange={(e) => setIndividualCostSheetsSearch(e.target.value)} 
                placeholder={isMobile ? "Search Cost Sheet, Customer, Property..." : "Search Cost Sheet ID (e.g. COST-SHEET-2026-000001), Customer Name, Match ID, or Property..."} 
                style={{ background: 'transparent', border: 'none', color: isLight ? '#0f172a' : '#ffffff', outline: 'none', fontSize: '0.85rem', width: '100%', fontWeight: '700' }} 
              />
              {individualCostSheetsSearch && (
                <button
                  onClick={() => setIndividualCostSheetsSearch('')}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
                  title="Clear local search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filter by Customer */}
            <div style={{ flex: isMobile ? '1 1 100%' : 'none', display: 'flex', flexDirection: isSmallMobile ? 'column' : 'row', alignItems: isSmallMobile ? 'flex-start' : 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', whiteSpace: 'nowrap' }}>Filter Customer:</span>
              <select 
                value={selectedCustomerFilter} 
                onChange={(e) => {
                  setSelectedCustomerFilter(e.target.value);
                  setSelectedCostSheetIds([]);
                }} 
                style={{ width: isMobile ? '100%' : 'auto', background: isLight ? '#f8fafc' : '#0f172a', color: '#38bdf8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '6px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800', maxWidth: isMobile ? '100%' : '240px' }}
              >
                <option value="ALL">👥 All Customers ({costSheetCustomers.length})</option>
                {costSheetCustomers.map((c) => (
                  <option key={c.key} value={c.key}>
                    👤 {c.name} ({c.count} Cost Sheet{c.count > 1 ? 's' : ''})
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Status */}
            <div style={{ flex: isMobile ? '1 1 100%' : 'none', display: 'flex', flexDirection: isSmallMobile ? 'column' : 'row', alignItems: isSmallMobile ? 'flex-start' : 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', whiteSpace: 'nowrap' }}>Filter Status:</span>
              <select 
                value={individualCostSheetsStatusFilter} 
                onChange={(e) => setIndividualCostSheetsStatusFilter(e.target.value)} 
                style={{ width: isMobile ? '100%' : 'auto', background: isLight ? '#f8fafc' : '#0f172a', color: '#38bdf8', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', padding: '6px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }}
              >
                <option value="ALL">📋 Active Cost Sheets ({pendingCostSheets.length})</option>
                <option value="GENERATED">🟢 GENERATED</option>
                <option value="SENT_TO_CUSTOMER">📲 SENT TO CUSTOMER</option>
                <option value="SENT_TO_FOLLOWUP">📌 SENT TO FOLLOWUP (Shifted to Followup Tab)</option>
                <option value="REVISED">✏️ REVISED</option>
                <option value="APPROVED">✅ APPROVED</option>
                <option value="CONVERTED_TO_VISIT">🚘 CONVERTED TO VISIT (Shifted to Visit Management)</option>
                <option value="ALL_INCLUDING_CONVERTED">📁 All Vault Records (Including Converted & Followups)</option>
                <option value="CANCELLED">❌ CANCELLED</option>
              </select>
            </div>

            {/* Global Search clear pill if active */}
            {searchQuery && !individualCostSheetsSearch && (
              <button
                onClick={() => {
                  if (setSearchQuery) setSearchQuery('');
                }}
                style={{ width: isMobile ? '100%' : 'auto', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', color: '#f87171', borderRadius: '6px', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                title="Clear navbar search filter to show all cost sheets"
              >
                <X size={14} /> Clear Navbar Filter: "{searchQuery}"
              </button>
            )}
          </div>

          {/* ACTIVE CUSTOMER DETAILS BANNER (RESPECT OF CUSTOMER) */}
          {selectedCustomerFilter !== 'ALL' && selectedCustomerObj && (
            <div style={{ background: isLight ? '#f0f9ff' : 'rgba(56, 189, 248, 0.1)', border: '1px solid #0284c7', borderRadius: '10px', padding: isMobile ? '10px 12px' : '10px 16px', display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', flexWrap: 'wrap', gap: '10px', width: '100%', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.2rem' }}>👤</span>
                <div>
                  <span style={{ color: '#38bdf8', fontWeight: '800', fontSize: '0.85rem' }}>Customer: </span>
                  <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.92rem' }}>{selectedCustomerObj.name}</strong>
                  {selectedCustomerObj.mobile && (
                    <span style={{ color: '#4ade80', fontSize: '0.82rem', marginLeft: '8px', fontFamily: 'monospace' }}>({selectedCustomerObj.mobile})</span>
                  )}
                  {selectedCustomerObj.customerId && (
                    <span style={{ color: '#94a3b8', fontSize: '0.78rem', marginLeft: '6px', fontFamily: 'monospace' }}>[{selectedCustomerObj.customerId}]</span>
                  )}
                  <span style={{ background: '#0284c7', color: '#ffffff', padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '900', marginLeft: '10px', display: 'inline-block', marginTop: '2px' }}>
                    {selectedCustomerObj.count} Cost Sheet{selectedCustomerObj.count > 1 ? 's' : ''} on Record
                  </span>
                </div>
              </div>
              <button 
                onClick={() => {
                  setSelectedCustomerFilter('ALL');
                  setSelectedCostSheetIds([]);
                }} 
                style={{ width: isMobile ? '100%' : 'auto', background: 'transparent', border: '1px solid #0284c7', color: '#38bdf8', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.78rem', textAlign: 'center' }}
              >
                Show All Customers
              </button>
            </div>
          )}

          {/* BULK ACTION BAR WHEN COST SHEETS ARE SELECTED */}
          {selectedCostSheetIds.length > 0 && (
            <div style={{
              background: isLight ? '#fef2f2' : 'rgba(239, 68, 68, 0.15)',
              border: '1px solid #ef4444',
              borderRadius: '10px',
              padding: isMobile ? '10px 12px' : '12px 18px',
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              justifyContent: 'space-between',
              alignItems: isMobile ? 'stretch' : 'center',
              flexWrap: 'wrap',
              gap: '10px',
              width: '100%',
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.1rem' }}>☑️</span>
                <span style={{ fontWeight: '800', color: isLight ? '#991b1b' : '#fca5a5' }}>
                  <strong>{selectedCostSheetIds.length}</strong> Cost Sheet{selectedCostSheetIds.length > 1 ? 's' : ''} Selected
                </span>
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', width: isMobile ? '100%' : 'auto' }}>
                <button
                  onClick={() => setSelectedCostSheetIds([])}
                  style={{
                    flex: isMobile ? 1 : 'none',
                    background: 'transparent',
                    border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
                    color: isLight ? '#475569' : '#cbd5e1',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: '700',
                    fontSize: '0.8rem',
                    textAlign: 'center'
                  }}
                >
                  Deselect All
                </button>
                <button
                  onClick={handleDeleteSelectedCostSheets}
                  style={{
                    flex: isMobile ? 1 : 'none',
                    background: '#ef4444',
                    color: '#ffffff',
                    border: 'none',
                    padding: '8px 18px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: '900',
                    fontSize: '0.82rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 8px rgba(239, 68, 68, 0.4)'
                  }}
                >
                  <Trash2 size={14} /> Delete Selected ({selectedCostSheetIds.length})
                </button>
              </div>
            </div>
          )}

          {/* MASTER INDIVIDUAL COST SHEETS VAULT */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: isMobile ? '12px' : '16px', padding: isMobile ? '12px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0 }}>
            <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: isMobile ? '0.98rem' : '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                  📄 Master Individual Cost Sheets Vault ({filteredCostSheets.length}{filteredCostSheets.length !== displayedCostSheets.length ? ` of ${displayedCostSheets.length}` : ''} Records)
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: isMobile ? '100%' : 'auto', justifyContent: isMobile ? 'space-between' : 'flex-end' }}>
                <span style={{ fontSize: '0.72rem', color: '#4ade80', background: 'rgba(34, 197, 94, 0.15)', padding: '4px 10px', borderRadius: '20px', fontWeight: '800' }}>
                  ● ONE PROPERTY = ONE COST SHEET ENFORCED
                </span>
                <div style={{ display: 'flex', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '6px', padding: '2px' }}>
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    style={{
                      background: effectiveView === 'cards' ? '#0284c7' : 'transparent',
                      color: effectiveView === 'cards' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                      border: 'none',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '0.72rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    title="Card Layout (Optimized for Mobile/Touch)"
                  >
                    <LayoutGrid size={12} /> Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    style={{
                      background: effectiveView === 'table' ? '#0284c7' : 'transparent',
                      color: effectiveView === 'table' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                      border: 'none',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '0.72rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    title="Table Layout (Spreadsheet Master View)"
                  >
                    <List size={12} /> Table
                  </button>
                </div>
              </div>
            </div>

            {displayedCostSheets.length === 0 ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: '1px dashed #ef4444' }}>
                <Trash2 size={32} color="#ef4444" style={{ margin: '0 auto 10px auto' }} />
                <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.05rem' }}>📭 NO INDIVIDUAL COST SHEETS FOUND</h4>
                <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem', marginTop: '4px' }}>
                  Select properties in Matched Properties workspace and click "Create Cost Sheet ID" or "Create Cost Sheets for All Selected".
                </p>
              </div>
            ) : filteredCostSheets.length === 0 ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: '1px dashed #eab308' }}>
                <Search size={32} color="#eab308" style={{ margin: '0 auto 10px auto' }} />
                <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.05rem' }}>🔍 NO MATCHING COST SHEETS</h4>
                <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem', marginTop: '4px' }}>
                  No cost sheets match your current customer filter or search query.
                </p>
                <button
                  onClick={() => {
                    setSelectedCustomerFilter('ALL');
                    setIndividualCostSheetsSearch('');
                    if (setSearchQuery) setSearchQuery('');
                  }}
                  style={{ marginTop: '12px', background: '#0284c7', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
                >
                  Reset All Filters
                </button>
              </div>
            ) : effectiveView === 'cards' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%', boxSizing: 'border-box' }}>
                {groupedCostSheets.map((group: any, gIdx: number) => {
                  // CASE 1: Single Cost Sheet Card
                  if (group.items.length <= 1) {
                    const item = group.items[0];
                    const itemPropCode = item.propertyCode || item.propertySnapshot?.propertyCode;
                    const itemCustId = item.customerId || item.customerSnapshot?.customerNumber || item.customerSnapshot?.customerId;
                    const itemCustMob = item.customerSnapshot?.mobile || item.mobile;
                    const cleanMob = itemCustMob ? itemCustMob.replace(/\D/g, '') : '';

                    const matchedProp = (properties || []).find((p: any) => 
                      (p.property_code && itemPropCode && p.property_code === itemPropCode) ||
                      (p.id && itemPropCode && p.id === itemPropCode) ||
                      (p.property_code && item.propertyId && p.property_code === item.propertyId) ||
                      (p.id && item.propertyId && p.id === item.propertyId)
                    );

                    const matchedCust = (customers || []).find((c: any) => 
                      (c.customer_number && itemCustId && c.customer_number === itemCustId) ||
                      (c.id && itemCustId && c.id === itemCustId) ||
                      (cleanMob && cleanMob.length >= 7 && c.mobile && c.mobile.replace(/\D/g, '') === cleanMob)
                    );

                    const custName = item.customerSnapshot?.customerName || item.customerName || matchedCust?.full_name || matchedCust?.name || 'Prospect Customer';
                    const custMobile = item.customerSnapshot?.mobile || item.mobile || matchedCust?.mobile || 'N/A';
                    const custNum = item.customerId || item.customerSnapshot?.customerNumber || matchedCust?.customer_number || '';

                    const matchId = item.matchId || item.matchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');
                    const matchScore = resolveDisplayMatchScore([item], matchedCust);

                    const propCodeStr = itemPropCode || matchedProp?.property_code || '';
                    const rawPropTitle = item.propertySnapshot?.propertyTitle || item.propertySnapshot?.projectName || matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name;
                    const propTitleStr = rawPropTitle && !rawPropTitle.startsWith('1 Properties') 
                      ? rawPropTitle 
                      : (matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name || 'Property Site');

                    const devNameStr = item.propertySnapshot?.developerName || matchedProp?.developer || matchedProp?.developer_name || matchedProp?.builder_name || '';
                    const localityStr = item.propertySnapshot?.locality || matchedProp?.locality || 'Barasat / Banamalipur';
                    const bhkStr = item.propertySnapshot?.bhk || item.propertySnapshot?.configuration || matchedProp?.configuration || matchedProp?.bhk || '3BHK';
                    const propTypeStr = item.propertySnapshot?.property_type || item.propertySnapshot?.propertyType || item.propertyType || matchedProp?.property_type || 'Flat / Apartment';

                    const basePriceNum = item.pricingSnapshot?.basePrice || item.base_price || matchedProp?.base_price || 0;
                    const basePriceStr = item.formattedPriceBreakup?.basePriceStr || (basePriceNum ? `₹${Number(basePriceNum).toLocaleString('en-IN')}` : '₹51,14,880');
                    const totalEstNum = item.pricingSnapshot?.totalEstimatedCost || item.final_estimated_price || matchedProp?.final_estimated_price || 5677517;
                    const totalEstStr = item.formattedPriceBreakup?.totalEstimatedCostStr || (totalEstNum ? `₹${Number(totalEstNum).toLocaleString('en-IN')}` : '₹56,77,517');

                    const statusStr = item.status || 'GENERATED';
                    const createdAtStr = formatDisplayDateTime(item.createdAt || item.created_at || 'Just Now');
                    const createdByStr = (() => {
                      const cb = item.createdBy || item.created_by;
                      if (cb) return cb;
                      const as = item.customerSnapshot?.assignedSalesperson;
                      if (as) return as;
                      return 'Avishek Das (Super Admin)';
                    })();

                    const usedProps = getCustomerUsedPropertyCodes(
                      custNum,
                      custName,
                      custMobile,
                      individualCostSheets
                    );

                    const isChecked = selectedCostSheetIds.includes(item.costSheetId);

                    return (
                      <div
                        key={item.costSheetId || gIdx}
                        style={{
                          background: isLight ? '#f8fafc' : '#0f172a',
                          border: isChecked ? '2px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          borderRadius: '12px',
                          padding: isMobile ? '12px' : '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px',
                          boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : '0 4px 12px rgba(0,0,0,0.2)',
                          boxSizing: 'border-box',
                          width: '100%',
                          minWidth: 0
                        }}
                      >
                        {/* Top Row: Checkbox, ID, Version, Status */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedCostSheetIds(prev => [...prev, item.costSheetId]);
                                } else {
                                  setSelectedCostSheetIds(prev => prev.filter(id => id !== item.costSheetId));
                                }
                              }}
                              style={{ cursor: 'pointer', transform: 'scale(1.15)' }}
                              title={`Select Cost Sheet ${item.costSheetId}`}
                            />
                            <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.88rem' }}>
                              {item.costSheetId}
                            </span>
                            <span style={{ background: item.versionNumber > 1 ? '#fbbf24' : '#0284c7', color: '#0f172a', padding: '1px 6px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '900' }}>
                              {item.version || 'V01'}
                            </span>
                          </div>

                          <span style={{
                            background: statusStr === 'GENERATED' ? 'rgba(56, 189, 248, 0.2)' : statusStr === 'SENT_TO_CUSTOMER' ? 'rgba(34, 197, 94, 0.2)' : statusStr === 'REVISED' ? 'rgba(251, 191, 36, 0.2)' : 'rgba(168, 85, 247, 0.2)',
                            color: statusStr === 'GENERATED' ? '#38bdf8' : statusStr === 'SENT_TO_CUSTOMER' ? '#4ade80' : statusStr === 'REVISED' ? '#fbbf24' : '#a855f7',
                            padding: '3px 9px',
                            borderRadius: '20px',
                            fontSize: '0.72rem',
                            fontWeight: '900'
                          }}>
                            {statusStr}
                          </span>
                        </div>

                        {/* Customer & Match Row */}
                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
                            <div>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.90rem' }}>👤 {custName}</strong>
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '2px' }}>
                                <span style={{ fontSize: '0.78rem', color: '#4ade80', fontFamily: 'monospace', fontWeight: '800' }}>{custMobile}</span>
                                {custNum && <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>[{custNum}]</span>}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <span style={{ fontFamily: 'monospace', color: '#fbbf24', fontWeight: '800', fontSize: '0.75rem' }}>{matchId}</span>
                              <div style={{ marginTop: '2px' }}>
                                <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '1px 6px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '800' }}>
                                  🔥 {matchScore}% Match
                                </span>
                              </div>
                            </div>
                          </div>

                          {usedProps.length > 0 && (
                            <div style={{ marginTop: '4px', background: 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', borderRadius: '4px', padding: '4px 6px', fontSize: '0.68rem' }}>
                              <span style={{ color: '#38bdf8', fontWeight: '800' }}>🏢 Customer Property Codes ({usedProps.length}):</span>
                              <div style={{ color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace', display: 'flex', gap: '3px', flexWrap: 'wrap', marginTop: '2px' }}>
                                {usedProps.map(p => (
                                  <span key={p.propertyCode} style={{ background: '#0f172a', border: '1px solid #eab308', padding: '1px 4px', borderRadius: '3px' }}>
                                    {p.propertyCode}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                          {(item.followupRemarks || item.remarks) && (
                            <div style={{ marginTop: '4px', background: 'rgba(251, 191, 36, 0.14)', border: '1px solid #fbbf24', borderRadius: '4px', padding: '4px 6px', fontSize: '0.7rem', color: isLight ? '#b45309' : '#fbbf24', fontWeight: '800', wordBreak: 'break-word' }}>
                              📝 Remarks: {item.followupRemarks || item.remarks}
                            </div>
                          )}
                        </div>

                        {/* Property Specs */}
                        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800', fontSize: '0.75rem' }}>{propCodeStr}</span>
                            <span style={{ fontSize: '0.66rem', color: '#a855f7', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid #a855f7', padding: '1px 5px', borderRadius: '3px', fontWeight: '800' }}>
                              🏢 {propTypeStr}
                            </span>
                          </div>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.84rem' }}>{propTitleStr}</strong>
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                            📍 {localityStr} • {devNameStr} ({bhkStr})
                          </span>
                        </div>

                        {/* Price Details Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div style={{ background: isLight ? '#f1f5f9' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '8px 10px' }}>
                            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontWeight: '700' }}>Asking Base</span>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.86rem' }}>{basePriceStr}</strong>
                          </div>
                          <div style={{ background: 'rgba(34, 197, 94, 0.12)', border: '1px solid #22c55e', borderRadius: '8px', padding: '8px 10px' }}>
                            <span style={{ fontSize: '0.7rem', color: '#4ade80', display: 'block', fontWeight: '800' }}>Total Estimated Cost</span>
                            <strong style={{ color: '#4ade80', fontSize: '0.92rem', fontWeight: '900' }}>{totalEstStr}</strong>
                          </div>
                        </div>

                        {/* Footer Metadata */}
                        <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', paddingTop: '6px' }}>
                          <span>📅 {createdAtStr}</span>
                          <span>👤 {createdByStr}</span>
                        </div>

                        {/* Actions Grid */}
                        {renderPerCostSheetActions(item, {
                          custName,
                          custNum,
                          custMobile,
                          matchId,
                          propTitle: propTitleStr,
                          propCode: propCodeStr,
                          layout: 'card_single'
                        })}
                      </div>
                    );
                  }

                  // CASE 2: Multi-Cost Sheet Group Card
                  const firstItem = group.items[0];
                  const itemCustId = firstItem.customerId || firstItem.customerSnapshot?.customerNumber || firstItem.customerSnapshot?.customerId;
                  const itemCustMob = firstItem.customerSnapshot?.mobile || firstItem.mobile;
                  const cleanMob = itemCustMob ? itemCustMob.replace(/\D/g, '') : '';

                  const matchedCust = (customers || []).find((c: any) => 
                    (c.customer_number && itemCustId && c.customer_number === itemCustId) ||
                    (c.id && itemCustId && c.id === itemCustId) ||
                    (cleanMob && cleanMob.length >= 7 && c.mobile && c.mobile.replace(/\D/g, '') === cleanMob)
                  );

                  const custName = firstItem.customerSnapshot?.customerName || firstItem.customerName || matchedCust?.full_name || matchedCust?.name || 'Prospect Customer';
                  const custMobile = firstItem.customerSnapshot?.mobile || firstItem.mobile || matchedCust?.mobile || 'N/A';
                  const custNum = firstItem.customerId || firstItem.customerSnapshot?.customerNumber || matchedCust?.customer_number || '';

                  const matchId = firstItem.matchId || firstItem.matchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');
                  const matchScore = resolveDisplayMatchScore(group.items, matchedCust);

                  const groupSheetIds = group.items.map((it: any) => it.costSheetId);
                  const isAllGroupSelected = groupSheetIds.length > 0 && groupSheetIds.every((id: string) => selectedCostSheetIds.includes(id));

                  const combinedBaseNum = group.items.reduce((acc: number, it: any) => {
                    const b = it.pricingSnapshot?.basePrice || it.base_price || 0;
                    return acc + Number(b || 0);
                  }, 0);

                  const combinedTotalEstNum = group.items.reduce((acc: number, it: any) => {
                    const t = it.pricingSnapshot?.totalEstimatedCost || it.final_estimated_price || 0;
                    return acc + Number(t || 0);
                  }, 0);

                  const createdAtStr = formatDisplayDateTime(firstItem.createdAt || firstItem.created_at || 'Just Now');
                  const createdByStr = (() => {
                    const cb = firstItem.createdBy || firstItem.created_by;
                    if (cb) return cb;
                    const as = firstItem.customerSnapshot?.assignedSalesperson;
                    if (as) return as;
                    return 'Avishek Das (Super Admin)';
                  })();

                  const usedProps = getCustomerUsedPropertyCodes(
                    custNum,
                    custName,
                    custMobile,
                    individualCostSheets
                  );

                  return (
                    <div
                      key={`group-${group.groupKey || gIdx}`}
                      style={{
                        background: isLight ? '#f8fafc' : '#0f172a',
                        border: isAllGroupSelected ? '2px solid #a855f7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                        borderRadius: '12px',
                        padding: isMobile ? '12px' : '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : '0 4px 12px rgba(0,0,0,0.2)',
                        boxSizing: 'border-box',
                        width: '100%',
                        minWidth: 0
                      }}
                    >
                      {/* Group Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input 
                            type="checkbox"
                            checked={isAllGroupSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedCostSheetIds(prev => Array.from(new Set([...prev, ...groupSheetIds])));
                              } else {
                                setSelectedCostSheetIds(prev => prev.filter(id => !groupSheetIds.includes(id)));
                              }
                            }}
                            style={{ cursor: 'pointer', transform: 'scale(1.15)' }}
                            title={`Select all ${group.items.length} Cost Sheets for ${custName}`}
                          />
                          <span style={{
                            background: 'rgba(168, 85, 247, 0.2)',
                            color: '#c084fc',
                            border: '1px solid #a855f7',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontWeight: '900'
                          }}>
                            📑 MULTI-COST SHEET ({group.items.length} STOPS)
                          </span>
                        </div>
                        <span style={{ fontFamily: 'monospace', color: '#fbbf24', fontWeight: '800', fontSize: '0.75rem' }}>
                          {matchId}
                        </span>
                      </div>

                      {/* Customer Info */}
                      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '8px', padding: '10px 12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
                          <div>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.90rem' }}>👤 {custName}</strong>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '2px' }}>
                              <span style={{ fontSize: '0.78rem', color: '#4ade80', fontFamily: 'monospace', fontWeight: '800' }}>{custMobile}</span>
                              {custNum && <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>[{custNum}]</span>}
                            </div>
                          </div>
                          <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '2px 7px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>
                            🔥 {matchScore}% Match
                          </span>
                        </div>
                        {usedProps.length > 0 && (
                          <div style={{ marginTop: '4px', background: 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', borderRadius: '4px', padding: '4px 6px', fontSize: '0.68rem' }}>
                            <span style={{ color: '#38bdf8', fontWeight: '800' }}>🏢 Customer Property Codes ({usedProps.length}):</span>
                            <div style={{ color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace', display: 'flex', gap: '3px', flexWrap: 'wrap', marginTop: '2px' }}>
                              {usedProps.map(p => (
                                <span key={p.propertyCode} style={{ background: '#0f172a', border: '1px solid #eab308', padding: '1px 4px', borderRadius: '3px' }}>
                                  {p.propertyCode}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {(() => {
                          const folRem = group.items.map((it: any) => it.followupRemarks || it.remarks || '').find(Boolean);
                          return folRem ? (
                            <div style={{ marginTop: '4px', background: 'rgba(251, 191, 36, 0.14)', border: '1px solid #fbbf24', borderRadius: '4px', padding: '4px 6px', fontSize: '0.7rem', color: isLight ? '#b45309' : '#fbbf24', fontWeight: '800', wordBreak: 'break-word' }}>
                              📝 Remarks: {folRem}
                            </div>
                          ) : null;
                        })()}
                      </div>

                      {/* Stops List */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#c084fc' }}>
                          🚘 MULTI-PROPERTY SCHEDULE ({group.items.length} STOPS):
                        </span>
                        {group.items.map((it: any, sIdx: number) => {
                          const stopNum = sIdx + 1;
                          const csId = it.costSheetId;
                          const itPropCode = it.propertyCode || it.propertySnapshot?.propertyCode;
                          const matchedP = (properties || []).find((p: any) => 
                            (p.property_code && itPropCode && p.property_code === itPropCode) ||
                            (p.id && itPropCode && p.id === itPropCode) ||
                            (p.property_code && it.propertyId && p.property_code === it.propertyId) ||
                            (p.id && it.propertyId && p.id === it.propertyId)
                          );
                          const pCode = itPropCode || matchedP?.property_code || '';
                          const rawTitle = it.propertySnapshot?.propertyTitle || it.propertySnapshot?.projectName || matchedP?.title || matchedP?.property_title || matchedP?.project_name;
                          const pTitle = rawTitle && !rawTitle.startsWith('1 Properties') 
                            ? rawTitle 
                            : (matchedP?.title || matchedP?.property_title || matchedP?.project_name || 'Property Site');
                          const loc = it.propertySnapshot?.locality || matchedP?.locality || 'Locality Hub';
                          const dev = it.propertySnapshot?.developerName || matchedP?.developer || matchedP?.developer_name || matchedP?.builder_name;
                          const bhk = it.propertySnapshot?.bhk || it.propertySnapshot?.configuration || matchedP?.configuration || matchedP?.bhk || '2BHK';
                          const pType = it.propertySnapshot?.property_type || it.propertySnapshot?.propertyType || it.propertyType || matchedP?.property_type || 'Flat / Apartment';
                          const bPriceNum = it.pricingSnapshot?.basePrice || it.base_price || 0;
                          const bPriceStr = it.formattedPriceBreakup?.basePriceStr || (bPriceNum ? `₹${Number(bPriceNum).toLocaleString('en-IN')}` : 'N/A');
                          const tEstNum = it.pricingSnapshot?.totalEstimatedCost || it.final_estimated_price || 0;
                          const tEstStr = it.formattedPriceBreakup?.totalEstimatedCostStr || (tEstNum ? `₹${Number(tEstNum).toLocaleString('en-IN')}` : 'N/A');
                          const st = it.status || 'GENERATED';

                          return (
                            <div key={sIdx} style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 6px', borderRadius: '3px', fontSize: '0.68rem', fontWeight: '900' }}>
                                    STOP 0{stopNum}
                                  </span>
                                  <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontSize: '0.78rem', fontWeight: '900' }}>
                                    {csId}
                                  </span>
                                  <span style={{ background: it.versionNumber > 1 ? '#fbbf24' : '#0284c7', color: '#0f172a', padding: '1px 5px', borderRadius: '3px', fontSize: '0.64rem', fontWeight: '900' }}>
                                    {it.version || 'V01'}
                                  </span>
                                </div>
                                <span style={{
                                  background: st === 'GENERATED' ? 'rgba(56, 189, 248, 0.2)' : st === 'SENT_TO_CUSTOMER' ? 'rgba(34, 197, 94, 0.2)' : st === 'REVISED' ? 'rgba(251, 191, 36, 0.2)' : 'rgba(168, 85, 247, 0.2)',
                                  color: st === 'GENERATED' ? '#38bdf8' : st === 'SENT_TO_CUSTOMER' ? '#4ade80' : st === 'REVISED' ? '#fbbf24' : '#a855f7',
                                  padding: '2px 7px',
                                  borderRadius: '12px',
                                  fontSize: '0.68rem',
                                  fontWeight: '900'
                                }}>
                                  {st}
                                </span>
                              </div>

                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.84rem' }}>🏢 {pTitle}</strong>
                              <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                <span style={{ color: '#38bdf8', fontFamily: 'monospace' }}>Code: {pCode}</span>
                                <span>•</span>
                                <span>📍 {loc} {dev ? `• ${dev}` : ''} ({bhk})</span>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: isLight ? '#f1f5f9' : '#0f172a', padding: '5px 8px', borderRadius: '6px', fontSize: '0.75rem' }}>
                                <span>Base: <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{bPriceStr}</strong></span>
                                <span style={{ color: '#4ade80', fontWeight: '900' }}>Total: {tEstStr}</span>
                              </div>

                              {/* Stop Actions (Full Per-Cost-Sheet Action Buttons) */}
                              <div style={{ marginTop: '2px' }}>
                                {renderPerCostSheetActions(it, {
                                  custName,
                                  custNum,
                                  custMobile,
                                  matchId,
                                  propTitle: pTitle,
                                  propCode: pCode,
                                  followupGroupItems: group.items,
                                  layout: 'card_stop'
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Combined Total */}
                      <div style={{ background: isLight ? '#f0fdf4' : 'rgba(34, 197, 94, 0.1)', border: '1.5px solid #22c55e', borderRadius: '8px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '0.74rem', color: '#38bdf8', fontWeight: '800' }}>COMBINED TOTAL ({group.items.length} STOPS):</span>
                        <strong style={{ color: '#4ade80', fontWeight: '900', fontSize: '1rem' }}>
                          ₹{Number(combinedTotalEstNum).toLocaleString('en-IN')}
                        </strong>
                      </div>

                      {/* Footer Metadata */}
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', paddingTop: '6px' }}>
                        <span>📅 {createdAtStr}</span>
                        <span>👤 {createdByStr}</span>
                      </div>

                      {/* Group Action Buttons */}
                      <div style={{ display: 'grid', gridTemplateColumns: isSmallMobile ? '1fr' : 'repeat(2, 1fr)', gap: '6px' }}>
                        <button 
                          onClick={() => {
                            if (setActiveTab) setActiveTab('visit_management');
                            if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
                            setShowScheduleVisitModal({ open: true, costSheet: group.items[0] });
                          }} 
                          style={{ gridColumn: isSmallMobile ? '1' : 'span 2', background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                        >
                          🚘 Visit Schedule ({group.items.length} Stops)
                        </button>
                        <button 
                          onClick={() => openSendToFollowupForCostSheets(group.items, custName, custNum, custMobile, matchId)} 
                          style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                        >
                          📌 Send to Followup ({group.items.length})
                        </button>
                        <button 
                          onClick={() => {
                            if (setShowShiftToMatchingModal) {
                              setShowShiftToMatchingModal({
                                open: true,
                                item: group.items[0],
                                groupItems: group.items,
                                customerName: custName,
                                customerNumber: custNum,
                                mobile: custMobile,
                                matchId: matchId,
                                propertyTitle: `${group.items.length} Properties`,
                                note: ''
                              });
                            } else {
                              if (setSelectedMatchingId) setSelectedMatchingId(matchId);
                              if (setActiveTab) setActiveTab('matching_management');
                            }
                          }} 
                          style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                        >
                          ⚡ Shift to Matching
                        </button>
                        {setShowNotInterestedModal && (
                          <button
                            onClick={() => {
                              setShowNotInterestedModal({
                                open: true,
                                source: 'cost_sheet',
                                customerName: custName,
                                customerNumber: custNum,
                                mobile: custMobile,
                                matchId: matchId,
                                propertyTitle: `${group.items.length} Properties`,
                                costSheetIds: group.items.map((gi: any) => gi.costSheetId || gi.id).filter(Boolean)
                              });
                            }}
                            style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', color: '#ffffff', border: '1px solid #f87171', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                            title={`Mark ${custName} as Not Interested & move to Lead Management`}
                          >
                            🚫 Not Interested
                          </button>
                        )}
                        {setShowUpdateRequirementModal && (
                          <button 
                            onClick={() => {
                              if (setUpdateReqForm) {
                                setUpdateReqForm({
                                  budget_min: '₹50 Lakhs',
                                  budget_max: '₹1.5 Crores',
                                  preferredArea: 'Kolkata',
                                  configuration: '2BHK / 3BHK',
                                  dislike_reason: 'Budget / Property Change',
                                  remarks: ''
                                });
                              }
                              setShowUpdateRequirementModal({ 
                                open: true, 
                                customer: { 
                                  custName, 
                                  custCode: custNum, 
                                  mobile: custMobile, 
                                  propertyCode: group.items[0].propertyCode || ''
                                } 
                              });
                            }} 
                            style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                          >
                            ✏️ Update Requirement
                          </button>
                        )}
                        {isSuperAdmin && (
                          <button 
                            onClick={() => handleDeleteGroup(group, custName)}
                            style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                          >
                            🗑️ Delete All ({group.items.length})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="table-responsive-wrapper" style={{ width: '100%', maxWidth: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', minWidth: 0 }}>
                <table style={{ width: '100%', minWidth: '980px', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                      <th style={{ padding: '12px', width: '42px', textAlign: 'center' }}>
                        <input 
                          type="checkbox"
                          checked={filteredCostSheets.length > 0 && selectedCostSheetIds.length === filteredCostSheets.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCostSheetIds(filteredCostSheets.map((c: any) => c.costSheetId));
                            } else {
                              setSelectedCostSheetIds([]);
                            }
                          }}
                          style={{ cursor: 'pointer', transform: 'scale(1.15)' }}
                          title="Select All Displayed Cost Sheets"
                        />
                      </th>
                      <th style={{ padding: '12px' }}>Cost Sheet ID & Version</th>
                      <th style={{ padding: '12px' }}>Customer Identity</th>
                      <th style={{ padding: '12px' }}>Match ID & Score</th>
                      <th style={{ padding: '12px' }}>Property Code & Title</th>
                      <th style={{ padding: '12px' }}>Base Price vs Total Est. Cost</th>
                      <th style={{ padding: '12px', textAlign: 'center' }}>Status</th>
                      <th style={{ padding: '12px' }}>Created Date & By</th>
                      <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedCostSheets.map((group: any, gIdx: number) => {
                      // CASE 1: Single Cost Sheet (Standard Single Row View)
                      if (group.items.length <= 1) {
                        const item = group.items[0];
                        const i = gIdx;
                        const itemPropCode = item.propertyCode || item.propertySnapshot?.propertyCode;
                        const itemCustId = item.customerId || item.customerSnapshot?.customerNumber || item.customerSnapshot?.customerId;
                        const itemCustMob = item.customerSnapshot?.mobile || item.mobile;
                        const cleanMob = itemCustMob ? itemCustMob.replace(/\D/g, '') : '';

                        const matchedProp = (properties || []).find((p: any) => 
                          (p.property_code && itemPropCode && p.property_code === itemPropCode) ||
                          (p.id && itemPropCode && p.id === itemPropCode) ||
                          (p.property_code && item.propertyId && p.property_code === item.propertyId) ||
                          (p.id && item.propertyId && p.id === item.propertyId)
                        );

                        const matchedCust = (customers || []).find((c: any) => 
                          (c.customer_number && itemCustId && c.customer_number === itemCustId) ||
                          (c.id && itemCustId && c.id === itemCustId) ||
                          (cleanMob && cleanMob.length >= 7 && c.mobile && c.mobile.replace(/\D/g, '') === cleanMob)
                        );

                        const custName = item.customerSnapshot?.customerName || item.customerName || matchedCust?.full_name || matchedCust?.name || 'Prospect Customer';
                        const custMobile = item.customerSnapshot?.mobile || item.mobile || matchedCust?.mobile || 'N/A';
                        const custNum = item.customerId || item.customerSnapshot?.customerNumber || matchedCust?.customer_number || '';

                        const matchId = item.matchId || item.matchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');
                        const matchScore = resolveDisplayMatchScore([item], matchedCust);

                        const propCodeStr = itemPropCode || matchedProp?.property_code || '';
                        const rawPropTitle = item.propertySnapshot?.propertyTitle || item.propertySnapshot?.projectName || matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name;
                        const propTitleStr = rawPropTitle && !rawPropTitle.startsWith('1 Properties') 
                          ? rawPropTitle 
                          : (matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name || 'Property Site');

                        const devNameStr = item.propertySnapshot?.developerName || matchedProp?.developer || matchedProp?.developer_name || matchedProp?.developer_name || matchedProp?.builder_name || '';
                        const localityStr = item.propertySnapshot?.locality || matchedProp?.locality || 'Barasat / Banamalipur';
                        const bhkStr = item.propertySnapshot?.bhk || item.propertySnapshot?.configuration || matchedProp?.configuration || matchedProp?.bhk || '3BHK';
                        const propTypeStr = item.propertySnapshot?.property_type || item.propertySnapshot?.propertyType || item.propertyType || matchedProp?.property_type || 'Flat / Apartment';

                        const basePriceNum = item.pricingSnapshot?.basePrice || item.base_price || matchedProp?.base_price || 0;
                        const basePriceStr = item.formattedPriceBreakup?.basePriceStr || (basePriceNum ? `₹${Number(basePriceNum).toLocaleString('en-IN')}` : '₹51,14,880');
                        const totalEstNum = item.pricingSnapshot?.totalEstimatedCost || item.final_estimated_price || matchedProp?.final_estimated_price || 5677517;
                        const totalEstStr = item.formattedPriceBreakup?.totalEstimatedCostStr || (totalEstNum ? `₹${Number(totalEstNum).toLocaleString('en-IN')}` : '₹56,77,517');

                        const statusStr = item.status || 'GENERATED';
                        const createdAtStr = formatDisplayDateTime(item.createdAt || item.created_at || 'Just Now');
                        const createdByStr = (() => {
                          const cb = item.createdBy || item.created_by;
                          if (cb) return cb;
                          const as = item.customerSnapshot?.assignedSalesperson;
                          if (as) return as;
                          return 'Avishek Das (Super Admin)';
                        })();

                        return (
                          <tr key={item.costSheetId || i} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', background: selectedCostSheetIds.includes(item.costSheetId) ? (isLight ? 'rgba(56, 189, 248, 0.08)' : 'rgba(56, 189, 248, 0.12)') : undefined }}>
                            <td style={{ padding: '12px', textAlign: 'center', width: '42px' }}>
                              <input 
                                type="checkbox"
                                checked={selectedCostSheetIds.includes(item.costSheetId)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedCostSheetIds(prev => [...prev, item.costSheetId]);
                                  } else {
                                    setSelectedCostSheetIds(prev => prev.filter(id => id !== item.costSheetId));
                                  }
                                }}
                                style={{ cursor: 'pointer', transform: 'scale(1.15)' }}
                                title={`Select Cost Sheet ${item.costSheetId}`}
                              />
                            </td>
                            <td style={{ padding: '12px' }}>
                              <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.88rem' }}>{item.costSheetId}</span>
                              <br />
                              <span style={{ background: item.versionNumber > 1 ? '#fbbf24' : '#0284c7', color: '#0f172a', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '900', marginTop: '2px', display: 'inline-block' }}>
                                {item.version || 'V01'}
                              </span>
                            </td>
                            <td style={{ padding: '12px' }}>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>{custName}</strong>
                              <br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{custMobile}</span>
                              <br /><span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{custNum}</span>
                              {(() => {
                                const usedProps = getCustomerUsedPropertyCodes(
                                  custNum,
                                  custName,
                                  custMobile,
                                  individualCostSheets
                                );
                                if (usedProps.length === 0) return null;
                                return (
                                  <div style={{ marginTop: '4px', background: 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', borderRadius: '4px', padding: '2px 6px', fontSize: '0.68rem' }}>
                                    <span style={{ color: '#38bdf8', fontWeight: '800' }}>🏢 Customer Property Codes ({usedProps.length}):</span>
                                    <div style={{ color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace', display: 'flex', gap: '3px', flexWrap: 'wrap', marginTop: '2px' }}>
                                      {usedProps.map(p => (
                                        <span key={p.propertyCode} style={{ background: '#0f172a', border: '1px solid #eab308', padding: '1px 4px', borderRadius: '3px' }}>
                                          {p.propertyCode}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })()}
                              {(item.followupRemarks || item.remarks) && (
                                <div style={{ marginTop: '4px', background: 'rgba(251, 191, 36, 0.14)', border: '1px solid #fbbf24', borderRadius: '4px', padding: '4px 6px', fontSize: '0.7rem', color: isLight ? '#b45309' : '#fbbf24', fontWeight: '800', maxWidth: '220px', wordBreak: 'break-word' }}>
                                  📝 Remarks: {item.followupRemarks || item.remarks}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: '12px' }}>
                              <span style={{ fontFamily: 'monospace', color: '#fbbf24', fontWeight: '800' }}>{matchId}</span>
                              <br />
                              <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>
                                🔥 {matchScore}% Match
                              </span>
                            </td>
                            <td style={{ padding: '12px' }}>
                              <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800', fontSize: '0.75rem' }}>{propCodeStr}</span>
                              <br /><strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.82rem' }}>{propTitleStr}</strong>
                              <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>{localityStr} • {devNameStr} ({bhkStr})</span>
                              <br />
                              <span style={{ fontSize: '0.68rem', color: '#a855f7', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid #a855f7', padding: '1px 6px', borderRadius: '4px', fontWeight: '800', marginTop: '3px', display: 'inline-block' }}>
                                🏢 {propTypeStr}
                              </span>
                            </td>
                            <td style={{ padding: '12px' }}>
                              <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>Asking Base: </span>
                              <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{basePriceStr}</strong>
                              <br />
                              <span style={{ fontSize: '0.75rem', color: '#4ade80', fontWeight: '900' }}>Total Est: </span>
                              <strong style={{ color: '#4ade80', fontWeight: '900', fontSize: '0.92rem' }}>{totalEstStr}</strong>
                            </td>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              <span style={{ background: statusStr === 'GENERATED' ? 'rgba(56, 189, 248, 0.2)' : statusStr === 'SENT_TO_CUSTOMER' ? 'rgba(34, 197, 94, 0.2)' : statusStr === 'REVISED' ? 'rgba(251, 191, 36, 0.2)' : 'rgba(168, 85, 247, 0.2)', color: statusStr === 'GENERATED' ? '#38bdf8' : statusStr === 'SENT_TO_CUSTOMER' ? '#4ade80' : statusStr === 'REVISED' ? '#fbbf24' : '#a855f7', padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '900' }}>
                                {statusStr}
                              </span>
                            </td>
                            <td style={{ padding: '12px' }}>
                              <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.78rem' }}>{createdAtStr}</span>
                              <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>By: {createdByStr}</span>
                            </td>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              {renderPerCostSheetActions(item, {
                                custName,
                                custNum,
                                custMobile,
                                matchId,
                                propTitle: propTitleStr,
                                propCode: propCodeStr,
                                layout: 'table_single'
                              })}
                            </td>
                          </tr>
                        );
                      }

                      // CASE 2: MULTI-PROPERTY / MULTI-COST SHEET (when cost sheets > 1) -> EXACT VISIT SCHEDULER STYLE!
                      const firstItem = group.items[0];
                      const itemCustId = firstItem.customerId || firstItem.customerSnapshot?.customerNumber || firstItem.customerSnapshot?.customerId;
                      const itemCustMob = firstItem.customerSnapshot?.mobile || firstItem.mobile;
                      const cleanMob = itemCustMob ? itemCustMob.replace(/\D/g, '') : '';

                      const matchedCust = (customers || []).find((c: any) => 
                        (c.customer_number && itemCustId && c.customer_number === itemCustId) ||
                        (c.id && itemCustId && c.id === itemCustId) ||
                        (cleanMob && cleanMob.length >= 7 && c.mobile && c.mobile.replace(/\D/g, '') === cleanMob)
                      );

                      const custName = firstItem.customerSnapshot?.customerName || firstItem.customerName || matchedCust?.full_name || matchedCust?.name || 'Prospect Customer';
                      const custMobile = firstItem.customerSnapshot?.mobile || firstItem.mobile || matchedCust?.mobile || 'N/A';
                      const custNum = firstItem.customerId || firstItem.customerSnapshot?.customerNumber || matchedCust?.customer_number || '';

                      const matchId = firstItem.matchId || firstItem.matchingId || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : 'SRM-MAT-2026-988588');
                      const matchScore = resolveDisplayMatchScore(group.items, matchedCust);

                      const groupSheetIds = group.items.map((it: any) => it.costSheetId);
                      const isAllGroupSelected = groupSheetIds.length > 0 && groupSheetIds.every((id: string) => selectedCostSheetIds.includes(id));
                      const isAnyGroupSelected = groupSheetIds.some((id: string) => selectedCostSheetIds.includes(id));

                      const combinedBaseNum = group.items.reduce((acc: number, it: any) => {
                        const b = it.pricingSnapshot?.basePrice || it.base_price || 0;
                        return acc + Number(b || 0);
                      }, 0);

                      const combinedTotalEstNum = group.items.reduce((acc: number, it: any) => {
                        const t = it.pricingSnapshot?.totalEstimatedCost || it.final_estimated_price || 0;
                        return acc + Number(t || 0);
                      }, 0);

                      const createdAtStr = formatDisplayDateTime(firstItem.createdAt || firstItem.created_at || 'Just Now');
                      const createdByStr = (() => {
                        const cb = firstItem.createdBy || firstItem.created_by;
                        if (cb) return cb;
                        const as = firstItem.customerSnapshot?.assignedSalesperson;
                        if (as) return as;
                        return 'Avishek Das (Super Admin)';
                      })();

                      const usedProps = getCustomerUsedPropertyCodes(
                        custNum,
                        custName,
                        custMobile,
                        individualCostSheets
                      );

                      return (
                        <tr key={`group-${group.groupKey || gIdx}`} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', background: isAnyGroupSelected ? (isLight ? 'rgba(56, 189, 248, 0.08)' : 'rgba(56, 189, 248, 0.12)') : undefined }}>
                          {/* 1. Checkbox */}
                          <td style={{ padding: '12px', textAlign: 'center', width: '42px', verticalAlign: 'top' }}>
                            <input 
                              type="checkbox"
                              checked={isAllGroupSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedCostSheetIds(prev => Array.from(new Set([...prev, ...groupSheetIds])));
                                } else {
                                  setSelectedCostSheetIds(prev => prev.filter(id => !groupSheetIds.includes(id)));
                                }
                              }}
                              style={{ cursor: 'pointer', transform: 'scale(1.15)' }}
                              title={`Select all ${group.items.length} Cost Sheets for ${custName}`}
                            />
                          </td>

                          {/* 2. Cost Sheet ID & Version */}
                          <td style={{ padding: '12px', verticalAlign: 'top' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span style={{
                                background: 'rgba(168, 85, 247, 0.2)',
                                color: '#c084fc',
                                border: '1px solid #a855f7',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '0.68rem',
                                fontWeight: '900',
                                width: 'fit-content'
                              }}>
                                📑 MULTI-COST SHEET ({group.items.length})
                              </span>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                                {group.items.map((it: any, sIdx: number) => (
                                  <div key={sIdx} style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                    <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 5px', borderRadius: '3px', fontSize: '0.65rem', fontWeight: '900' }}>
                                      0{sIdx + 1}
                                    </span>
                                    <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.78rem' }}>
                                      {it.costSheetId}
                                    </span>
                                    <span style={{ background: it.versionNumber > 1 ? '#fbbf24' : '#0284c7', color: '#0f172a', padding: '1px 5px', borderRadius: '3px', fontSize: '0.65rem', fontWeight: '900' }}>
                                      {it.version || 'V01'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>

                          {/* 3. Customer Identity */}
                          <td style={{ padding: '12px', verticalAlign: 'top' }}>
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>{custName}</strong>
                            <br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{custMobile}</span>
                            <br /><span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{custNum}</span>
                            {usedProps.length > 0 && (
                              <div style={{ marginTop: '4px', background: 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', borderRadius: '4px', padding: '2px 6px', fontSize: '0.68rem' }}>
                                <span style={{ color: '#38bdf8', fontWeight: '800' }}>🏢 Customer Property Codes ({usedProps.length}):</span>
                                <div style={{ color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace', display: 'flex', gap: '3px', flexWrap: 'wrap', marginTop: '2px' }}>
                                  {usedProps.map(p => (
                                    <span key={p.propertyCode} style={{ background: '#0f172a', border: '1px solid #eab308', padding: '1px 4px', borderRadius: '3px' }}>
                                      {p.propertyCode}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {(() => {
                              const folRem = group.items.map((it: any) => it.followupRemarks || it.remarks || '').find(Boolean);
                              return folRem ? (
                                <div style={{ marginTop: '4px', background: 'rgba(251, 191, 36, 0.14)', border: '1px solid #fbbf24', borderRadius: '4px', padding: '4px 6px', fontSize: '0.7rem', color: isLight ? '#b45309' : '#fbbf24', fontWeight: '800', maxWidth: '220px', wordBreak: 'break-word' }}>
                                  📝 Remarks: {folRem}
                                </div>
                              ) : null;
                            })()}
                          </td>

                          {/* 4. Match ID & Score */}
                          <td style={{ padding: '12px', verticalAlign: 'top' }}>
                            <span style={{ fontFamily: 'monospace', color: '#fbbf24', fontWeight: '800' }}>{matchId}</span>
                            <br />
                            <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>
                              🔥 {matchScore}% Match
                            </span>
                          </td>

                          {/* 5. Property Code & Title (Exact Visit Scheduler Style with MULTI-PROPERTY SCHEDULE) */}
                          <td style={{ padding: '10px', minWidth: '300px', verticalAlign: 'top' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid #a855f7', padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900', width: 'fit-content' }}>
                                🚘 MULTI-PROPERTY SCHEDULE ({group.items.length} STOPS)
                              </span>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {group.items.map((it: any, sIdx: number) => {
                                  const stopNum = sIdx + 1;
                                  const csId = it.costSheetId;
                                  const itPropCode = it.propertyCode || it.propertySnapshot?.propertyCode;
                                  const matchedP = (properties || []).find((p: any) => 
                                    (p.property_code && itPropCode && p.property_code === itPropCode) ||
                                    (p.id && itPropCode && p.id === itPropCode) ||
                                    (p.property_code && it.propertyId && p.property_code === it.propertyId) ||
                                    (p.id && it.propertyId && p.id === it.propertyId)
                                  );
                                  const pCode = itPropCode || matchedP?.property_code || '';
                                  const rawTitle = it.propertySnapshot?.propertyTitle || it.propertySnapshot?.projectName || matchedP?.title || matchedP?.property_title || matchedP?.project_name;
                                  const pTitle = rawTitle && !rawTitle.startsWith('1 Properties') 
                                    ? rawTitle 
                                    : (matchedP?.title || matchedP?.property_title || matchedP?.project_name || 'Property Site');
                                  const loc = it.propertySnapshot?.locality || matchedP?.locality || 'Locality Hub';
                                  const dev = it.propertySnapshot?.developerName || matchedP?.developer || matchedP?.developer_name || matchedP?.builder_name;
                                  const bhk = it.propertySnapshot?.bhk || it.propertySnapshot?.configuration || matchedP?.configuration || matchedP?.bhk || '2BHK';
                                  const pType = it.propertySnapshot?.property_type || it.propertySnapshot?.propertyType || it.propertyType || matchedP?.property_type || 'Flat / Apartment';

                                  return (
                                    <div key={sIdx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                        <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 6px', borderRadius: '3px', fontSize: '0.68rem', fontWeight: '900' }}>
                                          STOP 0{stopNum}
                                        </span>
                                        {csId && (
                                          <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontSize: '0.72rem', fontWeight: '900' }}>
                                            {csId}
                                          </span>
                                        )}
                                      </div>
                                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.84rem' }}>
                                        🏢 {pTitle}
                                      </strong>
                                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                                        <span style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', color: '#38bdf8', fontSize: '0.7rem', fontWeight: '800', padding: '1px 5px', borderRadius: '3px', fontFamily: 'monospace' }}>
                                          Code: {pCode}
                                        </span>
                                        <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                          📍 {loc} {dev ? `• ${dev}` : ''} {bhk ? `(${bhk})` : ''}
                                        </span>
                                        <span style={{ fontSize: '0.66rem', color: '#a855f7', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid #a855f7', padding: '1px 5px', borderRadius: '3px', fontWeight: '800' }}>
                                          {pType}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </td>

                          {/* 6. Base Price vs Total Est. Cost */}
                          <td style={{ padding: '12px', verticalAlign: 'top' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              {group.items.map((it: any, sIdx: number) => {
                                const bPriceNum = it.pricingSnapshot?.basePrice || it.base_price || 0;
                                const bPriceStr = it.formattedPriceBreakup?.basePriceStr || (bPriceNum ? `₹${Number(bPriceNum).toLocaleString('en-IN')}` : 'N/A');
                                const tEstNum = it.pricingSnapshot?.totalEstimatedCost || it.final_estimated_price || 0;
                                const tEstStr = it.formattedPriceBreakup?.totalEstimatedCostStr || (tEstNum ? `₹${Number(tEstNum).toLocaleString('en-IN')}` : 'N/A');

                                return (
                                  <div key={sIdx} style={{ background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b', borderRadius: '6px', padding: '4px 8px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                                      <span style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: '900' }}>STOP 0{sIdx + 1}:</span>
                                      <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>Base: <strong style={{ color: isLight ? '#0f172a' : '#ffffff' }}>{bPriceStr}</strong></span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                                      <span style={{ fontSize: '0.68rem', color: '#4ade80', fontWeight: '800' }}>Total Est:</span>
                                      <strong style={{ color: '#4ade80', fontWeight: '900', fontSize: '0.82rem' }}>{tEstStr}</strong>
                                    </div>
                                  </div>
                                );
                              })}
                              <div style={{ borderTop: isLight ? '1.5px solid #cbd5e1' : '1.5px solid #0284c7', paddingTop: '4px', marginTop: '2px' }}>
                                <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: '800' }}>COMBINED TOTAL:</span>
                                <br />
                                <strong style={{ color: '#4ade80', fontWeight: '900', fontSize: '0.94rem' }}>
                                  ₹{Number(combinedTotalEstNum).toLocaleString('en-IN')}
                                </strong>
                              </div>
                            </div>
                          </td>

                          {/* 7. Status */}
                          <td style={{ padding: '12px', textAlign: 'center', verticalAlign: 'top' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                              {group.items.map((it: any, sIdx: number) => {
                                const st = it.status || 'GENERATED';
                                return (
                                  <div key={sIdx} style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 4px', borderRadius: '3px', fontSize: '0.62rem', fontWeight: '900' }}>
                                      0{sIdx + 1}
                                    </span>
                                    <span style={{
                                      background: st === 'GENERATED' ? 'rgba(56, 189, 248, 0.2)' : st === 'SENT_TO_CUSTOMER' ? 'rgba(34, 197, 94, 0.2)' : st === 'REVISED' ? 'rgba(251, 191, 36, 0.2)' : 'rgba(168, 85, 247, 0.2)',
                                      color: st === 'GENERATED' ? '#38bdf8' : st === 'SENT_TO_CUSTOMER' ? '#4ade80' : st === 'REVISED' ? '#fbbf24' : '#a855f7',
                                      padding: '2px 7px',
                                      borderRadius: '12px',
                                      fontSize: '0.68rem',
                                      fontWeight: '900'
                                    }}>
                                      {st}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </td>

                          {/* 8. Created Date & By */}
                          <td style={{ padding: '12px', verticalAlign: 'top' }}>
                            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.78rem' }}>{createdAtStr}</span>
                            <br /><span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>By: {createdByStr}</span>
                          </td>

                          {/* 9. Actions (Exact Visit Scheduler Style with Multi-Stop Support) */}
                          <td style={{ padding: '12px', textAlign: 'center', verticalAlign: 'top' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
                              <button 
                                onClick={() => {
                                  if (setActiveTab) setActiveTab('visit_management');
                                  if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
                                  setShowScheduleVisitModal({ open: true, costSheet: group.items[0] });
                                }} 
                                style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '5px', cursor: 'pointer', fontWeight: '900', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '3px', width: '100%', justifyContent: 'center', boxShadow: '0 2px 6px rgba(168, 85, 247, 0.3)' }}
                                title="Schedule Multi-Property Site Visit for this customer & properties"
                              >
                                🚘 Visit Schedule ({group.items.length} Stops)
                              </button>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', borderTop: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', borderBottom: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', padding: '6px 0' }}>
                                {group.items.map((it: any, sIdx: number) => {
                                  const itPropCode = it.propertyCode || it.propertySnapshot?.propertyCode || '';
                                  const itPropTitle = it.propertySnapshot?.propertyTitle || it.propertySnapshot?.projectName || it.propertyTitle || 'Property Site';
                                  return (
                                    <div key={it.costSheetId || sIdx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b', borderRadius: '6px', padding: '6px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', flexWrap: 'wrap' }}>
                                        <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 5px', borderRadius: '3px', fontSize: '0.64rem', fontWeight: '900' }}>
                                          STOP 0{sIdx + 1}
                                        </span>
                                        <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.70rem' }}>
                                          {it.costSheetId}
                                        </span>
                                      </div>
                                      {renderPerCostSheetActions(it, {
                                        custName,
                                        custNum,
                                        custMobile,
                                        matchId,
                                        propTitle: itPropTitle,
                                        propCode: itPropCode,
                                        followupGroupItems: group.items,
                                        layout: 'table_stop'
                                      })}
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="srm-actions-2col-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '5px', width: '100%', alignItems: 'stretch' }}>
                                <button 
                                  onClick={() => openSendToFollowupForCostSheets(group.items, custName, custNum, custMobile, matchId)} 
                                  style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                  title="Send all cost sheets for this customer to Need to Followup"
                                >
                                  📌 Send to Followup ({group.items.length})
                                </button>
                                <button 
                                  onClick={() => {
                                    if (setShowShiftToMatchingModal) {
                                      setShowShiftToMatchingModal({
                                        open: true,
                                        item: group.items[0],
                                        groupItems: group.items,
                                        customerName: custName,
                                        customerNumber: custNum,
                                        mobile: custMobile,
                                        matchId: matchId,
                                        propertyTitle: `${group.items.length} Properties`,
                                        note: ''
                                      });
                                    } else {
                                      if (setSelectedMatchingId) setSelectedMatchingId(matchId);
                                      if (setActiveTab) setActiveTab('matching_management');
                                    }
                                  }} 
                                  style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                  title="Shift to Matching Management"
                                >
                                  ⚡ Shift to Matching
                                </button>
                                {setShowNotInterestedModal && (
                                  <button
                                    onClick={() => {
                                      setShowNotInterestedModal({
                                        open: true,
                                        source: 'cost_sheet',
                                        customerName: custName,
                                        customerNumber: custNum,
                                        mobile: custMobile,
                                        matchId: matchId,
                                        propertyTitle: `${group.items.length} Properties`,
                                        costSheetIds: group.items.map((gi: any) => gi.costSheetId || gi.id).filter(Boolean)
                                      });
                                    }}
                                    style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', color: '#ffffff', border: '1px solid #f87171', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                    title={`Mark ${custName} as Not Interested & move to Lead Management`}
                                  >
                                    🚫 Not Interested
                                  </button>
                                )}
                                {setShowUpdateRequirementModal && (
                                  <button 
                                    onClick={() => {
                                      if (setUpdateReqForm) {
                                        setUpdateReqForm({
                                          budget_min: '₹50 Lakhs',
                                          budget_max: '₹1.5 Crores',
                                          preferredArea: 'Kolkata',
                                          configuration: '2BHK / 3BHK',
                                          dislike_reason: 'Budget / Property Change',
                                          remarks: ''
                                        });
                                      }
                                      setShowUpdateRequirementModal({ 
                                        open: true, 
                                        customer: { 
                                          custName, 
                                          custCode: custNum, 
                                          mobile: custMobile, 
                                          propertyCode: group.items[0].propertyCode || ''
                                        } 
                                      });
                                    }} 
                                    style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                                    title="Update buyer preferences & requirements"
                                  >
                                    ✏️ Update Requirement
                                  </button>
                                )}
                                {isSuperAdmin && (
                                  <button 
                                    onClick={() => handleDeleteGroup(group, custName)} 
                                    style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' }}
                                    title="Move all cost sheets for this customer to Recycle Bin"
                                  >
                                    🗑️ Delete All ({group.items.length})
                                  </button>
                                )}
                              </div>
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
      </div>
      )}

      {/* SUB-TAB 2: NEED TO FOLLOWUP */}
      {localCostSheetSubTab === 'need_to_followup' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0 }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: isMobile ? '12px' : '16px', padding: isMobile ? '12px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0 }}>
            <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: isMobile ? '0.98rem' : '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                  📌 Cost Sheet Follow-up Management ({filteredCostSheetFollowups.length}{searchQuery ? ` of ${localCostSheetFollowups.length}` : ''} Records)
                </h3>
                <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>
                  Track pending callbacks, quotation negotiation notes, and customer response schedules for active cost sheets.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: isMobile ? '100%' : 'auto', justifyContent: isMobile ? 'space-between' : 'flex-end' }}>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      if (setSearchQuery) setSearchQuery('');
                    }}
                    style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: '1px solid #ef4444', padding: '4px 10px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <X size={12} /> Clear Filter: "{searchQuery}"
                  </button>
                )}
                <span style={{ fontSize: '0.72rem', color: '#fbbf24', background: 'rgba(251, 191, 36, 0.15)', padding: '4px 10px', borderRadius: '20px', fontWeight: '800' }}>
                  ● LIVE FOLLOWUP ACTIVE
                </span>
                <div style={{ display: 'flex', background: isLight ? '#f1f5f9' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '6px', padding: '2px' }}>
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    style={{
                      background: effectiveView === 'cards' ? '#0284c7' : 'transparent',
                      color: effectiveView === 'cards' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                      border: 'none',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '0.72rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <LayoutGrid size={12} /> Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    style={{
                      background: effectiveView === 'table' ? '#0284c7' : 'transparent',
                      color: effectiveView === 'table' ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                      border: 'none',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '0.72rem',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <List size={12} /> Table
                  </button>
                </div>
              </div>
            </div>

            {filteredCostSheetFollowups.length === 0 ? (
              <div style={{ padding: isMobile ? '24px 14px' : '36px 20px', textAlign: 'center', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: '1px dashed #38bdf8' }}>
                <Clock size={32} color="#38bdf8" style={{ margin: '0 auto 10px auto' }} />
                <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '1.05rem' }}>
                  {searchQuery ? '📭 NO MATCHING COST SHEET FOLLOW-UP FOUND' : '📭 NO PENDING COST SHEET FOLLOW-UPS'}
                </h4>
                <p style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.82rem', marginTop: '4px' }}>
                  {searchQuery
                    ? `No follow-up matches "${searchQuery}". Clear the filter to view all ${localCostSheetFollowups.length} records.`
                    : 'Click "📌 Send to Followup" on any Cost Sheet record in the Active Cost Sheets tab to add follow-up tasks here.'}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => { if (setSearchQuery) setSearchQuery(''); }}
                    style={{ marginTop: '10px', background: '#0284c7', color: '#ffffff', border: 'none', padding: '7px 14px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer' }}
                  >
                    Show All Follow-ups ({localCostSheetFollowups.length})
                  </button>
                )}
              </div>
            ) : effectiveView === 'cards' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', boxSizing: 'border-box' }}>
                {filteredCostSheetFollowups.map((fol: any) => {
                  const csEntries = getFollowupCostSheetEntries(fol);
                  const totalSumNum = csEntries.reduce((s: number, d: any) => s + (Number(d.totalEstimatedCostNum) || 0), 0);
                  const combinedLabel = fol.combinedTotalStr || (totalSumNum > 0 ? `₹${Number(totalSumNum).toLocaleString('en-IN')}` : '');

                  return (
                  <div
                    key={fol.id}
                    style={{
                      background: isLight ? '#f8fafc' : '#0f172a',
                      border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                      borderRadius: '12px',
                      padding: isMobile ? '12px' : '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      boxSizing: 'border-box',
                      width: '100%',
                      minWidth: 0
                    }}
                  >
                    {/* Header: ID, Priority, Status */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.80rem' }}>
                          {fol.id}
                        </span>
                        {csEntries.length > 1 && (
                          <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid #a855f7', padding: '1px 6px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '900' }}>
                            📑 {csEntries.length} COST SHEETS
                          </span>
                        )}
                        <span style={{ background: fol.priority === 'HIGH' ? 'rgba(239, 68, 68, 0.2)' : fol.priority === 'MEDIUM' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(34, 197, 94, 0.2)', color: fol.priority === 'HIGH' ? '#ef4444' : fol.priority === 'MEDIUM' ? '#f59e0b' : '#22c55e', padding: '2px 7px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: '900' }}>
                          {fol.priority || 'HIGH'}
                        </span>
                      </div>
                      <span style={{ background: fol.status === 'COMPLETED' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(245, 158, 11, 0.2)', color: fol.status === 'COMPLETED' ? '#4ade80' : '#fbbf24', padding: '2px 8px', borderRadius: '12px', fontSize: '0.70rem', fontWeight: '900' }}>
                        {fol.status === 'COMPLETED' ? '✅ COMPLETED' : '⏳ PENDING'}
                      </span>
                    </div>

                    {/* Schedule block */}
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '6px', padding: '6px 10px', fontSize: '0.78rem' }}>
                      <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={13} color="#fbbf24" /> {formatDateDDMMYYYY(fol.followupDate, fol.followupDate || '')}
                      </span>
                      <span>•</span>
                      <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} color="#a855f7" /> {fol.followupTime}
                      </span>
                    </div>

                    {/* Customer & All Linked Cost Sheets */}
                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
                        <div>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>👤 {fol.customerName}</strong>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '2px' }}>
                            <span style={{ fontSize: '0.78rem', color: '#4ade80', fontFamily: 'monospace', fontWeight: '800' }}>{fol.customerMobile}</span>
                            {fol.customerNumber && <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>[{fol.customerNumber}]</span>}
                            {fol.matchId && <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontFamily: 'monospace' }}>{fol.matchId}</span>}
                          </div>
                        </div>
                        {combinedLabel && csEntries.length > 1 && (
                          <span style={{ fontSize: '0.76rem', color: '#4ade80', fontWeight: '900' }}>
                            Combined: {combinedLabel}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {csEntries.map((entry: any, eIdx: number) => {
                          const liveCs = (individualCostSheets || []).find((c: any) => c.costSheetId === entry.costSheetId || c.id === entry.costSheetId);
                          return (
                            <div key={entry.costSheetId || eIdx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '6px', padding: '6px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                                  {csEntries.length > 1 && (
                                    <span style={{ background: '#eab308', color: '#0f172a', padding: '1px 5px', borderRadius: '3px', fontSize: '0.64rem', fontWeight: '900' }}>
                                      0{eIdx + 1}
                                    </span>
                                  )}
                                  <span style={{ fontSize: '0.74rem', color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace' }}>
                                    {entry.costSheetId}
                                  </span>
                                  {entry.version && (
                                    <span style={{ background: '#0284c7', color: '#ffffff', padding: '0 4px', borderRadius: '3px', fontSize: '0.62rem', fontWeight: '900' }}>
                                      {entry.version}
                                    </span>
                                  )}
                                  {entry.propertyCode && (
                                    <span style={{ fontSize: '0.68rem', color: '#38bdf8', fontFamily: 'monospace' }}>
                                      [{entry.propertyCode}]
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700' }}>
                                  🏢 {entry.propertyTitle}{entry.locality ? ` • ${entry.locality}` : ''}{entry.bhk ? ` (${entry.bhk})` : ''}
                                </div>
                                {(entry.basePriceStr || entry.totalEstimatedCostStr) && (
                                  <div style={{ fontSize: '0.70rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                    {entry.basePriceStr ? `Base: ${entry.basePriceStr}` : ''}{entry.basePriceStr && entry.totalEstimatedCostStr ? ' • ' : ''}{entry.totalEstimatedCostStr ? <strong style={{ color: '#4ade80' }}>Total: {entry.totalEstimatedCostStr}</strong> : ''}
                                  </div>
                                )}
                              </div>
                              {liveCs && (
                                <div style={{ display: 'flex', gap: '4px' }}>
                                  <button
                                    type="button"
                                    onClick={() => setShowViewIndividualCostSheetModal({ open: true, costSheet: liveCs })}
                                    style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '3px 6px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.68rem', display: 'flex', alignItems: 'center', gap: '2px' }}
                                  >
                                    <Eye size={10} /> View
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => downloadCostSheetPDF(liveCs)}
                                    style={{ background: '#334155', color: '#38bdf8', border: '1px solid #38bdf8', padding: '3px 6px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.68rem' }}
                                  >
                                    📥 PDF
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Remarks */}
                    {fol.remarks && (
                      <div style={{ background: isLight ? '#f1f5f9' : '#1e293b', borderLeft: '3px solid #38bdf8', borderRadius: '4px', padding: '6px 10px', fontSize: '0.78rem', color: isLight ? '#334155' : '#cbd5e1', lineHeight: '1.35' }}>
                        "{fol.remarks}"
                      </div>
                    )}

                    {/* Action buttons grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: isSmallMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '6px', marginTop: '2px' }}>
                      <button
                        onClick={() => {
                          const cleanMob = (fol.customerMobile || '').replace(/\D/g, '');
                          if (!cleanMob) {
                            alert(`⚠️ Mobile number missing for ${fol.customerName || 'Customer'}`);
                            return;
                          }
                          const phone = cleanMob.length === 10 ? '91' + cleanMob : cleanMob;
                          const csSummary = csEntries.map((d: any, i: number) => `${i + 1}. ${d.costSheetId} - ${d.propertyTitle}${d.totalEstimatedCostStr ? ` (${d.totalEstimatedCostStr})` : ''}`).join('\n');
                          const msg = `Hello ${fol.customerName || 'Customer'},\n\nGreetings from Swaramayi Real Estate! 🏡\n\nFollowing up regarding your Cost Sheet(s):\n${csSummary}\n\nScheduled Followup Time: ${formatDateDDMMYYYY(fol.followupDate, fol.followupDate || '')} at ${fol.followupTime}.\nNotes: ${fol.remarks}\n\nPlease let us know if you need any adjustments or wish to proceed!`;
                          window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`, '_blank');
                        }}
                        style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                      >
                        📲 WhatsApp
                      </button>
                      <button
                        onClick={() => {
                          setShowEditFollowupModal(fol);
                          setEditFollowupForm({
                            followupDate: fol.followupDate || new Date().toISOString().split('T')[0],
                            followupTime: fol.followupTime || '17:00',
                            priority: fol.priority || 'HIGH',
                            remarks: fol.remarks || ''
                          });
                        }}
                        style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                      >
                        ✏️ Edit
                      </button>
                      <button
                        onClick={() => {
                          const label = csEntries.map((d: any) => d.costSheetId).filter(Boolean).join(', ');
                          if (window.confirm(`↩️ Move Cost Sheet(s) ${label} for ${fol.customerName || 'Customer'} back to Active Cost Sheets?`)) {
                            restoreCostSheetsFromFollowup(fol, { switchToActive: true });
                          }
                        }}
                        style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                      >
                        📄 {csEntries.length > 1 ? `Resend All (${csEntries.length})` : 'Resend'}
                      </button>
                      <button
                        onClick={() => {
                          const updated = localCostSheetFollowups.map(item => 
                            item.id === fol.id ? { ...item, status: item.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED' } : item
                          );
                          saveCostSheetFollowups(updated);
                        }}
                        style={{ background: fol.status === 'COMPLETED' ? '#0284c7' : '#10b981', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                      >
                        {fol.status === 'COMPLETED' ? '🔄 Reopen' : '✅ Done'}
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete follow-up task ${fol.id}? Any linked cost sheets will be returned to Active Cost Sheets.`)) {
                            restoreCostSheetsFromFollowup(fol, { switchToActive: false, silent: true });
                          }
                        }}
                        style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            ) : (
              <div className="table-responsive-wrapper" style={{ width: '100%', maxWidth: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', minWidth: 0 }}>
                <table style={{ width: '100%', minWidth: '850px', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                      <th style={{ padding: '12px' }}>Follow-up ID & Schedule</th>
                      <th style={{ padding: '12px' }}>Customer Identity</th>
                      <th style={{ padding: '12px' }}>Cost Sheet & Property</th>
                      <th style={{ padding: '12px' }}>Priority</th>
                      <th style={{ padding: '12px' }}>Remarks / Follow-up Notes</th>
                      <th style={{ padding: '12px', textAlign: 'center' }}>Status</th>
                      <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCostSheetFollowups.map((fol: any) => {
                      const csEntries = getFollowupCostSheetEntries(fol);
                      const totalSumNum = csEntries.reduce((s: number, d: any) => s + (Number(d.totalEstimatedCostNum) || 0), 0);
                      const combinedLabel = fol.combinedTotalStr || (totalSumNum > 0 ? `₹${Number(totalSumNum).toLocaleString('en-IN')}` : '');
                      return (
                      <tr key={fol.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', verticalAlign: 'top' }}>
                        <td style={{ padding: '12px' }}>
                          <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.78rem' }}>{fol.id}</span>
                          {csEntries.length > 1 && (
                            <div style={{ marginTop: '3px' }}>
                              <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid #a855f7', padding: '1px 5px', borderRadius: '4px', fontSize: '0.64rem', fontWeight: '900' }}>
                                📑 {csEntries.length} COST SHEETS
                              </span>
                            </div>
                          )}
                          <br />
                          <span style={{ fontSize: '0.75rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
                            <Calendar size={12} color="#fbbf24" /> {formatDateDDMMYYYY(fol.followupDate, fol.followupDate || '')}
                          </span>
                          <br />
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={11} color="#a855f7" /> {fol.followupTime}
                          </span>
                        </td>
                        <td style={{ padding: '12px' }}>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem' }}>{fol.customerName}</strong>
                          <br />
                          <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{fol.customerNumber}</span>
                          <br />
                          <span style={{ fontSize: '0.75rem', color: '#4ade80', fontWeight: '800', fontFamily: 'monospace' }}>{fol.customerMobile}</span>
                          {fol.matchId && (
                            <div style={{ fontSize: '0.7rem', color: '#fbbf24', fontFamily: 'monospace', marginTop: '2px' }}>{fol.matchId}</div>
                          )}
                        </td>
                        <td style={{ padding: '12px', minWidth: '280px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {csEntries.map((entry: any, eIdx: number) => {
                              const liveCs = (individualCostSheets || []).find((c: any) => c.costSheetId === entry.costSheetId || c.id === entry.costSheetId);
                              return (
                                <div key={entry.costSheetId || eIdx} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '6px', padding: '6px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                      {csEntries.length > 1 && (
                                        <span style={{ background: '#eab308', color: '#0f172a', padding: '0 4px', borderRadius: '3px', fontSize: '0.62rem', fontWeight: '900' }}>
                                          0{eIdx + 1}
                                        </span>
                                      )}
                                      <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace' }}>{entry.costSheetId}</span>
                                      {entry.version && (
                                        <span style={{ background: '#0284c7', color: '#ffffff', padding: '0 4px', borderRadius: '3px', fontSize: '0.6rem', fontWeight: '900' }}>{entry.version}</span>
                                      )}
                                    </div>
                                    <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.78rem', display: 'block' }}>
                                      {entry.propertyTitle}
                                    </strong>
                                    <div style={{ fontSize: '0.68rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                      {entry.propertyCode ? `${entry.propertyCode} • ` : ''}{entry.locality || ''}{entry.bhk ? ` (${entry.bhk})` : ''}
                                      {entry.totalEstimatedCostStr ? <> • <strong style={{ color: '#4ade80' }}>{entry.totalEstimatedCostStr}</strong></> : null}
                                    </div>
                                  </div>
                                  {liveCs && (
                                    <div style={{ display: 'flex', gap: '3px', flexShrink: 0 }}>
                                      <button
                                        type="button"
                                        onClick={() => setShowViewIndividualCostSheetModal({ open: true, costSheet: liveCs })}
                                        style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '3px 6px', borderRadius: '3px', cursor: 'pointer', fontWeight: '800', fontSize: '0.66rem', display: 'flex', alignItems: 'center', gap: '2px' }}
                                        title={`View ${entry.costSheetId}`}
                                      >
                                        <Eye size={10} /> View
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => downloadCostSheetPDF(liveCs)}
                                        style={{ background: '#334155', color: '#38bdf8', border: '1px solid #38bdf8', padding: '3px 5px', borderRadius: '3px', cursor: 'pointer', fontWeight: '800', fontSize: '0.66rem' }}
                                        title={`PDF ${entry.costSheetId}`}
                                      >
                                        📥 PDF
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            {combinedLabel && csEntries.length > 1 && (
                              <div style={{ fontSize: '0.74rem', color: '#4ade80', fontWeight: '900' }}>
                                COMBINED TOTAL: {combinedLabel}
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '12px' }}>
                          <span style={{ background: fol.priority === 'HIGH' ? 'rgba(239, 68, 68, 0.2)' : fol.priority === 'MEDIUM' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(34, 197, 94, 0.2)', color: fol.priority === 'HIGH' ? '#ef4444' : fol.priority === 'MEDIUM' ? '#f59e0b' : '#22c55e', padding: '3px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900' }}>
                            {fol.priority || 'HIGH'}
                          </span>
                        </td>
                        <td style={{ padding: '12px', maxWidth: '300px' }}>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: isLight ? '#334155' : '#cbd5e1', lineHeight: '1.3' }}>
                            {fol.remarks}
                          </p>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <span style={{ background: fol.status === 'COMPLETED' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(245, 158, 11, 0.2)', color: fol.status === 'COMPLETED' ? '#4ade80' : '#fbbf24', padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '900' }}>
                            {fol.status === 'COMPLETED' ? '✅ COMPLETED' : '⏳ PENDING'}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' }}>
                            <button
                              onClick={() => {
                                const cleanMob = (fol.customerMobile || '').replace(/\D/g, '');
                                if (!cleanMob) {
                                  alert(`⚠️ Mobile number missing for ${fol.customerName || 'Customer'}`);
                                  return;
                                }
                                const phone = cleanMob.length === 10 ? '91' + cleanMob : cleanMob;
                                const csSummary = csEntries.map((d: any, i: number) => `${i + 1}. ${d.costSheetId} - ${d.propertyTitle}${d.totalEstimatedCostStr ? ` (${d.totalEstimatedCostStr})` : ''}`).join('\n');
                                const msg = `Hello ${fol.customerName || 'Customer'},\n\nGreetings from Swaramayi Real Estate! 🏡\n\nFollowing up regarding your Cost Sheet(s):\n${csSummary}\n\nScheduled Followup Time: ${formatDateDDMMYYYY(fol.followupDate, fol.followupDate || '')} at ${fol.followupTime}.\nNotes: ${fol.remarks}\n\nPlease let us know if you need any adjustments or wish to proceed!`;
                                window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`, '_blank');
                              }}
                              style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem' }}
                              title="Send WhatsApp follow-up message"
                            >
                              📲 WhatsApp
                            </button>
                            <button
                              onClick={() => {
                                setShowEditFollowupModal(fol);
                                setEditFollowupForm({
                                  followupDate: fol.followupDate || new Date().toISOString().split('T')[0],
                                  followupTime: fol.followupTime || '17:00',
                                  priority: fol.priority || 'HIGH',
                                  remarks: fol.remarks || ''
                                });
                              }}
                              style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem' }}
                              title="Edit follow-up schedule, priority & remarks"
                            >
                              ✏️ Edit
                            </button>
                            <button
                              onClick={() => {
                                const label = csEntries.map((d: any) => d.costSheetId).filter(Boolean).join(', ');
                                if (window.confirm(`↩️ Move Cost Sheet(s) ${label} for ${fol.customerName || 'Customer'} back to Active Cost Sheets?`)) {
                                  restoreCostSheetsFromFollowup(fol, { switchToActive: true });
                                }
                              }}
                              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: '1px solid #38bdf8', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.72rem', whiteSpace: 'nowrap' }}
                              title="Resend/Restore all linked Cost Sheets back to Active Cost Sheets tab"
                            >
                              📄 {csEntries.length > 1 ? `Resend All (${csEntries.length}) to Active` : 'Resend to Active'}
                            </button>
                            <button
                              onClick={() => {
                                const updated = localCostSheetFollowups.map(item => 
                                  item.id === fol.id ? { ...item, status: item.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED' } : item
                                );
                                saveCostSheetFollowups(updated);
                              }}
                              style={{ background: fol.status === 'COMPLETED' ? '#0284c7' : '#10b981', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem' }}
                            >
                              {fol.status === 'COMPLETED' ? '🔄 Reopen' : '✅ Mark Done'}
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete follow-up task ${fol.id}? Any linked cost sheets will be returned to Active Cost Sheets.`)) {
                                  restoreCostSheetsFromFollowup(fol, { switchToActive: false, silent: true });
                                }
                              }}
                              style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: '800', fontSize: '0.72rem' }}
                            >
                              🗑️ Delete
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
        </div>
      )}

      {/* SEND TO FOLLOWUP MODAL */}
      {showSendToFollowupModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: isSmallMobile ? 'flex-start' : 'center', justifyContent: 'center', zIndex: 99999, padding: isSmallMobile ? '8px' : isMobile ? '12px' : '20px', overflowY: 'auto' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', width: '100%', maxWidth: '520px', maxHeight: isMobile ? '94vh' : 'auto', overflowY: 'auto', padding: isSmallMobile ? '14px' : isMobile ? '18px' : '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.4)', display: 'flex', flexDirection: 'column', gap: '16px', boxSizing: 'border-box' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: isSmallMobile ? '0.98rem' : '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                📌 Send Cost Sheet to Need to Followup
              </h3>
              <button 
                onClick={() => setShowSendToFollowupModal(null)}
                style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '10px', padding: '12px', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>
                👤 Customer: {showSendToFollowupModal.customerName} ({showSendToFollowupModal.customerNumber}) {showSendToFollowupModal.mobile ? `• 📱 ${showSendToFollowupModal.mobile}` : ''}
              </div>
              <div style={{ color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace' }}>
                📄 Cost Sheet IDs ({(showSendToFollowupModal.costSheetIds || [showSendToFollowupModal.costSheet?.costSheetId].filter(Boolean)).length}): {(showSendToFollowupModal.costSheetIds || [showSendToFollowupModal.costSheet?.costSheetId]).filter(Boolean).join(', ')}
              </div>
              {Array.isArray(showSendToFollowupModal.costSheetDetails) && showSendToFollowupModal.costSheetDetails.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                  {showSendToFollowupModal.costSheetDetails.map((d: any, idx: number) => (
                    <div key={d.costSheetId || idx} style={{ fontSize: '0.76rem', color: isLight ? '#475569' : '#cbd5e1', display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <span>🏢 {d.propertyTitle} {d.propertyCode ? `[${d.propertyCode}]` : ''}</span>
                      {d.totalEstimatedCostStr && <strong style={{ color: '#4ade80' }}>{d.totalEstimatedCostStr}</strong>}
                    </div>
                  ))}
                  {showSendToFollowupModal.combinedTotalStr && showSendToFollowupModal.costSheetDetails.length > 1 && (
                    <div style={{ fontSize: '0.78rem', color: '#4ade80', fontWeight: '900', borderTop: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', paddingTop: '4px' }}>
                      Combined Total: {showSendToFollowupModal.combinedTotalStr}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ color: isLight ? '#64748b' : '#94a3b8' }}>
                  🏢 Property: {showSendToFollowupModal.propertyTitle}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: isSmallMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                    📅 Follow-up Date
                  </label>
                  <DateInputDDMMYYYY 
                    value={sendFollowupForm.followupDate}
                    onChange={(val) => setSendFollowupForm({ ...sendFollowupForm, followupDate: val })}
                    style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 28px 8px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                    ⏰ Follow-up Time
                  </label>
                  <input 
                    type="time"
                    value={sendFollowupForm.followupTime}
                    onChange={(e) => setSendFollowupForm({ ...sendFollowupForm, followupTime: e.target.value })}
                    style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                  ⚡ Priority Level
                </label>
                <select 
                  value={sendFollowupForm.priority}
                  onChange={(e) => setSendFollowupForm({ ...sendFollowupForm, priority: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700' }}
                >
                  <option value="HIGH">🔴 HIGH PRIORITY</option>
                  <option value="MEDIUM">🟡 MEDIUM PRIORITY</option>
                  <option value="NORMAL">🟢 NORMAL PRIORITY</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                  📝 Remarks / Follow-up Notes
                </label>
                <textarea 
                  rows={3}
                  value={sendFollowupForm.remarks}
                  onChange={(e) => setSendFollowupForm({ ...sendFollowupForm, remarks: e.target.value })}
                  placeholder="Enter specific remarks, negotiation notes, or callback requirements..."
                  style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '600', resize: 'vertical' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: isSmallMobile ? 'stretch' : 'flex-end', flexDirection: isSmallMobile ? 'column-reverse' : 'row', marginTop: '10px' }}>
              <button
                onClick={() => setShowSendToFollowupModal(null)}
                style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem', width: isSmallMobile ? '100%' : 'auto' }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const rawModalItems: any[] = Array.isArray(showSendToFollowupModal.costSheets) && showSendToFollowupModal.costSheets.length > 0
                    ? showSendToFollowupModal.costSheets
                    : (showSendToFollowupModal.costSheet ? [showSendToFollowupModal.costSheet] : []);
                  const csDetails: any[] = Array.isArray(showSendToFollowupModal.costSheetDetails) && showSendToFollowupModal.costSheetDetails.length > 0
                    ? showSendToFollowupModal.costSheetDetails
                    : rawModalItems.map(buildCostSheetSummaryEntry);
                  const targetCostSheetIds = csDetails.map(d => d.costSheetId).filter(Boolean);
                  const targetIdsLower = new Set(targetCostSheetIds.map((id: string) => String(id).trim().toLowerCase()));
                  rawModalItems.forEach((it: any) => {
                    if (it?.id) targetIdsLower.add(String(it.id).trim().toLowerCase());
                  });
                  const combinedCsIdStr = targetCostSheetIds.join(', ') || showSendToFollowupModal.costSheet?.costSheetId || '';
                  const combinedTotalStr = showSendToFollowupModal.combinedTotalStr || '';

                  const modalCustNo = String(showSendToFollowupModal.customerNumber || '').trim().toLowerCase();
                  const modalMob = String(showSendToFollowupModal.mobile || '').replace(/\D/g, '');
                  const isSameSendCustomer = (rec: any) => {
                    const rCustNo = String(rec?.customerNumber || rec?.customerId || rec?.customerSnapshot?.customerNumber || rec?.customerSnapshot?.customerId || '').trim().toLowerCase();
                    const rMob = String(rec?.customerMobile || rec?.mobile || rec?.customerSnapshot?.mobile || '').replace(/\D/g, '');
                    if (!modalCustNo && modalMob.length < 7) return true;
                    if (!rCustNo && rMob.length < 7) return true;
                    if (modalCustNo && rCustNo && modalCustNo === rCustNo) return true;
                    if (modalMob.length >= 7 && rMob.length >= 7 && modalMob === rMob) return true;
                    return false;
                  };

                  const existingActiveFol = localCostSheetFollowups.find((f: any) =>
                    f && String(f.status || '').toUpperCase() !== 'COMPLETED' && isSameSendCustomer(f)
                  );

                  const mergedDetailsMap = new Map<string, any>();
                  if (existingActiveFol && Array.isArray(existingActiveFol.costSheetDetails)) {
                    existingActiveFol.costSheetDetails.forEach((d: any) => {
                      const k = String(d?.costSheetId || '').trim().toLowerCase();
                      if (k) mergedDetailsMap.set(k, d);
                    });
                  }
                  csDetails.forEach((d: any) => {
                    const k = String(d?.costSheetId || '').trim().toLowerCase();
                    if (k) mergedDetailsMap.set(k, d);
                  });
                  const mergedDetails = mergedDetailsMap.size > 0 ? Array.from(mergedDetailsMap.values()) : csDetails;
                  const mergedCsIds = Array.from(new Set([
                    ...(Array.isArray(existingActiveFol?.costSheetIds) ? existingActiveFol.costSheetIds : []),
                    ...targetCostSheetIds
                  ].filter(Boolean)));
                  const mergedCombinedTotalNum = mergedDetails.reduce((sum: number, d: any) => sum + (Number(d?.totalEstimatedCostNum) || 0), 0);
                  const mergedCombinedTotalStr = mergedCombinedTotalNum > 0 ? `₹${Number(mergedCombinedTotalNum).toLocaleString('en-IN')}` : combinedTotalStr;
                  const mergedPropTitles = mergedDetails.map((d: any) => d?.propertyTitle).filter(Boolean).join(', ');
                  const mergedSummaryTitle = mergedDetails.length > 1
                    ? `${mergedDetails.length} Properties (${mergedPropTitles})`
                    : (mergedPropTitles || showSendToFollowupModal.propertyTitle);
                  const mergedCsIdStr = mergedCsIds.join(', ') || combinedCsIdStr;

                  const folId = existingActiveFol?.id || generateUniqueFollowupId('FOL-CS');
                  const newItem = {
                    ...(existingActiveFol || {}),
                    id: folId,
                    costSheetId: mergedCsIdStr,
                    costSheetIds: mergedCsIds,
                    costSheetDetails: mergedDetails,
                    combinedTotalStr: mergedCombinedTotalStr,
                    matchId: showSendToFollowupModal.matchId || existingActiveFol?.matchId || '',
                    customerName: showSendToFollowupModal.customerName,
                    customerNumber: showSendToFollowupModal.customerNumber,
                    customerMobile: showSendToFollowupModal.mobile,
                    propertyTitle: mergedSummaryTitle,
                    propertyCode: mergedDetails[0]?.propertyCode || '',
                    followupDate: sendFollowupForm.followupDate,
                    followupTime: sendFollowupForm.followupTime,
                    priority: sendFollowupForm.priority,
                    remarks: sendFollowupForm.remarks,
                    status: 'PENDING',
                    createdAt: existingActiveFol?.createdAt || new Date().toISOString()
                  };
                  delete newItem.linkedVisitFollowupId;
                  const updated = existingActiveFol
                    ? localCostSheetFollowups.map((f: any) => f.id === existingActiveFol.id ? newItem : f)
                    : [newItem, ...localCostSheetFollowups];

                  const legacyMirrorIds: string[] = [];
                  const existingOtherFollowups = (followups || []).filter((f: any) => {
                    if (!f) return false;
                    const isCsFol = f.followup_category === 'COST_SHEET' || (!f.followup_category && String(f.id || '').startsWith('FOL-CS-'));
                    if (isCsFol) return false;
                    if (f.visitScheduleId === 'N/A (Cost Sheet)' && isSameSendCustomer(f)) {
                      if (f.id) legacyMirrorIds.push(String(f.id));
                      return false;
                    }
                    if (existingActiveFol?.linkedVisitFollowupId && f.id === existingActiveFol.linkedVisitFollowupId) {
                      legacyMirrorIds.push(String(f.id));
                      return false;
                    }
                    return true;
                  });

                  // Update ALL active cost sheets for this customer synchronously so they never stay in both Active & Followup
                  const changedCostSheets: any[] = [];
                  const updatedCS = (individualCostSheets || []).map(c => {
                    if (!isSameSendCustomer(c)) return c;
                    if (c.status === 'CANCELLED' || c.status === 'SHIFTED_TO_MATCHING' || c.status === 'NOT_INTERESTED' || c.status === 'CONVERTED_TO_VISIT') return c;
                    const cIdLow = String(c.costSheetId || '').trim().toLowerCase();
                    const rowIdLow = String(c.id || '').trim().toLowerCase();
                    if ((cIdLow && targetIdsLower.has(cIdLow)) || (rowIdLow && targetIdsLower.has(rowIdLow)) || isSameSendCustomer(c)) {
                      const prevStatus = c.status && c.status !== 'SENT_TO_FOLLOWUP'
                        ? c.status
                        : (c.versionNumber && c.versionNumber > 1 ? 'REVISED' : 'GENERATED');
                      const nextCs = { ...c, prevStatus, status: 'SENT_TO_FOLLOWUP', updated_at: new Date().toISOString() };
                      changedCostSheets.push(nextCs);
                      return nextCs;
                    }
                    return c;
                  });
                  if (setIndividualCostSheets) {
                    setIndividualCostSheets(updatedCS);
                  }
                  if (upsertSingleRecord) {
                    const taggedFol = { ...newItem, followup_category: 'COST_SHEET', updated_at: new Date().toISOString() };
                    const taggedList = updated.map((f: any) => ({ ...f, followup_category: 'COST_SHEET' }));
                    const otherClean = existingOtherFollowups.filter((f: any) =>
                      f && !(f.followup_category === 'COST_SHEET' || (!f.followup_category && String(f.id || '').startsWith('FOL-CS-')))
                    );
                    if (setFollowups) setFollowups([...taggedList, ...otherClean]);
                    upsertSingleRecord(`/api/v1/crm/followups/${encodeURIComponent(taggedFol.id)}`, taggedFol);
                    changedCostSheets.forEach((cs: any) => {
                      const csKey = cs.costSheetId || cs.id;
                      if (csKey) upsertSingleRecord(`/api/v1/crm/cost-sheets/${encodeURIComponent(csKey)}`, cs);
                    });
                    if (syncAllToMongoDB && legacyMirrorIds.length > 0) {
                      syncAllToMongoDB({ deleted_followup_ids: legacyMirrorIds });
                    }
                  } else {
                    saveCostSheetFollowups(updated, existingOtherFollowups, {
                      cost_sheets: updatedCS,
                      ...(legacyMirrorIds.length > 0 ? { deleted_followup_ids: legacyMirrorIds } : {})
                    });
                  }

                  setShowSendToFollowupModal(null);
                  setLocalCostSheetSubTab('need_to_followup');
                  alert(`📌 Customer ${showSendToFollowupModal.customerName} (${targetCostSheetIds.length} Cost Sheet${targetCostSheetIds.length > 1 ? 's' : ''}) sent to Need to Followup and removed from Active Cost Sheets!`);
                }}
                style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', fontSize: '0.85rem', boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)', width: isSmallMobile ? '100%' : 'auto' }}
              >
                📌 Confirm & Send to Followup
              </button>
            </div>

          </div>
        </div>
      )}

      {/* EDIT FOLLOWUP MODAL */}
      {showEditFollowupModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: isSmallMobile ? 'flex-start' : 'center', justifyContent: 'center', zIndex: 99999, padding: isSmallMobile ? '8px' : isMobile ? '12px' : '20px', overflowY: 'auto' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', width: '100%', maxWidth: '520px', maxHeight: isMobile ? '94vh' : 'auto', overflowY: 'auto', padding: isSmallMobile ? '14px' : isMobile ? '18px' : '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.4)', display: 'flex', flexDirection: 'column', gap: '16px', boxSizing: 'border-box' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: isSmallMobile ? '0.98rem' : '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                ✏️ Edit Cost Sheet Follow-up Task
              </h3>
              <button 
                onClick={() => setShowEditFollowupModal(null)}
                style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '10px', padding: '12px', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>
                👤 Customer: {showEditFollowupModal.customerName} ({showEditFollowupModal.customerNumber})
              </div>
              <div style={{ color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace' }}>
                📄 Cost Sheet ID: {showEditFollowupModal.costSheetId}
              </div>
              <div style={{ color: isLight ? '#64748b' : '#94a3b8' }}>
                🏢 Property: {showEditFollowupModal.propertyTitle}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: isSmallMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                    📅 Follow-up Date
                  </label>
                  <DateInputDDMMYYYY 
                    value={editFollowupForm.followupDate}
                    onChange={(val) => setEditFollowupForm({ ...editFollowupForm, followupDate: val })}
                    style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 28px 8px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                    ⏰ Follow-up Time
                  </label>
                  <input 
                    type="time"
                    value={editFollowupForm.followupTime}
                    onChange={(e) => setEditFollowupForm({ ...editFollowupForm, followupTime: e.target.value })}
                    style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                  ⚡ Priority Level
                </label>
                <select 
                  value={editFollowupForm.priority}
                  onChange={(e) => setEditFollowupForm({ ...editFollowupForm, priority: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700' }}
                >
                  <option value="HIGH">🔴 HIGH PRIORITY</option>
                  <option value="MEDIUM">🟡 MEDIUM PRIORITY</option>
                  <option value="NORMAL">🟢 NORMAL PRIORITY</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '6px' }}>
                  📝 Remarks / Follow-up Notes
                </label>
                <textarea 
                  rows={3}
                  value={editFollowupForm.remarks}
                  onChange={(e) => setEditFollowupForm({ ...editFollowupForm, remarks: e.target.value })}
                  placeholder="Enter specific remarks, negotiation notes, or callback requirements..."
                  style={{ width: '100%', boxSizing: 'border-box', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '600', resize: 'vertical' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: isSmallMobile ? 'stretch' : 'flex-end', flexDirection: isSmallMobile ? 'column-reverse' : 'row', marginTop: '10px' }}>
              <button
                onClick={() => setShowEditFollowupModal(null)}
                style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem', width: isSmallMobile ? '100%' : 'auto' }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const updated = localCostSheetFollowups.map(item => 
                    item.id === showEditFollowupModal.id
                      ? {
                          ...item,
                          followupDate: editFollowupForm.followupDate,
                          followupTime: editFollowupForm.followupTime,
                          priority: editFollowupForm.priority,
                          remarks: editFollowupForm.remarks
                        }
                      : item
                  );
                  saveCostSheetFollowups(updated);
                  setShowEditFollowupModal(null);
                  alert(`✏️ Follow-up details updated successfully!`);
                }}
                style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', fontSize: '0.85rem', boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)', width: isSmallMobile ? '100%' : 'auto' }}
              >
                💾 Save Changes
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

// ============================================================================
// COST SHEET FORMATTERS, HOOK & MODALS
// ============================================================================
const parsePct = (val: any, def: number): number => {
  if (val === undefined || val === null || val === '') return def;
  const n = parseFloat(String(val).replace(/[^\d.]/g, ''));
  return isNaN(n) ? def : n;
};
  // Helper: Parse Indian Currency String to Integer Rupees
export const parsePriceToNumeric = (priceStr: any): number => {
    if (typeof priceStr === 'number') return isNaN(priceStr) ? 0 : priceStr;
    if (!priceStr) return 0;
    const str = String(priceStr).toLowerCase().replace(/,/g, '').trim();
    if (str === 'n/a' || str === 'nil' || str === 'none' || str === '0' || str === '') return 0;
    if (str.includes('crore')) {
      const match = str.match(/[\d.]+/);
      return match ? Math.round(parseFloat(match[0]) * 10000000) : 0;
    }
    if (str.includes('lakh')) {
      const match = str.match(/[\d.]+/);
      return match ? Math.round(parseFloat(match[0]) * 100000) : 0;
    }
    const cleanNum = str.replace(/[^\d.]/g, '');
    return cleanNum ? Math.round(parseFloat(cleanNum)) : 0;
  };

  // Helper: Parse Carpet Area String to Integer Sq.Ft.
export const parseSqftToNumeric = (sqftStr: any): number => {
    if (typeof sqftStr === 'number') return sqftStr;
    if (!sqftStr) return 1200;
    const cleanNum = String(sqftStr).replace(/,/g, '').replace(/[^\d.]/g, '');
    return cleanNum ? Math.round(parseFloat(cleanNum)) : 1200;
  };

  // Helper: Format Integer Rupees to Indian Standard Currency String
export const formatIndianRupees = (val: number): string => {
    if (isNaN(val) || val === null || val === undefined) return 'N/A';
    return '₹' + Math.round(val).toLocaleString('en-IN');
  };


export interface UseCostSheetManagementDeps {
  getProperties: () => any[];
  getCustomers: () => any[];
  setCustomers: React.Dispatch<React.SetStateAction<any[]>>;
  getSelectedCust: () => any;
  getUsers: () => any[];
  getRecycledItems: () => any[];
  getMatchingRequestsQueue: () => any[];
  setMatchingRequestsQueue: React.Dispatch<React.SetStateAction<any[]>>;
  getSelectedMatchingId: () => string;
  resolveCurrentMatchingReq: (targetMatchingId?: string) => any;
  calculatePropertyMatchScore: (customer: any, property: any) => any;
  getSelectedPropertyIds: () => string[];
  setSelectedPropertyIds: React.Dispatch<React.SetStateAction<string[]>>;
  getScheduledVisits: () => any[];
  getVisitPlans: () => any[];
  generateNextCustomerCode: () => string;
  getLoggedInExecutiveName: () => string;
  syncAllToMongoDB: (overrideData?: any) => Promise<any>;
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
  getFollowups?: () => any[];
}

export const useCostSheetManagement = (deps: UseCostSheetManagementDeps) => {
  const {
    getProperties,
    getCustomers,
    setCustomers,
    getSelectedCust,
    getUsers,
    getRecycledItems,
    getMatchingRequestsQueue,
    setMatchingRequestsQueue,
    getSelectedMatchingId,
    resolveCurrentMatchingReq,
    calculatePropertyMatchScore,
    getSelectedPropertyIds,
    setSelectedPropertyIds,
    getScheduledVisits,
    getVisitPlans,
    getFollowups,
    generateNextCustomerCode,
    getLoggedInExecutiveName,
    syncAllToMongoDB,
    downloadFormattedCSV,
    setSearchQuery,
    setActiveTab
  } = deps;

  const [activeCostSheetShareSubTab, setActiveCostSheetShareSubTab] = useState<string>('individual_cost_sheets');
  const [showCreateShareModal, setShowCreateShareModal] = useState(false);
  const [costSheetShares, setCostSheetShares] = useState<any[]>([]);
  const [individualCostSheets, setIndividualCostSheets] = useState<any[]>([]);
  const [individualCostSheetsSearch, setIndividualCostSheetsSearch] = useState<string>('');
  const [individualCostSheetsStatusFilter, setIndividualCostSheetsStatusFilter] = useState<string>('ALL');

  const [showSingleCostSheetConfirmModal, setShowSingleCostSheetConfirmModal] = useState<{ open: boolean; property: any; matchingReq: any; calculated: any; nextId: string } | null>(null);
  const [showDuplicateCostSheetModal, setShowDuplicateCostSheetModal] = useState<{ open: boolean; existingSheet: any; property: any } | null>(null);
  const [showBulkCostSheetConfirmModal, setShowBulkCostSheetConfirmModal] = useState<{ open: boolean; properties: any[]; matchingReq: any } | null>(null);
  const [showBulkCostSheetSuccessModal, setShowBulkCostSheetSuccessModal] = useState<{ open: boolean; createdSheets: any[] } | null>(null);
  const [showViewIndividualCostSheetModal, setShowViewIndividualCostSheetModal] = useState<{ open: boolean; costSheet: any } | null>(null);
  const [showRevisionModal, setShowRevisionModal] = useState<{
    open: boolean;
    costSheet: any;
    customerName?: string;
    customerMobile?: string;
    customerEmail?: string;
    revBasePrice: number;
    revFloorRise: number;
    revPlc: number;
    revParking: number;
    revClub: number;
    revMaintenance: number;
    revInfraLegal: number;
    revBrokeragePct?: number;
    revBrokerage?: number;
    revDiscount: number;
    revGstPct: number;
    revStampDutyPct: number;
    revRegPct: number;
    revUnitNotes: string;
    status?: string;
    reason: string;
  } | null>(null);

  // DYNAMIC COST CALCULATION ENGINE
  // DYNAMIC COST CALCULATION ENGINE
  const calculateIndividualCostSheet = (prop: any, matchingReq?: any, customer?: any) => {
    const rawPrice = prop.final_price || prop.base_price;
    const basePriceNum = rawPrice ? parsePriceToNumeric(rawPrice) : 0;
    const superAreaNum = parseSqftToNumeric(prop.super_builtup_area || prop.superBuiltupArea || prop.carpet_area || 1250);
    
    // Calculate Asking Rate per Sq.Ft dynamically from Base Asking Price and Super Built-Up Area
    let ratePerSqftNum = (superAreaNum > 0 && basePriceNum > 0) ? Math.round(basePriceNum / superAreaNum) : 0;
    
    // Fallback to explicit rate if base price or super area is missing
    if (ratePerSqftNum <= 0) {
      const explicitRateRaw = prop.price_sqft || prop.price_per_sqft || prop.rate_per_sqft || prop.rate_per_sq_ft || prop.rate_sqft || prop.ratePerSqft || prop.asking_rate || prop.asking_rate_per_sqft;
      if (explicitRateRaw) {
        const parsed = typeof explicitRateRaw === 'number' ? explicitRateRaw : parseFloat(String(explicitRateRaw).replace(/,/g, '').replace(/[^\d.]/g, ''));
        if (!isNaN(parsed) && parsed > 0) {
          ratePerSqftNum = Math.round(parsed);
        }
      }
    }

    const ratePerSqftStr = ratePerSqftNum > 0 ? `₹${ratePerSqftNum.toLocaleString('en-IN')}/Sq.Ft.` : '₹0/Sq.Ft.';

    const parsePct = (val: any, fallback: number) => {
      if (typeof val === 'number') return isNaN(val) ? fallback : val;
      if (val === null || val === undefined || val === '') return fallback;
      const parsed = parseFloat(String(val).replace(/[^0-9.]/g, ''));
      return isNaN(parsed) ? fallback : parsed;
    };

    const floorRiseNum = parsePriceToNumeric(prop.floor_rise_charge || prop.floorRise || prop.floor_rise || 0);
    const plcNum = parsePriceToNumeric(prop.plc_charge || prop.plc || prop.plc_facing_charge || 0);
    
    // Numeric parking fields ONLY first:
    const explicitParkingPrice = prop.parking_price || prop.parking_charge || prop.parkingCharge || prop.covered_parking_rate || prop.parking_slot_charge;
    let parkingNum = parsePriceToNumeric(explicitParkingPrice || 0);

    if (parkingNum === 0 && prop.parking && typeof prop.parking === 'string') {
      const parsed = parsePriceToNumeric(prop.parking);
      if (parsed > 1000) {
        parkingNum = parsed;
      }
    }

    const clubNum = parsePriceToNumeric(prop.clubhouse_charge || prop.club_charge || prop.clubhouse_fee || prop.club_membership_fee || 0);
    const maintenanceNum = parsePriceToNumeric(prop.advance_maintenance_charge || prop.maintenance || prop.maintenance_annual || prop.maintenance_monthly || 0);
    const infraNum = parsePriceToNumeric(prop.legal_doc_charge || prop.infrastructureCharge || prop.infra_legal_fees || prop.infrastructure_charge || prop.legal_charge || prop.infra_legal || 0);
    const brokerageNum = parsePriceToNumeric(prop.brokerage_charge || prop.brokerage_amount || prop.brokerage || prop.brokerage_fee || 0);
    
    // Dynamically resolve customer/lead agreed brokerage rate (defaulting to 2.0% standard channel partner brokerage if unspecified)
    const rawBrokRate = prop.brokerage_pct || prop.brokerage_percent || matchingReq?.brokerage_rate || customer?.brokerage_rate || getSelectedCust()?.brokerage_rate || '2.0%';
    const brokeragePct = parsePct(rawBrokRate, 2.0);
    
    // Auto-calculate Brokerage Fee on (Base Price + Floor Rise + PLC + Parking)
    const baseSumForBrok = basePriceNum + floorRiseNum + plcNum + parkingNum;
    const computedBrokerage = brokeragePct === 0 ? 0 : ((brokeragePct > 0 && baseSumForBrok > 0) ? Math.round(baseSumForBrok * (brokeragePct / 100)) : brokerageNum);

    // Subtotal Before Taxes & Government Charges (Rows 1 to 7 sum)
    const discountAmount = parsePriceToNumeric(prop.discount_amount || prop.discount || prop.discountAmount || matchingReq?.discount || customer?.discount || getSelectedCust()?.discount || 0);
    const grossSubtotal = basePriceNum + floorRiseNum + plcNum + parkingNum + clubNum + maintenanceNum + infraNum;
    const subtotalBeforeTax = Math.max(0, grossSubtotal - discountAmount);

    const gstPct = parsePct(prop.gst_pct, basePriceNum > 0 && basePriceNum < 4500000 ? 1 : 5);
    const gstAmount = subtotalBeforeTax > 0 ? Math.round(subtotalBeforeTax * (gstPct / 100)) : 0;

    const stampDutyPct = parsePct(prop.stamp_duty_pct, 5);
    const stampDutyAmount = subtotalBeforeTax > 0 ? Math.round(subtotalBeforeTax * (stampDutyPct / 100)) : 0;

    const registrationPct = parsePct(prop.registration_fee_pct, 1);
    const registrationAmount = subtotalBeforeTax > 0 ? Math.round(subtotalBeforeTax * (registrationPct / 100)) : 0;

    const totalEstimatedCost = subtotalBeforeTax + gstAmount + stampDutyAmount + registrationAmount + computedBrokerage;

    const formatChargeStr = (num: number, origStr: any) => {
      if (num > 0) return formatIndianRupees(num);
      if (origStr !== undefined && origStr !== null && origStr !== '') {
        const s = String(origStr).trim();
        if (s.toLowerCase().includes('included') || s.toLowerCase().includes('n/a')) return 'N/A';
        const parsed = parsePriceToNumeric(s);
        if (parsed > 0) return formatIndianRupees(parsed);
      }
      return 'N/A';
    };

    const formatFloorPlcStr = (num: number, origStr: any) => {
      if (origStr !== undefined && origStr !== null && origStr !== '') {
        const s = String(origStr).trim();
        if (s.toLowerCase().includes('included')) return 'Included in Flat Price';
        if (s.toLowerCase().includes('n/a')) return '₹0 (N/A)';
        const parsed = parsePriceToNumeric(s);
        if (parsed > 0) return formatIndianRupees(parsed);
      }
      if (num > 0) return formatIndianRupees(num);
      return 'N/A';
    };

    const formatBrokerageStr = (num: number, pct: number, origStr: any) => {
      if (origStr !== undefined && origStr !== null && origStr !== '') {
        const s = String(origStr).trim();
        if (s.toLowerCase().includes('included')) return 'Included in Flat Price';
        if (s.toLowerCase().includes('zero')) return '0% (Zero Brokerage for Buyer)';
        const parsed = parsePriceToNumeric(s);
        if (parsed > 0) return `${formatIndianRupees(parsed)}${pct > 0 ? ` (${pct}%)` : ''}`;
      }
      if (num > 0) return `${formatIndianRupees(num)}${pct > 0 ? ` (${pct}%)` : ''}`;
      if (pct > 0) return `₹0 (${pct}%)`;
      return '0% (Zero Brokerage for Buyer)';
    };

    return {
      basePriceNum,
      superAreaNum,
      ratePerSqftNum,
      floorRiseNum,
      plcNum,
      parkingNum,
      clubNum,
      maintenanceNum,
      infraNum,
      discountAmount,
      brokerageNum: computedBrokerage,
      subtotalBeforeTax,
      gstPct,
      gstAmount,
      stampDutyPct,
      stampDutyAmount,
      registrationPct,
      registrationAmount,
      totalEstimatedCost,

      basePriceStr: basePriceNum > 0 ? formatIndianRupees(basePriceNum) : '',
      ratePerSqftStr,
      floorRiseStr: formatFloorPlcStr(floorRiseNum, prop.floor_rise_charge || prop.floorRise || prop.floor_rise),
      plcStr: formatFloorPlcStr(plcNum, prop.plc_charge || prop.plc || prop.plc_facing_charge),
      parkingStr: formatChargeStr(parkingNum, prop.parking_price || prop.parking_charge || prop.parkingCharge || prop.parking),
      clubStr: formatChargeStr(clubNum, prop.clubhouse_charge || prop.club_charge || prop.clubhouse_fee),
      maintenanceStr: formatChargeStr(maintenanceNum, prop.advance_maintenance_charge || prop.maintenance || prop.maintenance_annual),
      infrastructureStr: formatChargeStr(infraNum, prop.legal_doc_charge || prop.infrastructureCharge || prop.infra_legal_fees || prop.infrastructure_charge || prop.legal_charge),
      discountStr: discountAmount > 0 ? formatIndianRupees(discountAmount) : 'N/A',
      brokerageStr: formatBrokerageStr(computedBrokerage, brokeragePct, prop.brokerage_charge || prop.brokerage || prop.brokerage_fee),
      subtotalStr: subtotalBeforeTax > 0 ? formatIndianRupees(subtotalBeforeTax) : '',
      gstStr: gstAmount > 0 ? `${formatIndianRupees(gstAmount)} (${gstPct}%)` : `₹0 (${gstPct}%)`,
      stampDutyStr: stampDutyAmount > 0 ? `${formatIndianRupees(stampDutyAmount)} (${stampDutyPct}%)` : `₹0 (${stampDutyPct}%)`,
      registrationStr: registrationAmount > 0 ? `${formatIndianRupees(registrationAmount)} (${registrationPct}%)` : `₹0 (${registrationPct}%)`,
      totalEstimatedCostStr: totalEstimatedCost > 0 ? formatIndianRupees(totalEstimatedCost) : ''
    };
  };

  const formatFloorOrdinal = (raw: any): string => {
    const s = String(raw ?? '').trim();
    if (!s || s.toUpperCase() === 'N/A') return '';
    if (/^\d+$/.test(s)) {
      const n = parseInt(s, 10);
      const mod100 = n % 100;
      const suffix = (mod100 >= 11 && mod100 <= 13) ? 'th'
        : (n % 10 === 1 ? 'st' : (n % 10 === 2 ? 'nd' : (n % 10 === 3 ? 'rd' : 'th')));
      return `${n}${suffix} Floor`;
    }
    return s;
  };

  const formatCostSheetTowerUnit = (propObj: any, matchedProp?: any, includeFacing: boolean = false): string => {
    const dedupeParts = (val: string) => {
      const seen = new Set<string>();
      return val.split(',').map(p => p.trim()).filter(p => {
        if (!p) return false;
        const key = p.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).join(', ');
    };

    const explicit = propObj?.towerUnit || propObj?.unitNo;
    if (explicit && String(explicit).trim() && String(explicit).trim().toUpperCase() !== 'N/A') {
      return dedupeParts(String(explicit));
    }
    if (propObj?.unitNumber && String(propObj.unitNumber).includes(',')) {
      return dedupeParts(String(propObj.unitNumber));
    }

    const rawTower = String(propObj?.tower || propObj?.tower_block || matchedProp?.tower_block || matchedProp?.tower || propObj?.block || matchedProp?.block || '').trim();
    const towerStr = rawTower && rawTower.toUpperCase() !== 'N/A'
      ? ((/tower|block|wing|phase/i.test(rawTower) || rawTower.length > 4) ? rawTower : `Tower ${rawTower}`)
      : '';

    const floorStr = formatFloorOrdinal(
      propObj?.floor || propObj?.floor_num || propObj?.floor_number || propObj?.unit_floor ||
      matchedProp?.floor_num || matchedProp?.floor_number || matchedProp?.floor || matchedProp?.unit_floor || ''
    );

    const rawUnit = String(propObj?.unitNumber || propObj?.unit || propObj?.unit_number || propObj?.unit_no || matchedProp?.unit_number || matchedProp?.unit || matchedProp?.unit_no || '').trim();
    const unitStr = rawUnit && rawUnit.toUpperCase() !== 'N/A'
      ? (/unit|flat|shop|plot|villa/i.test(rawUnit) ? rawUnit : `Unit ${rawUnit}`)
      : '';

    const rawFacing = includeFacing ? String(propObj?.facing || matchedProp?.facing || '').trim() : '';
    const facingStr = rawFacing && rawFacing.toUpperCase() !== 'N/A' ? rawFacing : '';

    const parts = [towerStr, floorStr, unitStr, facingStr].filter(Boolean);
    return parts.length > 0 ? dedupeParts(parts.join(', ')) : 'N/A';
  };

  const handleOpenRevisionModal = (costSheet: any) => {
    const ps = costSheet.pricingSnapshot || {};
    const propSnap = costSheet.propertySnapshot || {};
    const pBreakup = costSheet.formattedPriceBreakup || {};
    
    // Find master property record by property code or ID
    const propCode = costSheet.propertyCode || propSnap.propertyCode || costSheet.propertyId;
    const matchedProp = (getProperties() || []).find((p: any) => p.property_code === propCode || p.id === propCode);
    
    // Base Price: prioritize saved cost sheet snapshot (preserves prior edits), fallback to formatted breakup / matchedProp
    const basePrice = ps.basePrice !== undefined
      ? ps.basePrice
      : (parsePriceToNumeric(pBreakup.basePriceStr) || (matchedProp ? parsePriceToNumeric(matchedProp.final_price || matchedProp.base_price) : 0));

    // Floor Rise
    const floorRise = ps.floorRise !== undefined
      ? ps.floorRise
      : (pBreakup.floorRiseStr && pBreakup.floorRiseStr !== 'N/A' && pBreakup.floorRiseStr !== '₹0'
          ? parsePriceToNumeric(pBreakup.floorRiseStr)
          : parsePriceToNumeric(matchedProp?.floor_rise_charge ?? matchedProp?.floor_rise ?? matchedProp?.floorRise ?? 0));

    // PLC
    const plc = ps.plc !== undefined
      ? ps.plc
      : (pBreakup.plcStr && pBreakup.plcStr !== 'N/A' && pBreakup.plcStr !== '₹0'
          ? parsePriceToNumeric(pBreakup.plcStr)
          : parsePriceToNumeric(matchedProp?.plc_charge ?? matchedProp?.plc ?? 0));

    // Parking
    const parkingCharge = ps.parkingCharge !== undefined
      ? ps.parkingCharge
      : (pBreakup.parkingStr && pBreakup.parkingStr !== 'N/A' && pBreakup.parkingStr !== '₹0'
          ? parsePriceToNumeric(pBreakup.parkingStr)
          : parsePriceToNumeric(matchedProp?.parking_price ?? matchedProp?.parking_charge ?? matchedProp?.parkingCharge ?? 0));

    // Clubhouse
    const clubCharge = ps.clubCharge !== undefined
      ? ps.clubCharge
      : (pBreakup.clubStr && pBreakup.clubStr !== 'N/A' && pBreakup.clubStr !== '₹0'
          ? parsePriceToNumeric(pBreakup.clubStr)
          : parsePriceToNumeric(matchedProp?.amenity_charges ?? matchedProp?.club_charge ?? matchedProp?.clubhouse_fee ?? 0));

    // Maintenance
    const maintenance = ps.maintenance !== undefined
      ? ps.maintenance
      : (pBreakup.maintenanceStr && pBreakup.maintenanceStr !== 'N/A' && pBreakup.maintenanceStr !== '₹0'
          ? parsePriceToNumeric(pBreakup.maintenanceStr)
          : parsePriceToNumeric(matchedProp?.advance_maintenance_charge ?? matchedProp?.maintenance_monthly ?? matchedProp?.maintenance ?? matchedProp?.maintenance_annual ?? 0));

    // Infra & Legal
    const infraLegal = (ps.infrastructureCharge !== undefined || ps.legalCharge !== undefined)
      ? ((ps.infrastructureCharge || 0) + (ps.legalCharge || 0))
      : (pBreakup.infrastructureStr && pBreakup.infrastructureStr !== 'N/A' && pBreakup.infrastructureStr !== '₹0'
          ? parsePriceToNumeric(pBreakup.infrastructureStr)
          : parsePriceToNumeric(matchedProp?.legal_doc_charge ?? matchedProp?.infra_legal_fees ?? matchedProp?.infrastructure_charge ?? 0));

    const brokeragePct = ps.brokeragePct !== undefined ? ps.brokeragePct : (matchedProp?.brokerage_pct !== undefined ? parsePct(matchedProp.brokerage_pct, 0) : 0);
    const brokerage = brokeragePct === 0 ? 0 : (ps.brokerageCharge !== undefined
      ? ps.brokerageCharge
      : ((matchedProp && (matchedProp.brokerage_charge !== undefined || matchedProp.brokerage !== undefined))
          ? parsePriceToNumeric(matchedProp.brokerage_charge || matchedProp.brokerage)
          : (pBreakup.brokerageStr && pBreakup.brokerageStr !== 'N/A' && !pBreakup.brokerageStr.includes('Zero') ? parsePriceToNumeric(pBreakup.brokerageStr) : 0)));

    const discountAmount = ps.discountAmount !== undefined && ps.discountAmount > 0
      ? ps.discountAmount
      : (pBreakup.discountStr && pBreakup.discountStr !== 'N/A' ? parsePriceToNumeric(pBreakup.discountStr) : 0);

    const unitNotes = formatCostSheetTowerUnit(propSnap, matchedProp, true);

    const gstPct = ps.gstPct !== undefined ? ps.gstPct : (basePrice < 4500000 ? 1 : 5);

    setShowRevisionModal({
      open: true,
      costSheet,
      customerName: costSheet.customerSnapshot?.customerName || costSheet.customerName || '',
      customerMobile: costSheet.customerSnapshot?.mobile || costSheet.mobile || '',
      customerEmail: costSheet.customerSnapshot?.email || costSheet.email || '',
      revBasePrice: basePrice,
      revFloorRise: floorRise,
      revPlc: plc,
      revParking: parkingCharge,
      revClub: clubCharge,
      revMaintenance: maintenance,
      revInfraLegal: infraLegal,
      revBrokeragePct: brokeragePct,
      revBrokerage: brokerage,
      revDiscount: discountAmount,
      revGstPct: gstPct,
      revStampDutyPct: ps.stampDutyPct !== undefined ? ps.stampDutyPct : 5,
      revRegPct: ps.registrationPct !== undefined ? ps.registrationPct : 1,
      revUnitNotes: unitNotes,
      status: costSheet.status || 'GENERATED',
      reason: ''
    });
  };

  const downloadCostSheetPDF = (costSheet: any) => {
    if (!costSheet) return;

    setShowViewIndividualCostSheetModal({ open: true, costSheet });
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const sendCostSheetWhatsApp = (costSheet: any, autoPrintPdf: boolean = false) => {
    if (!costSheet) return;

    if (autoPrintPdf) {
      setShowViewIndividualCostSheetModal({ open: true, costSheet });
      setTimeout(() => {
        window.print();
      }, 150);
    }

    const itemPropCode = costSheet.propertyCode || costSheet.propertySnapshot?.propertyCode;
    const itemCustId = costSheet.customerId || costSheet.customerSnapshot?.customerNumber || costSheet.customerSnapshot?.customerId;
    const itemCustMob = costSheet.customerSnapshot?.mobile || costSheet.mobile;

    const matchedProp = (getProperties() || []).find((p: any) => 
      (p.property_code && itemPropCode && p.property_code === itemPropCode) ||
      (p.id && itemPropCode && p.id === itemPropCode) ||
      (p.property_code && costSheet.propertyId && p.property_code === costSheet.propertyId) ||
      (p.id && costSheet.propertyId && p.id === costSheet.propertyId)
    );

    const matchedCust = (getCustomers() || []).find((c: any) => 
      (c.customer_number && itemCustId && c.customer_number === itemCustId) ||
      (c.id && itemCustId && c.id === itemCustId) ||
      (itemCustMob && itemCustMob.replace(/\D/g, '').length >= 7 && c.mobile && c.mobile.replace(/\D/g, '') === itemCustMob.replace(/\D/g, ''))
    );

    const custName = costSheet.customerSnapshot?.customerName || costSheet.customerName || matchedCust?.full_name || matchedCust?.name || 'Valued Customer';
    const custMobile = costSheet.customerSnapshot?.mobile || costSheet.mobile || matchedCust?.mobile || '';

    let cleanPhone = custMobile.replace(/\D/g, '');
    if (!cleanPhone) {
      alert(`⚠️ Customer mobile number is missing for ${custName}. Please edit customer details first.`);
      return;
    }
    if (cleanPhone.length === 10) {
      cleanPhone = '91' + cleanPhone;
    }

    const rawPropTitle = costSheet.propertySnapshot?.propertyTitle || costSheet.propertySnapshot?.projectName || matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name;
    const propTitleStr = rawPropTitle && !rawPropTitle.startsWith('1 Properties') 
      ? rawPropTitle 
      : (matchedProp?.title || matchedProp?.property_title || matchedProp?.project_name || 'Property Unit');

    const localityStr = costSheet.propertySnapshot?.localityHub || costSheet.propertySnapshot?.locality || costSheet.propertySnapshot?.city || matchedProp?.locality || 'Locality Hub';
    const bhkStr = costSheet.propertySnapshot?.configuration || costSheet.propertySnapshot?.bhk || matchedProp?.configuration || matchedProp?.bhk || 'Standard Unit';
    const superBuiltStr = costSheet.propertySnapshot?.superBuiltupArea || costSheet.propertySnapshot?.super_builtup_area || matchedProp?.super_builtup_area || '1,283 Sq.Ft.';
    const basePriceNum = costSheet.pricingSnapshot?.basePrice || (costSheet.formattedPriceBreakup?.basePriceStr ? parseFloat(String(costSheet.formattedPriceBreakup.basePriceStr).replace(/,/g, '').replace(/[^\d.]/g, '')) : 0) || costSheet.base_price || matchedProp?.final_price || matchedProp?.base_price || 0;
    const superAreaNum = parseFloat(String(superBuiltStr).replace(/,/g, '').replace(/[^\d.]/g, '')) || 0;
    const computedRateSqft = (basePriceNum > 0 && superAreaNum > 0) ? Math.round(basePriceNum / superAreaNum) : (costSheet.pricingSnapshot?.ratePerSqft || 0);
    const rateSqftStr = computedRateSqft > 0 ? `₹${computedRateSqft.toLocaleString('en-IN')}/Sq.Ft.` : (costSheet.formattedPriceBreakup?.ratePerSqftStr || 'N/A');
    const basePriceStr = costSheet.formattedPriceBreakup?.basePriceStr || (basePriceNum ? `₹${Number(basePriceNum).toLocaleString('en-IN')}` : 'N/A');
    const totalEstNum = costSheet.pricingSnapshot?.totalEstimatedCost || costSheet.pricingSnapshot?.grandTotal || costSheet.final_estimated_price || costSheet.totalEstimatedCost || matchedProp?.final_estimated_price;
    const totalEstStr = costSheet.formattedPriceBreakup?.totalEstimatedCostStr || costSheet.formattedPriceBreakup?.grandTotalStr || costSheet.formattedPriceBreakup?.allInclusiveTotalStr || (totalEstNum ? `₹${Number(totalEstNum).toLocaleString('en-IN')}` : 'N/A');

    const waMsg = `Hello ${custName},\n\nGreetings from Swaramayi Real Estate Marketing! 🏡\n\nHere is your official Property Cost Sheet Breakdown & Investment Summary:\n\n📄 Cost Sheet ID: ${costSheet.costSheetId} (${costSheet.version || 'V01'})\n📍 Locality: ${localityStr}\n📐 Configuration: ${bhkStr}\n📐 Super Built-Up Area: ${superBuiltStr}\n🏷️ Asking Rate per Sq.Ft.: ${rateSqftStr}\n\n💰 Price Breakdown:\n• Asking Base Price: ${basePriceStr}\n• Total Estimated Cost (Incl. Taxes & Charges): ${totalEstStr}\n\n📋 Itemized official cost sheet summary is included above.\n\nPlease review the details. Reply to schedule a site visit or ask any questions!\n\nThank you,\nSwaramayi Real Estate Team`;

    const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(waMsg)}`;
    window.open(waUrl, '_blank');

    setIndividualCostSheets((prev: any[]) => {
      const updated = prev.map(c => c.costSheetId === costSheet.costSheetId ? { ...c, status: 'SENT_TO_CUSTOMER' } : c);
      if (syncAllToMongoDB) {
        syncAllToMongoDB({ cost_sheets: updated });
      }
      return updated;
    });
  };

  // GENERATE UNIQUE COST SHEET ID
  const generateNextIndividualCostSheetCode = (offset: number = 0): string => {
    const numbers: number[] = [];

    const extractCsNum = (str?: string) => {
      if (!str || typeof str !== 'string') return;
      const clean = str.trim();
      const match = clean.match(/COST-SHEET-(?:20\d{2}-)?(\d+)/i) || clean.match(/SRM-CS-(?:20\d{2}-)?(\d+)/i) || clean.match(/^CS-(\d{1,6})$/i);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > 0 && val < 10000) numbers.push(val);
      }
    };

    (individualCostSheets || []).forEach((sheet: any) => {
      if (!sheet) return;
      extractCsNum(sheet.costSheetId);
      extractCsNum(sheet.id);
    });

    (costSheetShares || []).forEach((cs: any) => {
      if (!cs) return;
      extractCsNum(cs.costSheetId);
      extractCsNum(cs.id);
    });

    (getRecycledItems() || []).forEach((r: any) => {
      if (!r) return;
      const cat = (r.category || r.type || '').toString().toLowerCase();
      if (cat && !cat.includes('cost')) return;
      extractCsNum(r.id);
      extractCsNum(r.originalData?.costSheetId);
      extractCsNum(r.originalData?.id);
    });

    (getScheduledVisits() || []).forEach((v: any) => {
      if (!v) return;
      extractCsNum(v.costSheetId);
      if (Array.isArray(v.stops)) {
        v.stops.forEach((s: any) => extractCsNum(s?.costSheetId));
      }
    });

    ((getFollowups ? getFollowups() : []) || []).forEach((f: any) => {
      if (!f) return;
      extractCsNum(f.costSheetId);
      if (Array.isArray(f.costSheetIds)) {
        f.costSheetIds.forEach((cid: any) => extractCsNum(cid));
      }
      if (Array.isArray(f.costSheetDetails)) {
        f.costSheetDetails.forEach((d: any) => extractCsNum(d?.costSheetId));
      }
    });

    const maxVal = numbers.length > 0 ? Math.max(...numbers) : 0;
    const nextVal = maxVal + 1 + offset;

    return `COST-SHEET-2026-${String(nextVal).padStart(6, '0')}`;
  };

  // CHECK EXISTING ACTIVE COST SHEET (DUPLICATE PROTECTION)
  const findExistingActiveCostSheet = (customerId: string, matchId: string, propertyCodeOrId: string) => {
    const cleanCust = (customerId || '').toLowerCase().trim();
    const cleanMatch = (matchId || '').toLowerCase().trim();
    const cleanProp = (propertyCodeOrId || '').toLowerCase().trim();
    return individualCostSheets.find((cs: any) => {
      if (!cs || cs.status === 'CANCELLED' || cs.status === 'SHIFTED_TO_MATCHING') return false;
      const csCust = (cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerNumber || cs.customerSnapshot?.customerId || '').toLowerCase().trim();
      const csMatch = (cs.matchId || cs.matchingId || '').toLowerCase().trim();
      const csProp = (cs.propertyCode || cs.propertySnapshot?.propertyCode || '').toLowerCase().trim();
      const csPropId = (cs.propertyId || '').toLowerCase().trim();
      const matchCustOrM = (cleanCust && csCust && csCust === cleanCust) || (cleanMatch && csMatch && csMatch === cleanMatch);
      const matchP = (cleanProp && csProp === cleanProp) || (cleanProp && csPropId === cleanProp);
      return Boolean(matchCustOrM && matchP);
    });
  };

  const findShiftedCostSheetForProperty = (customerId: string, matchId: string, propertyCodeOrId: string) => {
    const cleanCust = (customerId || '').toLowerCase().trim();
    const cleanMatch = (matchId || '').toLowerCase().trim();
    const cleanProp = (propertyCodeOrId || '').toLowerCase().trim();
    return individualCostSheets.find((cs: any) => {
      if (!cs || cs.status !== 'SHIFTED_TO_MATCHING') return false;
      const csCust = (cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerNumber || cs.customerSnapshot?.customerId || '').toLowerCase().trim();
      const csMatch = (cs.matchId || cs.matchingId || '').toLowerCase().trim();
      const csProp = (cs.propertyCode || cs.propertySnapshot?.propertyCode || '').toLowerCase().trim();
      const csPropId = (cs.propertyId || '').toLowerCase().trim();
      const matchCustOrM = (cleanCust && csCust && csCust === cleanCust) || (cleanMatch && csMatch && csMatch === cleanMatch);
      const matchP = (cleanProp && csProp === cleanProp) || (cleanProp && csPropId === cleanProp);
      return Boolean(matchCustOrM && matchP);
    });
  };

  // CREATE COST SHEET OBJECT FACTORY
  const createCostSheetObject = (prop: any, matchingReq: any, calculated: any, costSheetId: string, versionNum: number = 1): any => {
    const custMob = matchingReq?.mobile || getSelectedCust()?.mobile || '';
    const cleanMob = custMob.replace(/\D/g, '');
    const custId = matchingReq?.customerNumber || getSelectedCust()?.customer_number || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : `SRM-CUS-2026-000999`);
    const matchId = matchingReq?.requestId || getSelectedMatchingId() || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : `SRM-MAT-2026-000999`);
    const propCode = prop.property_code || prop.id || '';

    const rawBhkVal = matchingReq?.configuration || prop?.configuration || prop?.bhk || getSelectedCust()?.configuration || '2BHK';
    const bhkMatch = String(rawBhkVal).match(/\d+\s*BHK/i);
    const cleanBhkVal = bhkMatch ? bhkMatch[0].toUpperCase().replace(/\s+/, ' ') : String(rawBhkVal).split(/\s+/)[0].toUpperCase();
    const displayBhkVal = cleanBhkVal.includes('BHK') ? cleanBhkVal : `${cleanBhkVal} BHK`;

    const radiusVal = matchingReq?.radiusKm || matchingReq?.radius_km || getSelectedCust()?.radius_km || getSelectedCust()?.radiusKm || 2;
    const possVal = prop?.possession_status || matchingReq?.possessionStatus || 'Ready to Move';

    const linkedCust = (getCustomers() || []).find((c: any) =>
      (c.customer_number && custId && c.customer_number === custId) ||
      (cleanMob && cleanMob.length >= 7 && c.mobile && String(c.mobile).replace(/\D/g, '') === cleanMob)
    );
    const custForMatch = {
      ...(linkedCust || {}),
      ...(getSelectedCust() || {}),
      ...(matchingReq || {}),
      carpet_area_min: matchingReq?.carpet_area_min || matchingReq?.super_builtup_area_min || getSelectedCust()?.carpet_area_min || linkedCust?.carpet_area_min,
      carpet_area_max: matchingReq?.carpet_area_max || matchingReq?.super_builtup_area_max || getSelectedCust()?.carpet_area_max || linkedCust?.carpet_area_max,
      super_builtup_area_min: matchingReq?.super_builtup_area_min || matchingReq?.carpet_area_min || getSelectedCust()?.super_builtup_area_min || linkedCust?.super_builtup_area_min,
      super_builtup_area_max: matchingReq?.super_builtup_area_max || matchingReq?.carpet_area_max || getSelectedCust()?.super_builtup_area_max || linkedCust?.super_builtup_area_max,
      avoided_floors: matchingReq?.avoided_floors || matchingReq?.non_preferred_floor || getSelectedCust()?.avoided_floors || linkedCust?.avoided_floors,
      preferred_floors: matchingReq?.preferred_floors || matchingReq?.floor_pref || getSelectedCust()?.preferred_floors || linkedCust?.preferred_floors
    };
    const computedMatch = (matchingReq || getSelectedCust() || linkedCust) && typeof calculatePropertyMatchScore === 'function'
      ? calculatePropertyMatchScore(custForMatch, prop)
      : null;
    const resolvedMatchScore = (typeof prop.matchTotal === 'number' && prop.matchTotal > 0)
      ? prop.matchTotal
      : (computedMatch && typeof computedMatch.total === 'number' && computedMatch.total > 0 ? computedMatch.total : 85);

    return {
      id: costSheetId,
      costSheetId: costSheetId,
      version: `V0${versionNum}`,
      versionNumber: versionNum,
      customerId: custId,
      matchId: matchId,
      matchScore: resolvedMatchScore,
      propertyId: prop.id || propCode,
      propertyCode: propCode,
      status: 'GENERATED',

      // Data Snapshots (Historical Accuracy Guarantee)
      propertySnapshot: {
        propertyId: prop.id || propCode,
        propertyCode: propCode,
        propertyTitle: prop.title || 'Selected Property',
        projectName: prop.project || prop.title || 'Selected Project',
        developerName: prop.developer || 'Channel Partner Developer',
        propertyType: prop.property_type || prop.type || 'Flat / Apartment',
        property_type: prop.property_type || prop.type || 'Flat / Apartment',
        propertyStatus: prop.status || 'AVAILABLE',
        locality: prop.locality || 'Barasat',
        address: `${prop.locality || 'Barasat'}, Station Road, Barasat, West Bengal 700124`,
        city: prop.city || 'Barasat',
        state: 'West Bengal',
        pincode: '700124',
        googleMapLocation: `https://maps.google.com/?q=${prop.latitude || '22.722361'},${prop.longitude || '88.493403'}`,
        latitude: prop.latitude || '22.722361° N',
        longitude: prop.longitude || '88.493403° E',
        bhk: prop.configuration || '3BHK',
        floor: formatFloorOrdinal(prop.floor_num || prop.floor_number || prop.floor || prop.floor_no || prop.unit_floor || ''),
        tower: prop.tower || prop.tower_block || '',
        block: prop.block || '',
        unitNumber: prop.unit || prop.unit_number || prop.unit_no || '',
        towerUnit: formatCostSheetTowerUnit({
          tower: prop.tower || prop.tower_block || '',
          block: prop.block || '',
          floor: formatFloorOrdinal(prop.floor_num || prop.floor_number || prop.floor || prop.floor_no || prop.unit_floor || ''),
          unitNumber: prop.unit || prop.unit_number || prop.unit_no || ''
        }, prop),
        carpetArea: prop.carpet_area ? (typeof prop.carpet_area === 'number' ? `${prop.carpet_area.toLocaleString('en-IN')} Sq.Ft.` : String(prop.carpet_area)) : `${Math.round(parseSqftToNumeric(prop.super_builtup_area || prop.builtup_area || 1200) * 0.78).toLocaleString('en-IN')} Sq.Ft.`,
        builtupArea: prop.builtup_area ? (typeof prop.builtup_area === 'number' ? `${prop.builtup_area.toLocaleString('en-IN')} Sq.Ft.` : String(prop.builtup_area)) : `${parseSqftToNumeric(prop.super_builtup_area || 1200).toLocaleString('en-IN')} Sq.Ft.`,
        superBuiltupArea: prop.super_builtup_area ? (typeof prop.super_builtup_area === 'number' ? `${prop.super_builtup_area.toLocaleString('en-IN')} Sq.Ft.` : String(prop.super_builtup_area)) : `${parseSqftToNumeric(prop.carpet_area || 1200).toLocaleString('en-IN')} Sq.Ft.`,
        balconyArea: '140 Sq.Ft.',
        parking: prop.parkingSlot || 'Covered Slot + EV Charger',
        facing: prop.facing || 'East Facing',
        propertyOrientation: prop.facing || 'East Facing',
        possessionStatus: prop.possession_status || 'Ready to Move',
        possessionDate: 'Immediate Possession',
        price_sqft: prop.price_sqft || prop.price_per_sqft || prop.rate_per_sqft || prop.rate_per_sq_ft || prop.rate_sqft || prop.ratePerSqft || prop.asking_rate || calculated.ratePerSqftStr,
        ratePerSqft: calculated.ratePerSqftStr
      },

      customerSnapshot: (() => {
        const formatBudgetDisplay = (obj: any): string => {
          if (!obj) return '';
          if (obj.budgetRange && String(obj.budgetRange).trim()) return String(obj.budgetRange).trim();
          if (obj.budget && String(obj.budget).trim()) return String(obj.budget).trim();
          const bMin = obj.budget_min;
          const bMax = obj.budget_max;
          if (bMin || bMax) {
            const minUnit = obj.budget_min_unit || obj.budget_unit || 'Lakhs';
            const maxUnit = obj.budget_max_unit || obj.budget_unit || 'Lakhs';
            if (bMin && bMax) {
              return minUnit === maxUnit ? `₹${bMin} – ₹${bMax} ${maxUnit}` : `₹${bMin} ${minUnit} – ₹${bMax} ${maxUnit}`;
            }
            return `₹${bMin || bMax} ${bMin ? minUnit : maxUnit}`;
          }
          return '';
        };
        const resolvedBudget = formatBudgetDisplay(matchingReq) || formatBudgetDisplay(linkedCust) || formatBudgetDisplay(getSelectedCust()) || 'As per Requirement';
        const resolvedPurpose = matchingReq?.transactionType || matchingReq?.requirementType || matchingReq?.purpose || prop?.transaction_type || linkedCust?.purpose || getSelectedCust()?.purpose || 'Buy / Outright Purchase';
        const resolvedRequirement = matchingReq?.requirement || `${displayBhkVal} (${String(resolvedPurpose).toUpperCase()})`;
        const resolvedPrefLoc = matchingReq?.preferredArea || linkedCust?.preferred_location || getSelectedCust()?.preferred_location || prop?.locality || '';

        return {
          customerId: custId,
          customerName: matchingReq?.customerName || getSelectedCust()?.name || getSelectedCust()?.full_name || linkedCust?.full_name || 'Customer',
          mobile: matchingReq?.mobile || getSelectedCust()?.mobile || linkedCust?.mobile || '',
          alternateMobile: matchingReq?.alternateMobile || linkedCust?.alternate_mobile || '',
          email: matchingReq?.email || getSelectedCust()?.email || linkedCust?.email || `${(matchingReq?.customerName || getSelectedCust()?.name || 'customer').toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
          address: resolvedPrefLoc ? `${resolvedPrefLoc}, Kolkata` : 'Kolkata, West Bengal',
          preferredLocation: resolvedPrefLoc || prop?.locality || 'Kolkata',
          preferredBhk: displayBhkVal,
          budget: resolvedBudget,
          budgetRange: resolvedBudget,
          requirement: resolvedRequirement,
          purpose: resolvedPurpose,
          assignedSalesperson: matchingReq?.assignedExecutive || getSelectedCust()?.assigned_salesperson || getSelectedCust()?.assigned_to || ((getUsers() || [])[0]?.full_name ? `${(getUsers() || [])[0].full_name} (${(getUsers() || [])[0].role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'})` : 'Avishek Das (Super Admin)')
        };
      })(),

      matchSnapshot: {
        matchId: matchId,
        matchDate: matchingReq?.date ? formatDateDDMMYYYY(matchingReq.date, matchingReq.date) : formatDateDDMMYYYY(new Date()),
        matchScore: resolvedMatchScore,
        matchRank: resolvedMatchScore >= 90 ? 'Top Recommended Match' : (resolvedMatchScore >= 75 ? 'High Compatibility Match' : 'Qualified Match'),
        radiusKm: radiusVal,
        matchFactors: [
          '✓ Preferred Location',
          `✓ Within ${radiusVal} KM Radius`,
          '✓ Within Budget',
          `✓ ${displayBhkVal} Satisfied`,
          `✓ ${possVal}`
        ]
      },

      pricingSnapshot: {
        basePrice: calculated.basePriceNum,
        ratePerSqft: calculated.ratePerSqftNum,
        floorRise: calculated.floorRiseNum,
        plc: calculated.plcNum,
        parkingCharge: calculated.parkingNum,
        clubCharge: calculated.clubNum,
        maintenance: calculated.maintenanceNum,
        infrastructureCharge: calculated.infraNum,
        legalCharge: calculated.infraNum,
        lawyerCharge: parsePriceToNumeric(prop.lawyer_charge || prop.lawyer_fee || prop.legal_verification_charge || 0),
        documentationCharge: 5000,
        otherCharges: 0,
        discountAmount: calculated.discountAmount || 0,
        subtotalBeforeTax: calculated.subtotalBeforeTax,
        gstPct: calculated.gstPct,
        gstAmount: calculated.gstAmount,
        stampDutyPct: calculated.stampDutyPct,
        stampDutyAmount: calculated.stampDutyAmount,
        registrationPct: calculated.registrationPct,
        registrationAmount: calculated.registrationAmount,
        totalEstimatedCost: calculated.totalEstimatedCost
      },

      formattedPriceBreakup: {
        basePriceStr: calculated.basePriceStr,
        ratePerSqftStr: calculated.ratePerSqftStr,
        floorRiseStr: calculated.floorRiseStr,
        plcStr: calculated.plcStr,
        parkingStr: calculated.parkingStr,
        clubStr: calculated.clubStr,
        maintenanceStr: calculated.maintenanceStr,
        infrastructureStr: calculated.infrastructureStr,
        subtotalStr: calculated.subtotalStr,
        legalStr: calculated.infrastructureStr,
        lawyerStr: (() => {
          const rawLaw = prop.lawyer_charge || prop.lawyer_fee || prop.legal_verification_charge;
          const numLaw = parsePriceToNumeric(rawLaw || 0);
          if (numLaw > 0) return formatIndianRupees(numLaw);
          if (rawLaw && typeof rawLaw === 'string') {
            const trimmed = rawLaw.trim();
            if (trimmed && !trimmed.toLowerCase().includes('included')) return trimmed;
          }
          return 'N/A';
        })(),
        otherStr: 'N/A',
        discountStr: calculated.discountStr || 'N/A',
        gstStr: calculated.gstStr,
        stampDutyStr: calculated.stampDutyStr,
        registrationStr: calculated.registrationStr,
        totalEstimatedCostStr: calculated.totalEstimatedCostStr
      },

      createdBy: matchingReq?.assignedExecutive || getSelectedCust()?.assigned_salesperson || getSelectedCust()?.assigned_to || ((getUsers() || [])[0]?.full_name ? `${(getUsers() || [])[0].full_name} (${(getUsers() || [])[0].role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'})` : 'Avishek Das (Super Admin)'),
      createdAt: formatDateTimeDDMMYYYY(new Date()),
      updatedBy: matchingReq?.assignedExecutive || getSelectedCust()?.assigned_salesperson || getSelectedCust()?.assigned_to || ((getUsers() || [])[0]?.full_name ? `${(getUsers() || [])[0].full_name} (${(getUsers() || [])[0].role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'})` : 'Avishek Das (Super Admin)'),
      updatedAt: formatDateTimeDDMMYYYY(new Date()),

      auditLogs: [
        {
          timestamp: new Date().toISOString(),
          user: matchingReq?.assignedExecutive || getSelectedCust()?.assigned_salesperson || getSelectedCust()?.assigned_to || ((getUsers() || [])[0]?.full_name ? `${(getUsers() || [])[0].full_name} (${(getUsers() || [])[0].role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'})` : 'Avishek Das (Super Admin)'),
          action: 'COST_SHEET_CREATED',
          details: `Created Cost Sheet ${costSheetId} for Property ${propCode}`,
          ip: '127.0.0.1',
          device: 'Chrome / Windows 11'
        }
      ]
    };
  };

  // ROW-LEVEL CREATE COST SHEET CLICK HANDLER
  const handleRowLevelCreateCostSheet = (prop: any) => {
    const currentReq = resolveCurrentMatchingReq(getSelectedMatchingId());

    const custId = currentReq?.customerNumber || getSelectedCust()?.customer_number || '';
    const matchId = currentReq?.requestId || getSelectedMatchingId() || 'SRM-MAT-2026-988588';
    const propCode = prop.property_code || prop.id;

    // Check duplicate
    const existing = findExistingActiveCostSheet(custId, matchId, propCode);
    if (existing) {
      setShowDuplicateCostSheetModal({
        open: true,
        existingSheet: existing,
        property: prop
      });
      return;
    }

    const calculated = calculateIndividualCostSheet(prop);
    const nextId = generateNextIndividualCostSheetCode();

    setShowSingleCostSheetConfirmModal({
      open: true,
      property: prop,
      matchingReq: currentReq,
      calculated,
      nextId
    });
  };

  // Helper to restore all SHIFTED_TO_MATCHING cost sheets belonging to a customer back to active status
  const restoreCustomerShiftedCostSheets = (sheetsList: any[], custId: string, matchId: string, cleanMob: string) => {
    const cleanCust = (custId || '').toLowerCase().trim();
    const cleanMatch = (matchId || '').toLowerCase().trim();
    return (sheetsList || []).map((cs: any) => {
      if (!cs || cs.status !== 'SHIFTED_TO_MATCHING') return cs;
      const csCust = (cs.customerId || cs.customerNumber || cs.customerSnapshot?.customerNumber || cs.customerSnapshot?.customerId || '').toLowerCase().trim();
      const csMatch = (cs.matchId || cs.matchingId || cs.parentMatchingId || '').toLowerCase().trim();
      const csMob = (cs.mobile || cs.customerSnapshot?.mobile || '').replace(/\D/g, '');
      const matchesCust = (cleanCust && csCust && csCust === cleanCust) ||
                          (cleanMatch && csMatch && csMatch === cleanMatch) ||
                          (cleanMob && cleanMob.length >= 7 && csMob === cleanMob);
      if (matchesCust) {
        return {
          ...cs,
          status: cs.versionNumber && cs.versionNumber > 1 ? 'REVISED' : 'GENERATED',
          visitId: undefined
        };
      }
      return cs;
    });
  };

  // EXECUTE SINGLE COST SHEET CREATION
  const executeSingleCostSheetCreation = () => {
    if (!showSingleCostSheetConfirmModal) return;
    const { property: prop, matchingReq, calculated, nextId } = showSingleCostSheetConfirmModal;

    const custMob = matchingReq?.mobile || getSelectedCust()?.mobile || '';
    const cleanMob = custMob.replace(/\D/g, '');
    const custId = matchingReq?.customerNumber || getSelectedCust()?.customer_number || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : `SRM-CUS-2026-000999`);
    const matchId = matchingReq?.requestId || getSelectedMatchingId() || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : `SRM-MAT-2026-000999`);
    const propCode = prop?.property_code || prop?.id || '';

    const shiftedExisting = findShiftedCostSheetForProperty(custId, matchId, propCode);
    const freshCostSheet = createCostSheetObject(prop, matchingReq, calculated, nextId, 1);

    let effectiveCostSheet = freshCostSheet;
    let updatedCostSheets: any[];
    if (shiftedExisting) {
      effectiveCostSheet = {
        ...freshCostSheet,
        id: shiftedExisting.id || shiftedExisting.costSheetId,
        costSheetId: shiftedExisting.costSheetId || shiftedExisting.id,
        version: shiftedExisting.version || 'V01',
        versionNumber: shiftedExisting.versionNumber || 1,
        status: shiftedExisting.versionNumber && shiftedExisting.versionNumber > 1 ? 'REVISED' : 'GENERATED',
        visitId: undefined
      };
      updatedCostSheets = (individualCostSheets || []).map((cs: any) =>
        (cs.costSheetId === effectiveCostSheet.costSheetId || (cs.id && cs.id === effectiveCostSheet.id))
          ? effectiveCostSheet
          : cs
      );
    } else {
      updatedCostSheets = [freshCostSheet, ...(individualCostSheets || [])];
    }
    updatedCostSheets = restoreCustomerShiftedCostSheets(updatedCostSheets, custId, matchId, cleanMob);
    setIndividualCostSheets(updatedCostSheets);

    // Automatically register/update customer in Customer Management (Customer Master Vault)
    const custName = matchingReq?.customerName || getSelectedCust()?.name || getSelectedCust()?.full_name || 'Customer';
    const custMobile = matchingReq?.mobile || getSelectedCust()?.mobile || '';
    const cleanMobile = custMobile.replace(/\D/g, '');
    const custEmail = matchingReq?.email || getSelectedCust()?.email || `${custName.toLowerCase().replace(/\s+/g, '.')}@gmail.com`;
    const askingPrice = prop?.basePrice ? `₹${Number(prop.basePrice).toLocaleString('en-IN')}` : '₹35L - ₹50L';
    const totalEst = calculated?.grandTotalEstimatedCost ? `₹${Number(calculated.grandTotalEstimatedCost).toLocaleString('en-IN')}` : '₹37,62,013';

    const newCustomerRecord = {
      id: `CUS-${custId}`,
      customer_number: custId,
      full_name: custName,
      name: custName,
      mobile: custMobile,
      email: custEmail,
      city: 'Kolkata',
      preferred_location: matchingReq?.preferredArea || prop?.locality || 'Barasat, Kolkata',
      property_type: matchingReq?.propertyType || prop?.property_type || 'Flat / Apartment',
      configuration: matchingReq?.configuration || prop?.configuration || '2BHK',
      budget: matchingReq?.budget || `${askingPrice} (Total: ${totalEst})`,
      budget_min: matchingReq?.budget_min || 2500000,
      budget_max: matchingReq?.budget_max || 5000000,
      purchase_timeline: 'Immediate (< 30 Days)',
      loan_required: true,
      investment_purpose: matchingReq?.purpose || 'Self / End Use',
      customer_status: 'COST_SHEET_CREATED',
      status: 'COST_SHEET_CREATED',
      priority: matchingReq?.priority || 'HOT',
      quality_score: matchingReq?.leadScore || 88,
      source: 'Cost Sheet Generation',
      created_at: new Date().toISOString(),
      is_deleted: false
    };

    const existingCustMatch = (getCustomers() || []).some((c: any) =>
      (c.customer_number && c.customer_number === custId) ||
      (cleanMobile && c.mobile && c.mobile.replace(/\D/g, '') === cleanMobile)
    );
    const updatedCustomersAfterSingleCs = existingCustMatch
      ? (getCustomers() || []).map((c: any) =>
          ((c.customer_number === custId || (cleanMobile && c.mobile && c.mobile.replace(/\D/g, '') === cleanMobile))
            ? { ...c, customer_status: 'COST_SHEET_CREATED', status: 'COST_SHEET_CREATED' }
            : c)
        )
      : [newCustomerRecord, ...(getCustomers() || [])];
    setCustomers(updatedCustomersAfterSingleCs);

    // Update or upsert matching request queue status to COST_SHEET_CREATED
    let matchedInQueue = false;
    const updatedMatchingAfterSingleCs = (getMatchingRequestsQueue() || []).map(req => {
      const rMob = (req.mobile || '').replace(/\D/g, '');
      if (req.requestId === matchId || (custId && req.customerNumber === custId) || (cleanMobile && cleanMobile.length >= 7 && rMob === cleanMobile)) {
        matchedInQueue = true;
        return {
          ...req,
          costSheetId: effectiveCostSheet.costSheetId,
          status: 'COST_SHEET_CREATED',
          handoffNote: undefined
        };
      }
      return req;
    });
    if (!matchedInQueue && (custName || custId)) {
      updatedMatchingAfterSingleCs.unshift({
        id: matchId,
        requestId: matchId,
        customerName: custName,
        customerNumber: custId,
        mobile: custMobile,
        configuration: matchingReq?.configuration || prop?.configuration || '2BHK',
        preferredArea: matchingReq?.preferredArea || prop?.locality || 'Barasat, Kolkata',
        budget: matchingReq?.budget || `${askingPrice} (Total: ${totalEst})`,
        costSheetId: effectiveCostSheet.costSheetId,
        status: 'COST_SHEET_CREATED',
        date: formatDateDDMMYYYY(new Date())
      });
    }
    setMatchingRequestsQueue(updatedMatchingAfterSingleCs);

    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        cost_sheets: updatedCostSheets,
        matching_requests: updatedMatchingAfterSingleCs,
        customers: updatedCustomersAfterSingleCs
      });
    }

    const propCodeUpper = String(propCode).trim().toUpperCase();
    setSelectedPropertyIds((prev: any[]) => prev.filter((id: any) => String(id || '').trim().toUpperCase() !== propCodeUpper));
    setShowSingleCostSheetConfirmModal(null);
    setSearchQuery('');
    setIndividualCostSheetsSearch('');
    setIndividualCostSheetsStatusFilter('ALL');
    setActiveTab('cost_sheet_share');
    setActiveCostSheetShareSubTab('individual_cost_sheets');
    setShowViewIndividualCostSheetModal({
      open: true,
      costSheet: effectiveCostSheet
    });
  };

  // BULK SELECTION HANDLER (ONE PROPERTY = ONE COST SHEET)
  const handleBulkCreateCostSheets = () => {
    if (getSelectedPropertyIds().length === 0) {
      alert('⚠️ Please select at least one property from the checkbox list to create Cost Sheets.');
      return;
    }

    const currentReq = resolveCurrentMatchingReq(getSelectedMatchingId());
    const selectedSet = new Set(
      (getSelectedPropertyIds() || []).map((id: string) => String(id || '').trim().toUpperCase()).filter(Boolean)
    );
    const selectedProps = (getProperties() || []).filter(p => {
        const pCode = String(p.property_code || '').trim().toUpperCase();
        const pId = String(p.id || '').trim().toUpperCase();
        return (pCode && selectedSet.has(pCode)) || (pId && selectedSet.has(pId));
      })
      .map(p => {
        const res = currentReq ? calculatePropertyMatchScore(currentReq, p) : null;
        return {
          ...p,
          matchTotal: (res && res.total > 0) ? res.total : p.matchTotal
        };
      });

    setShowBulkCostSheetConfirmModal({
      open: true,
      properties: selectedProps,
      matchingReq: currentReq
    });
  };

  // EXECUTE BULK CREATION
  const executeBulkCostSheetsCreation = () => {
    if (!showBulkCostSheetConfirmModal) return;
    const { properties: selectedProps, matchingReq } = showBulkCostSheetConfirmModal;

    const createdSheets: any[] = [];
    const reactivatedSheetsById = new Map<string, any>();
    const custMob = matchingReq?.mobile || getSelectedCust()?.mobile || '';
    const cleanMob = custMob.replace(/\D/g, '');
    const custId = matchingReq?.customerNumber || getSelectedCust()?.customer_number || (cleanMob ? `SRM-CUS-2026-${cleanMob.slice(-6)}` : `SRM-CUS-2026-000999`);
    const matchId = matchingReq?.requestId || getSelectedMatchingId() || (cleanMob ? `SRM-MAT-2026-${cleanMob.slice(-6)}` : `SRM-MAT-2026-000999`);

    let createdOffset = 0;
    selectedProps.forEach((prop) => {
      const propCode = prop.property_code || prop.id;

      // Check active duplicate
      const existing = findExistingActiveCostSheet(custId, matchId, propCode);
      if (existing) {
        createdSheets.push(existing);
        return;
      }

      const calculated = calculateIndividualCostSheet(prop);
      const shiftedExisting = findShiftedCostSheetForProperty(custId, matchId, propCode);
      if (shiftedExisting) {
        const freshObj = createCostSheetObject(prop, matchingReq, calculated, shiftedExisting.costSheetId || shiftedExisting.id, shiftedExisting.versionNumber || 1);
        const reactivated = {
          ...freshObj,
          id: shiftedExisting.id || shiftedExisting.costSheetId,
          costSheetId: shiftedExisting.costSheetId || shiftedExisting.id,
          version: shiftedExisting.version || 'V01',
          versionNumber: shiftedExisting.versionNumber || 1,
          status: 'GENERATED',
          visitId: undefined
        };
        reactivatedSheetsById.set(String(reactivated.costSheetId).toLowerCase(), reactivated);
        createdSheets.push(reactivated);
        return;
      }

      const nextId = generateNextIndividualCostSheetCode(createdOffset);
      createdOffset += 1;

      const sheetObj = createCostSheetObject(prop, matchingReq, calculated, nextId, 1);
      createdSheets.push(sheetObj);
    });

    // Save newly created & reactivated sheets, and restore any previously shifted cost sheets for this customer
    const baseUpdatedSheets = (individualCostSheets || []).map((cs: any) => {
      const key = String(cs?.costSheetId || cs?.id || '').toLowerCase();
      return (key && reactivatedSheetsById.has(key)) ? reactivatedSheetsById.get(key) : cs;
    });
    const newOnly = createdSheets.filter(cs => !baseUpdatedSheets.some(existing => existing.costSheetId === cs.costSheetId));
    const updatedCostSheets = restoreCustomerShiftedCostSheets([...newOnly, ...baseUpdatedSheets], custId, matchId, cleanMob);
    setIndividualCostSheets(updatedCostSheets);

    // Automatically register/update customer in Customer Management (Customer Master Vault)
    const custName = matchingReq?.customerName || getSelectedCust()?.name || getSelectedCust()?.full_name || 'Customer';
    const custMobile = matchingReq?.mobile || getSelectedCust()?.mobile || '';
    const cleanMobile = custMobile.replace(/\D/g, '');
    const custEmail = matchingReq?.email || getSelectedCust()?.email || `${custName.toLowerCase().replace(/\s+/g, '.')}@gmail.com`;

    const newCustomerRecord = {
      id: `CUS-${custId}`,
      customer_number: custId,
      full_name: custName,
      name: custName,
      mobile: custMobile,
      email: custEmail,
      city: 'Kolkata',
      preferred_location: matchingReq?.preferredArea || selectedProps[0]?.locality || 'Barasat, Kolkata',
      property_type: matchingReq?.propertyType || selectedProps[0]?.property_type || 'Flat / Apartment',
      configuration: matchingReq?.configuration || selectedProps[0]?.configuration || '2BHK',
      budget: matchingReq?.budget || '₹25,00,000 - ₹38,00,000',
      budget_min: matchingReq?.budget_min || 2500000,
      budget_max: matchingReq?.budget_max || 5000000,
      purchase_timeline: 'Immediate (< 30 Days)',
      loan_required: true,
      investment_purpose: matchingReq?.purpose || 'Self / End Use',
      customer_status: 'COST_SHEET_CREATED',
      status: 'COST_SHEET_CREATED',
      priority: matchingReq?.priority || 'HOT',
      quality_score: matchingReq?.leadScore || 88,
      source: 'Cost Sheet Generation',
      created_at: new Date().toISOString(),
      is_deleted: false
    };

    const existingBulkCust = (getCustomers() || []).some((c: any) =>
      (c.customer_number && c.customer_number === custId) ||
      (cleanMobile && c.mobile && c.mobile.replace(/\D/g, '') === cleanMobile)
    );
    const updatedCustomersAfterBulkCs = existingBulkCust
      ? (getCustomers() || []).map((c: any) =>
          ((c.customer_number === custId || (cleanMobile && c.mobile && c.mobile.replace(/\D/g, '') === cleanMobile))
            ? { ...c, customer_status: 'COST_SHEET_CREATED', status: 'COST_SHEET_CREATED' }
            : c)
        )
      : [newCustomerRecord, ...(getCustomers() || [])];
    setCustomers(updatedCustomersAfterBulkCs);

    // Update or upsert matching request status to COST_SHEET_CREATED
    let matchedBulkInQueue = false;
    const updatedMatchingAfterBulkCs = (getMatchingRequestsQueue() || []).map(req => {
      const rMob = (req.mobile || '').replace(/\D/g, '');
      if (req.requestId === matchId || (custId && req.customerNumber === custId) || (cleanMobile && cleanMobile.length >= 7 && rMob === cleanMobile)) {
        matchedBulkInQueue = true;
        return {
          ...req,
          costSheetId: createdSheets[0]?.costSheetId,
          status: 'COST_SHEET_CREATED',
          handoffNote: undefined
        };
      }
      return req;
    });
    if (!matchedBulkInQueue && (custName || custId)) {
      updatedMatchingAfterBulkCs.unshift({
        id: matchId,
        requestId: matchId,
        customerName: custName,
        customerNumber: custId,
        mobile: custMobile,
        configuration: matchingReq?.configuration || selectedProps[0]?.configuration || '2BHK',
        preferredArea: matchingReq?.preferredArea || selectedProps[0]?.locality || 'Barasat, Kolkata',
        budget: matchingReq?.budget || '₹25,00,000 - ₹38,00,000',
        costSheetId: createdSheets[0]?.costSheetId,
        status: 'COST_SHEET_CREATED',
        date: formatDateDDMMYYYY(new Date())
      });
    }
    setMatchingRequestsQueue(updatedMatchingAfterBulkCs);

    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        cost_sheets: updatedCostSheets,
        matching_requests: updatedMatchingAfterBulkCs,
        customers: updatedCustomersAfterBulkCs
      });
    }

    setSelectedPropertyIds([]);
    setShowBulkCostSheetConfirmModal(null);
    setShowBulkCostSheetSuccessModal({
      open: true,
      createdSheets
    });
  };

  // CALCULATE REVISION LIVE TOTALS HELPER
  const calculateRevisionLiveTotals = (form: any) => {
    const base = form.revBasePrice || 0;
    const floor = form.revFloorRise || 0;
    const plc = form.revPlc || 0;
    const park = form.revParking || 0;
    const club = form.revClub || 0;
    const maint = form.revMaintenance || 0;
    const infra = form.revInfraLegal || 0;
    const disc = form.revDiscount || 0;

    const brokBaseSum = base + floor + plc + park;
    const brokPct = form.revBrokeragePct !== undefined ? Number(form.revBrokeragePct) : 0;
    const brok = brokPct === 0 ? 0 : (brokPct > 0 ? Math.round((brokBaseSum * brokPct) / 100) : (form.revBrokerage || 0));

    const subtotal = Math.max(0, (base + floor + plc + park + club + maint + infra) - disc);
    const gstPct = form.revGstPct !== undefined ? form.revGstPct : 5;
    const stampPct = form.revStampDutyPct !== undefined ? form.revStampDutyPct : 5;
    const regPct = form.revRegPct !== undefined ? form.revRegPct : 1;

    const gst = subtotal > 0 ? Math.round((subtotal * gstPct) / 100) : 0;
    const stamp = subtotal > 0 ? Math.round((subtotal * stampPct) / 100) : 0;
    const reg = subtotal > 0 ? Math.round((subtotal * regPct) / 100) : 0;
    const grandTotal = subtotal + gst + stamp + reg + brok;

    return { subtotal, gst, stamp, reg, grandTotal, brok };
  };

  // EXECUTE COST SHEET EDIT / REVISION (FULL DETAILS REVISION - V02, V03 OR IN-PLACE EDIT)
  const executeCreateRevision = (inPlace: boolean = false) => {
    if (!showRevisionModal) return;
    const form = showRevisionModal;
    const costSheet = form.costSheet;

    const nextVerNum = inPlace ? (costSheet.versionNumber || 1) : ((costSheet.versionNumber || 1) + 1);
    const newVerCode = inPlace ? (costSheet.version || 'V01') : `V0${nextVerNum}`;

    const liveCalc = calculateRevisionLiveTotals(form);
    const oldTotalStr = costSheet.formattedPriceBreakup?.totalEstimatedCostStr || formatIndianRupees(costSheet.pricingSnapshot?.totalEstimatedCost || 0);

    const brokBaseSum = form.revBasePrice + form.revFloorRise + form.revPlc + form.revParking;
    const brokPct = form.revBrokeragePct !== undefined ? Number(form.revBrokeragePct) : 0;
    const finalBrokNum = brokPct === 0 ? 0 : (brokPct > 0 ? Math.round((brokBaseSum * brokPct) / 100) : (form.revBrokerage || 0));

    // Detect changed fields for audit trail
    const changedFields: string[] = [];
    const origPs = costSheet.pricingSnapshot || {};
    if (form.revBasePrice !== origPs.basePrice) changedFields.push('Base Asking Price');
    if (form.revFloorRise !== origPs.floorRise) changedFields.push('Floor Rise Fee');
    if (form.revPlc !== origPs.plc) changedFields.push('PLC Charge');
    if (form.revParking !== origPs.parkingCharge) changedFields.push('Parking Charge');
    if (form.revClub !== origPs.clubCharge) changedFields.push('Clubhouse Fee');
    if (form.revMaintenance !== origPs.maintenance) changedFields.push('Maintenance Advance');
    if (form.revInfraLegal !== ((origPs.infrastructureCharge || 0) + (origPs.legalCharge || 0))) changedFields.push('Infra & Legal');
    if (finalBrokNum !== origPs.brokerageCharge || brokPct !== origPs.brokeragePct) changedFields.push('Brokerage Charge');
    if (form.revDiscount !== origPs.discountAmount) changedFields.push('Special Discount');
    if (form.revGstPct !== origPs.gstPct) changedFields.push('GST Rate');
    if (form.revStampDutyPct !== origPs.stampDutyPct) changedFields.push('Stamp Duty Rate');
    if (form.revRegPct !== origPs.registrationPct) changedFields.push('Registration Fee Rate');
    if (form.customerName && form.customerName !== (costSheet.customerSnapshot?.customerName || costSheet.customerName)) changedFields.push('Customer Name');
    if (form.customerMobile && form.customerMobile !== (costSheet.customerSnapshot?.mobile || costSheet.mobile)) changedFields.push('Customer Mobile');
    if (form.revUnitNotes && form.revUnitNotes !== formatCostSheetTowerUnit(costSheet.propertySnapshot, undefined, true)) changedFields.push('Unit & Floor Notes');

    const superAreaNum = parseSqftToNumeric(costSheet.propertySnapshot?.superBuiltupArea || costSheet.propertySnapshot?.super_builtup_area || costSheet.propertySnapshot?.builtupArea || costSheet.propertySnapshot?.carpetArea || 1250);
    const ratePerSqft = superAreaNum > 0 ? Math.round(form.revBasePrice / superAreaNum) : 4000;

    const newCustName = form.customerName || costSheet.customerSnapshot?.customerName || costSheet.customerName || 'Customer';
    const newCustMob = form.customerMobile || costSheet.customerSnapshot?.mobile || costSheet.mobile || '';

    const revisedSheet = {
      ...costSheet,
      customerName: newCustName,
      mobile: newCustMob,
      version: newVerCode,
      versionNumber: nextVerNum,
      status: inPlace ? (costSheet.status || 'GENERATED') : 'REVISED',
      revisionReason: form.reason || (inPlace ? 'Cost sheet details edited.' : 'Manager approved price adjustment.'),
      previousPriceStr: oldTotalStr,
      changedFields: changedFields.length > 0 ? changedFields : ['Details & Pricing Update'],
      customerSnapshot: {
        ...costSheet.customerSnapshot,
        customerName: newCustName,
        mobile: newCustMob
      },
      propertySnapshot: {
        ...costSheet.propertySnapshot,
        towerUnit: form.revUnitNotes || costSheet.propertySnapshot?.towerUnit
      },
      pricingSnapshot: {
        ...origPs,
        basePrice: form.revBasePrice,
        ratePerSqft: ratePerSqft,
        floorRise: form.revFloorRise,
        plc: form.revPlc,
        parkingCharge: form.revParking,
        clubCharge: form.revClub,
        maintenance: form.revMaintenance,
        infrastructureCharge: form.revInfraLegal,
        legalCharge: 0,
        brokeragePct: brokPct,
        brokerageCharge: finalBrokNum,
        discountAmount: form.revDiscount,
        subtotalBeforeTax: liveCalc.subtotal,
        gstPct: form.revGstPct,
        gstAmount: liveCalc.gst,
        stampDutyPct: form.revStampDutyPct,
        stampDutyAmount: liveCalc.stamp,
        registrationPct: form.revRegPct,
        registrationAmount: liveCalc.reg,
        totalEstimatedCost: liveCalc.grandTotal
      },
      formattedPriceBreakup: {
        basePriceStr: formatIndianRupees(form.revBasePrice),
        ratePerSqftStr: `₹${ratePerSqft.toLocaleString('en-IN')}/Sq.Ft.`,
        floorRiseStr: form.revFloorRise > 0 ? formatIndianRupees(form.revFloorRise) : 'N/A',
        plcStr: form.revPlc > 0 ? formatIndianRupees(form.revPlc) : 'N/A',
        parkingStr: form.revParking > 0 ? formatIndianRupees(form.revParking) : 'N/A',
        clubStr: form.revClub > 0 ? formatIndianRupees(form.revClub) : 'N/A',
        maintenanceStr: form.revMaintenance > 0 ? formatIndianRupees(form.revMaintenance) : 'N/A',
        infrastructureStr: form.revInfraLegal > 0 ? formatIndianRupees(form.revInfraLegal) : 'N/A',
        brokerageStr: finalBrokNum > 0 ? `${formatIndianRupees(finalBrokNum)}${brokPct > 0 ? ` (${brokPct}%)` : ''}` : '0% (Zero Brokerage for Buyer)',
        legalStr: form.revInfraLegal > 0 ? formatIndianRupees(form.revInfraLegal) : 'N/A',
        otherStr: 'N/A',
        discountStr: form.revDiscount > 0 ? formatIndianRupees(form.revDiscount) : 'N/A',
        subtotalStr: formatIndianRupees(liveCalc.subtotal),
        gstStr: `${formatIndianRupees(liveCalc.gst)} (${form.revGstPct}%)`,
        stampDutyStr: `${formatIndianRupees(liveCalc.stamp)} (${form.revStampDutyPct}%)`,
        registrationStr: `${formatIndianRupees(liveCalc.reg)} (${form.revRegPct}%)`,
        totalEstimatedCostStr: formatIndianRupees(liveCalc.grandTotal)
      },
      updatedBy: 'Team Lead',
      updatedAt: formatDateTimeDDMMYYYY(new Date()),
      auditLogs: [
        {
          timestamp: new Date().toISOString(),
          user: 'Team Lead',
          action: inPlace ? 'COST_SHEET_EDITED' : 'COST_SHEET_REVISED',
          details: `${inPlace ? 'Edited' : 'Created Revision ' + newVerCode}. Modified: ${changedFields.join(', ') || 'Pricing'}. New Total: ${formatIndianRupees(liveCalc.grandTotal)}. Reason: ${form.reason || 'N/A'}`,
          ip: '127.0.0.1',
          device: 'Chrome / Windows 11'
        },
        ...(costSheet.auditLogs || [])
      ]
    };

    setIndividualCostSheets(prev => prev.map(cs => cs.costSheetId === costSheet.costSheetId ? revisedSheet : cs));

    // Update customers state if customer details changed
    if (newCustName || newCustMob) {
      const custId = costSheet.customerId || costSheet.customerSnapshot?.customerId || costSheet.customerSnapshot?.customerNumber;
      if (custId) {
        setCustomers(prev => prev.map(c => (c.customer_number === custId || c.id === custId) ? { ...c, full_name: newCustName, name: newCustName, mobile: newCustMob } : c));
      }
    }

    setShowRevisionModal(null);
    setShowViewIndividualCostSheetModal({
      open: true,
      costSheet: revisedSheet
    });
    alert(inPlace ? `✏️ Cost Sheet ${costSheet.costSheetId} updated successfully!` : `🚀 New Revision ${newVerCode} for Cost Sheet ${costSheet.costSheetId} created successfully!`);
  };

  const generateNextCostSheetCode = () => generateNextIndividualCostSheetCode();

  const exportCostSheetCSV = () => {
    const sourceList = (individualCostSheets && individualCostSheets.length > 0) ? individualCostSheets : costSheetShares;
    const rows = (sourceList || []).map((cs: any) => {
      const snap = cs.customerSnapshot || {};
      return {
        'Cost Sheet ID': cs.costSheetId || cs.id || '',
        'Customer Tracking ID': cs.customerNumber || cs.customerId || snap.customerNumber || snap.customerId || '',
        'Customer Name': cs.customerName || cs.name || snap.name || '',
        'Customer Mobile': cs.mobile || cs.customerMobile || snap.mobile || '',
        'Property Code': cs.propertyCode || cs.property_code || '',
        'Property Title': cs.propertyName || cs.propertyTitle || '',
        'Unit / Flat No': cs.unitNumber || cs.flat_no || '',
        'Floor Number': cs.floor || '',
        'Carpet Area (Sq.Ft.)': cs.carpetArea || '',
        'Base Price (₹)': cs.basePrice || cs.basicCost || '',
        'Total All-Inclusive Cost (₹)': cs.totalCost || cs.grandTotal || cs.finalPrice || '',
        'Brokerage Payable (₹)': cs.brokerageAmount || '',
        'Share Status': cs.status || 'SHARED',
        'Shared By Executive': cs.sharedBy || cs.executive || '',
        'Date Shared': cs.date || cs.createdAt || ''
      };
    });
    downloadFormattedCSV(rows, 'Cost_Sheet_Sharing_Export');
  };

  return {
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
  };
};

export interface CostSheetModalsProps {
  isLight: boolean;
  windowWidth: number;
  customers: any[];
  selectedCust: any;
  properties: any[];
  matchingRequestsQueue: any[];
  individualCostSheets: any[];
  showViewIndividualCostSheetModal: { open: boolean; costSheet: any } | null;
  setShowViewIndividualCostSheetModal: React.Dispatch<React.SetStateAction<{ open: boolean; costSheet: any } | null>>;
  showSingleCostSheetConfirmModal: { open: boolean; property: any; matchingReq: any; calculated: any; nextId: string } | null;
  setShowSingleCostSheetConfirmModal: React.Dispatch<React.SetStateAction<{ open: boolean; property: any; matchingReq: any; calculated: any; nextId: string } | null>>;
  showDuplicateCostSheetModal: { open: boolean; existingSheet: any; property: any } | null;
  setShowDuplicateCostSheetModal: React.Dispatch<React.SetStateAction<{ open: boolean; existingSheet: any; property: any } | null>>;
  showBulkCostSheetConfirmModal: { open: boolean; properties: any[]; matchingReq: any } | null;
  setShowBulkCostSheetConfirmModal: React.Dispatch<React.SetStateAction<{ open: boolean; properties: any[]; matchingReq: any } | null>>;
  showBulkCostSheetSuccessModal: { open: boolean; createdSheets: any[] } | null;
  setShowBulkCostSheetSuccessModal: React.Dispatch<React.SetStateAction<{ open: boolean; createdSheets: any[] } | null>>;
  showRevisionModal: any;
  setShowRevisionModal: React.Dispatch<React.SetStateAction<any>>;
  setShowScheduleVisitModal: React.Dispatch<React.SetStateAction<any>>;
  setShowShiftToMatchingModal: React.Dispatch<React.SetStateAction<any>>;
  setSelectedMatchingId: React.Dispatch<React.SetStateAction<string>>;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
  setActiveVisitSubTab: React.Dispatch<React.SetStateAction<any>>;
  setActiveCostSheetShareSubTab: React.Dispatch<React.SetStateAction<string>>;
  setIndividualCostSheetsSearch: React.Dispatch<React.SetStateAction<string>>;
  setIndividualCostSheetsStatusFilter: React.Dispatch<React.SetStateAction<string>>;
  formatCostSheetTowerUnit: (propObj: any, matchedProp?: any, includeFacing?: boolean) => string;
  formatFloorOrdinal: (raw: any) => string;
  downloadCostSheetPDF: (costSheet: any) => void;
  sendCostSheetWhatsApp: (costSheet: any, autoPrintPdf?: boolean) => void;
  handleOpenRevisionModal: (costSheet: any) => void;
  executeSingleCostSheetCreation: () => void;
  executeBulkCostSheetsCreation: () => void;
  calculateRevisionLiveTotals: (form: any) => any;
  executeCreateRevision: (inPlace?: boolean) => void;
}

export const CostSheetModals: React.FC<CostSheetModalsProps> = ({
  isLight,
  windowWidth,
  customers,
  selectedCust,
  properties,
  matchingRequestsQueue,
  individualCostSheets,
  showViewIndividualCostSheetModal,
  setShowViewIndividualCostSheetModal,
  showSingleCostSheetConfirmModal,
  setShowSingleCostSheetConfirmModal,
  showDuplicateCostSheetModal,
  setShowDuplicateCostSheetModal,
  showBulkCostSheetConfirmModal,
  setShowBulkCostSheetConfirmModal,
  showBulkCostSheetSuccessModal,
  setShowBulkCostSheetSuccessModal,
  showRevisionModal,
  setShowRevisionModal,
  setShowScheduleVisitModal,
  setShowShiftToMatchingModal,
  setSelectedMatchingId,
  setSearchQuery,
  setActiveTab,
  setActiveVisitSubTab,
  setActiveCostSheetShareSubTab,
  setIndividualCostSheetsSearch,
  setIndividualCostSheetsStatusFilter,
  formatCostSheetTowerUnit,
  formatFloorOrdinal,
  downloadCostSheetPDF,
  sendCostSheetWhatsApp,
  handleOpenRevisionModal,
  executeSingleCostSheetCreation,
  executeBulkCostSheetsCreation,
  calculateRevisionLiveTotals,
  executeCreateRevision
}) => {
  return (
    <>
      {showViewIndividualCostSheetModal && showViewIndividualCostSheetModal.open && showViewIndividualCostSheetModal.costSheet && (() => {
        const cs = showViewIndividualCostSheetModal.costSheet;
        const cust = cs.customerSnapshot || {};
        const prop = cs.propertySnapshot || {};
        const match = cs.matchSnapshot || {};
        const pricing = cs.pricingSnapshot || {};
        const pb = cs.formattedPriceBreakup || {};

        const custName = cust.customerName || cs.customerName || 'Valued Customer';
        const custMobile = cust.mobile || cs.mobile || '91-9593193209';
        const custId = cust.customerId || cust.customerNumber || cs.customerId || 'SRM-CUS-2026-000192';
        const matchId = match.matchId || cs.matchId || 'SRM-MAT-2026-710021';
        const liveViewCust = (customers || []).find((c: any) =>
          (c.customer_number && custId && c.customer_number === custId) ||
          (c.id && custId && c.id === custId)
        );
        const liveViewMatch = (matchingRequestsQueue || []).find((m: any) =>
          (m.requestId && matchId && m.requestId === matchId) ||
          (m.customerNumber && custId && m.customerNumber === custId)
        );
        const formatViewBudget = (obj: any): string => {
          if (!obj) return '';
          if (obj.budgetRange && String(obj.budgetRange).trim()) return String(obj.budgetRange).trim();
          if (obj.budget && String(obj.budget).trim()) return String(obj.budget).trim();
          const bMin = obj.budget_min;
          const bMax = obj.budget_max;
          if (bMin || bMax) {
            const minUnit = obj.budget_min_unit || obj.budget_unit || 'Lakhs';
            const maxUnit = obj.budget_max_unit || obj.budget_unit || 'Lakhs';
            if (bMin && bMax) {
              return minUnit === maxUnit ? `₹${bMin} – ₹${bMax} ${maxUnit}` : `₹${bMin} ${minUnit} – ₹${bMax} ${maxUnit}`;
            }
            return `₹${bMin || bMax} ${bMin ? minUnit : maxUnit}`;
          }
          return '';
        };

        const custEmail = (cust.email && cust.email !== 'customer@example.com' ? cust.email : '') || (liveViewCust?.email && liveViewCust.email !== 'customer@example.com' ? liveViewCust.email : '') || 'N/A';
        const preferredLoc = cust.preferredLocation || liveViewMatch?.preferredArea || liveViewCust?.preferred_location || prop.locality || cs.locality || '';
        const budgetRange = cust.budgetRange || formatViewBudget(liveViewMatch) || formatViewBudget(liveViewCust) || cust.budget || 'As per Requirement';
        
        const propTitle = prop.propertyTitle || prop.projectName || cs.propertyTitle || 'Selected Property';
        const devName = prop.developerName || cs.developerName || 'Partner Developer Builder';
        const locality = prop.locality || cs.locality || 'N/A';
        const bhk = prop.bhk || prop.configuration || cs.bhk || '2BHK';

        const propCategory = prop.property_type || prop.propertyType || cs.propertyType || 'Flat / Apartment';
        const propCode = prop.propertyCode || cs.propertyCode || cs.propertyId || 'SRM-PROP-2026-000437';
        const matchedViewProp = properties.find((p: any) => p.property_code === propCode || p.id === propCode);
        const rawReqPurpose = cust.purpose && cust.purpose !== 'Self / End Use'
          ? cust.purpose
          : (liveViewMatch?.transactionType || liveViewMatch?.requirementType || matchedViewProp?.transaction_type || cust.purpose || liveViewCust?.purpose || 'Buy / Outright Purchase');
        const reqStr = cust.requirement || `${bhk} (${String(rawReqPurpose).toUpperCase()})`;
        const towerUnit = formatCostSheetTowerUnit(prop, matchedViewProp);
        const floorRiseLabel = formatFloorOrdinal(
          prop.floor || prop.floor_num || prop.floor_number || prop.unit_floor ||
          matchedViewProp?.floor_num || matchedViewProp?.floor_number || matchedViewProp?.floor || ''
        );
        
        const superAreaRaw = prop.superBuiltupArea || prop.super_builtup_area || cs.superBuiltupArea || '1150';
        const superAreaNum = parseFloat(String(superAreaRaw).replace(/,/g, '').replace(/[^\d.]/g, '')) || 1150;
        const superAreaStr = String(superAreaRaw).includes('Sq.Ft.') ? String(superAreaRaw) : `${superAreaNum.toLocaleString('en-IN')} Sq.Ft.`;

        const carpetAreaRaw = prop.carpetArea || (superAreaNum ? (superAreaNum * 0.75) : 862.5);
        const carpetAreaStr = typeof carpetAreaRaw === 'number' ? `${carpetAreaRaw.toLocaleString('en-IN')} Sq.Ft.` : (String(carpetAreaRaw).includes('Sq.Ft.') ? String(carpetAreaRaw) : `${carpetAreaRaw} Sq.Ft.`);

        const matchScore = match.matchScore || cs.matchScore || 100;
        const salesExec = cs.preparedBy || cs.prepared_by || cs.salesExec || cs.sales_exec || cs.salesExecutive || cs.sales_executive || cs.createdBy || cs.created_by || cs.assignedSalesperson || cs.assigned_salesperson || cust.preparedBy || cust.assignedSalesperson || cust.assigned_salesperson || cust.salesExecutive || cust.executive_name || cust.assigned_to || match.assignedSalesperson || match.assigned_salesperson || match.salesExecutive || 'Priya Nair (Sales Exec)';
        // Format cost sheet creation date & time in local timezone (e.g. 13 Oct 2026 01:26 PM)
        const formatCostSheetDateTime = (raw: any): string => {
          if (!raw) {
            const now = new Date();
            return formatDateTimeDDMMYYYY(now);
          }
          if (typeof raw === 'string') {
            // If already formatted human-readable string without ISO T/Z
            if (!raw.includes('T') && !raw.endsWith('Z') && (raw.includes('AM') || raw.includes('PM'))) {
              return raw;
            }
            const d = new Date(raw);
            if (!isNaN(d.getTime())) {
              return formatDateTimeDDMMYYYY(d);
            }
            return raw;
          }
          const d = new Date(raw);
          if (!isNaN(d.getTime())) {
            return formatDateTimeDDMMYYYY(d);
          }
          return String(raw);
        };
        const rawTimeVal = cs.createdAt || cs.created_at || cs.date || cs.updatedAt;
        const timestampIso = formatCostSheetDateTime(rawTimeVal);

        const costSheetCode = cs.costSheetId || 'COST-SHEET-2026-000001';
        const versionTag = cs.version || 'V01';
        const statusTag = cs.status || 'GENERATED';

        const basePriceNum = pricing.basePrice || (parseFloat(String(pb.basePriceStr || '').replace(/,/g, '').replace(/[^\d.]/g, '')) || 4025000);
        const ratePerSqftNum = (basePriceNum > 0 && superAreaNum > 0) ? Math.round(basePriceNum / superAreaNum) : (pricing.ratePerSqft || 3500);
        const ratePerSqftStr = pb.ratePerSqftStr || `₹${ratePerSqftNum.toLocaleString('en-IN')}/Sq.Ft.`;
        const basePriceStr = pb.basePriceStr || `₹${Number(basePriceNum).toLocaleString('en-IN')}`;

        const floorRiseNum = pricing.floorRise !== undefined ? pricing.floorRise : parsePriceToNumeric(pb.floorRiseStr || 0);
        const floorRiseStr = pb.floorRiseStr || (floorRiseNum ? formatIndianRupees(floorRiseNum) : 'N/A');
        const plcNum = pricing.plc !== undefined ? pricing.plc : parsePriceToNumeric(pb.plcStr || 0);
        const plcStr = pb.plcStr || (plcNum ? formatIndianRupees(plcNum) : 'N/A');
        const normalizeZeroChargeDisplay = (num: number, rawStr: any) => {
          if (num > 0) return formatIndianRupees(num);
          if (rawStr && typeof rawStr === 'string') {
            const s = rawStr.trim();
            if (s && !s.toLowerCase().includes('included') && !s.toLowerCase().includes('n/a') && parsePriceToNumeric(s) > 0) {
              return s;
            }
          }
          return 'N/A';
        };

        const parkingNum = pricing.parkingCharge !== undefined ? pricing.parkingCharge : parsePriceToNumeric(pb.parkingStr || 0);
        const parkingStr = normalizeZeroChargeDisplay(parkingNum, pb.parkingStr);
        const clubNum = pricing.clubCharge !== undefined ? pricing.clubCharge : parsePriceToNumeric(pb.clubStr || 0);
        const clubStr = normalizeZeroChargeDisplay(clubNum, pb.clubStr);
        const maintNum = pricing.maintenance !== undefined ? pricing.maintenance : parsePriceToNumeric(pb.maintenanceStr || 0);
        const maintStr = normalizeZeroChargeDisplay(maintNum, pb.maintenanceStr);
        const infraNum = pricing.infrastructureCharge !== undefined ? pricing.infrastructureCharge : parsePriceToNumeric(pb.infrastructureStr || 0);
        const infraStr = normalizeZeroChargeDisplay(infraNum, pb.infrastructureStr);
        const discNum = pricing.discountAmount !== undefined && pricing.discountAmount > 0 ? pricing.discountAmount : parsePriceToNumeric(cs.discountAmount || prop.discount_amount || prop.discount || 0);
        const discountStr = pb.discountStr && pb.discountStr !== 'N/A' ? pb.discountStr : (discNum > 0 ? formatIndianRupees(discNum) : 'N/A');

        const calculatedSubtotal = Math.max(0, (basePriceNum + floorRiseNum + plcNum + parkingNum + (typeof clubNum === 'number' ? clubNum : 0) + (typeof maintNum === 'number' ? maintNum : 0) + (typeof infraNum === 'number' ? infraNum : 0)) - discNum);
        const subtotalNum = calculatedSubtotal > 0 ? calculatedSubtotal : (pricing.subtotalBeforeTax || basePriceNum);
        const subtotalStr = formatIndianRupees(subtotalNum);

        const gstPct = pricing.gstPct !== undefined ? pricing.gstPct : 0;
        const gstAmtNum = gstPct > 0 ? Math.round(subtotalNum * (gstPct / 100)) : 0;
        const gstStr = gstAmtNum > 0 ? `${formatIndianRupees(gstAmtNum)} (${gstPct}%)` : `₹0 (${gstPct}%)`;

        const stampPct = pricing.stampDutyPct !== undefined ? pricing.stampDutyPct : 5;
        const stampAmtNum = stampPct > 0 ? Math.round(subtotalNum * (stampPct / 100)) : 0;
        const stampStr = stampAmtNum > 0 ? `${formatIndianRupees(stampAmtNum)} (${stampPct}%)` : `₹0 (${stampPct}%)`;

        const regPct = pricing.registrationPct !== undefined ? pricing.registrationPct : 1;
        const regAmtNum = regPct > 0 ? Math.round(subtotalNum * (regPct / 100)) : 0;
        const regStr = regAmtNum > 0 ? `${formatIndianRupees(regAmtNum)} (${regPct}%)` : `₹0 (${regPct}%)`;

        const lawyerChargeNum = pricing.lawyerCharge !== undefined
          ? pricing.lawyerCharge
          : parsePriceToNumeric(matchedViewProp?.lawyer_charge || matchedViewProp?.lawyer_fee || matchedViewProp?.legal_verification_charge || 0);
        const lawyerStr = normalizeZeroChargeDisplay(
          lawyerChargeNum,
          pb.lawyerStr || (pb.legalStr && pb.legalStr !== 'N/A' && pb.legalStr !== infraStr ? pb.legalStr : '')
        );
        const brokChargeNum = pricing.brokerageCharge !== undefined ? pricing.brokerageCharge : parsePriceToNumeric(pb.brokerageStr || 0);
        const brokPct = pricing.brokeragePct !== undefined ? pricing.brokeragePct : 0;
        const brokStr = brokChargeNum > 0 ? `${formatIndianRupees(brokChargeNum)}${brokPct > 0 ? ` (${brokPct}%)` : ''}` : (pb.brokerageStr || '0% (Zero Brokerage for Buyer)');

        const totalEstNum = subtotalNum + gstAmtNum + stampAmtNum + regAmtNum + (brokChargeNum > 0 ? brokChargeNum : 0);
        const totalEstStr = formatIndianRupees(totalEstNum);

        const dynamicFacing = prop.facing || matchedViewProp?.facing || '';
        const dynamicPossession = prop.possessionStatus || prop.handoverDate || matchedViewProp?.possession_status || matchedViewProp?.handover_month_year || '';
        const facingPossession = prop.facingPossession || ([dynamicFacing, dynamicPossession].filter(Boolean).join(' • ') || 'N/A');

        const dynamicRadiusVal = match.radiusKm || liveViewMatch?.radiusKm || liveViewMatch?.radius_km || liveViewCust?.radius_km || 2;
        const dynamicMatchPoss = dynamicPossession || 'Ready to Move';
        const dynamicMatchFactors: string[] = (Array.isArray(match.matchFactors) && match.matchFactors.length > 0)
          ? match.matchFactors
          : [
              '✓ Preferred Location',
              `✓ Within ${dynamicRadiusVal} KM Radius`,
              '✓ Within Budget',
              `✓ ${bhk} Satisfied`,
              `✓ ${dynamicMatchPoss}`
            ];

        return (
          <div className="printable-costsheet-modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', justifyContent: 'center', zIndex: 2200, padding: windowWidth <= 640 ? '8px' : '16px', overflowY: 'auto' }}>
            <style>{`
              @media print {
                @page {
                  size: A4 portrait;
                  margin: 5mm 6mm 5mm 6mm !important;
                }
                :root:has(.printable-contract-card),
                html, body,
                html:has(.printable-contract-card),
                body:has(.printable-contract-card),
                #root:has(.printable-contract-card) {
                  color-scheme: light !important;
                  background: #ffffff !important;
                  background-color: #ffffff !important;
                  color: #0f172a !important;
                  height: 100vh !important;
                  max-height: 100vh !important;
                  width: 100% !important;
                  overflow: hidden !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                body * {
                  visibility: hidden !important;
                }
                .printable-costsheet-modal-overlay {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  right: 0 !important;
                  bottom: auto !important;
                  display: block !important;
                  width: 100% !important;
                  max-width: 100% !important;
                  height: auto !important;
                  max-height: none !important;
                  overflow: visible !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  border: none !important;
                  border-radius: 0 !important;
                  box-shadow: none !important;
                  background: #ffffff !important;
                  backdrop-filter: none !important;
                }
                .printable-costsheet-modal-wrapper,
                .printable-costsheet-modal-body-wrapper {
                  position: static !important;
                  inset: auto !important;
                  display: block !important;
                  width: 100% !important;
                  max-width: 100% !important;
                  height: auto !important;
                  max-height: none !important;
                  overflow: visible !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  border: none !important;
                  border-radius: 0 !important;
                  box-shadow: none !important;
                  background: #ffffff !important;
                  backdrop-filter: none !important;
                }
                .printable-contract-card,
                .printable-contract-card * {
                  visibility: visible !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                .printable-contract-card {
                  position: static !important;
                  width: 100% !important;
                  max-width: 100% !important;
                  height: auto !important;
                  padding: 6px 8px !important;
                  margin: 0 !important;
                  border: none !important;
                  box-shadow: none !important;
                  background: #ffffff !important;
                  color: #0f172a !important;
                  border-radius: 0 !important;
                  gap: 7px !important;
                  box-sizing: border-box !important;
                  overflow: hidden !important;
                  font-size: 0.73rem !important;
                  line-height: 1.22 !important;
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                  page-break-after: avoid !important;
                  page-break-before: avoid !important;
                }
                .printable-contract-card h2 {
                  font-size: 1.19rem !important;
                  line-height: 1.15 !important;
                  margin: 0 0 2px 0 !important;
                }
                .printable-contract-card .cs-p-subtitle,
                .printable-contract-card .cs-p-address {
                  font-size: 0.75rem !important;
                }
                .printable-contract-card .cs-p-id-label {
                  font-size: 0.73rem !important;
                }
                .printable-contract-card .cs-p-id-code {
                  font-size: 1.03rem !important;
                }
                .printable-contract-card .cs-p-badge {
                  font-size: 0.76rem !important;
                }
                .printable-contract-card .cs-p-meta-strip {
                  font-size: 0.81rem !important;
                }
                .printable-contract-card .cs-p-sec-heading {
                  font-size: 0.83rem !important;
                }
                .printable-contract-card .cs-p-sec-rows {
                  font-size: 0.89rem !important;
                }
                .printable-contract-card .cs-p-match-label {
                  font-size: 0.73rem !important;
                }
                .printable-contract-card .cs-p-match-score {
                  font-size: 0.91rem !important;
                }
                .printable-contract-card .cs-p-match-badge {
                  font-size: 0.75rem !important;
                }
                .printable-contract-card h3 {
                  font-size: 0.87rem !important;
                  line-height: 1.15 !important;
                  margin: 0 !important;
                }
                .printable-contract-card .cs-p-total-amount {
                  font-size: 1.26rem !important;
                }
                .printable-contract-card h4 {
                  font-size: 0.79rem !important;
                  line-height: 1.15 !important;
                  margin: 0 !important;
                }
                .printable-contract-card p {
                  font-size: 0.70rem !important;
                  line-height: 1.28 !important;
                  margin: 0 !important;
                }
                .printable-contract-card .cs-p-footer {
                  font-size: 0.73rem !important;
                }
                .printable-contract-card .costsheet-print-2col {
                  display: grid !important;
                  grid-template-columns: 1fr 1fr !important;
                  gap: 10px !important;
                }
                .printable-contract-card .costsheet-print-header {
                  flex-wrap: nowrap !important;
                  padding-bottom: 6px !important;
                }
                .printable-contract-card .costsheet-print-logo {
                  height: 48px !important;
                  width: auto !important;
                }
                .printable-contract-card table {
                  width: 100% !important;
                  min-width: 0 !important;
                  font-size: 0.84rem !important;
                }
                .printable-contract-card table td,
                .printable-contract-card table th {
                  padding: 3.5px 10px !important;
                  font-size: 0.84rem !important;
                  line-height: 1.18 !important;
                }
                .no-print {
                  display: none !important;
                  height: 0 !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }
              }
            `}</style>

            <div className="printable-costsheet-modal-wrapper" style={{ background: '#1e293b', border: '1px solid #334155', width: windowWidth <= 640 ? '100%' : '96vw', maxWidth: '880px', maxHeight: windowWidth <= 640 ? '98vh' : '96vh', borderRadius: windowWidth <= 640 ? '12px' : '18px', padding: '0', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.75)', boxSizing: 'border-box' }}>
              
              {/* MODAL DARK HEADER BAR WITH ACTION BUTTONS TOOLBAR */}
              <div className="no-print" style={{ background: '#0f172a', borderBottom: '1px solid #334155', padding: windowWidth <= 640 ? '10px 12px' : '14px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ background: 'rgba(2, 132, 199, 0.2)', border: '1px solid #0284c7', padding: '6px', borderRadius: '8px', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      📜
                    </div>
                    <div>
                      <h3 style={{ margin: 0, color: '#ffffff', fontSize: windowWidth <= 640 ? '0.88rem' : '1.05rem', fontWeight: '900', letterSpacing: '0.3px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        INDIVIDUAL PROPERTY COST SHEET — <span style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{costSheetCode}</span>
                      </h3>
                      <div style={{ fontSize: '0.74rem', color: '#f59e0b', fontWeight: '800', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>VERSION {versionTag}</span>
                        <span>•</span>
                        <span>STATUS: {statusTag}</span>
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={() => setShowViewIndividualCostSheetModal(null)}
                    style={{ background: 'rgba(255, 255, 255, 0.08)', border: '1px solid #334155', color: '#94a3b8', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: '900', fontSize: '1.1rem' }}
                    title="Close Cost Sheet Modal"
                  >
                    ✕
                  </button>
                </div>

                {/* ACTION TOOLBAR BUTTONS */}
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => downloadCostSheetPDF(cs)}
                    style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: windowWidth <= 640 ? '6px 10px' : '7px 14px', borderRadius: '7px', fontWeight: '800', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', boxShadow: '0 2px 8px rgba(34, 197, 94, 0.3)' }}
                  >
                    📥 Download PDF
                  </button>
                  <button 
                    onClick={() => window.print()}
                    style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: windowWidth <= 640 ? '6px 10px' : '7px 14px', borderRadius: '7px', fontWeight: '800', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)' }}
                  >
                    🖨️ Print Cost Sheet
                  </button>
                  <button 
                    onClick={() => {
                      const msg = `Hello ${custName},\n\nGreetings from Swaramayi Real Estate Marketing! 🏡\n\nHere is your official Property Cost Sheet Breakdown & Investment Summary:\n\n📄 Cost Sheet ID: ${costSheetCode} (${versionTag})\n📍 Locality: ${locality}\n📐 Configuration: ${bhk}\n📐 Super Built-Up Area: ${superAreaStr}\n🏷️ Asking Rate per Sq.Ft.: ${ratePerSqftStr}\n\n💰 Price Breakdown:\n• Asking Base Price: ${basePriceStr}\n• Total Estimated Cost (Incl. Taxes & Charges): ${totalEstStr}\n\nPlease review the details. Reply to schedule a site visit or ask any questions!\n\nThank you,\nSwaramayi Real Estate Team`;
                      window.open(`https://api.whatsapp.com/send?phone=${(custMobile || '').replace(/\D/g, '')}&text=${encodeURIComponent(msg)}`, '_blank');
                    }}
                    style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: windowWidth <= 640 ? '6px 10px' : '7px 14px', borderRadius: '7px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', boxShadow: '0 2px 8px rgba(234, 179, 8, 0.3)' }}
                  >
                    📲 Send to Customer
                  </button>
                  <button 
                    onClick={() => {
                      setShowViewIndividualCostSheetModal(null);
                      if (setActiveTab) setActiveTab('visit_management');
                      if (setActiveVisitSubTab) setActiveVisitSubTab('visit_route_planner');
                      if (setShowScheduleVisitModal) setShowScheduleVisitModal({ open: true, costSheet: cs });
                    }}
                    style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: windowWidth <= 640 ? '6px 10px' : '7px 14px', borderRadius: '7px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', boxShadow: '0 2px 8px rgba(168, 85, 247, 0.3)' }}
                  >
                    🚖 Visit Schedule
                  </button>
                  <button 
                    onClick={() => {
                      setShowViewIndividualCostSheetModal(null);
                      handleOpenRevisionModal(cs);
                    }}
                    style={{ background: 'transparent', color: '#f59e0b', border: '1px solid #f59e0b', padding: windowWidth <= 640 ? '5px 10px' : '6px 14px', borderRadius: '7px', fontWeight: '800', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    ✏️ Create Revision
                  </button>
                  <button 
                    onClick={() => {
                      setShowViewIndividualCostSheetModal(null);
                      if (setShowShiftToMatchingModal) {
                        setShowShiftToMatchingModal({
                          open: true,
                          item: cs,
                          customerName: custName,
                          customerNumber: custId,
                          mobile: custMobile,
                          matchId: matchId,
                          propertyTitle: propTitle,
                          note: ''
                        });
                      } else {
                        if (setSelectedMatchingId) setSelectedMatchingId(matchId);
                        if (setSearchQuery) setSearchQuery('');
                        if (setActiveTab) setActiveTab('matching_management');
                      }
                    }}
                    style={{ background: '#0284c7', color: '#ffffff', border: '1px solid #38bdf8', padding: windowWidth <= 640 ? '5px 10px' : '6px 14px', borderRadius: '7px', fontWeight: '800', fontSize: windowWidth <= 640 ? '0.72rem' : '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    ⚡ Shift to Matching (Other Property)
                  </button>
                </div>
              </div>

              {/* MAIN SCROLLABLE CONTENT BODY */}
              <div className="printable-costsheet-modal-body-wrapper" style={{ flex: 1, overflowY: 'auto', padding: windowWidth <= 640 ? '10px 8px' : '16px 18px', background: '#0f172a' }}>
                
                {/* WHITE PRINTABLE SHEET CARD */}
                <div className="printable-contract-card" style={{ background: '#ffffff', color: '#0f172a', borderRadius: '12px', padding: windowWidth <= 640 ? '12px 10px' : '16px 20px', display: 'flex', flexDirection: 'column', gap: '8px', boxShadow: '0 10px 30px rgba(0,0,0,0.3)', boxSizing: 'border-box', maxWidth: '100%', overflow: 'hidden' }}>
                  
                  {/* BRAND HEADER */}
                  <div className="costsheet-print-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0284c7', paddingBottom: '8px', gap: '10px', flexWrap: windowWidth <= 640 ? 'wrap' : 'nowrap' }}>
                    <div style={{ flex: '1 1 200px', minWidth: 0, display: 'flex', alignItems: 'center', gap: windowWidth <= 640 ? '8px' : '12px' }}>
                      <img
                        src="/swaramayi-logo.png"
                        alt="Swaramayi Real Estate"
                        className="costsheet-print-logo"
                        style={{ height: windowWidth <= 640 ? '44px' : '56px', width: 'auto', objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '3px 6px', background: '#ffffff', flexShrink: 0 }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <h2 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.42rem', fontWeight: '900', color: '#0284c7', margin: '0 0 2px 0', letterSpacing: '-0.3px', textTransform: 'uppercase' }}>
                          SWARAMAYI REAL ESTATE MARKETING
                        </h2>
                        <div className="cs-p-subtitle" style={{ fontSize: '0.74rem', fontWeight: '800', color: '#64748b', letterSpacing: '0.4px', textTransform: 'uppercase', marginBottom: '2px' }}>
                          ENTERPRISE REAL ESTATE SOLUTION • OFFICIAL PROPERTY COST SHEET
                        </div>
                        <div className="cs-p-address" style={{ fontSize: '0.74rem', color: '#475569', fontWeight: '600', lineHeight: '1.35' }}>
                          4, Samarkunja Apartment, Sarada Sarani, Udayrajpur,
                          <br />
                          Madhyamgram, Kolkata - 700129 • Phone: +91 89021 30791
                        </div>
                      </div>
                    </div>

                    {/* COST SHEET ID HIGHLIGHT CARD */}
                    <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '8px 12px', textAlign: windowWidth <= 640 ? 'left' : 'right', flexShrink: 0, width: windowWidth <= 640 ? '100%' : 'auto', minWidth: windowWidth <= 640 ? 0 : '195px', boxSizing: 'border-box' }}>
                      <div className="cs-p-id-label" style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748b', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                        COST SHEET ID
                      </div>
                      <div className="cs-p-id-code" style={{ fontSize: '1.02rem', fontWeight: '900', color: '#0284c7', fontFamily: 'monospace', margin: '1px 0' }}>
                        {costSheetCode}
                      </div>
                      <div style={{ display: 'flex', gap: '4px', justifyContent: windowWidth <= 640 ? 'flex-start' : 'flex-end', marginTop: '3px' }}>
                        <span className="cs-p-badge" style={{ background: 'rgba(2, 132, 199, 0.12)', color: '#0284c7', border: '1px solid #38bdf8', padding: '2px 7px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '900' }}>
                          VERSION: {versionTag}
                        </span>
                        <span className="cs-p-badge" style={{ background: 'rgba(34, 197, 94, 0.12)', color: '#16a34a', border: '1px solid #4ade80', padding: '2px 7px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '900' }}>
                          {statusTag}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* DATE & METADATA BANNER STRIP */}
                  <div className="cs-p-meta-strip" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: windowWidth <= 640 ? '0.72rem' : '0.80rem' }}>
                    <div>
                      <span style={{ color: '#64748b', fontWeight: '700' }}>Date & Time: </span>
                      <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>{timestampIso}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b', fontWeight: '700' }}>Customer ID: </span>
                      <strong style={{ color: '#0284c7', fontFamily: 'monospace' }}>{custId}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b', fontWeight: '700' }}>Match ID: </span>
                      <strong style={{ color: '#d97706', fontFamily: 'monospace' }}>{matchId}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b', fontWeight: '700' }}>Prepared By: </span>
                      <strong style={{ color: '#0f172a' }}>{salesExec}</strong>
                    </div>
                  </div>

                  {/* 2-COLUMN GRID: CUSTOMER & PROPERTY SPECIFICATIONS */}
                  <div className="costsheet-print-2col" style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '10px' }}>
                    
                    {/* CUSTOMER INFORMATION CARD */}
                    <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div className="cs-p-sec-heading" style={{ display: 'flex', alignItems: 'center', gap: '5px', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px', color: '#0284c7', fontWeight: '900', fontSize: '0.82rem' }}>
                        <span>👤</span>
                        <span>CUSTOMER INFORMATION</span>
                      </div>

                      <div className="cs-p-sec-rows" style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.78rem' }}>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Customer Name: </span>
                          <strong style={{ color: '#0f172a' }}>{custName}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Mobile Number: </span>
                          <strong style={{ color: '#16a34a', fontFamily: 'monospace' }}>{custMobile}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Email Address: </span>
                          <span style={{ color: '#0f172a', fontWeight: '600' }}>{custEmail}</span>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Preferred Location: </span>
                          <span style={{ color: '#0f172a', fontWeight: '600' }}>{preferredLoc}</span>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Budget Range: </span>
                          <strong style={{ color: '#16a34a' }}>{budgetRange}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Requirement: </span>
                          <span style={{ color: '#0f172a', fontWeight: '700' }}>{reqStr}</span>
                        </div>
                      </div>
                    </div>

                    {/* PROPERTY & UNIT SPECIFICATIONS CARD */}
                    <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div className="cs-p-sec-heading" style={{ display: 'flex', alignItems: 'center', gap: '5px', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px', color: '#0284c7', fontWeight: '900', fontSize: '0.82rem' }}>
                        <span>🏢</span>
                        <span>PROPERTY & UNIT SPECIFICATIONS</span>
                      </div>

                      <div className="cs-p-sec-rows" style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.78rem' }}>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Property Category Type: </span>
                          <strong style={{ color: '#0f172a' }}>{propCategory}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Property Code: </span>
                          <strong style={{ color: '#0284c7', fontFamily: 'monospace' }}>{propCode}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Tower / Floor / Unit: </span>
                          <strong style={{ color: '#0f172a' }}>{towerUnit}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Super Built-Up Area: </span>
                          <strong style={{ color: '#0f172a' }}>{superAreaStr}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Carpet Area: </span>
                          <strong style={{ color: '#d97706' }}>{carpetAreaStr}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Asking Rate per Sq.Ft.: </span>
                          <strong style={{ color: '#16a34a' }}>{ratePerSqftStr}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Facing & Possession: </span>
                          <span style={{ color: '#0f172a', fontWeight: '700' }}>{facingPossession}</span>
                        </div>
                        <div>
                          <span style={{ color: '#64748b', fontWeight: '600' }}>Locality Hub / Sector: </span>
                          <strong style={{ color: '#0284c7' }}>{locality}</strong>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* MATCHING COMPATIBILITY SCORE BANNER */}
                  <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '6px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <div className="cs-p-match-label" style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                        MATCHING COMPATIBILITY SCORE
                      </div>
                      <div className="cs-p-match-score" style={{ fontSize: '0.90rem', fontWeight: '900', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '1px' }}>
                        <span>🔥</span>
                        <span>{matchScore}% COMPATIBILITY MATCH</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {dynamicMatchFactors.map((factor, fIdx) => (
                        <span className="cs-p-match-badge" key={fIdx} style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '4px', padding: '2px 7px', fontSize: '0.74rem', fontWeight: '800' }}>
                          {factor.startsWith('✓') ? factor : `✓ ${factor}`}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* ITEMIZED PROPERTY PRICE & TAX BREAKUP TABLE SECTION */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '2px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <h4 style={{ color: '#0284c7', fontWeight: '900', fontSize: '0.85rem', margin: 0, display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <span>💰</span>
                        <span>ITEMIZED PROPERTY PRICE & TAX BREAKUP</span>
                      </h4>
                      <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '5px', padding: '2px 8px', fontSize: '0.74rem', fontWeight: '800' }}>
                        Rate per Sq.Ft.: {ratePerSqftStr}
                      </span>
                    </div>

                    <div style={{ border: '1.5px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', maxWidth: '100%' }}>
                      <div style={{ overflowX: 'auto', width: '100%', WebkitOverflowScrolling: 'touch' }}>
                        <table style={{ width: '100%', minWidth: '340px', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                          <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #cbd5e1', color: '#475569', textAlign: 'left', fontWeight: '800' }}>
                              <th style={{ padding: '5px 12px' }}>Charge Particulars</th>
                              <th style={{ padding: '5px 12px', textAlign: 'right' }}>Amount (INR)</th>
                            </tr>
                          </thead>
                          <tbody style={{ color: '#0f172a' }}>
                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>
                                <strong style={{ color: '#0f172a' }}>1. Base Property Asking Price</strong>
                                <span style={{ fontSize: '0.72rem', color: '#0284c7', fontWeight: '600', marginLeft: '6px' }}>
                                  ({ratePerSqftStr} on {superAreaStr})
                                </span>
                              </td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', fontWeight: '900', fontSize: '0.82rem' }}>
                                {basePriceStr}
                              </td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>2. Floor Rise Charge{floorRiseLabel ? ` (${floorRiseLabel})` : ''}</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#64748b' }}>{floorRiseStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>3. Preferential Location Charge (PLC - Facing)</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#64748b' }}>{plcStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>4. Covered Car Parking Slot Charge</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '600' }}>{parkingStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>5. Clubhouse & Gated Amenities Membership</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '700' }}>{clubStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>6. Advance Maintenance Charge (1 Year)</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '700' }}>{maintStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>7. Infrastructure & Legal Documentation Charges</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '600' }}>{infraStr}</td>
                            </tr>

                            {discNum > 0 && (
                              <tr style={{ borderBottom: '1px solid #f1f5f9', background: 'rgba(239, 68, 68, 0.05)' }}>
                                <td style={{ padding: '4px 12px', color: '#ef4444', fontWeight: '800' }}>
                                  7.1 Special Promotional Discount / Festival Rebate
                                </td>
                                <td style={{ padding: '4px 12px', textAlign: 'right', color: '#ef4444', fontWeight: '900' }}>
                                  -{discountStr.startsWith('₹') ? discountStr : (discountStr.startsWith('-₹') ? discountStr.substring(1) : formatIndianRupees(discNum))}
                                </td>
                              </tr>
                            )}

                            {/* SUBTOTAL ROW */}
                            <tr style={{ background: '#f8fafc', borderTop: '1.5px solid #cbd5e1', borderBottom: '1.5px solid #cbd5e1' }}>
                              <td style={{ padding: '5px 12px', fontWeight: '900', color: '#0f172a', fontSize: '0.80rem', letterSpacing: '0.3px' }}>
                                SUBTOTAL (BEFORE TAXES & GOVERNMENT CHARGES)
                              </td>
                              <td style={{ padding: '5px 12px', textAlign: 'right', fontWeight: '900', color: '#0f172a', fontSize: '0.85rem' }}>
                                {subtotalStr}
                              </td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>8. Goods & Services Tax (GST)</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '700' }}>{gstStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>9. Stamp Duty Charges</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '700' }}>{stampStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>10. Registration & Property Transfer Fee</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '700' }}>{regStr}</td>
                            </tr>

                            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '4px 12px' }}>11. Lawyer / Legal Verification Charges</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '600' }}>{lawyerStr}</td>
                            </tr>

                            <tr>
                              <td style={{ padding: '4px 12px' }}>12. Brokerage & Agency Consultancy Charges</td>
                              <td style={{ padding: '4px 12px', textAlign: 'right', color: '#16a34a', fontWeight: '900' }}>{brokStr}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* GREEN TOTAL COST BANNER */}
                      <div style={{ background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <h3 style={{ fontSize: '0.92rem', fontWeight: '900', margin: 0, letterSpacing: '0.4px', textTransform: 'uppercase' }}>
                            TOTAL ESTIMATED PROPERTY COST
                          </h3>
                        </div>
                        <div>
                          <span className="cs-p-total-amount" style={{ fontSize: '1.25rem', fontWeight: '900', fontFamily: 'monospace' }}>
                            {totalEstStr}
                          </span>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* TERMS & CONDITIONS DISCLAIMER BOX */}
                  <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '8px 12px' }}>
                    <div style={{ fontWeight: '900', fontSize: '0.76rem', color: '#0f172a', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <span>📌</span>
                      <span>TERMS & CONDITIONS DISCLAIMER:</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.74rem', color: '#475569', lineHeight: '1.35', fontWeight: '500' }}>
                      "All prices mentioned in this Cost Sheet are indicative and subject to confirmation by the respective developer/property owner. Applicable taxes, government charges, registration charges and other costs may change. Final pricing will be confirmed before booking."
                    </p>
                  </div>

                  {/* FOOTER SYSTEM AUDIT TRAIL LINE */}
                  <div className="cs-p-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '6px', fontSize: '0.72rem', color: '#64748b', flexWrap: 'wrap', gap: '6px' }}>
                    <div>
                      Generated by Swaramayi Real Estate CRM OS • SHA256 Verified
                    </div>
                    <div>
                      System Timestamp: {timestampIso}
                    </div>
                  </div>

                </div>
              </div>

            </div>
          </div>
        );
      })()}

{/* MODAL: SINGLE COST SHEET CONFIRMATION */}
      {showSingleCostSheetConfirmModal && showSingleCostSheetConfirmModal.open && showSingleCostSheetConfirmModal.property && (() => {
        const prop = showSingleCostSheetConfirmModal.property;
        const req = showSingleCostSheetConfirmModal.matchingReq || {};
        const calc = showSingleCostSheetConfirmModal.calculated || {};
        const nextId = showSingleCostSheetConfirmModal.nextId;

        const custName = req.customerName || selectedCust?.name || selectedCust?.full_name || 'Prospect Customer';
        const custMobile = req.mobile || selectedCust?.mobile || 'N/A';
        const custId = req.customerNumber || selectedCust?.customer_number || 'SRM-CUS-2026-000100';

        const propTitle = prop.title || prop.project || 'Selected Property';
        const propCode = prop.property_code || prop.id;
        const devName = prop.developer || prop.developer_name || 'Partner Developer';
        const locality = prop.locality || 'Locality';
        const bhk = prop.configuration || prop.bhk || '2BHK';
        const basePrice = calc.basePriceStr || (prop.base_price ? `₹${Number(prop.base_price).toLocaleString('en-IN')}` : '₹0');
        const totalEst = calc.totalEstimatedCostStr || '₹0';

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.82)', display: 'flex', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', justifyContent: 'center', zIndex: 2200, padding: windowWidth <= 640 ? '8px' : '16px', overflowY: 'auto' }}>
            <div style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: '2px solid #0284c7', width: windowWidth <= 640 ? '100%' : '96vw', maxWidth: '640px', maxHeight: '94vh', overflowY: 'auto', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '24px', display: 'flex', flexDirection: 'column', gap: '14px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)', boxSizing: 'border-box' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0284c7', paddingBottom: '12px', gap: '10px' }}>
                <div>
                  <span style={{ background: '#0284c7', color: '#ffffff', padding: '3px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '900', fontFamily: 'monospace' }}>
                    NEW COST SHEET CODE: {nextId}
                  </span>
                  <h3 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '6px', margin: '6px 0 2px 0' }}>
                    📄 CREATE INDIVIDUAL COST SHEET
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: 0 }}>
                    1 Property = 1 Individual Cost Sheet Enforced • Automatic Customer Master Integration
                  </p>
                </div>
                <X size={24} color={isLight ? '#64748b' : '#94a3b8'} style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => setShowSingleCostSheetConfirmModal(null)} />
              </div>

              {/* SUMMARY GRID */}
              <div style={{ background: isLight ? '#f8fafc' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem' }}>
                <div style={{ borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '8px' }}>
                  <span style={{ color: '#0284c7', fontWeight: '900', fontSize: '0.75rem' }}>CUSTOMER IDENTITY</span>
                  <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.95rem' }}>{custName}</div>
                  <div style={{ color: '#22c55e', fontWeight: '800', fontFamily: 'monospace' }}>Mobile: {custMobile} • ID: {custId}</div>
                </div>

                <div>
                  <span style={{ color: '#d97706', fontWeight: '900', fontSize: '0.75rem' }}>PROPERTY DETAILS</span>
                  <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.95rem' }}>{propTitle}</div>
                  <div style={{ color: isLight ? '#475569' : '#cbd5e1', fontWeight: '700' }}>{locality} • {devName} ({bhk})</div>
                  <div style={{ color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace' }}>Property Code: {propCode}</div>
                </div>
              </div>

              {/* PRICING HIGHLIGHT */}
              <div style={{ background: 'rgba(2, 132, 199, 0.1)', border: '1.5px solid #0284c7', borderRadius: '12px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>Asking Base Price</span>
                  <div style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>{basePrice}</div>
                </div>
                <div style={{ textAlign: windowWidth <= 480 ? 'left' : 'right' }}>
                  <span style={{ fontSize: '0.75rem', color: '#22c55e', fontWeight: '900' }}>Total Est. Investment</span>
                  <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#22c55e', fontFamily: 'monospace' }}>{totalEst}</div>
                </div>
              </div>

              <div style={{ fontSize: '0.75rem', color: '#38bdf8', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid #38bdf8', borderRadius: '8px', padding: '8px 12px', fontWeight: '700' }}>
                ℹ️ Clicking confirm will create individual Cost Sheet <strong>{nextId}</strong>, save it to the Cost Sheets Vault, and auto-update Customer Master Status to <strong>COST_SHEET_CREATED</strong>.
              </div>

              {/* ACTIONS */}
              <div style={{ display: 'flex', gap: '10px', justifyContent: isLight ? 'flex-end' : 'flex-end', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px', flexDirection: windowWidth <= 480 ? 'column-reverse' : 'row' }}>
                <button onClick={() => setShowSingleCostSheetConfirmModal(null)} style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '800', fontSize: '0.84rem', cursor: 'pointer', width: windowWidth <= 480 ? '100%' : 'auto' }}>
                  Cancel
                </button>
                <button onClick={executeSingleCostSheetCreation} style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.4)', width: windowWidth <= 480 ? '100%' : 'auto' }}>
                  ✅ CONFIRM & CREATE COST SHEET ({nextId})
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* MODAL: DUPLICATE COST SHEET WARNING */}
      {showDuplicateCostSheetModal && showDuplicateCostSheetModal.open && showDuplicateCostSheetModal.existingSheet && (() => {
        const cs = showDuplicateCostSheetModal.existingSheet;
        const custName = cs.customerSnapshot?.customerName || cs.customerName || 'Customer';
        const propTitle = cs.propertySnapshot?.propertyTitle || cs.propertyTitle || 'Property';

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.82)', display: 'flex', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', justifyContent: 'center', zIndex: 2200, padding: windowWidth <= 640 ? '8px' : '16px', overflowY: 'auto' }}>
            <div style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: '2px solid #eab308', width: windowWidth <= 640 ? '100%' : '96vw', maxWidth: '580px', maxHeight: '94vh', overflowY: 'auto', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '24px', display: 'flex', flexDirection: 'column', gap: '14px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)', boxSizing: 'border-box' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #eab308', paddingBottom: '12px', gap: '10px' }}>
                <div>
                  <span style={{ background: '#eab308', color: '#0f172a', padding: '3px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '900' }}>
                    DUPLICATE DETECTED
                  </span>
                  <h3 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '6px', margin: '6px 0 2px 0' }}>
                    🔒 ACTIVE COST SHEET ALREADY EXISTS
                  </h3>
                </div>
                <X size={24} color={isLight ? '#64748b' : '#94a3b8'} style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => setShowDuplicateCostSheetModal(null)} />
              </div>

              <div style={{ background: 'rgba(234, 179, 8, 0.12)', border: '1.5px solid #eab308', borderRadius: '12px', padding: '14px', fontSize: '0.85rem', color: isLight ? '#0f172a' : '#ffffff', lineHeight: '1.5' }}>
                <strong>{cs.costSheetId} ({cs.version || 'V01'})</strong> has already been generated for <strong>{custName}</strong> regarding <strong>{propTitle}</strong>.
                <br /><br />
                Under the rule <strong>1 Property = 1 Individual Cost Sheet</strong>, you can either view the existing active Cost Sheet or create a revised version (V02).
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px', flexDirection: windowWidth <= 480 ? 'column-reverse' : 'row' }}>
                <button onClick={() => setShowDuplicateCostSheetModal(null)} style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', width: windowWidth <= 480 ? '100%' : 'auto' }}>
                  Close
                </button>
                <button 
                  onClick={() => {
                    const sheet = cs;
                    setShowDuplicateCostSheetModal(null);
                    handleOpenRevisionModal(sheet);
                  }} 
                  style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', width: windowWidth <= 480 ? '100%' : 'auto' }}
                >
                  ✏️ Create Revision (V02)
                </button>
                <button 
                  onClick={() => {
                    const sheet = cs;
                    setShowDuplicateCostSheetModal(null);
                    setActiveTab('cost_sheet_share');
                    setActiveCostSheetShareSubTab('individual_cost_sheets');
                    setShowViewIndividualCostSheetModal({ open: true, costSheet: sheet });
                  }} 
                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', width: windowWidth <= 480 ? '100%' : 'auto' }}
                >
                  👁️ View Active Cost Sheet
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* MODAL: BULK COST SHEETS CONFIRMATION */}
      {showBulkCostSheetConfirmModal && showBulkCostSheetConfirmModal.open && showBulkCostSheetConfirmModal.properties && (() => {
        const propsList = showBulkCostSheetConfirmModal.properties;
        const req = showBulkCostSheetConfirmModal.matchingReq || {};
        const custName = req.customerName || selectedCust?.name || selectedCust?.full_name || 'Prospect Customer';
        const custId = req.customerNumber || selectedCust?.customer_number || 'SRM-CUS-2026-000100';

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2200, padding: '16px' }}>
            <div style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: '2px solid #f59e0b', width: '96vw', maxWidth: '720px', maxHeight: '90vh', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #f59e0b', paddingBottom: '12px' }}>
                <div>
                  <span style={{ background: '#f59e0b', color: '#0f172a', padding: '3px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '900' }}>
                    BULK GENERATION ({propsList.length} SELECTED)
                  </span>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '6px', margin: '6px 0 2px 0' }}>
                    📄 CREATE INDIVIDUAL COST SHEETS FOR SELECTED PROPERTIES
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: 0 }}>
                    Customer: {custName} ({custId}) • 1 Property = 1 Cost Sheet Enforced
                  </p>
                </div>
                <X size={24} color={isLight ? '#64748b' : '#94a3b8'} style={{ cursor: 'pointer' }} onClick={() => setShowBulkCostSheetConfirmModal(null)} />
              </div>

              {/* LIST OF PROPERTIES TO CREATE */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                {propsList.map((p: any, idx: number) => {
                  const pCode = p.property_code || p.id;
                  const pTitle = p.title || p.project || 'Property';
                  const basePrice = p.base_price ? `₹${Number(p.base_price).toLocaleString('en-IN')}` : 'Asking Price';
                  return (
                    <div key={idx} style={{ background: isLight ? '#f8fafc' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                      <div>
                        <span style={{ color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace' }}>{pCode}</span>
                        <div style={{ fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>{pTitle}</div>
                        <div style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.75rem' }}>{p.locality} • {p.developer || 'Developer'} ({p.configuration || '2BHK'})</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ color: '#22c55e', fontWeight: '900' }}>{basePrice}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* ACTIONS */}
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
                <button onClick={() => setShowBulkCostSheetConfirmModal(null)} style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '800', fontSize: '0.84rem', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button onClick={executeBulkCostSheetsCreation} style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#0f172a', border: 'none', padding: '10px 22px', borderRadius: '8px', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', boxShadow: '0 4px 14px rgba(245, 158, 11, 0.4)' }}>
                  🚀 CONFIRM & CREATE {propsList.length} COST SHEETS
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* MODAL: BULK COST SHEETS SUCCESS */}
      {showBulkCostSheetSuccessModal && showBulkCostSheetSuccessModal.open && showBulkCostSheetSuccessModal.createdSheets && (() => {
        const sheets = showBulkCostSheetSuccessModal.createdSheets;

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2200, padding: '16px' }}>
            <div style={{ background: isLight ? '#ffffff' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', border: '2px solid #22c55e', width: '96vw', maxWidth: '680px', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #22c55e', paddingBottom: '12px' }}>
                <div>
                  <span style={{ background: '#22c55e', color: '#0f172a', padding: '3px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '900' }}>
                    SUCCESS
                  </span>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '6px', margin: '6px 0 2px 0' }}>
                    🎉 CREATED {sheets.length} INDIVIDUAL COST SHEETS
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', margin: 0 }}>
                    Saved to Master Vault & updated Customer Status to COST_SHEET_CREATED
                  </p>
                </div>
                <X size={24} color={isLight ? '#64748b' : '#94a3b8'} style={{ cursor: 'pointer' }} onClick={() => setShowBulkCostSheetSuccessModal(null)} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
                {sheets.map((cs: any, idx: number) => {
                  const prop = cs.propertySnapshot || {};
                  return (
                    <div key={idx} style={{ background: isLight ? '#f8fafc' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                      <div>
                        <span style={{ color: '#38bdf8', fontWeight: '900', fontFamily: 'monospace' }}>{cs.costSheetId} ({cs.version || 'V01'})</span>
                        <div style={{ fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>{prop.propertyTitle || cs.propertyTitle}</div>
                      </div>
                      <button 
                        onClick={() => {
                          setShowBulkCostSheetSuccessModal(null);
                          setShowViewIndividualCostSheetModal({ open: true, costSheet: cs });
                        }}
                        style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '4px 10px', borderRadius: '4px', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer' }}
                      >
                        👁️ View
                      </button>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
                <button onClick={() => setShowBulkCostSheetSuccessModal(null)} style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}>
                  Close
                </button>
                <button 
                  onClick={() => {
                    setShowBulkCostSheetSuccessModal(null);
                    setSearchQuery('');
                    setIndividualCostSheetsSearch('');
                    setIndividualCostSheetsStatusFilter('ALL');
                    setActiveTab('cost_sheet_share');
                    setActiveCostSheetShareSubTab('individual_cost_sheets');
                  }} 
                  style={{ background: '#22c55e', color: '#0f172a', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.84rem', cursor: 'pointer' }}
                >
                  📄 Go to Cost Sheet Vault →
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* MODAL: REVISE / FULL COST SHEET EDITOR & REVISION MANAGER */}
      {showRevisionModal && showRevisionModal.open && showRevisionModal.costSheet && (() => {
        const cs = showRevisionModal.costSheet;
        const live = calculateRevisionLiveTotals(showRevisionModal);
        
        const custSnap = cs.customerSnapshot || {};
        const propSnap = cs.propertySnapshot || {};
        
        const custName = showRevisionModal.customerName !== undefined ? showRevisionModal.customerName : (custSnap.customerName || cs.customerName || 'Valued Customer');
        const custMobile = showRevisionModal.customerMobile !== undefined ? showRevisionModal.customerMobile : (custSnap.mobile || cs.mobile || '91-9593193209');
        
        const propCode = cs.propertyCode || propSnap.propertyCode || cs.propertyId || 'SRM-PROP-2026-000437';
        const propTitle = propSnap.propertyTitle || propSnap.projectName || cs.propertyTitle || 'MASARADAHAPARTMENT';
        const propLinkedStr = `${propCode} — ${propTitle}`;

        const costSheetId = cs.costSheetId || 'COST-SHEET-2026-000001';
        const currVer = cs.version || 'V01';
        const currVerNum = cs.versionNumber || 1;
        const nextVerCode = `V0${currVerNum + 1}`;

        const prevCostNum = cs.pricingSnapshot?.totalEstimatedCost || (parseFloat(String(cs.formattedPriceBreakup?.totalEstimatedCostStr || '').replace(/,/g, '').replace(/[^\d.]/g, '')) || 4508250);
        const prevCostStr = cs.formattedPriceBreakup?.totalEstimatedCostStr || `₹${prevCostNum.toLocaleString('en-IN')}`;

        const updatedTotalNum = live.grandTotal;
        const updatedTotalStr = `₹${updatedTotalNum.toLocaleString('en-IN')}`;

        const diffNum = updatedTotalNum - prevCostNum;
        const diffAbsStr = `₹${Math.abs(diffNum).toLocaleString('en-IN')}`;
        
        let diffColor = '#94a3b8';
        let diffText = `⚪ ₹0 (NO CHANGE)`;
        if (diffNum > 0) {
          diffColor = '#ef4444';
          diffText = `🔴 +${diffAbsStr} (INCREASE)`;
        } else if (diffNum < 0) {
          diffColor = '#22c55e';
          diffText = `🟢 -${diffAbsStr} (SAVINGS)`;
        }

        // Auto brokerage calculation
        const brokBaseSum = (showRevisionModal.revBasePrice || 0) + (showRevisionModal.revFloorRise || 0) + (showRevisionModal.revPlc || 0) + (showRevisionModal.revParking || 0);
        const brokPct = showRevisionModal.revBrokeragePct !== undefined ? Number(showRevisionModal.revBrokeragePct) : 0;
        const calcBrokFee = brokPct === 0 ? 0 : (brokPct > 0 ? Math.round((brokBaseSum * brokPct) / 100) : (showRevisionModal.revBrokerage || 0));

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: windowWidth <= 640 ? 'flex-start' : 'center', justifyContent: 'center', zIndex: 2200, padding: windowWidth <= 640 ? '8px' : '16px', overflowY: 'auto' }}>
            <div className="printable-costsheet-modal-wrapper custom-modal-scrollbar" style={{ background: '#1e293b', border: '2px solid #eab308', width: windowWidth <= 640 ? '100%' : '96vw', maxWidth: '880px', maxHeight: windowWidth <= 640 ? '98vh' : '96vh', borderRadius: windowWidth <= 640 ? '12px' : '18px', padding: '0', display: 'flex', flexDirection: 'column', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)', boxSizing: 'border-box' }}>
              
              {/* MODAL HEADER */}
              <div style={{ background: '#0f172a', borderBottom: '1px solid #334155', padding: windowWidth <= 640 ? '12px 14px' : '16px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, color: '#f59e0b', fontSize: windowWidth <= 640 ? '0.98rem' : '1.15rem', fontWeight: '900', letterSpacing: '0.3px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>✏️</span>
                    <span>/ FULL COST SHEET EDITOR & REVISION MANAGER</span>
                  </h3>
                  <div style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '800', marginTop: '4px', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span>TARGET ID: {costSheetId}</span>
                    <span>•</span>
                    <span>CURRENT VERSION: {currVer}</span>
                    <span>•</span>
                    <span>NEXT REVISION: {nextVerCode}</span>
                  </div>
                </div>

                <button 
                  onClick={() => setShowRevisionModal(null)}
                  style={{ background: 'rgba(255, 255, 255, 0.08)', border: '1px solid #334155', color: '#94a3b8', borderRadius: '8px', width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontWeight: '900', fontSize: '1.2rem' }}
                  title="Close Revision Modal"
                >
                  ✕
                </button>
              </div>

              {/* MODAL BODY */}
              <div style={{ padding: windowWidth <= 640 ? '14px 12px' : '20px 24px', display: 'flex', flexDirection: 'column', gap: '18px', background: '#0f172a' }}>
                
                {/* CUSTOMER & PROPERTY CONTEXT ROW */}
                <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '14px 18px', display: 'grid', gridTemplateColumns: windowWidth <= 768 ? '1fr' : '1fr 1fr 1.2fr', gap: '12px', alignItems: 'center' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', fontWeight: '800', marginBottom: '4px' }}>👤 Customer Name *</label>
                    <input 
                      type="text" 
                      value={custName} 
                      onChange={e => setShowRevisionModal({ ...showRevisionModal, customerName: e.target.value })}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: '7px', border: '1px solid #475569', background: '#0f172a', color: '#ffffff', fontWeight: '800', fontSize: '0.86rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', fontWeight: '800', marginBottom: '4px' }}>📱 Mobile Number *</label>
                    <input 
                      type="text" 
                      value={custMobile} 
                      onChange={e => setShowRevisionModal({ ...showRevisionModal, customerMobile: e.target.value })}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: '7px', border: '1px solid #475569', background: '#0f172a', color: '#38bdf8', fontWeight: '800', fontSize: '0.86rem', fontFamily: 'monospace' }}
                    />
                  </div>

                  <div>
                    <span style={{ display: 'block', fontSize: '0.74rem', color: '#94a3b8', fontWeight: '800', marginBottom: '4px' }}>🏢 Property Linked:</span>
                    <strong style={{ color: '#38bdf8', fontSize: '0.82rem', fontFamily: 'monospace', display: 'block', wordBreak: 'break-word', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid #0284c7', borderRadius: '6px', padding: '6px 10px' }}>
                      {propLinkedStr}
                    </strong>
                  </div>
                </div>

                {/* SUMMARY METRIC CARDS ROW (3 CARDS) */}
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr 1fr', gap: '12px' }}>
                  
                  {/* CARD 1: PREVIOUS COST */}
                  <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: '800', letterSpacing: '0.5px' }}>PREVIOUS COST ({currVer})</span>
                    <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#ffffff', fontFamily: 'monospace' }}>
                      {prevCostStr}
                    </div>
                  </div>

                  {/* CARD 2: UPDATED / REVISED TOTAL */}
                  <div style={{ background: '#1e293b', border: '1.5px solid #0284c7', borderRadius: '12px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '800', letterSpacing: '0.5px' }}>UPDATED / REVISED TOTAL</span>
                    <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#38bdf8', fontFamily: 'monospace' }}>
                      {updatedTotalStr}
                    </div>
                  </div>

                  {/* CARD 3: COST VARIANCE / SAVINGS */}
                  <div style={{ background: '#1e293b', border: `1.5px solid ${diffColor}`, borderRadius: '12px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: '800', letterSpacing: '0.5px' }}>COST VARIANCE / SAVINGS</span>
                    <div style={{ fontSize: '1.15rem', fontWeight: '900', color: diffColor, fontFamily: 'monospace' }}>
                      {diffText}
                    </div>
                  </div>

                </div>

                {/* EDIT ITEMIZATION DETAILS & PRICING COMPONENTS SECTION */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  
                  <div style={{ color: '#f59e0b', fontWeight: '900', fontSize: '0.92rem', letterSpacing: '0.3px', display: 'flex', alignItems: 'center', gap: '6px', borderBottom: '1px solid #334155', paddingBottom: '8px' }}>
                    <span>✏️</span>
                    <span>EDIT ITEMIZATION DETAILS & PRICING COMPONENTS:</span>
                  </div>

                  {/* 13 FORM FIELDS GRID */}
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : windowWidth <= 1024 ? '1fr 1fr' : 'repeat(3, 1fr)', gap: '12px 14px' }}>
                    
                    {/* 1. Base Asking Price */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>1. Base Asking Price (INR) *</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revBasePrice} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revBasePrice: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '800', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 2. Special Discount */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#f87171', fontWeight: '800', marginBottom: '4px' }}>2. Special Discount (INR)</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revDiscount} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revDiscount: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: showRevisionModal.revDiscount > 0 ? '1.5px solid #ef4444' : '1px solid #475569', background: '#1e293b', color: showRevisionModal.revDiscount > 0 ? '#ef4444' : '#ffffff', fontWeight: '800', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 3. Floor Rise Fee */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>3. Floor Rise Fee (INR)</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revFloorRise} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revFloorRise: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 4. PLC Facing Charge */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>4. PLC Facing Charge (INR)</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revPlc} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revPlc: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 5. Parking Slot Charge */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>5. Parking Slot Charge (INR)</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revParking} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revParking: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 6. Clubhouse Fee */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>6. Clubhouse Fee (INR)</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revClub} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revClub: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 7. Maintenance (1 Yr) */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>7. Maintenance (1 Yr) (INR)</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revMaintenance} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revMaintenance: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 8. Infra & Legal Fees */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>8. Infra & Legal Fees (INR)</label>
                      <input 
                        type="number" 
                        value={showRevisionModal.revInfraLegal} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revInfraLegal: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '700', fontSize: '0.86rem' }}
                      />
                    </div>

                    {/* 9. Brokerage Rate Mode (%) */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>9. Brokerage Rate Mode (%)</label>
                      <select 
                        value={showRevisionModal.revBrokeragePct !== undefined ? showRevisionModal.revBrokeragePct : 0} 
                        onChange={e => {
                          const pct = Number(e.target.value);
                          const brokBase = (showRevisionModal.revBasePrice || 0) + (showRevisionModal.revFloorRise || 0) + (showRevisionModal.revPlc || 0) + (showRevisionModal.revParking || 0);
                          const newBrok = pct === 0 ? 0 : Math.round((brokBase * pct) / 100);
                          setShowRevisionModal({ ...showRevisionModal, revBrokeragePct: pct, revBrokerage: newBrok });
                        }}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#38bdf8', fontWeight: '800', fontSize: '0.82rem' }}
                      >
                        <option value={0}>0.0% (Zero Brokerage for Buyer)</option>
                        <option value={1}>1.0% Standard Buyer Brokerage</option>
                        <option value={2}>2.0% Full Service Brokerage</option>
                      </select>
                    </div>

                    {/* 9.1 Calculated Brokerage Fee */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#38bdf8', fontWeight: '800', marginBottom: '4px' }}>9.1 Calculated Brokerage Fee (INR)</label>
                      <input 
                        type="text" 
                        readOnly
                        value={calcBrokFee} 
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #0284c7', background: 'rgba(2, 132, 199, 0.1)', color: '#38bdf8', fontWeight: '900', fontSize: '0.86rem', fontFamily: 'monospace' }}
                      />
                      <span style={{ fontSize: '0.68rem', color: '#64748b', display: 'block', marginTop: '2px' }}>
                        Auto-calculated on (Base + Floor Rise + PLC + Parking)
                      </span>
                    </div>

                    {/* 10. GST Rate Mode */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>10. GST Rate Mode</label>
                      <select 
                        value={showRevisionModal.revGstPct !== undefined ? showRevisionModal.revGstPct : 5} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revGstPct: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '800', fontSize: '0.82rem' }}
                      >
                        <option value={5}>5% Standard GST (Under Construction)</option>
                        <option value={1}>1% Affordable Housing GST</option>
                        <option value={0}>0% Exempted / Ready to Move</option>
                      </select>
                    </div>

                    {/* 11. Stamp Duty Rate */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>11. Stamp Duty Rate</label>
                      <select 
                        value={showRevisionModal.revStampDutyPct !== undefined ? showRevisionModal.revStampDutyPct : 5} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revStampDutyPct: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '800', fontSize: '0.82rem' }}
                      >
                        <option value={5}>5.0% Standard Telangana/AP Rate</option>
                        <option value={6}>6.0% WB / Standard State Rate</option>
                        <option value={7}>7.0% MH / High Bracket State Rate</option>
                      </select>
                    </div>

                    {/* 12. Registration Fee Rate */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>12. Registration Fee Rate</label>
                      <select 
                        value={showRevisionModal.revRegPct !== undefined ? showRevisionModal.revRegPct : 1} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revRegPct: Number(e.target.value) })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '800', fontSize: '0.82rem' }}
                      >
                        <option value={1}>1.0% Fixed Transfer Fee</option>
                        <option value={2}>2.0% Standard Transfer Fee</option>
                      </select>
                    </div>

                    {/* 13. Unit & Floor Specification Notes */}
                    <div style={{ gridColumn: windowWidth > 1024 ? 'span 2' : 'auto' }}>
                      <label style={{ display: 'block', fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '800', marginBottom: '4px' }}>13. Unit & Floor Specification Notes</label>
                      <input 
                        type="text" 
                        value={showRevisionModal.revUnitNotes || ''} 
                        onChange={e => setShowRevisionModal({ ...showRevisionModal, revUnitNotes: e.target.value })}
                        placeholder="e.g. A-504, 5th Floor, North-East Facing"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: '700', fontSize: '0.84rem' }}
                      />
                    </div>

                  </div>
                </div>

                {/* REASON FOR UPDATE / REVISION (AUDIT TRAIL LOG ENTRY) */}
                <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ color: '#f59e0b', fontWeight: '900', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>📌</span>
                    <span>REASON FOR UPDATE / REVISION (AUDIT TRAIL LOG ENTRY)</span>
                  </div>
                  <textarea 
                    value={showRevisionModal.reason || ''} 
                    onChange={e => setShowRevisionModal({ ...showRevisionModal, reason: e.target.value })}
                    placeholder="e.g. Corrected customer contact name, applied ₹50,000 festival discount..."
                    rows={2}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #475569', background: '#0f172a', color: '#ffffff', fontSize: '0.84rem', resize: 'vertical' }}
                  />
                </div>

                {/* BOTTOM ACTION BAR */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #334155', paddingTop: '14px', flexWrap: 'wrap', gap: '10px', flexDirection: windowWidth <= 640 ? 'column-reverse' : 'row' }}>
                  <button 
                    onClick={() => setShowRevisionModal(null)} 
                    style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '800', fontSize: '0.84rem', cursor: 'pointer', width: windowWidth <= 640 ? '100%' : 'auto' }}
                  >
                    Cancel
                  </button>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', width: windowWidth <= 640 ? '100%' : 'auto', flexDirection: windowWidth <= 480 ? 'column' : 'row' }}>
                    <button 
                      onClick={() => executeCreateRevision(true)} 
                      style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)', width: windowWidth <= 480 ? '100%' : 'auto' }}
                    >
                      <span>🧰</span>
                      <span>SAVE EDITS (Update In-Place)</span>
                    </button>
                    <button 
                      onClick={() => executeCreateRevision(false)} 
                      style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(234, 179, 8, 0.3)', width: windowWidth <= 480 ? '100%' : 'auto' }}
                    >
                      <span>🚀</span>
                      <span>SAVE AS NEW REVISION ({nextVerCode})</span>
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
