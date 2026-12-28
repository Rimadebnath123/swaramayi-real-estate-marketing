import React, { useState, useEffect } from 'react';
import { 
  SearchCode, Plus, Search, Filter, ShieldAlert, CheckCircle2, Clock, 
  Building2, User, Phone, MapPin, ArrowUpRight, Sparkles, X, Check,
  Edit3, Trash2, Tag, Eye, RefreshCw, Send, AlertTriangle
} from 'lucide-react';
import { getCustomerUsedPropertyCodes } from './MatchingManagementView';
import { LocationAutocompleteInput } from './LocationAutocompleteInput';
import { reserveNextCodeFromBackend } from '../utils/sequenceService';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '../utils/dateFormat';

export const exportSourcingCSVData = (
  sourcingRequests: any[],
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void
) => {
  const rows = (sourcingRequests || []).map((s: any) => ({
    'Sourcing Request ID': s.sourcingId || s.id || s.requestId || '',
    'Linked Matching ID': s.matchingId || '',
    'Customer Tracking ID': s.customerNumber || s.customerId || '',
    'Customer Name': s.customerName || s.client_name || '',
    'Customer Mobile': s.mobile || s.phone || '',
    'Required BHK': s.configuration || s.bhk || '',
    'Target Locality': s.preferredArea || s.locality || '',
    'Budget Range': s.budget || '',
    'Sourcing Status': s.status || 'OPEN',
    'Assigned Sourcing Manager': s.assignedManager || s.assignedExecutive || '',
    'Sourcing Notes / Remarks': s.notes || s.remarks || '',
    'Created Date': s.createdAt || s.created_at || ''
  }));
  downloadFormattedCSV(rows, 'Property_Sourcing_Export');
};

interface PropertySourcingRequestsViewProps {
  isLight: boolean;
  windowWidth: number;
  leadsList: any[];
  customers: any[];
  properties: any[];
  sourcingRequests?: any[];
  setSourcingRequests?: React.Dispatch<React.SetStateAction<any[]>>;
  isSuperAdmin?: boolean;
  openIdDetailsModal: (id: string, type: string) => void;
  maskPhone: (phone: string) => string;
  setActiveTab: (tab: string) => void;
  setSelectedMatchingId?: (id: string) => void;
  matchingRequestsQueue?: any[];
  setMatchingRequestsQueue?: React.Dispatch<React.SetStateAction<any[]>>;
  setActiveMatchingSubTab?: (tab: string) => void;
  individualCostSheets?: any[];
  costSheetShares?: any[];
  scheduledVisits?: any[];
  onRecycleItem?: (itemData: any) => void;
  recycledItems?: any[];
  setRecycledItems?: React.Dispatch<React.SetStateAction<any[]>>;
  syncAllToMongoDB?: (overrideData?: any) => Promise<void> | void;
  bankDetails?: any[];
  setBankDetails?: React.Dispatch<React.SetStateAction<any[]>>;
  setShowUpdateRequirementModal?: (val: any) => void;
}

export const PropertySourcingRequestsView: React.FC<PropertySourcingRequestsViewProps> = ({
  isLight,
  windowWidth,
  leadsList = [],
  customers = [],
  properties = [],
  sourcingRequests: sourcingRequestsProps,
  setSourcingRequests: setSourcingRequestsProps,
  isSuperAdmin = false,
  openIdDetailsModal,
  maskPhone,
  setActiveTab,
  setSelectedMatchingId,
  matchingRequestsQueue = [],
  setMatchingRequestsQueue,
  setActiveMatchingSubTab,
  individualCostSheets = [],
  costSheetShares = [],
  scheduledVisits = [],
  onRecycleItem,
  syncAllToMongoDB,
  setShowUpdateRequirementModal
}) => {
  const [internalSourcingRequests, setInternalSourcingRequests] = useState<any[]>([]);

  const sourcingRequests = sourcingRequestsProps || internalSourcingRequests;
  const setSourcingRequests = setSourcingRequestsProps || setInternalSourcingRequests;

  // Filter & Search States
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showUpdateModal, setShowUpdateModal] = useState<{ open: boolean; request: any } | null>(null);
  const [showLeadDetailsModal, setShowLeadDetailsModal] = useState<{ open: boolean; request: any } | null>(null);

  // New Request Form State
  const [newRequestForm, setNewRequestForm] = useState({
    customer_name: '',
    mobile: '',
    email: '',
    preferred_locality: '',
    secondary_areas: '',
    property_type: 'Flat / Apartment',
    configuration: '3BHK',
    budget_min: '₹70 Lakhs',
    budget_max: '₹90 Lakhs',
    possession_status: 'Ready to Move',
    facing: 'East Facing',
    priority: 'HOT',
    assigned_executive: 'Punita Roy (Sales Exec)',
    notes: ''
  });

  // Update Status Form State
  const [updateForm, setUpdateForm] = useState({
    status: 'PENDING_SOURCING',
    notes: '',
    matched_property_code: ''
  });

  // Handle Create Sourcing Request
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRequestForm.customer_name || !newRequestForm.mobile) {
      alert('⚠️ Please enter Customer Name and Primary Mobile Phone!');
      return;
    }

    const allCusNums: number[] = [];
    const extractCusNum = (str?: string) => {
      if (!str || typeof str !== 'string') return;
      const match = str.trim().match(/SRM-CUS-\d+-(\d+)/i) || str.trim().match(/SRM-CUS-(\d+)/i) || str.trim().match(/^CUS-(\d{1,6})$/i);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > 0 && val < 1000000) allCusNums.push(val);
      }
    };
    (customers || []).forEach(c => {
      if (!c) return;
      extractCusNum(c.customer_number);
      extractCusNum(c.customerNumber);
      extractCusNum(c.customerId);
      extractCusNum(c.id);
    });
    const maxCusVal = allCusNums.length > 0 ? Math.max(...allCusNums) : 0;

    const nextId = `SRM-SRC-2026-${String(sourcingRequests.length + 1).padStart(6, '0')}`;
    const nextCustCode = await reserveNextCodeFromBackend('customer', maxCusVal);

    const newReqObj = {
      id: nextId,
      customer_name: newRequestForm.customer_name,
      customer_number: nextCustCode,
      mobile: newRequestForm.mobile,
      preferred_locality: newRequestForm.preferred_locality,
      secondary_areas: newRequestForm.secondary_areas || 'Barasat, New Town',
      property_type: newRequestForm.property_type,
      configuration: newRequestForm.configuration,
      budget_min: newRequestForm.budget_min,
      budget_max: newRequestForm.budget_max,
      possession_status: newRequestForm.possession_status,
      facing: newRequestForm.facing,
      assigned_executive: newRequestForm.assigned_executive,
      status: 'PENDING_SOURCING',
      priority: newRequestForm.priority,
      notes: newRequestForm.notes || 'New Property Sourcing Request registered.',
      created_at: new Date().toISOString()
    };

    const nextList = [newReqObj, ...sourcingRequests];
    setSourcingRequests(nextList);
    if (syncAllToMongoDB) syncAllToMongoDB({ sourcing_requests: nextList });
    setShowCreateModal(false);
    
    // Reset Form
    setNewRequestForm({
      customer_name: '',
      mobile: '',
      email: '',
      preferred_locality: '',
      secondary_areas: '',
      property_type: 'Flat / Apartment',
      configuration: '3BHK',
      budget_min: '₹70 Lakhs',
      budget_max: '₹90 Lakhs',
      possession_status: 'Ready to Move',
      facing: 'East Facing',
      priority: 'HOT',
      assigned_executive: 'Punita Roy (Sales Exec)',
      notes: ''
    });

    alert(`🎉 PROPERTY SOURCING REQUEST CREATED!\n\n• Sourcing ID: ${nextId}\n• Customer: ${newReqObj.customer_name}\n• Location: ${newReqObj.preferred_locality}\n• Assigned Desk: ${newReqObj.assigned_executive}\n\nPersisted into Sourcing Queue!`);
  };

  // Handle Update Status
  const handleUpdateStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showUpdateModal || !showUpdateModal.request) return;

    const reqId = showUpdateModal.request.id;
    const nextList = sourcingRequests.map(r => {
      if (r.id === reqId) {
        return {
          ...r,
          status: updateForm.status,
          notes: updateForm.notes ? `${r.notes}\n[${formatDateDDMMYYYY(new Date())}]: ${updateForm.notes}` : r.notes,
          matched_property_code: updateForm.matched_property_code || r.matched_property_code,
          updated_at: new Date().toISOString()
        };
      }
      return r;
    });

    setSourcingRequests(nextList);
    if (syncAllToMongoDB) syncAllToMongoDB({ sourcing_requests: nextList });
    setShowUpdateModal(null);
    alert(`✅ SOURCING REQUEST ${reqId} UPDATED!\n\nStatus set to: ${updateForm.status}`);
  };

  // Handle Send Customer Back to Matching Management without changing original Matching Code
  const handleSendToMatching = (req: any) => {
    if (!req) return;

    const originalMatchingId = req.matching_id || (req.lead_details && req.lead_details.matching_id) || 'SRM-MAT-2026-000422';
    const targetCustNo = (req.customer_number || req.customer_id || '').toString().trim().toLowerCase();
    const targetMob = (req.mobile || '').toString().replace(/\D/g, '').slice(-10);
    const targetReqId = (req.id || req.sourcing_id || '').toString().trim().toLowerCase();

    let updatedSourcingList = sourcingRequests || [];
    if (setSourcingRequests) {
      updatedSourcingList = (sourcingRequests || []).filter((r: any) => {
        const rId = (r.id || r.sourcing_id || '').toString().trim().toLowerCase();
        const rCustNo = (r.customer_number || r.customer_id || r.customerNumber || '').toString().trim().toLowerCase();
        const rMob = (r.mobile || '').toString().replace(/\D/g, '').slice(-10);

        if (targetReqId && rId && rId === targetReqId) return false;
        if (targetCustNo && rCustNo && targetCustNo === rCustNo) return false;
        if (targetMob && rMob && targetMob.length >= 7 && targetMob === rMob) return false;
        return true;
      });
      setSourcingRequests(updatedSourcingList);
      const delKey = req.id || req.sourcing_id || '';
      if (delKey) {
        const delUrl = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
          ? `http://${window.location.hostname}:5000/api/v1/crm/sourcing-requests/${encodeURIComponent(delKey)}`
          : `/api/v1/crm/sourcing-requests/${encodeURIComponent(delKey)}`;
        fetch(delUrl, { method: 'DELETE', credentials: 'include' }).catch(() => {});
      }
    }

    // Restore / upsert customer into matchingRequestsQueue as PENDING
    const linkedCust = (customers || []).find((c: any) => {
      const cNo = String(c?.customer_number || c?.customer_id || c?.id || '').trim().toLowerCase();
      const cMob = String(c?.mobile || c?.phone || '').replace(/\D/g, '').slice(-10);
      return (targetCustNo && cNo && cNo === targetCustNo) || (targetMob.length >= 7 && cMob.length >= 7 && cMob === targetMob);
    });

    const leadDet = req.lead_details || {};
    const restoredMatchReq = {
      id: originalMatchingId,
      requestId: originalMatchingId,
      date: formatDateDDMMYYYY(new Date().toISOString(), '28-12-2026'),
      customerName: req.customer_name || req.customerName || linkedCust?.name || linkedCust?.full_name || 'Customer',
      customerNumber: req.customer_number || req.customer_id || linkedCust?.customer_number || '',
      leadId: leadDet.lead_id || linkedCust?.lead_number || '',
      requirementId: leadDet.requirement_id || linkedCust?.requirement_id || originalMatchingId.replace('SRM-MAT-', 'SRM-REQ-'),
      mobile: req.mobile || linkedCust?.mobile || linkedCust?.phone || '',
      email: req.email || linkedCust?.email || '',
      purpose: req.investment_purpose || leadDet.investment_purpose || linkedCust?.investment_purpose || 'Self / End Use',
      propertyType: req.property_type || leadDet.property_type || linkedCust?.property_type || 'Flat / Apartment',
      configuration: req.configuration || req.bhk || leadDet.configuration || linkedCust?.configuration || '2BHK',
      budget: req.budget || linkedCust?.budget || '',
      budget_min: req.budget_min ?? leadDet.budget_min ?? linkedCust?.budget_min ?? 2500000,
      budget_max: req.budget_max ?? leadDet.budget_max ?? linkedCust?.budget_max ?? 5000000,
      preferredArea: req.preferred_locality || req.preferredArea || req.locality || linkedCust?.preferredArea || linkedCust?.preferred_location || '',
      secondaryAreas: req.secondary_areas || linkedCust?.secondary_areas || '',
      radiusKm: req.radius_km ?? leadDet.radius_km ?? linkedCust?.radius_km ?? 2,
      possessionStatus: req.possession_status || leadDet.possession_status || linkedCust?.possession_status || 'Ready to Move',
      facing: req.facing || leadDet.facing || linkedCust?.facing || 'Open / Any Facing',
      assignedExecutive: req.assigned_executive || req.assignedExecutive || linkedCust?.assigned_salesperson || 'Avishek Das',
      priority: req.priority || linkedCust?.priority || 'HOT',
      status: 'PENDING',
      costSheetId: undefined,
      handoffNote: 'Shifted back from Property Sourcing Requests',
      notes: `Shifted back from Property Sourcing Requests (${req.id || req.sourcing_id || ''})`
    };

    const existingQueue = matchingRequestsQueue || [];
    let matchedExisting = false;
    const updatedQueue = existingQueue.map((item: any) => {
      const iId = String(item?.requestId || item?.id || '').trim().toLowerCase();
      const iCust = String(item?.customerNumber || item?.customerId || '').trim().toLowerCase();
      const iMob = String(item?.mobile || '').replace(/\D/g, '').slice(-10);
      const isMatch =
        (originalMatchingId && iId === originalMatchingId.toLowerCase()) ||
        (targetCustNo && iCust === targetCustNo) ||
        (targetMob.length >= 7 && iMob === targetMob);
      if (isMatch) {
        matchedExisting = true;
        return {
          ...item,
          ...restoredMatchReq,
          requestId: item.requestId || restoredMatchReq.requestId,
          id: item.id || restoredMatchReq.id,
          status: 'PENDING',
          costSheetId: undefined,
          handoffNote: 'Shifted back from Property Sourcing Requests'
        };
      }
      return item;
    });
    const finalQueue = matchedExisting ? updatedQueue : [restoredMatchReq, ...updatedQueue];

    if (setMatchingRequestsQueue) {
      setMatchingRequestsQueue(finalQueue);
    }

    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        sourcing_requests: updatedSourcingList,
        matching_requests: finalQueue
      });
    }

    if (setSelectedMatchingId) {
      setSelectedMatchingId(originalMatchingId);
    }
    if (setActiveMatchingSubTab) {
      setActiveMatchingSubTab('ai_matching_engine');
    }

    setActiveTab('matching_management');
    alert(`⚡ CUSTOMER TRANSFERRED TO MATCHING MANAGEMENT!\n\n• Customer: ${req.customer_name}\n• Matching ID (Unchanged): ${originalMatchingId}\n\nTransferred out of Property Sourcing Vault back into Matching Management Workspace.`);
  };

  // Deduplicate Sourcing Requests by Customer ID / Mobile so each customer ID has at most 1 Sourcing Request
  const uniqueSourcingRequests = (() => {
    const map = new Map<string, any>();
    (sourcingRequests || []).forEach(req => {
      const custKey = (req.customer_number || req.customer_id || req.customerNumber || '').toString().trim().toLowerCase();
      const mobKey = (req.mobile || '').toString().replace(/\D/g, '');
      const nameKey = (req.customer_name || req.customerName || '').toString().trim().toLowerCase();
      const key = custKey || (mobKey.length >= 7 ? mobKey : nameKey);

      if (!key) return;

      if (!map.has(key)) {
        map.set(key, req);
      } else {
        const existing = map.get(key);
        const existingDate = new Date(existing.created_at || 0).getTime();
        const newDate = new Date(req.created_at || 0).getTime();
        if (newDate >= existingDate) {
          map.set(key, { ...existing, ...req });
        }
      }
    });
    return Array.from(map.values());
  })();

  // Filter Sourcing Requests
  const filteredRequests = uniqueSourcingRequests.filter(req => {
    if (statusFilter !== 'ALL' && req.status !== statusFilter) return false;
    if (priorityFilter !== 'ALL' && req.priority !== priorityFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = (req.customer_name || '').toLowerCase().includes(q);
      const matchId = (req.id || '').toLowerCase().includes(q);
      const matchCustCode = (req.customer_number || '').toLowerCase().includes(q);
      const matchMatchingId = (req.matching_id || (req.lead_details && req.lead_details.matching_id) || '').toLowerCase().includes(q);
      const matchMobile = (req.mobile || '').includes(q);
      const matchLoc = (req.preferred_locality || '').toLowerCase().includes(q);
      const matchNotes = (req.sourcing_reason || req.notes || '').toLowerCase().includes(q);
      return matchName || matchId || matchCustCode || matchMatchingId || matchMobile || matchLoc || matchNotes;
    }
    return true;
  });

  // Summary Metrics
  const totalCount = uniqueSourcingRequests.length;
  const pendingCount = uniqueSourcingRequests.filter(r => r.status === 'PENDING_SOURCING').length;
  const contactedCount = uniqueSourcingRequests.filter(r => r.status === 'BUILDER_CONTACTED').length;
  const matchedCount = uniqueSourcingRequests.filter(r => r.status === 'INVENTORY_MATCHED' || r.status === 'CLOSED').length;
  const urgentCount = uniqueSourcingRequests.filter(r => r.priority === 'HOT').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* TOP TITLE & ACTION HEADER */}
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '14px' : '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.04)' : 'none' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ background: 'rgba(56, 189, 248, 0.15)', padding: '8px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SearchCode size={24} color="#38bdf8" />
            </div>
            <h2 style={{ fontSize: windowWidth <= 640 ? '1.15rem' : '1.35rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>PROPERTY SOURCING REQUESTS DESK</h2>
          </div>
          <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
            Custom Property Sourcing Queue • Off-Market & Builder Inventory Procurement • Client Specification Matching
          </p>
        </div>

        <button 
          onClick={() => setShowCreateModal(true)} 
          style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)', width: windowWidth <= 640 ? '100%' : 'auto' }}
        >
          <Plus size={16} /> + CREATE NEW SOURCING REQUEST
        </button>
      </div>

      {/* METRICS CARDS ROW */}
      <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? '1fr' : windowWidth <= 768 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '14px' }}>
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'rgba(56, 189, 248, 0.15)', padding: '10px', borderRadius: '10px', color: '#38bdf8' }}>
            <SearchCode size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>TOTAL SOURCING QUEUE</span>
            <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: '2px 0 0 0' }}>{totalCount} Requests</h3>
          </div>
        </div>

        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'rgba(239, 68, 68, 0.15)', padding: '10px', borderRadius: '10px', color: '#ef4444' }}>
            <AlertTriangle size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>HOT / URGENT SOURCING</span>
            <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#ef4444', margin: '2px 0 0 0' }}>{urgentCount} Urgent</h3>
          </div>
        </div>

        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'rgba(234, 179, 8, 0.15)', padding: '10px', borderRadius: '10px', color: '#fbbf24' }}>
            <Clock size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>BUILDER CONTACTED</span>
            <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#fbbf24', margin: '2px 0 0 0' }}>{contactedCount} In Progress</h3>
          </div>
        </div>

        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'rgba(34, 197, 94, 0.15)', padding: '10px', borderRadius: '10px', color: '#4ade80' }}>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700' }}>MATCHED / FULFILLED</span>
            <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#4ade80', margin: '2px 0 0 0' }}>{matchedCount} Matched</h3>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH CONTROL BAR */}
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: windowWidth <= 640 ? '10px' : '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        
        {/* STATUS TABS */}
        <div className="horizontal-scroll-touch" style={{ width: windowWidth <= 640 ? '100%' : 'auto' }}>
          {[
            { id: 'ALL', label: `All Requests (${sourcingRequests.length})` },
            { id: 'PENDING_SOURCING', label: `⚡ Pending (${pendingCount})` },
            { id: 'BUILDER_CONTACTED', label: `🟡 Builder Contacted (${contactedCount})` },
            { id: 'INVENTORY_MATCHED', label: `🟢 Matched (${matchedCount})` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              style={{
                background: statusFilter === tab.id ? '#0284c7' : (isLight ? '#f1f5f9' : '#0f172a'),
                color: statusFilter === tab.id ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'),
                border: statusFilter === tab.id ? '1px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                padding: '6px 12px',
                borderRadius: '6px',
                fontWeight: '800',
                fontSize: '0.78rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* SEARCH INPUT & PRIORITY SELECT */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: windowWidth <= 640 ? '100%' : 'auto', flexWrap: 'wrap' }}>
          <select 
            value={priorityFilter} 
            onChange={(e) => setPriorityFilter(e.target.value)}
            style={{ background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '6px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '700', width: windowWidth <= 640 ? '100%' : 'auto' }}
          >
            <option value="ALL">All Priorities</option>
            <option value="HOT">🔥 HOT / Urgent Only</option>
            <option value="WARM">⚡ WARM Priority</option>
            <option value="COLD">❄️ COLD Priority</option>
          </select>

          <div style={{ position: 'relative', width: windowWidth <= 640 ? '100%' : '240px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input 
              type="text" 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              placeholder="Search Customer, Reason, ID, Locality..." 
              style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '6px 10px 6px 30px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '700' }} 
            />
          </div>
        </div>

      </div>

      {/* SOURCING REQUESTS DATA TABLE */}
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '0.9rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900' }}>
            📋 ACTIVE PROPERTY SOURCING VAULT ({filteredRequests.length} Records)
          </strong>
          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
            Showing Filtered Sourcing Queue • Auto-Refreshed
          </span>
        </div>

        {windowWidth <= 768 ? (
          <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {filteredRequests.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', background: isLight ? '#f8fafc' : '#0f172a', borderRadius: '12px' }}>
                🔍 No property sourcing requests found matching your filters.
              </div>
            ) : (
              filteredRequests.map(req => {
                const isPending = req.status === 'PENDING_SOURCING';
                const isContacted = req.status === 'BUILDER_CONTACTED';
                const isMatched = req.status === 'INVENTORY_MATCHED' || req.status === 'CLOSED';
                const shiftNotes = req.sourcing_reason || req.notes || (req.lead_details && req.lead_details.sourcing_reason) || 'No specific notes recorded.';

                return (
                  <div key={req.id} style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <span 
                        onClick={() => setShowLeadDetailsModal({ open: true, request: req })}
                        style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.84rem', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '3px 8px', borderRadius: '6px', cursor: 'pointer' }}
                        title="Click to view full lead details & sourcing reason"
                      >
                        🎯 {req.id}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {req.priority === 'HOT' && (
                          <span style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid #ef4444', padding: '2px 6px', borderRadius: '4px', fontWeight: '900', fontSize: '0.68rem' }}>🔥 HOT</span>
                        )}
                        <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                          📅 {formatDateDDMMYYYY(req.created_at, 'N/A')}
                        </span>
                      </div>
                    </div>

                    <div>
                      <strong style={{ fontSize: '0.95rem', color: isLight ? '#0f172a' : '#ffffff' }}>{req.customer_name}</strong>
                      <div style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace', marginTop: '2px' }}>
                        📞 {maskPhone(req.mobile)}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '0.74rem' }}>
                      <span 
                        onClick={() => openIdDetailsModal(req.customer_number, 'CUSTOMER_ID')}
                        style={{ color: '#4ade80', fontFamily: 'monospace', textDecoration: 'underline', cursor: 'pointer' }}
                      >
                        👤 {req.customer_number}
                      </span>
                      <span 
                        onClick={() => openIdDetailsModal(req.matching_id || (req.lead_details && req.lead_details.matching_id) || 'SRM-MAT-2026-000422', 'MATCHING_ID')}
                        style={{ color: '#c084fc', fontFamily: 'monospace', textDecoration: 'underline', cursor: 'pointer', background: 'rgba(192, 132, 252, 0.12)', border: '1px solid rgba(192, 132, 252, 0.3)', padding: '1px 5px', borderRadius: '4px' }}
                      >
                        ⚡ {req.matching_id || (req.lead_details && req.lead_details.matching_id) || 'SRM-MAT-2026-000422'}
                      </span>
                    </div>

                    <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #e2e8f0' : '1px solid #334155', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem' }}>
                      <div>
                        <strong style={{ color: '#fbbf24' }}>{req.configuration} {req.property_type}</strong>
                        <span style={{ marginLeft: '6px', color: '#22c55e', fontWeight: '800' }}>📍 {req.preferred_locality || 'Madhamgram'}</span>
                      </div>
                      <div style={{ color: '#4ade80', fontWeight: '900' }}>
                        Target Budget: {req.budget_min && req.budget_max ? `${req.budget_min} - ${req.budget_max}` : (req.budget_max || req.budget_min || '₹70 Lakhs+')}
                      </div>
                    </div>

                    <div style={{ background: isLight ? '#fef3c7' : 'rgba(234, 179, 8, 0.12)', border: '1px solid rgba(234, 179, 8, 0.4)', borderRadius: '8px', padding: '8px 10px', fontSize: '0.76rem', color: isLight ? '#0f172a' : '#ffffff' }}>
                      <span style={{ fontSize: '0.68rem', color: '#d97706', fontWeight: '900', display: 'block', marginBottom: '2px' }}>
                        💬 SIFT REASON / NOTES:
                      </span>
                      <strong style={{ fontWeight: '800', wordBreak: 'break-word' }}>
                        "{shiftNotes}"
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        {isPending && (
                          <span style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid #ef4444', padding: '3px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.7rem' }}>
                            ⚡ PENDING SOURCING
                          </span>
                        )}
                        {isContacted && (
                          <span style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#fbbf24', border: '1px solid #fbbf24', padding: '3px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.7rem' }}>
                            🟡 BUILDER CONTACTED
                          </span>
                        )}
                        {isMatched && (
                          <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '3px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.7rem' }}>
                            🟢 INVENTORY MATCHED
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                        Desk: {req.assigned_executive}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 480 ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '6px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingTop: '10px' }}>
                      <button
                        onClick={() => setShowLeadDetailsModal({ open: true, request: req })}
                        style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                      >
                        <Eye size={12} /> Details
                      </button>
                      <button
                        onClick={() => {
                          setUpdateForm({
                            status: req.status,
                            notes: '',
                            matched_property_code: req.matched_property_code || ''
                          });
                          setShowUpdateModal({ open: true, request: req });
                        }}
                        style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                      >
                        <Edit3 size={12} /> Update
                      </button>
                      <button
                        onClick={() => handleSendToMatching(req)}
                        style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid rgba(168, 85, 247, 0.4)', padding: '6px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                      >
                        <Sparkles size={12} /> Matching
                      </button>
                      {isSuperAdmin && (
                        <button
                          onClick={() => {
                            if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Sourcing Request ${req.id} for ${req.customer_name}? It will be moved to Recycle Bin.`)) {
                              if (onRecycleItem) {
                                onRecycleItem({
                                  id: req.id || `SRC-${Date.now()}`,
                                  title: `Sourcing Request - ${req.customer_name || 'Client'} (${req.id})`,
                                  category: 'Lead',
                                  originalLocation: 'Property Sourcing Requests Desk',
                                  details: `Locality: ${req.locality || 'N/A'}, Budget: ${req.budget || 'N/A'}`,
                                  originalData: req
                                });
                              }
                              const nextList = sourcingRequests.filter((r: any) => r.id !== req.id);
                              setSourcingRequests(nextList);
                              if (syncAllToMongoDB) syncAllToMongoDB({ sourcing_requests: nextList });
                              alert(`🗑️ Sourcing Request ${req.id} moved to Recycle Bin.`);
                            }
                          }}
                          style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#64748b' : '#94a3b8', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                  <th style={{ padding: '12px' }}>Sourcing ID & Date</th>
                  <th style={{ padding: '12px' }}>Customer Name & Contact</th>
                  <th style={{ padding: '12px' }}>Customer & Matching ID</th>
                  <th style={{ padding: '12px' }}>Target Spec & Locality</th>
                  <th style={{ padding: '12px' }}>💬 Shift Reason / Executive Notes</th>
                  <th style={{ padding: '12px' }}>Target Budget</th>
                  <th style={{ padding: '12px' }}>Sourcing Status</th>
                  <th style={{ padding: '12px' }}>Assigned Desk</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: '30px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                      🔍 No property sourcing requests found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map(req => {
                    const isPending = req.status === 'PENDING_SOURCING';
                    const isContacted = req.status === 'BUILDER_CONTACTED';
                    const isMatched = req.status === 'INVENTORY_MATCHED' || req.status === 'CLOSED';
                    const shiftNotes = req.sourcing_reason || req.notes || (req.lead_details && req.lead_details.sourcing_reason) || 'No specific notes recorded.';

                    return (
                      <tr key={req.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                        <td style={{ padding: '12px' }}>
                          <span 
                            onClick={() => setShowLeadDetailsModal({ open: true, request: req })}
                            style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.84rem', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '3px 8px', borderRadius: '6px', cursor: 'pointer', display: 'inline-block' }}
                            title="Click to view full lead details & sourcing reason"
                          >
                            🎯 {req.id}
                          </span>
                          <br />
                          <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px', display: 'block' }}>
                            📅 {formatDateDDMMYYYY(req.created_at, 'N/A')}
                          </span>
                        </td>

                        <td style={{ padding: '12px' }}>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>{req.customer_name}</strong>
                          <br />
                          <span style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '800', fontFamily: 'monospace' }}>
                            📞 {maskPhone(req.mobile)}
                          </span>
                          {(() => {
                            const usedProps = getCustomerUsedPropertyCodes(
                              req.customer_number || req.customerId,
                              req.customer_name || req.customerName,
                              req.mobile,
                              individualCostSheets,
                              costSheetShares,
                              scheduledVisits
                            );
                            if (usedProps.length === 0) return null;
                            return (
                              <div style={{ marginTop: '4px', background: 'rgba(2, 132, 199, 0.12)', border: '1px solid #0284c7', borderRadius: '4px', padding: '3px 6px', fontSize: '0.7rem' }}>
                                <span style={{ color: '#38bdf8', fontWeight: '800' }}>🏢 Cost Sheet Property Codes ({usedProps.length}):</span>
                                <div style={{ color: '#fbbf24', fontWeight: '900', fontFamily: 'monospace', display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '2px' }}>
                                  {usedProps.map(p => (
                                    <span key={p.propertyCode} style={{ background: '#0f172a', border: '1px solid #eab308', padding: '1px 4px', borderRadius: '3px' }}>
                                      {p.propertyCode}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}
                        </td>

                        <td style={{ padding: '12px' }}>
                          <span 
                            onClick={() => openIdDetailsModal(req.customer_number, 'CUSTOMER_ID')}
                            style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace', textDecoration: 'underline', cursor: 'pointer', display: 'block' }}
                            title="Click to view Customer details"
                          >
                            👤 {req.customer_number}
                          </span>
                          <span 
                            onClick={() => openIdDetailsModal(req.matching_id || (req.lead_details && req.lead_details.matching_id) || 'SRM-MAT-2026-000422', 'MATCHING_ID')}
                            style={{ fontSize: '0.73rem', color: '#c084fc', fontFamily: 'monospace', textDecoration: 'underline', cursor: 'pointer', display: 'inline-block', marginTop: '4px', background: 'rgba(192, 132, 252, 0.12)', border: '1px solid rgba(192, 132, 252, 0.3)', padding: '2px 6px', borderRadius: '4px' }}
                            title="Click to view Matching Request details"
                          >
                            ⚡ {req.matching_id || (req.lead_details && req.lead_details.matching_id) || 'SRM-MAT-2026-000422'}
                          </span>
                        </td>

                        <td style={{ padding: '12px', minWidth: '190px' }}>
                          <strong style={{ color: '#fbbf24', fontSize: '0.85rem' }}>{req.configuration} {req.property_type}</strong>
                          <div style={{ marginTop: '4px', fontSize: '0.75rem' }}>
                            <span style={{ color: '#22c55e', fontWeight: '900' }}>📍 Primary Preferred:</span>{' '}
                            <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>
                              {req.preferred_locality || 'Madhamgram'}
                            </strong>
                          </div>
                          <div style={{ marginTop: '2px', fontSize: '0.73rem' }}>
                            <span style={{ color: '#38bdf8', fontWeight: '900' }}>🌐 Secondary Preferred:</span>{' '}
                            <span style={{ color: isLight ? '#475569' : '#cbd5e1', fontWeight: '700' }}>
                              {req.secondary_areas || (req.lead_details && req.lead_details.secondary_areas) || 'Barasat, New Town, Hitec City'}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontStyle: 'italic', display: 'block', marginTop: '2px' }}>
                            Facing: {req.facing || 'East Facing'}
                          </span>
                        </td>

                        <td style={{ padding: '12px', minWidth: '220px', maxWidth: '320px' }}>
                          <div style={{ background: isLight ? '#fef3c7' : 'rgba(234, 179, 8, 0.12)', border: '1px solid rgba(234, 179, 8, 0.4)', borderRadius: '8px', padding: '8px 10px', fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', lineHeight: '1.4' }}>
                            <span style={{ fontSize: '0.68rem', color: '#d97706', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px' }}>
                              💬 SIFT REASON / NOTES:
                            </span>
                            <strong style={{ fontWeight: '800', wordBreak: 'break-word' }}>
                              "{shiftNotes}"
                            </strong>
                          </div>
                        </td>

                        <td style={{ padding: '12px', color: '#4ade80', fontWeight: '900' }}>
                          {req.budget_min && req.budget_max ? `${req.budget_min} - ${req.budget_max}` : (req.budget_max || req.budget_min || '₹70 Lakhs+')}
                        </td>

                        <td style={{ padding: '12px' }}>
                          {isPending && (
                            <span style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid #ef4444', padding: '3px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.73rem', display: 'inline-block' }}>
                              ⚡ PENDING SOURCING
                            </span>
                          )}
                          {isContacted && (
                            <span style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#fbbf24', border: '1px solid #fbbf24', padding: '3px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.73rem', display: 'inline-block' }}>
                              🟡 BUILDER CONTACTED
                            </span>
                          )}
                          {isMatched && (
                            <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', border: '1px solid #22c55e', padding: '3px 8px', borderRadius: '12px', fontWeight: '900', fontSize: '0.73rem', display: 'inline-block' }}>
                              🟢 INVENTORY MATCHED
                            </span>
                          )}
                        </td>

                        <td style={{ padding: '12px' }}>
                          <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', fontSize: '0.78rem' }}>
                            {req.assigned_executive}
                          </span>
                        </td>

                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                            <button
                              onClick={() => setShowLeadDetailsModal({ open: true, request: req })}
                              style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.73rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title="View complete 9-Step Lead & Sourcing details"
                            >
                              <Eye size={13} /> Lead Details
                            </button>
                            {setShowUpdateRequirementModal && (
                              <button
                                onClick={() => setShowUpdateRequirementModal({
                                  open: true,
                                  customer: {
                                    custName: req.customer_name || req.lead_details?.customer_name || 'Customer',
                                    custCode: req.customer_number || req.lead_details?.customer_number || req.customer_id || '',
                                    mobile: req.mobile || req.lead_details?.mobile || '',
                                    matchId: req.matching_id || req.lead_details?.matching_id || '',
                                    prefArea: req.preferred_locality || '',
                                    locality: req.preferred_locality || '',
                                    reason: req.sourcing_reason || req.notes || ''
                                  }
                                })}
                                style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: '5px 10px', borderRadius: '6px', fontWeight: '900', fontSize: '0.73rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                                title="Edit 9-Step Lead & Customer Requirements"
                              >
                                <Edit3 size={13} /> Edit
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setUpdateForm({
                                  status: req.status,
                                  notes: '',
                                  matched_property_code: req.matched_property_code || ''
                                });
                                setShowUpdateModal({ open: true, request: req });
                              }}
                              style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.73rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Edit3 size={13} /> Update
                            </button>
                            <button
                              onClick={() => handleSendToMatching(req)}
                              style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid rgba(168, 85, 247, 0.4)', padding: '5px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.73rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title={`Send ${req.customer_name} back to Matching Management under original Matching Code: ${req.matching_id || (req.lead_details && req.lead_details.matching_id) || 'SRM-MAT-2026-000422'}`}
                            >
                              <Sparkles size={13} /> Send to Matching
                            </button>
                            {isSuperAdmin && (
                              <button
                                onClick={() => {
                                  if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Sourcing Request ${req.id} for ${req.customer_name}? It will be moved to Recycle Bin.`)) {
                                    if (onRecycleItem) {
                                      onRecycleItem({
                                        id: req.id || `SRC-${Date.now()}`,
                                        title: `Sourcing Request - ${req.customer_name || 'Client'} (${req.id})`,
                                        category: 'Lead',
                                        originalLocation: 'Property Sourcing Requests Desk',
                                        details: `Locality: ${req.locality || 'N/A'}, Budget: ${req.budget || 'N/A'}`,
                                        originalData: req
                                      });
                                    }
                                    const nextList = sourcingRequests.filter((r: any) => r.id !== req.id);
                                    setSourcingRequests(nextList);
                                    if (syncAllToMongoDB) syncAllToMongoDB({ sourcing_requests: nextList });
                                    alert(`🗑️ Sourcing Request ${req.id} moved to Recycle Bin.`);
                                  }
                                }}
                                style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '5px 10px', borderRadius: '6px', fontWeight: '800', fontSize: '0.73rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                                title="Super Admin Only: Permanently delete this sourcing request"
                              >
                                <Trash2 size={13} /> Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE NEW SOURCING REQUEST MODAL */}
      {showCreateModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(4px)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: windowWidth <= 640 ? '10px' : '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', width: '100%', maxWidth: '640px', maxHeight: '92vh', overflowY: 'auto', padding: windowWidth <= 640 ? '16px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <SearchCode size={20} color="#38bdf8" />
                <h3 style={{ fontSize: windowWidth <= 480 ? '0.95rem' : '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>CREATE NEW PROPERTY SOURCING REQUEST</h3>
              </div>
              <X size={20} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setShowCreateModal(false)} />
            </div>

            <form onSubmit={handleCreateRequest} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Customer Full Name *</label>
                  <input type="text" value={newRequestForm.customer_name} onChange={(e) => setNewRequestForm({ ...newRequestForm, customer_name: e.target.value })} placeholder="e.g. Bishwajit Pandey" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Primary Mobile Phone *</label>
                  <input type="text" value={newRequestForm.mobile} onChange={(e) => setNewRequestForm({ ...newRequestForm, mobile: e.target.value })} placeholder="+91 98305 97778" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Primary Preferred Locality *</label>
                  <LocationAutocompleteInput
                    isLight={isLight}
                    isMulti={true}
                    value={newRequestForm.preferred_locality || ''}
                    onChange={(val) => setNewRequestForm({ ...newRequestForm, preferred_locality: val })}
                    placeholder="e.g. Agarpara, Nilgunj Road, Sodepur, Kamarhati"
                    required={true}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Secondary Preferred Localities</label>
                  <LocationAutocompleteInput
                    isLight={isLight}
                    isMulti={true}
                    value={newRequestForm.secondary_areas || ''}
                    onChange={(val) => setNewRequestForm({ ...newRequestForm, secondary_areas: val })}
                    placeholder="e.g. Primary Sector, Secondary Sector"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Property Type</label>
                  <select value={newRequestForm.property_type} onChange={(e) => setNewRequestForm({ ...newRequestForm, property_type: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <option value="Flat / Apartment">Flat / Apartment</option>
                    <option value="Semi Complex">Semi Complex</option>
                    <option value="Luxury Villa">Luxury Villa</option>
                    <option value="Residential Plot">Residential Plot</option>
                    <option value="Commercial Office Space">Commercial Office Space</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Configuration</label>
                  <select value={newRequestForm.configuration} onChange={(e) => setNewRequestForm({ ...newRequestForm, configuration: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <option value="1BHK">1BHK</option>
                    <option value="2BHK">2BHK</option>
                    <option value="3BHK">3BHK</option>
                    <option value="4BHK">4BHK</option>
                    <option value="Penthouse">Penthouse</option>
                    <option value="Commercial">Commercial</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Min Budget</label>
                  <input type="text" value={newRequestForm.budget_min} onChange={(e) => setNewRequestForm({ ...newRequestForm, budget_min: e.target.value })} placeholder="₹50 Lakhs" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Max Budget</label>
                  <input type="text" value={newRequestForm.budget_max} onChange={(e) => setNewRequestForm({ ...newRequestForm, budget_max: e.target.value })} placeholder="₹75 Lakhs" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Priority</label>
                  <select value={newRequestForm.priority} onChange={(e) => setNewRequestForm({ ...newRequestForm, priority: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <option value="HOT">🔥 HOT / Urgent</option>
                    <option value="WARM">⚡ WARM Priority</option>
                    <option value="COLD">❄️ COLD Priority</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Specific Sourcing Notes & Requirements</label>
                <textarea rows={3} value={newRequestForm.notes} onChange={(e) => setNewRequestForm({ ...newRequestForm, notes: e.target.value })} placeholder="Enter builder details, specific floor, east facing, urgency notes..." style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '6px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '6px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}>
                  🚀 Create Sourcing Request
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* UPDATE STATUS MODAL */}
      {showUpdateModal && showUpdateModal.request && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(4px)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: windowWidth <= 640 ? '10px' : '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', width: '100%', maxWidth: '520px', maxHeight: '92vh', overflowY: 'auto', padding: windowWidth <= 640 ? '16px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: windowWidth <= 480 ? '0.95rem' : '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>UPDATE SOURCING STATUS</h3>
                <span style={{ fontSize: '0.75rem', color: '#38bdf8', fontFamily: 'monospace' }}>{showUpdateModal.request.id} • {showUpdateModal.request.customer_name}</span>
              </div>
              <X size={20} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setShowUpdateModal(null)} />
            </div>

            <form onSubmit={handleUpdateStatusSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Select Sourcing Stage *</label>
                <select value={updateForm.status} onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '800' }}>
                  <option value="PENDING_SOURCING">⚡ PENDING SOURCING</option>
                  <option value="BUILDER_CONTACTED">🟡 BUILDER CONTACTED (Procurement Active)</option>
                  <option value="INVENTORY_MATCHED">🟢 INVENTORY MATCHED & READY</option>
                  <option value="CLOSED">🔒 CLOSED / FULFILLED</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Matched Property Code (Optional)</label>
                <input type="text" value={updateForm.matched_property_code} onChange={(e) => setUpdateForm({ ...updateForm, matched_property_code: e.target.value })} placeholder="e.g. PROP-2026-00042" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Add Sourcing Desk Notes & Updates</label>
                <textarea rows={3} value={updateForm.notes} onChange={(e) => setUpdateForm({ ...updateForm, notes: e.target.value })} placeholder="Enter builder response, stock availability, pricing updates..." style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowUpdateModal(null)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '6px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '6px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer' }}>
                  Save Sourcing Update
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* COMPLETE LEAD 360° SPECIFICATION & SOURCING DETAILS MODAL (ALL 9 STEPS) */}
      {showLeadDetailsModal && showLeadDetailsModal.request && (() => {
        const req = showLeadDetailsModal.request;
        const details = req.lead_details || {};
        const cleanMob = String(req.mobile || details.mobile || '').replace(/\D/g, '').slice(-10);
        const rawCustNo = String(req.customer_number || details.customer_number || req.customer_id || '').trim().toLowerCase();
        const rawLeadId = String(req.lead_id || details.lead_number || '').trim().toLowerCase();

        const linkedCust = (customers || []).find((c: any) => {
          const cNo = String(c?.customer_number || c?.customer_id || '').trim().toLowerCase();
          const cMob = String(c?.mobile || c?.phone || '').replace(/\D/g, '').slice(-10);
          return (rawCustNo && cNo && rawCustNo === cNo) || (cleanMob.length >= 7 && cMob && cleanMob === cMob);
        }) || {};

        const linkedLead = (leadsList || []).find((l: any) => {
          const lNo = String(l?.lead_number || l?.id || '').trim().toLowerCase();
          const lMob = String(l?.mobile || l?.phone || '').replace(/\D/g, '').slice(-10);
          return (rawLeadId && lNo && rawLeadId === lNo) || (cleanMob.length >= 7 && lMob && cleanMob === lMob);
        }) || {};

        const pick = (...vals: any[]) => {
          for (const v of vals) {
            if (Array.isArray(v) && v.length > 0) return v;
            if (v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== 'N/A') return v;
          }
          return '';
        };
        const formatArr = (val: any, fallback = 'Not Specified') => {
          if (Array.isArray(val)) return val.length > 0 ? val.join(', ') : fallback;
          return val ? String(val) : fallback;
        };

        const custName = pick(req.customer_name, details.customer_name, linkedCust.name, linkedCust.full_name, linkedLead.customer_name, linkedLead.name) || 'Customer';
        const mobile = pick(req.mobile, details.mobile, linkedCust.mobile, linkedLead.mobile) || '';
        const custNo = pick(req.customer_number, details.customer_number, req.customer_id, linkedCust.customer_number) || 'N/A';
        const leadId = pick(req.lead_id, details.lead_number, linkedLead.lead_number, linkedCust.lead_number) || 'N/A';
        const sourcingId = req.id || req.sourcing_id || 'N/A';
        const matchingId = pick(req.matching_id, details.matching_id, linkedCust.matchingId) || 'N/A';
        const sourcingReason = req.sourcing_reason || req.notes || details.sourcing_reason || 'Property sourcing request initiated.';

        // Step 1: Lead Source Attribution & Marketing Details
        const leadSource = pick(details.lead_source, linkedCust.lead_source, linkedCust.source, linkedLead.lead_source, linkedLead.source, req.source) || 'Direct / Organic';
        const campaignId = pick(details.campaign_id, linkedCust.campaign_id, linkedCust.project_posting_id, linkedLead.campaign_id, linkedLead.project_posting_id) || 'N/A';
        const searchedPropCode = pick(details.searched_property_code, linkedCust.searched_property_code, linkedCust.utm_source, linkedLead.searched_property_code) || 'N/A';
        const referrer = pick(details.referrer, linkedCust.referrer, linkedCust.referral_name, linkedLead.referrer, linkedLead.referral_name) || 'N/A';

        // Step 2: Customer Identity, Contact & Engagement Status
        const callDisposition = pick(details.call_disposition, linkedCust.call_disposition, linkedLead.call_disposition, linkedLead.lead_status) || 'CONNECTED_INTERESTED';
        const secondaryPhone = pick(details.secondary_phone, details.alternate_mobile, linkedCust.secondary_phone, linkedCust.alternate_mobile, linkedLead.secondary_phone) || 'N/A';
        const whatsapp = pick(details.whatsapp, linkedCust.whatsapp, linkedLead.whatsapp, mobile) || 'N/A';
        const email = pick(req.email, details.email, linkedCust.email, linkedLead.email) || 'N/A';
        const language = pick(details.language, linkedCust.language, linkedLead.language) || 'Bengali / English';
        const city = pick(details.city, linkedCust.city, linkedLead.city) || 'Kolkata';
        const locality = pick(details.locality, linkedCust.locality, linkedCust.address, linkedLead.locality, linkedLead.address, req.preferred_locality) || 'N/A';
        const pincode = pick(details.pincode, details.pin_code, linkedCust.pincode, linkedCust.pin_code, linkedLead.pincode) || 'N/A';
        const followupDate = pick(details.followup_date, linkedCust.followup_date, linkedLead.followup_date) || 'N/A';
        const followupTime = pick(details.followup_time, linkedCust.followup_time, linkedLead.followup_time) || '';
        const followupRemarks = pick(details.followup_remarks, linkedCust.followup_remarks, linkedLead.followup_remarks) || 'N/A';

        // Step 3: Property Purchase Purpose & Category Type
        const investmentPurpose = pick(details.investment_purpose, linkedCust.investment_purpose, linkedCust.purpose, linkedLead.investment_purpose, req.investment_purpose) || 'BUY / OUTRIGHT PURCHASE';
        const propertyTypes = formatArr(pick(req.property_type, details.selected_property_types, details.property_type, linkedCust.selected_property_types, linkedCust.property_type, linkedLead.selected_property_types, linkedLead.property_type), 'Flat / Apartment');

        // Step 4: Required BHK Configuration, Possession Status & Floor Preference
        const configuration = pick(req.configuration, details.configuration, linkedCust.configuration, linkedCust.bhk, linkedLead.configuration) || '2 BHK';
        const possessionStatus = pick(req.possession_status, details.possession_status, linkedCust.possession_status, linkedCust.property_condition, linkedLead.possession_status) || 'Ready to Move';
        const preferredFloors = formatArr(pick(details.preferred_floors, details.floor_pref, linkedCust.preferred_floors, linkedCust.floor_pref, linkedLead.preferred_floors, linkedLead.floor_pref), 'Any / Flexible');
        const avoidedFloors = formatArr(pick(details.avoided_floors, linkedCust.avoided_floors, linkedLead.avoided_floors), 'None');

        // Step 5: Location Requirements, Secondary Localities & Map Radius
        const preferredLocality = pick(req.preferred_locality, details.preferredArea, details.preferred_location, linkedCust.preferredArea, linkedCust.preferred_location, linkedLead.preferredArea) || 'N/A';
        const secondaryAreas = formatArr(pick(details.secondary_areas, details.secondaryAreas, linkedCust.secondary_areas, linkedCust.secondaryAreas, linkedLead.secondary_areas), 'None');
        const radiusKm = pick(details.radius_km, req.radius_km, linkedCust.radius_km, linkedLead.radius_km) || '2';
        const facing = pick(req.facing, details.facing, linkedCust.facing, linkedLead.facing) || 'Open / Any Facing';

        // Step 6: Financial Budget & Area Dimensions Profiling
        const budgetMin = pick(req.budget_min, details.budget_min, linkedCust.budget_min, linkedLead.budget_min);
        const budgetMax = pick(req.budget_max, details.budget_max, linkedCust.budget_max, linkedLead.budget_max);
        const budgetRange = budgetMin && budgetMax ? `${budgetMin} - ${budgetMax}` : (budgetMax || budgetMin || linkedCust.budget || 'Not Specified');
        const budgetFlexibility = pick(details.budget_flexibility, linkedCust.budget_flexibility, linkedLead.budget_flexibility) || 'Standard / Negotiable';
        const areaMin = pick(details.carpet_area_min, linkedCust.carpet_area_min, linkedLead.carpet_area_min);
        const areaMax = pick(details.carpet_area_max, linkedCust.carpet_area_max, linkedLead.carpet_area_max);
        const areaUnit = pick(details.area_unit, linkedCust.area_unit, linkedLead.area_unit) || 'Sq.Ft.';
        const areaRange = areaMin || areaMax ? `${areaMin || '?'} - ${areaMax || '?'} ${areaUnit}` : 'Not Specified';

        // Step 7: Parking Requirements & Gated Amenities
        const parking = pick(details.parking, linkedCust.parking, linkedCust.parking_type, linkedLead.parking) || 'Not Specified';
        const amenities = formatArr(pick(details.amenities_summary, details.amenities, linkedCust.amenities_summary, linkedCust.amenities, linkedLead.amenities_summary, linkedLead.amenities), 'Standard Amenities');

        // Step 8: Home Loan Readiness, Possession Timeline & Brokerage Terms
        const loanRequired = pick(details.loan_required, linkedCust.loan_required, linkedLead.loan_required) || 'Yes';
        const loanStatus = pick(details.loan_status, linkedCust.loan_status, linkedLead.loan_status) || 'Pre-Approved / Eligible';
        const decisionTimeline = pick(details.decision_timeline, details.purchase_timeline, linkedCust.decision_timeline, linkedCust.purchase_timeline, linkedLead.decision_timeline) || 'Immediate (< 30 Days)';
        const brokerageRate = pick(details.brokerage_rate, linkedCust.brokerage_rate, linkedLead.brokerage_rate) || '2.0% Standard';
        const billingChannel = pick(details.billing_channel, details.brokerage_payer, linkedCust.billing_channel, linkedLead.billing_channel) || 'Billed to Buyer (B2C)';

        // Step 9: Requirement Completeness Audit, Executive Handoff & Notes
        const assignedExec = pick(req.assigned_executive, details.assigned_employee_name, linkedCust.assigned_salesperson, linkedLead.assigned_salesperson) || 'Unassigned';
        const priority = pick(req.priority, details.priority, linkedCust.priority, linkedLead.priority) || 'HOT';
        const qualityScore = pick(details.score, linkedCust.score, linkedCust.quality_score, linkedLead.score) || '90';
        const leadNotes = pick(details.notes, linkedCust.notes, linkedLead.notes, req.notes) || 'None';

        const cardStyle: React.CSSProperties = {
          background: isLight ? '#f8fafc' : '#0f172a',
          border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
          borderRadius: '12px',
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        };
        const gridStyle: React.CSSProperties = {
          display: 'grid',
          gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(3, 1fr)',
          gap: '10px',
          fontSize: '0.82rem'
        };
        const labelStyle: React.CSSProperties = { color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.72rem', display: 'block' };
        const valStyle: React.CSSProperties = { color: isLight ? '#0f172a' : '#ffffff', display: 'block', fontWeight: 700 };

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(6px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: windowWidth <= 640 ? '10px' : '20px' }}>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1.5px solid #0284c7', borderRadius: '16px', width: '100%', maxWidth: '860px', maxHeight: '90vh', overflowY: 'auto', padding: windowWidth <= 640 ? '14px' : '24px', display: 'flex', flexDirection: 'column', gap: '14px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)' }}>
              
              {/* MODAL HEADER */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ background: 'rgba(56, 189, 248, 0.15)', padding: '10px', borderRadius: '10px' }}>
                    <SearchCode size={24} color="#38bdf8" />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
                      PROPERTY SOURCING REQUEST — COMPLETE 9-STEP
                    </h3>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', fontSize: '0.74rem', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '2px 8px', borderRadius: '4px' }}>
                        🎯 {sourcingId}
                      </span>
                      <span style={{ fontFamily: 'monospace', color: '#4ade80', fontWeight: '900', fontSize: '0.74rem', background: 'rgba(34, 197, 94, 0.12)', border: '1px solid rgba(34, 197, 94, 0.3)', padding: '2px 8px', borderRadius: '4px' }}>
                        👤 {custNo}
                      </span>
                      <span style={{ fontFamily: 'monospace', color: '#fbbf24', fontWeight: '900', fontSize: '0.74rem', background: 'rgba(251, 191, 36, 0.12)', border: '1px solid rgba(251, 191, 36, 0.3)', padding: '2px 8px', borderRadius: '4px' }}>
                        📋 {leadId}
                      </span>
                      <span style={{ fontFamily: 'monospace', color: '#c084fc', fontWeight: '900', fontSize: '0.74rem', background: 'rgba(192, 132, 252, 0.12)', border: '1px solid rgba(192, 132, 252, 0.3)', padding: '2px 8px', borderRadius: '4px' }}>
                        ⚡ {matchingId}
                      </span>
                    </div>
                  </div>
                </div>
                <X size={22} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setShowLeadDetailsModal(null)} />
              </div>

              {/* HIGHLIGHTED SOURCING REASON */}
              <div style={{ background: isLight ? '#fef3c7' : 'rgba(234, 179, 8, 0.12)', border: '1.5px solid #f59e0b', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '0.76rem', color: '#d97706', fontWeight: '900' }}>
                  📌 MANDATORY SOURCING REASON / EXECUTIVE MESSAGE (WHY SENT TO SOURCING DESK):
                </span>
                <p style={{ fontSize: '0.9rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', margin: 0, lineHeight: 1.45 }}>
                  "{sourcingReason}"
                </p>
              </div>

              {/* STEP 1: LEAD SOURCE ATTRIBUTION & MARKETING DETAILS */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#38bdf8', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 1: Lead Source Attribution & Marketing Details
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Lead Acquisition Source:</span> <strong style={valStyle}>{leadSource}</strong></div>
                  <div><span style={labelStyle}>Campaign / Project Posting ID:</span> <strong style={valStyle}>{campaignId}</strong></div>
                  <div><span style={labelStyle}>Searched Property Code / UTM:</span> <strong style={{ ...valStyle, fontFamily: 'monospace', color: '#38bdf8' }}>{searchedPropCode}</strong></div>
                  <div><span style={labelStyle}>Referrer / Channel Partner:</span> <strong style={valStyle}>{referrer}</strong></div>
                </div>
              </div>

              {/* STEP 2: CUSTOMER IDENTITY, CONTACT & ENGAGEMENT STATUS */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#4ade80', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 2: Customer Identity, Contact & Engagement Status
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Customer Full Name:</span> <strong style={{ ...valStyle, fontSize: '0.92rem' }}>{custName}</strong></div>
                  <div><span style={labelStyle}>Primary Mobile:</span> <strong style={{ ...valStyle, color: '#38bdf8', fontFamily: 'monospace' }}>📞 {maskPhone(mobile)}</strong></div>
                  <div><span style={labelStyle}>Alternate / Secondary Phone:</span> <strong style={{ ...valStyle, fontFamily: 'monospace' }}>{secondaryPhone !== 'N/A' ? maskPhone(secondaryPhone) : 'N/A'}</strong></div>
                  <div><span style={labelStyle}>WhatsApp Number:</span> <strong style={{ ...valStyle, color: '#4ade80', fontFamily: 'monospace' }}>{whatsapp !== 'N/A' ? maskPhone(whatsapp) : 'N/A'}</strong></div>
                  <div><span style={labelStyle}>Email Address:</span> <strong style={valStyle}>{email}</strong></div>
                  <div><span style={labelStyle}>Preferred Language:</span> <strong style={valStyle}>{language}</strong></div>
                  <div><span style={labelStyle}>Current City & Locality:</span> <strong style={valStyle}>{city} • {locality}</strong></div>
                  <div><span style={labelStyle}>PIN Code:</span> <strong style={valStyle}>{pincode}</strong></div>
                  <div><span style={labelStyle}>Call Disposition:</span> <strong style={{ ...valStyle, color: '#fbbf24' }}>{callDisposition}</strong></div>
                  <div><span style={labelStyle}>Scheduled Follow-Up:</span> <strong style={valStyle}>{followupDate}{followupTime ? ` (${followupTime})` : ''}</strong></div>
                  <div style={{ gridColumn: windowWidth <= 640 ? 'span 1' : 'span 2' }}><span style={labelStyle}>Follow-Up Remarks:</span> <strong style={valStyle}>{followupRemarks}</strong></div>
                </div>
              </div>

              {/* STEP 3: PROPERTY PURCHASE PURPOSE & CATEGORY TYPE */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#fbbf24', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 3: Property Purchase Purpose & Category Type
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Investment / Purchase Purpose:</span> <strong style={{ ...valStyle, color: '#4ade80' }}>{investmentPurpose}</strong></div>
                  <div style={{ gridColumn: windowWidth <= 640 ? 'span 1' : 'span 2' }}><span style={labelStyle}>Selected Property Types:</span> <strong style={valStyle}>{propertyTypes}</strong></div>
                </div>
              </div>

              {/* STEP 4: REQUIRED BHK CONFIGURATION, POSSESSION STATUS & FLOOR PREFERENCE */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#f59e0b', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 4: Required BHK Configuration, Possession Status & Floor Preference
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>BHK Configuration:</span> <strong style={{ ...valStyle, color: '#fbbf24', fontSize: '0.92rem' }}>{configuration}</strong></div>
                  <div><span style={labelStyle}>Possession / Condition Status:</span> <strong style={valStyle}>⌛ {possessionStatus}</strong></div>
                  <div><span style={labelStyle}>Preferred Floors:</span> <strong style={valStyle}>🏢 {preferredFloors}</strong></div>
                  <div><span style={labelStyle}>Avoided / Non-Preferred Floors:</span> <strong style={{ ...valStyle, color: '#f87171' }}>{avoidedFloors}</strong></div>
                </div>
              </div>

              {/* STEP 5: LOCATION REQUIREMENTS, SECONDARY LOCALITIES & MAP RADIUS */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#38bdf8', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 5: Location Requirements, Secondary Localities & Map Radius
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Primary Preferred Locality:</span> <strong style={valStyle}>📍 {preferredLocality}</strong></div>
                  <div><span style={labelStyle}>Secondary Search Localities:</span> <strong style={valStyle}>{secondaryAreas}</strong></div>
                  <div><span style={labelStyle}>Search Radius & Facing:</span> <strong style={valStyle}>📏 {radiusKm} KM • 🧭 {facing}</strong></div>
                </div>
              </div>

              {/* STEP 6: FINANCIAL BUDGET & AREA DIMENSIONS PROFILING */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#22c55e', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 6: Financial Budget & Area Dimensions Profiling
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Target Budget Range:</span> <strong style={{ ...valStyle, color: '#4ade80', fontSize: '0.95rem' }}>💰 {budgetRange}</strong></div>
                  <div><span style={labelStyle}>Budget Flexibility:</span> <strong style={valStyle}>{budgetFlexibility}</strong></div>
                  <div><span style={labelStyle}>Required Carpet / Built-up Area:</span> <strong style={valStyle}>📐 {areaRange}</strong></div>
                </div>
              </div>

              {/* STEP 7: PARKING REQUIREMENTS & GATED AMENITIES */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#a855f7', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 7: Parking Requirements & Gated Amenities
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Parking Requirement:</span> <strong style={valStyle}>🚗 {parking}</strong></div>
                  <div style={{ gridColumn: windowWidth <= 640 ? 'span 1' : 'span 2' }}><span style={labelStyle}>Required Amenities & Features:</span> <strong style={{ ...valStyle, color: '#38bdf8' }}>✨ {amenities}</strong></div>
                </div>
              </div>

              {/* STEP 8: HOME LOAN READINESS, POSSESSION TIMELINE & BROKERAGE TERMS */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#06b6d4', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 8: Home Loan Readiness, Possession Timeline & Brokerage Terms
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Home Loan Required & Status:</span> <strong style={{ ...valStyle, color: '#38bdf8' }}>🏦 {loanRequired} • {loanStatus}</strong></div>
                  <div><span style={labelStyle}>Decision / Purchase Timeline:</span> <strong style={valStyle}>{decisionTimeline}</strong></div>
                  <div><span style={labelStyle}>Brokerage Rate & Billing:</span> <strong style={valStyle}>{brokerageRate} ({billingChannel})</strong></div>
                </div>
              </div>

              {/* STEP 9: REQUIREMENT COMPLETENESS AUDIT, EXECUTIVE HANDOFF & SOURCING STATUS */}
              <div style={cardStyle}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '900', color: '#c084fc', margin: 0, borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '6px' }}>
                  STEP 9: Requirement Completeness Audit, Executive Handoff & Sourcing Status
                </h4>
                <div style={gridStyle}>
                  <div><span style={labelStyle}>Assigned Executive Desk:</span> <strong style={valStyle}>{assignedExec}</strong></div>
                  <div><span style={labelStyle}>Priority & Lead Quality Score:</span> <strong style={{ ...valStyle, color: '#fbbf24' }}>{priority} • Score: {qualityScore}/100</strong></div>
                  <div><span style={labelStyle}>Current Sourcing Stage:</span> <strong style={{ ...valStyle, color: '#ef4444' }}>⚡ {req.status}</strong></div>
                  <div><span style={labelStyle}>Matched Property Code:</span> <strong style={{ ...valStyle, color: '#38bdf8', fontFamily: 'monospace' }}>{req.matched_property_code || 'None yet (Sourcing active)'}</strong></div>
                  <div><span style={labelStyle}>Sourcing Created Date:</span> <strong style={valStyle}>📅 {formatDateTimeDDMMYYYY(req.created_at, 'N/A')}</strong></div>
                  <div><span style={labelStyle}>Executive Notes:</span> <strong style={valStyle}>{leadNotes}</strong></div>
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
                {setShowUpdateRequirementModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLeadDetailsModal(null);
                      setShowUpdateRequirementModal({
                        open: true,
                        customer: {
                          custName,
                          custCode: custNo !== 'N/A' ? custNo : '',
                          mobile,
                          matchId: matchingId !== 'N/A' ? matchingId : '',
                          prefArea: preferredLocality !== 'N/A' ? preferredLocality : '',
                          locality: preferredLocality !== 'N/A' ? preferredLocality : '',
                          reason: sourcingReason
                        }
                      });
                    }}
                    style={{ background: '#eab308', color: '#0f172a', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Edit3 size={14} /> Edit 9-Step Details
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowLeadDetailsModal(null)}
                  style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  Close Specification Modal
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
};
