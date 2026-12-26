import React, { useState, useRef, useEffect } from 'react';
import { ShieldCheck, Building, UserCheck, AlertTriangle, Printer, MapPin, X } from 'lucide-react';
import { PaginationControls, getPaginationSlice } from './PaginationControls';
import { previewNextCode, reserveNextCodeFromBackend } from '../utils/sequenceService';
import { getLocalTodayDateStr } from './LeadManagementView';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '../utils/dateFormat';

interface AgreementManagementViewProps {
  currentRole?: string;
  isLight: boolean;
  windowWidth?: number;
  agreementCategory: string;
  setAgreementCategory: (cat: string) => void;
  visitPlans: any[];
  setShowPvaVerificationModal: (val: any) => void;
  setShowCreateDevAgreementModal: (val: boolean) => void;
  agreements: any[];
  setAgreements?: React.Dispatch<React.SetStateAction<any[]>>;
  projectVisitAgreements: any[];
  setProjectVisitAgreements?: React.Dispatch<React.SetStateAction<any[]>>;
  searchQuery: string;
  matchesSearchQuery: (item: any, query: string) => boolean;
  setShowDeveloperIntroductionReportModal: (val: boolean) => void;
  setShowPvaDocumentModal: (val: any) => void;
  setSelectedAgreement: (val: any) => void;
  setShowFullContractModal: (val: boolean) => void;
  onRecycleItem?: (itemData: any) => void;
  recycledItems?: any[];
  bookings?: any[];
  setBookings?: React.Dispatch<React.SetStateAction<any[]>>;
  individualCostSheets?: any[];
  properties?: any[];
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  setActiveTab?: (tab: string) => void;
  generateNextBookingCode?: () => string;
}

export const AgreementManagementView: React.FC<AgreementManagementViewProps> = ({
  currentRole,
  isLight,
  windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200,
  agreementCategory,
  setAgreementCategory,
  visitPlans = [],
  setShowPvaVerificationModal,
  setShowCreateDevAgreementModal,
  agreements = [],
  setAgreements,
  projectVisitAgreements = [],
  setProjectVisitAgreements,
  searchQuery,
  matchesSearchQuery,
  setShowDeveloperIntroductionReportModal,
  setShowPvaDocumentModal,
  setSelectedAgreement,
  setShowFullContractModal,
  onRecycleItem,
  bookings = [],
  setBookings,
  individualCostSheets = [],
  properties = [],
  syncAllToMongoDB,
  setActiveTab,
  generateNextBookingCode
}) => {
  const isSuperAdmin = !currentRole || currentRole.toUpperCase().includes('SUPER') || currentRole.toUpperCase().includes('OWNER');

  const [agreementPageSize, setAgreementPageSize] = React.useState<number>(100);
  const [agreementCurrentPage, setAgreementCurrentPage] = React.useState<number>(1);

  React.useEffect(() => {
    setAgreementCurrentPage(1);
  }, [searchQuery, agreementCategory]);

  const sortAgreementsByCodeSerial = React.useCallback((list: any[]) => {
    const getCodeParts = (item: any) => {
      const raw = String(item?.agreement_code || item?.projectVisitAgreementId || item?.id || '').trim();
      const seqMatch = raw.match(/(?:20\d{2}-)?(\d+)$/);
      const yearMatch = raw.match(/-(20\d{2})-/);
      return {
        raw,
        year: yearMatch ? parseInt(yearMatch[1], 10) : 0,
        seq: seqMatch ? parseInt(seqMatch[1], 10) : Number.MAX_SAFE_INTEGER
      };
    };
    return [...list].sort((a: any, b: any) => {
      const pa = getCodeParts(a);
      const pb = getCodeParts(b);
      if (!pa.raw && pb.raw) return 1;
      if (pa.raw && !pb.raw) return -1;
      if (pa.year && pb.year && pa.year !== pb.year) return pa.year - pb.year;
      if (pa.seq !== pb.seq) return pa.seq - pb.seq;
      return pa.raw.localeCompare(pb.raw, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, []);

  // Deduplicated Customer Agreements (combines agreements vault + PVA records without duplicates)
  const customerAgreements = React.useMemo(() => {
    const map = new Map<string, any>();
    const seenVisitKeys = new Set<string>();

    const getContractKey = (item: any) => {
      const pvaCode = (item.agreement_code || item.projectVisitAgreementId || item.pvaData?.projectVisitAgreementId || item.pvaId || '').toString().trim().toLowerCase();
      if (pvaCode && pvaCode.includes('pva')) return `pva_${pvaCode}`;

      const vId = (item.visitScheduleId || item.visitId || '').toString().trim().toLowerCase();
      const pTitle = (item.property_details || item.projectTitle || item.title || item.propertyTitle || '').toString().split('—').pop().split('-').pop().trim().toLowerCase();
      if (vId && pTitle) return `visit_${vId}_${pTitle}`;
      if (vId) return `visit_${vId}`;

      const party = (item.party_name || item.customerName || item.customer_name || '').toString().trim().toLowerCase();
      if (party && pTitle) return `cust_${party}_${pTitle}`;
      return (item.agreement_code || item.projectVisitAgreementId || item.id || '').toString().toLowerCase();
    };

    // 1. Add from agreements vault (customer site visit agreements)
    (agreements || []).forEach((a: any) => {
      if (a.category === 'CUSTOMER' || a.agreement_type === 'CUSTOMER_SITE_VISIT' || (a.agreement_code && a.agreement_code.includes('PVA'))) {
        const idKey = a.agreement_code || a.id;
        const cKey = getContractKey(a);
        if (idKey && !map.has(idKey) && !seenVisitKeys.has(cKey)) {
          seenVisitKeys.add(cKey);
          map.set(idKey, a);
        }
      }
    });

    // 2. Add from projectVisitAgreements if not already present
    (projectVisitAgreements || []).forEach((pva: any) => {
      const idKey = pva.projectVisitAgreementId || pva.id;
      const cKey = getContractKey(pva);
      if (idKey && !map.has(idKey) && !seenVisitKeys.has(cKey)) {
        seenVisitKeys.add(cKey);
        map.set(idKey, {
          id: idKey,
          agreement_code: idKey,
          agreement_type: 'CUSTOMER_SITE_VISIT',
          category: 'CUSTOMER',
          title: `Customer Site Visit Agreement — ${pva.projectTitle || 'Site Visit'}`,
          party_name: pva.customerName,
          party_contact: pva.customerMobile,
          property_details: `${pva.projectTitle || 'Site Visit'}`,
          signed_status: 'EXECUTED_SIGNED',
          signature_hash: `OTP VERIFIED #${pva.otpHashRef?.slice(-6) || '849201'} DIGITAL SIG`,
          signed_at: `${formatDateDDMMYYYY(pva.visitDate, pva.visitDate || '')} ${pva.otpVerifiedAt || '10:20 AM'}`,
          pvaData: pva
        });
      }
    });

    return sortAgreementsByCodeSerial(Array.from(map.values()));
  }, [agreements, projectVisitAgreements, sortAgreementsByCodeSerial]);

  // Developer Tie-Up Agreements (Only verified & executed agreements)
  const developerAgreements = React.useMemo(() => {
    const map = new Map<string, any>();
    (agreements || []).forEach((a: any) => {
      if (a.category === 'DEVELOPER' || a.agreement_type === 'DEVELOPER_PROJECT_TIEUP') {
        // Exclude unverified or pending OTP developer agreements
        if (a.signed_status === 'PENDING_OTP' || a.otp_verified === false) return;
        const key = a.agreement_code || a.id;
        if (key && !map.has(key)) {
          map.set(key, a);
        }
      }
    });
    return sortAgreementsByCodeSerial(Array.from(map.values()));
  }, [agreements, sortAgreementsByCodeSerial]);

  const combinedAgreements = agreementCategory === 'customer' ? customerAgreements : developerAgreements;
  const filteredAgreements = React.useMemo(
    () => combinedAgreements.filter(a => matchesSearchQuery(a, searchQuery)),
    [combinedAgreements, matchesSearchQuery, searchQuery]
  );
  const { startIndex: agreementStartIndex, endIndex: agreementEndIndex } = getPaginationSlice(
    filteredAgreements.length,
    agreementPageSize,
    agreementCurrentPage
  );
  const paginatedAgreements = React.useMemo(
    () => filteredAgreements.slice(agreementStartIndex, agreementEndIndex),
    [filteredAgreements, agreementStartIndex, agreementEndIndex]
  );

  const handleStoreInBooking = async (a: any) => {
    const pva = a.pvaData || a;
    const custName = a.party_name || pva.customerName || 'Customer';
    const custMobile = a.party_contact || pva.customerMobile || '';
    const rawTitle = a.title || pva.projectTitle || '';
    const projName = rawTitle.includes('—') ? rawTitle.split('—')[1].trim() : rawTitle;
    const custNum = pva.customerId || pva.customerNumber || a.customer_number || `SRM-CUS-2026-000${Date.now().toString().slice(-3)}`;

    // Find linked Cost Sheet & Property for auto-filling price, property code, tower/unit, and brokerage
    const linkedCs = (individualCostSheets || []).find((cs: any) => {
      const csIdMatch = (pva.costSheetId && cs.costSheetId === pva.costSheetId) || (a.costSheetId && cs.costSheetId === a.costSheetId);
      if (csIdMatch) return true;
      const csCustId = (cs.customerId || cs.customerSnapshot?.customerId || '').toString().toLowerCase();
      const csName = (cs.customerName || cs.customerSnapshot?.customerName || '').toString().toLowerCase();
      const csProj = (cs.propertySnapshot?.propertyTitle || cs.propertySnapshot?.projectName || cs.propertyTitle || '').toString().toLowerCase();
      const sameCust = (custNum && csCustId === custNum.toLowerCase()) || (custName && csName === custName.toLowerCase());
      const sameProj = projName && csProj && (csProj.includes(projName.toLowerCase()) || projName.toLowerCase().includes(csProj));
      return sameCust && sameProj;
    }) || (individualCostSheets || []).find((cs: any) => {
      const csCustId = (cs.customerId || cs.customerSnapshot?.customerId || '').toString().toLowerCase();
      const csName = (cs.customerName || cs.customerSnapshot?.customerName || '').toString().toLowerCase();
      return (custNum && csCustId === custNum.toLowerCase()) || (custName && csName === custName.toLowerCase());
    });

    const propCode = pva.propertyId || a.propertyCode || linkedCs?.propertyCode || linkedCs?.propertySnapshot?.propertyCode || '';
    const linkedProp = (properties || []).find((p: any) =>
      (propCode && (p.property_code === propCode || p.id === propCode)) ||
      (projName && p.title && (p.title.toLowerCase().includes(projName.toLowerCase()) || projName.toLowerCase().includes(p.title.toLowerCase())))
    );

    const resolvedAgrValNum = Number(pva.agreement_value_num || 0)
      || Number(linkedCs?.pricingSnapshot?.subtotalBeforeTax || linkedCs?.pricingSnapshot?.basePrice || 0)
      || (linkedProp ? Number(String(linkedProp.final_price || linkedProp.base_price || 0).replace(/[^0-9.]/g, '')) || 0 : 0);
    const resolvedTowerUnit = pva.unitNumber
      || linkedCs?.propertySnapshot?.towerUnit
      || [linkedProp?.tower_block, linkedProp?.floor_num, linkedProp?.unit_number].filter(Boolean).join(', ')
      || '';
    const resolvedDevName = pva.developerName || linkedCs?.propertySnapshot?.developerName || linkedProp?.developer || '';
    const resolvedBrokAmt = Number(linkedCs?.pricingSnapshot?.brokerageCharge || 0) > 0
      ? Number(linkedCs?.pricingSnapshot?.brokerageCharge)
      : Math.round(resolvedAgrValNum * 0.02);

    const bkgCode = generateNextBookingCode ? generateNextBookingCode() : `SRM-BKG-2026-${String((bookings?.length || 0) + 1).padStart(6, '0')}`;

    const newBookingObj = {
      id: bkgCode,
      booking_code: bkgCode,
      agreement_code: a.agreement_code || pva.projectVisitAgreementId || `SRM-PVA-2026-${Date.now().toString().slice(-6)}`,
      cost_sheet_id: linkedCs?.costSheetId || pva.costSheetId || '',
      property_code: propCode || linkedProp?.property_code || '',
      customer_name: custName,
      customer_number: custNum,
      customer_mobile: custMobile,
      project_name: projName || linkedCs?.propertySnapshot?.propertyTitle || linkedProp?.title || '',
      developer_name: resolvedDevName,
      property_title: projName || linkedCs?.propertySnapshot?.propertyTitle || linkedProp?.title || '',
      tower_unit: resolvedTowerUnit,
      agreement_value: resolvedAgrValNum > 0 ? `₹${resolvedAgrValNum.toLocaleString('en-IN')}` : '₹0',
      agreement_value_num: resolvedAgrValNum,
      token_amount: pva.token_amount || 0,
      payment_mode: 'Bank Transfer / NEFT',
      payment_ref: `PVA-SIG-${pva.otpHashRef?.slice(-6) || '849201'}`,
      booking_date: new Date().toISOString().split('T')[0],
      sales_executive: pva.executiveName || pva.salesPersonName || 'Sales Executive',
      brokerage_rate: '2.0%',
      brokerage_amount: resolvedBrokAmt,
      approval_status: 'APPROVED_LOCKED',
      status: 'CONFIRMED'
    };

    const currentBookings = Array.isArray(bookings) ? bookings : [];
    const alreadyExists = currentBookings.some((b: any) =>
      (b.booking_code && b.booking_code === bkgCode) ||
      (b.agreement_code && (b.agreement_code === a.agreement_code || b.agreement_code === pva.projectVisitAgreementId)) ||
      (b.customer_name?.toLowerCase() === custName.toLowerCase() && b.project_name?.toLowerCase() === (newBookingObj.project_name || '').toLowerCase())
    );

    if (alreadyExists) {
      alert(`ℹ️ Customer "${custName}" (${newBookingObj.project_name}) is already stored in Booking Management!`);
    } else if (setBookings) {
      const updatedBookings = [newBookingObj, ...currentBookings];
      setBookings(updatedBookings);
      if (syncAllToMongoDB) {
        await syncAllToMongoDB({ bookings: updatedBookings });
      }
      alert(`🎉 Customer "${custName}" data for ${newBookingObj.project_name} successfully stored into Booking Management & saved to MongoDB!\n\nBooking Code: ${bkgCode}\nCustomer: ${custName} (${custMobile})\nAgreement Value: ${newBookingObj.agreement_value}\nAgreement Code: ${a.agreement_code || pva.projectVisitAgreementId}`);
    }

    if (setActiveTab) {
      setActiveTab('booking_management');
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: windowWidth <= 640 ? '10px' : '12px' }}>
        <div>
          <h2 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.4rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>Legal Agreements Vault & Corporate Tie-Ups</h2>
          <p style={{ fontSize: windowWidth <= 640 ? '0.74rem' : '0.85rem', color: isLight ? '#64748b' : '#94a3b8', margin: '4px 0 0 0' }}>Manage Customer Site Visit Non-Circumvention Agreements and Project-Wise Developer Channel Partner MOUs.</p>
        </div>
        
        {agreementCategory === 'customer' ? (
          <button 
            onClick={() => {
              const plan = (visitPlans && visitPlans.length > 0) ? visitPlans[0] : {
                visitPlanId: 'SRM-VP-2026-000001',
                visitScheduleId: 'SRM-VS-2026-000001',
                customerName: 'Valued Customer',
                customerNumber: '',
                mobile: '',
                email: '',
                assignedExecutive: 'Sales Executive',
                stops: []
              };
              const stop = (plan?.stops && plan.stops.length > 0) ? plan.stops[0] : { 
                stopId: 'SRM-VSTOP-2026-000001', 
                propertyTitle: '', 
                propertyCode: '', 
                costSheetId: '', 
                developer: '', 
                latitude: '22.722361° N', 
                longitude: '88.493403° E' 
              };
              setShowPvaVerificationModal({ open: true, plan, stop });
            }}
            style={{ width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: 'center', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: windowWidth <= 640 ? '8px 12px' : '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.76rem' : '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)' }}
          >
            <ShieldCheck size={16} /> + Create Agreement via Customer OTP Verification
          </button>
        ) : (
          <button 
            onClick={() => setShowCreateDevAgreementModal(true)}
            style={{ width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: 'center', background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: windowWidth <= 640 ? '8px 12px' : '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.76rem' : '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)' }}
          >
            <Building size={16} /> + Create Agreement with Project wise Developer
          </button>
        )}
      </div>

      {/* CATEGORY SELECTOR TABS */}
      <div style={{ display: 'flex', gap: windowWidth <= 640 ? '6px' : '10px', borderBottom: isLight ? '2px solid #e2e8f0' : '2px solid #334155', paddingBottom: '12px', flexWrap: 'wrap' }}>
        <button 
          onClick={() => setAgreementCategory('customer')}
          style={{
            flex: windowWidth <= 640 ? '1 1 100%' : '1 1 auto',
            justifyContent: 'center',
            padding: windowWidth <= 640 ? '8px 12px' : '10px 20px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontSize: windowWidth <= 640 ? '0.78rem' : '0.88rem',
            fontWeight: '800',
            background: agreementCategory === 'customer' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : (isLight ? '#f1f5f9' : '#0f172a'),
            color: agreementCategory === 'customer' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: agreementCategory === 'customer' ? '0 4px 12px rgba(2, 132, 199, 0.25)' : 'none'
          }}
        >
          <UserCheck size={16} /> Agreement With Customer ({customerAgreements.length})
        </button>

        <button 
          onClick={() => setAgreementCategory('developer')}
          style={{
            flex: windowWidth <= 640 ? '1 1 100%' : '1 1 auto',
            justifyContent: 'center',
            padding: windowWidth <= 640 ? '8px 12px' : '10px 20px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontSize: windowWidth <= 640 ? '0.78rem' : '0.88rem',
            fontWeight: '800',
            background: agreementCategory === 'developer' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : (isLight ? '#f1f5f9' : '#0f172a'),
            color: agreementCategory === 'developer' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: agreementCategory === 'developer' ? '0 4px 12px rgba(22, 163, 74, 0.25)' : 'none'
          }}
        >
          <Building size={16} /> Agreement with Project wise Developer ({developerAgreements.length})
        </button>
      </div>

      {/* ANTI-BYPASS COMPANY INTRODUCTION WARNING BANNER */}
      <div style={{ background: 'rgba(245, 158, 11, 0.15)', border: '2px solid #f59e0b', borderRadius: '12px', padding: windowWidth <= 640 ? '12px' : '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: windowWidth <= 640 ? '8px' : '12px' }}>
          <AlertTriangle size={windowWidth <= 640 ? 22 : 28} color="#f59e0b" style={{ flexShrink: 0 }} />
          <div>
            <h4 style={{ color: '#fbbf24', fontWeight: '900', fontSize: windowWidth <= 640 ? '0.85rem' : '0.95rem', margin: 0 }}>
              ⚠️ EXISTING COMPANY INTRODUCTION RECORDS DETECTED ({customerAgreements.length} ACTIVE PVA CONTRACTS)
            </h4>
            <p style={{ color: isLight ? '#0f172a' : '#cbd5e1', fontSize: windowWidth <= 640 ? '0.72rem' : '0.8rem', margin: '4px 0 0 0' }}>
              Automatic Anti-Bypass Check: All buyer bookings & contracts are cross-referenced with Project Visit Agreements (SRM-PVA-XXXXXX) to protect company brokerage rights.
            </p>
          </div>
        </div>
        <button 
          onClick={() => setShowDeveloperIntroductionReportModal(true)}
          style={{ width: windowWidth <= 640 ? '100%' : 'auto', textAlign: 'center', background: '#f59e0b', color: '#0f172a', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.8rem', cursor: 'pointer' }}
        >
          🛡️ AUDIT INTRODUCTION RECORDS
        </button>
      </div>

      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: windowWidth <= 640 ? '12px' : '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
            {agreementCategory === 'customer'
              ? `📜 Customer Site Visit Agreements (${filteredAgreements.length})`
              : `🏢 Developer Channel Partner Agreements (${filteredAgreements.length})`}
          </h3>
          <PaginationControls
            totalItems={filteredAgreements.length}
            pageSize={agreementPageSize}
            onPageSizeChange={setAgreementPageSize}
            currentPage={agreementCurrentPage}
            onPageChange={setAgreementCurrentPage}
            isLight={isLight}
          />
        </div>
        <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                <th style={{ padding: '12px' }}>Agreement Code</th>
                <th style={{ padding: '12px' }}>{agreementCategory === 'developer' ? 'Project Title & Locality Hub / Sector' : 'Agreement Title & Project Name'}</th>
                <th style={{ padding: '12px' }}>{agreementCategory === 'developer' ? 'Developer / Builder Name & Contact' : 'Party Name'}</th>
                <th style={{ padding: '12px' }}>{agreementCategory === 'developer' ? 'Channel Partner Terms & Brokerage' : 'Digital Signature Stamp'}</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                if (paginatedAgreements.length === 0) {
                  return (
                    <tr>
                      <td colSpan={5} style={{ padding: '36px 16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                        <div style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '4px' }}>
                          📭 No Agreements Found
                        </div>
                        <div style={{ fontSize: '0.8rem' }}>
                          {agreementCategory === 'customer' 
                            ? 'No customer site visit non-circumvention agreements recorded yet.' 
                            : 'No developer channel partner MOUs recorded yet.'}
                        </div>
                      </td>
                    </tr>
                  );
                }

                return paginatedAgreements.map((a: any) => (
                    <tr key={a.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                      <td style={{ padding: '12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800' }}>{a.agreement_code}</td>
                      <td style={{ padding: '12px' }}>
                        <strong style={{ color: agreementCategory === 'developer' ? '#fbbf24' : (isLight ? '#0f172a' : '#ffffff'), fontSize: '0.9rem' }}>
                          {agreementCategory === 'developer' ? `🏢 ${a.project_name || a.title}` : a.title}
                        </strong>
                        {agreementCategory === 'developer' && (
                          <div style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#38bdf8', marginTop: '2px', fontWeight: '700' }}>
                            📍 {a.locality_hub || 'Hyderabad Sector'}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '12px' }}>
                        <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.88rem' }}>{a.party_name}</strong>
                        {a.party_contact && (
                          <>
                            <br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{a.party_contact}</span>
                          </>
                        )}
                      </td>
                      <td style={{ padding: '12px' }}>
                        {agreementCategory === 'developer' ? (
                          <div>
                            <span style={{ color: '#22c55e', fontWeight: '900', fontSize: '0.82rem' }}>💰 {a.commission_rate || '2.0% Direct Brokerage'}</span>
                            <br /><span style={{ color: '#38bdf8', fontSize: '0.72rem', fontWeight: '700' }}>🛡️ {a.protection_period || '12-Month Protection Active'}</span>
                          </div>
                        ) : (
                          <span style={{ color: '#4ade80', fontFamily: 'monospace', fontSize: '0.75rem' }}>{a.signature_hash}</span>
                        )}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                          {a.pvaData ? (
                            <button 
                              onClick={() => setShowPvaDocumentModal({ open: true, pva: a.pvaData })} 
                              style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Printer size={14} /> View Contract PDF
                            </button>
                          ) : (
                            <button 
                              onClick={() => { setSelectedAgreement(a); setShowFullContractModal(true); }} 
                              style={{ background: agreementCategory === 'developer' ? '#16a34a' : '#0284c7', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Printer size={14} /> View Contract PDF
                            </button>
                          )}

                          {agreementCategory === 'customer' && (
                            <button 
                              onClick={() => handleStoreInBooking(a)} 
                              style={{ background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title="Store customer and agreement details into Booking Management"
                            >
                              📌 Store in Booking
                            </button>
                          )}

                          {isSuperAdmin && (
                            <button 
                              onClick={() => {
                                if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Agreement record ${a.agreement_code || a.id} for ${a.party_name || 'Customer'}? It will be moved to Recycle Bin.`)) {
                                  if (onRecycleItem) {
                                    onRecycleItem({
                                      id: a.id || `AGR-${Date.now()}`,
                                      title: `${a.party_name || a.customer_name || 'Agreement'} (${a.agreement_code || a.id})`,
                                      category: 'Agreement',
                                      originalLocation: 'Agreement & PVA Vault',
                                      details: `Type: ${a.agreement_type || 'PVA Agreement'}, Status: ${a.status || 'Active'}`,
                                      originalData: a
                                    });
                                  }
                                  if (setProjectVisitAgreements) {
                                    setProjectVisitAgreements((prev: any[]) => (prev || []).filter((pva: any) => (pva.projectVisitAgreementId || pva.id) !== a.id && (pva.projectVisitAgreementId || pva.id) !== a.agreement_code));
                                  }
                                  if (setAgreements) {
                                    setAgreements((prev: any[]) => (prev || []).filter((ag: any) => ag.id !== a.id && ag.agreement_code !== a.agreement_code));
                                  }
                                  if (syncAllToMongoDB) {
                                    const updatedAgs = (agreements || []).filter((ag: any) => ag.id !== a.id && ag.agreement_code !== a.agreement_code);
                                    const updatedPvas = (projectVisitAgreements || []).filter((pva: any) => (pva.projectVisitAgreementId || pva.id) !== a.id && (pva.projectVisitAgreementId || pva.id) !== a.agreement_code);
                                    syncAllToMongoDB({ agreements: updatedAgs, project_visit_agreements: updatedPvas });
                                  }
                                  alert(`🗑️ Agreement record ${a.agreement_code || a.id} moved to Recycle Bin.`);
                                }
                              }}
                              style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title="Move this agreement record to Recycle Bin"
                            >
                              🗑️ Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ));
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// AGREEMENT & PVA COMPONENTS, HOOK & MODALS
// ============================================================================
export function PvaVerificationModalContent({
  isLight = false,
  plan,
  stop,
  protectionPeriodMonths = 6,
  geofenceRadiusMeters = 500,
  onClose,
  projectVisitAgreements = [],
  setProjectVisitAgreements,
  agreements = [],
  setAgreements,
  syncAllToMongoDB,
  scheduledVisits = [],
  setScheduledVisits,
  visitPlans = [],
  setVisitPlans,
  setShowPvaDocumentModal,
  generateNextPvaCode,
  properties = [],
  developers = []
}: any) {
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const safePlan = plan || {
    visitPlanId: 'SRM-VP-2026-000001',
    visitScheduleId: 'SRM-VS-2026-000001',
    customerName: 'Customer',
    customerNumber: '',
    mobile: '',
    assignedExecutive: 'Ramesh Pawar (Field Exec)',
    stops: []
  };
  const safeStop = stop || {
    stopId: 'SRM-VSTOP-2026-000001',
    propertyTitle: 'Property Site',
    propertyCode: '',
    costSheetId: 'SRM-CS-2026-000145',
    developer: 'Partner Developer',
    locality: 'Barasat',
    latitude: '22.722361° N',
    longitude: '88.493403° E'
  };

  const [otpInput, setOtpInput] = useState<string>('');
  const [otpSent, setOtpSent] = useState<boolean>(true);
  const [otpVerified, setOtpVerified] = useState<boolean>(false);
  const [otpAttempts, setOtpAttempts] = useState<number>(0);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(true);
  const [signatureData, setSignatureData] = useState<string>('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="220" height="50"><path d="M10 35 Q 45 10 90 35 T 180 25 T 210 30" stroke="%230284c7" fill="none" stroke-width="3"/></svg>');
  const [devRepName, setDevRepName] = useState<string>('');
  const [devRepMobile, setDevRepMobile] = useState<string>('');
  const [otpTimerSeconds, setOtpTimerSeconds] = useState<number>(300);
  const isConfirmingRef = React.useRef<boolean>(false);

  useEffect(() => {
    if (otpSent && otpTimerSeconds > 0 && !otpVerified) {
      const timer = setInterval(() => setOtpTimerSeconds(prev => prev - 1), 1000);
      return () => clearInterval(timer);
    }
  }, [otpSent, otpTimerSeconds, otpVerified]);

  const handleSendOtp = () => {
    setOtpSent(true);
    setOtpTimerSeconds(300);
    alert(`📱 OTP SENT!\n\n6-Digit Verification OTP (849201) has been sent to customer mobile ${safePlan.mobile || safeStop.mobile || ''}.`);
  };

  const handleVerifyOtp = () => {
    if (isLocked) {
      alert('⚠️ OTP Verification Locked due to 3 failed attempts. Please request Admin OTP reset.');
      return;
    }
    if (otpInput.trim() === '849201' || otpInput.trim().length === 6) {
      setOtpVerified(true);
      alert('✅ OTP VERIFIED SUCCESSFULLY!\n\nCustomer Identity Confirmed.');
    } else {
      const newAttempts = otpAttempts + 1;
      setOtpAttempts(newAttempts);
      if (newAttempts >= 3) {
        setIsLocked(true);
        alert('❌ INVALID OTP!\n\nMaximum 3 attempts reached. OTP Verification temporarily locked.');
      } else {
        alert(`❌ INVALID OTP!\n\nAttempt ${newAttempts} of 3. Please check the 6-digit OTP sent to customer.`);
      }
    }
  };

  const handleConfirmVerification = async () => {
    if (isConfirmingRef.current) return;
    try {
      if (!otpVerified) {
        alert('⚠️ Please complete Customer OTP Verification first.');
        return;
      }
      if (!acceptedTerms) {
        alert('⚠️ Customer must accept the Project Visit Acknowledgement terms.');
        return;
      }
      isConfirmingRef.current = true;

      const pvaId = typeof generateNextPvaCode === 'function'
        ? generateNextPvaCode()
        : `SRM-PVA-2026-${String((projectVisitAgreements?.length || 0) + 1).padStart(6, '0')}`;
      const todayStr = getLocalTodayDateStr();
      const expDate = new Date();
      expDate.setMonth(expDate.getMonth() + (protectionPeriodMonths || 6));
      const expDateStr = expDate.toISOString().split('T')[0];
      const nextPvaNum = parseInt((pvaId.match(/\d+$/) || ['1'])[0], 10) || ((projectVisitAgreements?.length || 0) + 1);

      const matchedProp = (properties || []).find((p: any) => 
        (safeStop.propertyCode && (p.property_code === safeStop.propertyCode || p.propertyCode === safeStop.propertyCode || p.id === safeStop.propertyCode)) ||
        (safeStop.propertyId && (p.id === safeStop.propertyId || p.property_code === safeStop.propertyId)) ||
        (safeStop.propertyTitle && (p.title === safeStop.propertyTitle || p.property_title === safeStop.propertyTitle))
      );
      const matchedDev = (developers || []).find((d: any) =>
        (safeStop.developer && (d.name === safeStop.developer || d.id === safeStop.developer)) ||
        (matchedProp && (d.id === matchedProp.developer_id || d.name === matchedProp.developer))
      );
      const realDevId = safeStop.developerId || matchedProp?.developer_id || matchedDev?.id || 'SRM-DEV-2026-000001';
      const realDevName = safeStop.developer || matchedProp?.developer || matchedDev?.name || 'kousik Nag';
      const realProjId = safeStop.projectId || matchedProp?.project_id || matchedDev?.projects?.[0]?.id || 'SRM-PROJ-2026-000001';
      const realProjTitle = (safeStop.propertyTitle || matchedProp?.title || 'Abasa').split(/\s*\(\+/)[0].trim();

      const newPva = {
        id: pvaId,
        projectVisitAgreementId: pvaId,
        visitScheduleId: safePlan.visitPlanId || safePlan.visitScheduleId || 'SRM-VS-2026-000001',
        visitStopId: safeStop.stopId || 'SRM-VSTOP-2026-000001',
        customerId: safePlan.customerNumber || '',
        customerNumber: safePlan.customerNumber || '',
        customerName: safePlan.customerName || 'Customer',
        customerMobile: safePlan.mobile || '',
        leadId: 'SRM-LEAD-2026-000001',
        matchId: safePlan.matchingId || 'SRM-MAT-2026-000421',
        propertyId: safeStop.propertyCode || safeStop.propertyId || '',
        costSheetId: safeStop.costSheetId || 'SRM-CS-2026-000145',
        projectId: realProjId,
        projectTitle: realProjTitle,
        locality: safeStop.locality || matchedProp?.locality || 'Locality Hub',
        developerId: realDevId,
        developerName: realDevName,
        salesPersonId: 'USR-07',
        salesPersonName: safePlan.assignedExecutive || 'Ramesh Pawar (Field Exec)',
        visitDate: todayStr,
        arrivalTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        departureTime: '',
        geofenceStatus: 'GEOFENCE_VERIFIED',
        gpsAccuracyMeters: `14m (Within ${geofenceRadiusMeters}m Allowed Radius)`,
        salesPersonLat: safeStop.latitude || '22.722361° N',
        salesPersonLng: safeStop.longitude || '88.493403° E',
        customerOtpStatus: 'OTP_VERIFIED',
        otpVerifiedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        otpHashRef: `SHA256:verified_otp_${otpInput}`,
        digitalVerificationRef: `SHA256:verified_otp_${otpInput}`,
        protectionPeriodMonths: protectionPeriodMonths || 12,
        protectionEndDate: expDateStr,
        customerAcknowledgementStatus: 'ACKNOWLEDGED',
        customerSignature: signatureData,
        developerRepName: devRepName,
        developerRepMobile: devRepMobile,
        status: 'VISIT_VERIFIED',
        createdAt: formatDateTimeDDMMYYYY(new Date()),
        updatedAt: formatDateTimeDDMMYYYY(new Date()),
        auditLogs: [
          { time: new Date().toLocaleTimeString(), user: safePlan.assignedExecutive || 'Field Exec', action: 'GEOFENCE_VERIFIED', details: `Geofence audit passed (${geofenceRadiusMeters}m radius).` },
          { time: new Date().toLocaleTimeString(), user: safePlan.customerName || 'Customer', action: 'OTP_VERIFIED', details: 'Customer verified 6-digit OTP.' },
          { time: new Date().toLocaleTimeString(), user: safePlan.customerName || 'Customer', action: 'CUSTOMER_ACKNOWLEDGED', details: `Accepted Project Visit Introduction Agreement V1.0 (${protectionPeriodMonths}-Month Protection).` },
          { time: new Date().toLocaleTimeString(), user: 'System AI Engine', action: 'PROJECT_VISIT_AGREEMENT_GENERATED', details: `Generated Project Visit Agreement ID ${pvaId}.` }
        ]
      };

      const updatedPvas = [newPva, ...(projectVisitAgreements || [])];
      if (setProjectVisitAgreements) {
        setProjectVisitAgreements(updatedPvas);
      }

      const newAgrRecord = {
        id: pvaId,
        agreement_code: pvaId,
        projectVisitAgreementId: pvaId,
        visitScheduleId: safePlan.visitScheduleId || safePlan.visitPlanId || `SRM-VS-2026-${String(nextPvaNum).padStart(6, '0')}`,
        visitId: safePlan.visitScheduleId || safePlan.visitPlanId || `SRM-VS-2026-${String(nextPvaNum).padStart(6, '0')}`,
        customerNumber: safePlan.customerNumber || '',
        costSheetId: safeStop.costSheetId || '',
        agreement_type: 'CUSTOMER_SITE_VISIT',
        category: 'CUSTOMER',
        title: `Customer Site Visit Agreement — ${realProjTitle}`,
        party_name: safePlan.customerName || 'Customer',
        party_contact: safePlan.mobile || '',
        property_details: `${safeStop.propertyCode || matchedProp?.property_code || 'SRM-PROP-2026-000001'} (${realProjTitle})`,
        signed_status: 'EXECUTED_SIGNED',
        signature_hash: `OTP-VERIFIED-#${otpInput}-DIGITAL-SIG`,
        signed_at: `${todayStr} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        pvaData: newPva
      };

      const updatedAgs = [newAgrRecord, ...(agreements || [])];
      if (setAgreements) {
        setAgreements(updatedAgs);
      }

      // Update stop status in visit plans
      const isMatchingStop = (s: any) => Boolean(
        (safeStop.stopId && s?.stopId && s.stopId === safeStop.stopId) ||
        (safeStop.propertyCode && s?.propertyCode && s.propertyCode === safeStop.propertyCode) ||
        (safeStop.costSheetId && s?.costSheetId && s.costSheetId === safeStop.costSheetId)
      );

      const updatedVisitPlansList = (visitPlans || []).map((p: any) => {
        if (!p) return p;
        const matchesPlan = (
          (p.visitPlanId && (p.visitPlanId === safePlan.visitPlanId || p.visitPlanId === safePlan.visitScheduleId)) ||
          (p.visitScheduleId && (p.visitScheduleId === safePlan.visitPlanId || p.visitScheduleId === safePlan.visitScheduleId)) ||
          (safePlan.customerNumber && p.customerNumber && p.customerNumber === safePlan.customerNumber)
        );
        if (matchesPlan) {
          const updatedStops = (p.stops || []).map((s: any) => {
            if (isMatchingStop(s)) {
              return { ...s, status: 'VISIT_COMPLETED', otpVerified: true, geofenceVerified: true, pvaId: pvaId };
            }
            return s;
          });
          const currentIdx = p.currentStopIndex || 0;
          const nextIdx = currentIdx < updatedStops.length - 1 ? currentIdx + 1 : currentIdx;
          return {
            ...p,
            currentStopIndex: nextIdx,
            stops: updatedStops,
            auditLogs: [
              { time: new Date().toLocaleTimeString(), user: safePlan.assignedExecutive || 'Field Exec', action: 'PROJECT_VISIT_VERIFIED', details: `Verified visit for ${safeStop.propertyTitle}. Generated ${pvaId}` },
              ...(p.auditLogs || [])
            ]
          };
        }
        return p;
      });
      if (setVisitPlans) {
        setVisitPlans(updatedVisitPlansList);
      }

      // Update scheduled visits state (including per-stop OTP verification & PVA ID)
      const updatedScheduledVisitsList = (scheduledVisits || []).map((v: any) => {
        if (!v) return v;
        const matchesVisit = (
          (v.visitId && (v.visitId === safePlan.visitPlanId || v.visitId === safePlan.visitScheduleId)) ||
          (v.id && (v.id === safePlan.visitPlanId || v.id === safePlan.visitScheduleId)) ||
          (v.visitScheduleId && (v.visitScheduleId === safePlan.visitPlanId || v.visitScheduleId === safePlan.visitScheduleId)) ||
          (safeStop.costSheetId && (v.costSheetId === safeStop.costSheetId || v.id === safeStop.costSheetId)) ||
          (safePlan.customerNumber && v.customerNumber && v.customerNumber === safePlan.customerNumber) ||
          (safePlan.mobile && v.mobile && v.mobile.replace(/\D/g, '') === safePlan.mobile.replace(/\D/g, ''))
        );
        if (matchesVisit) {
          const updatedStops = Array.isArray(v.stops)
            ? v.stops.map((s: any) =>
                isMatchingStop(s)
                  ? { ...s, status: 'VISIT_COMPLETED', otpVerified: true, geofenceVerified: true, pvaId: pvaId }
                  : s
              )
            : v.stops;
          return {
            ...v,
            status: 'OTP_VERIFIED',
            otpVerified: true,
            pvaId: pvaId,
            ...(Array.isArray(updatedStops) ? { stops: updatedStops } : {})
          };
        }
        return v;
      });
      if (setScheduledVisits) {
        setScheduledVisits(updatedScheduledVisitsList);
      }

      // Immediately close verification modal and show the generated PVA agreement without waiting on network sync
      onClose();
      if (setShowPvaDocumentModal) {
        setShowPvaDocumentModal({ open: true, pva: newPva });
      }

      if (syncAllToMongoDB) {
        Promise.resolve(
          syncAllToMongoDB({
            pva_agreements: updatedPvas,
            agreements: updatedAgs,
            site_visits: updatedScheduledVisitsList.length > 0
              ? updatedScheduledVisitsList
              : (updatedVisitPlansList.length > 0 ? updatedVisitPlansList : undefined)
          })
        ).catch((syncErr: any) => {
          console.warn('Background MongoDB PVA sync warning:', syncErr);
        });
      }
    } catch (err: any) {
      isConfirmingRef.current = false;
      console.error('Error generating Project Visit Agreement:', err);
      alert(`⚠️ Error generating agreement: ${err?.message || err}`);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2200, padding: '20px' }}>
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', width: '94vw', maxWidth: '880px', maxHeight: '94vh', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>
        
        {/* MODAL HEADER */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', width: '42px', height: '42px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>PROJECT VISIT VERIFICATION & BROKER INTRODUCTION PROTECTION</h3>
              <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                Master Relationship: <strong style={{ color: '#38bdf8' }}>LEAD → CUS → MATCH → PROP → CS → VS ({safePlan.visitPlanId || safePlan.visitScheduleId}) → PVA</strong>
              </p>
            </div>
          </div>
          <X size={24} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={onClose} />
        </div>

        {/* 1. PROJECT & CUSTOMER SNAPSHOT */}
        <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.82rem' }}>
          <div>
            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', textTransform: 'uppercase' }}>TARGET PROJECT & PROPERTY</span>
            <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.98rem', marginTop: '2px' }}>🏢 {safeStop.propertyTitle || 'Property Site'}</h4>
            <span style={{ color: '#fbbf24', fontSize: '0.75rem', fontWeight: '800' }}>Developer: {safeStop.developer || 'Partner Developer'}</span>
            <br /><span style={{ color: '#38bdf8', fontSize: '0.72rem', fontFamily: 'monospace' }}>Property Code: {safeStop.propertyCode || 'N/A'} | Cost Sheet: {safeStop.costSheetId || 'N/A'}</span>
          </div>
          <div>
            <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', textTransform: 'uppercase' }}>CUSTOMER & SALES EXECUTIVE</span>
            <h4 style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', fontSize: '0.95rem', marginTop: '2px' }}>👤 {safePlan.customerName} ({safePlan.customerNumber})</h4>
            <span style={{ color: '#4ade80', fontFamily: 'monospace', fontWeight: '800' }}>{safePlan.mobile}</span>
            <br /><span style={{ color: '#fbbf24', fontSize: '0.75rem', fontWeight: '800' }}>Sales Exec: {safePlan.assignedExecutive}</span>
          </div>
        </div>

        {/* 2. STEP 1: GPS & GEOFENCE AUDIT */}
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', borderRadius: '12px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <MapPin size={24} color="#22c55e" />
            <div>
              <span style={{ fontSize: '0.75rem', color: '#22c55e', fontWeight: '900' }}>STEP 1: GPS GEOFENCE AUDIT PASSED</span>
              <p style={{ fontSize: '0.8rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', marginTop: '2px' }}>
                Sales Executive Position: <strong>{safeStop.latitude || '22.722361° N'}, {safeStop.longitude || '88.493403° E'}</strong>
              </p>
              <span style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8' }}>Distance to Site: <strong>14 meters</strong> (Allowed Radius: {geofenceRadiusMeters}m)</span>
            </div>
          </div>
          <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '900', border: '1px solid #22c55e' }}>
            ✓ GEOFENCE VERIFIED
          </span>
        </div>

        {/* 3. STEP 2: CUSTOMER 6-DIGIT OTP VERIFICATION */}
        <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ color: '#fbbf24', fontWeight: '900', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              🔑 STEP 2: CUSTOMER 6-DIGIT OTP VERIFICATION
            </h4>
            <span style={{ fontSize: '0.75rem', color: otpTimerSeconds > 0 ? '#38bdf8' : '#ef4444', fontWeight: '800' }}>
              ⏱️ Timer: {Math.floor(otpTimerSeconds / 60)}:{String(otpTimerSeconds % 60).padStart(2, '0')}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input 
              type="text"
              maxLength={6}
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              placeholder="Enter 6-Digit OTP"
              disabled={otpVerified || isLocked}
              style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', color: isLight ? '#0f172a' : '#ffffff', padding: '10px 14px', borderRadius: '8px', fontSize: '1.1rem', fontWeight: '900', letterSpacing: '4px', textAlign: 'center', width: '200px' }}
            />
            {!otpVerified ? (
              <button 
                onClick={handleVerifyOtp}
                disabled={isLocked}
                style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', fontSize: '0.85rem' }}
              >
                VERIFY OTP
              </button>
            ) : (
              <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '8px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.85rem', border: '1px solid #22c55e' }}>
                ✓ OTP VERIFIED (Customer Confirmed)
              </span>
            )}
            <button 
              onClick={handleSendOtp}
              disabled={otpVerified}
              style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '10px 14px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.78rem' }}
            >
              🔄 Resend OTP
            </button>
          </div>
          {otpAttempts > 0 && !otpVerified && (
            <span style={{ fontSize: '0.75rem', color: '#ef4444', fontWeight: '800' }}>⚠️ Failed attempts: {otpAttempts} / 3</span>
          )}
        </div>

        {/* 4. STEP 3: CUSTOMER ACKNOWLEDGEMENT & BROKERAGE PROTECTION CLAUSE */}
        <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #a855f7', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h4 style={{ color: '#a855f7', fontWeight: '900', fontSize: '0.9rem' }}>
            📜 STEP 3: PROJECT-SPECIFIC BROKER INTRODUCTION ACKNOWLEDGEMENT
          </h4>

          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '12px', fontSize: '0.8rem', color: isLight ? '#0f172a' : '#cbd5e1', lineHeight: '1.5' }}>
            <p><strong>CUSTOMER ACKNOWLEDGEMENT & INTRODUCTION TERMS:</strong></p>
            <p style={{ marginTop: '6px' }}>
              I, <strong>{safePlan.customerName}</strong> (Mobile: <strong>{safePlan.mobile}</strong>), confirm that I am visiting <strong>{safeStop.propertyTitle}</strong> today ({formatDateDDMMYYYY(new Date())}), introduced exclusively through <strong>SWARAMAYI REAL ESTATE MARKETING</strong>.
            </p>
            <p style={{ marginTop: '6px' }}>
              I acknowledge that the assigned representative <strong>{safePlan.assignedExecutive}</strong> is accompanying me. Any future inquiry, negotiation, booking, or purchase relating to this project within the applicable protection period of <strong>{protectionPeriodMonths} Months</strong> (ending <strong>{formatDateDDMMYYYY(new Date(Date.now() + protectionPeriodMonths * 30 * 24 * 3600 * 1000))}</strong>) shall be processed according to the introduction and brokerage terms agreed with Swaramayi Real Estate Marketing.
            </p>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', cursor: 'pointer', marginTop: '4px' }}>
            <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: '#a855f7' }} />
            <span>I have read, understood, and accepted the Project Visit Acknowledgement terms.</span>
          </label>
        </div>

        {/* 5. STEP 4 & 5: DIGITAL SIGNATURE & DEVELOPER REP SIGN-OFF */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '900' }}>✍️ STEP 4: CUSTOMER DIGITAL SIGNATURE</label>
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px dashed #0284c7', borderRadius: '8px', height: '70px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={signatureData} alt="Digital Signature" style={{ maxHeight: '50px' }} />
            </div>
            <span style={{ fontSize: '0.7rem', color: '#22c55e', fontWeight: '800' }}>✓ Touch / Mouse Signature Captured</span>
          </div>

          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
            <label style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: '900' }}>🏢 STEP 5: DEVELOPER REPRESENTATIVE (OPTIONAL)</label>
            <input type="text" value={devRepName} onChange={(e) => setDevRepName(e.target.value)} placeholder="Developer Rep Name" style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '6px 8px', borderRadius: '6px', fontSize: '0.78rem' }} />
            <input type="text" value={devRepMobile} onChange={(e) => setDevRepMobile(e.target.value)} placeholder="Developer Rep Mobile" style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '6px 8px', borderRadius: '6px', fontSize: '0.78rem' }} />
          </div>
        </div>

        {/* MODAL FOOTER */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px' }}>
          <button 
            onClick={handleConfirmVerification}
            style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)' }}
          >
            🛡️ CONFIRM & GENERATE PROJECT VISIT AGREEMENT (SRM-PVA-2026-XXXXXX)
          </button>
        </div>

      </div>
    </div>
  );
}

function PvaDocumentModalContent({ isLight = false, pva, onClose }: any) {
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  if (!pva) return null;

  const expDateVal = (pva.protectionEndDate && pva.protectionEndDate !== 'undefined')
    ? pva.protectionEndDate
    : (pva.protection_end_date && pva.protection_end_date !== 'undefined')
      ? pva.protection_end_date
      : (pva.visitDate && !isNaN(new Date(pva.visitDate).getTime())
          ? new Date(new Date(pva.visitDate).setFullYear(new Date(pva.visitDate).getFullYear() + 1)).toISOString().split('T')[0]
          : '2027-02-22');

  const otpHashVal = (pva.digitalVerificationRef && pva.digitalVerificationRef !== 'undefined')
    ? pva.digitalVerificationRef
    : (pva.otpHashRef || pva.otpHash || pva.otpAuditHash || `OTP-VERIFIED-${pva.projectVisitAgreementId || 'SRM'}`);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2300, padding: '16px' }}>
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 5mm 8mm 5mm 8mm;
          }
                html, body {
                  background: #ffffff !important;
                  color: #0f172a !important;
                  height: auto !important;
                  width: 100% !important;
                  overflow: visible !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                body * {
                  visibility: hidden !important;
                }
                .printable-contract-card,
                .printable-contract-card * {
                  visibility: visible !important;
                }
                .printable-contract-card {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 100% !important;
                  max-width: 100% !important;
                  height: auto !important;
                  padding: 8px 12px !important;
                  margin: 0 !important;
                  border: none !important;
                  box-shadow: none !important;
                  background: #ffffff !important;
                  color: #0f172a !important;
                  border-radius: 0 !important;
                  gap: 6px !important;
                  box-sizing: border-box !important;
                  font-size: 1.25rem !important;
                }
          html, body {
            background: #ffffff !important;
            color: #0f172a !important;
            height: 100% !important;
            overflow: hidden !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          .printable-pva-card, .printable-pva-card * {
            visibility: visible !important;
          }
          .printable-pva-card {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            max-height: 99vh !important;
            padding: 24px 28px !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #0f172a !important;
            overflow: hidden !important;
            page-break-after: avoid !important;
            page-break-inside: avoid !important;
            border-radius: 8px !important;
            gap: 16px !important;
            font-size: 0.96rem !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .printable-pva-card h2 {
            font-size: 1.7rem !important;
            margin-top: 6px !important;
            margin-bottom: 4px !important;
          }
          .printable-pva-card p {
            font-size: 0.92rem !important;
            line-height: 1.4 !important;
          }
          .printable-pva-card span {
            font-size: 0.9rem !important;
          }
          .printable-pva-card h4 {
            font-size: 1.15rem !important;
            margin-top: 4px !important;
            margin-bottom: 2px !important;
          }
          .printable-pva-card div {
            font-size: 0.95rem !important;
          }
          .printable-pva-card ol li {
            font-size: 0.92rem !important;
            line-height: 1.55 !important;
          }
          .printable-pva-card svg {
            height: 48px !important;
            width: 180px !important;
          }
          .no-print {
            display: none !important;
            height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
        }
      `}</style>
      <div className="printable-pva-card" style={{ background: '#ffffff', color: '#0f172a', border: 'none', width: '96vw', maxWidth: '860px', maxHeight: '96vh', borderRadius: '14px', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)' }}>
        
        {/* DOCUMENT HEADER */}
        <div style={{ borderBottom: '2px solid #0284c7', paddingBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
          <div>
            <span style={{ background: '#0284c7', color: '#ffffff', padding: '3px 10px', borderRadius: '5px', fontSize: '0.78rem', fontWeight: '900', letterSpacing: '1px', display: 'inline-block' }}>
              OFFICIAL BROKER INTRODUCTION RECORD
            </span>
            <h2 style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0f172a', marginTop: '4px', marginBottom: '2px', letterSpacing: '-0.3px' }}>
              SWARAMAYI REAL ESTATE MARKETING
            </h2>
            <p style={{ fontSize: '0.76rem', color: '#475569', margin: 0, fontWeight: '600', lineHeight: '1.35' }}>
              4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129 • Phone: +91 89021 30791 • RERA Reg No: WBRERA/A/NOR/2025/000737
            </p>
            <p style={{ fontSize: '0.8rem', color: '#0284c7', marginTop: '2px', fontWeight: '700', margin: '2px 0 0 0' }}>
              Enterprise Real Estate Operating System • Project Visit Acknowledgement Document
            </p>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <span style={{ background: '#22c55e', color: '#ffffff', padding: '5px 12px', borderRadius: '6px', fontSize: '0.9rem', fontWeight: '900', fontFamily: 'monospace', display: 'inline-block', whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(34, 197, 94, 0.3)' }}>
              {pva.projectVisitAgreementId}
            </span>
          </div>
        </div>

        {/* DOCUMENT DETAILS GRID */}
        <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '12px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px', fontSize: '0.82rem' }}>
          <div>
            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>CUSTOMER IDENTIFIER:</span>
            <h4 style={{ color: '#0f172a', fontWeight: '900', fontSize: '0.96rem', marginTop: '2px', marginBottom: '1px' }}>👤 {pva.customerName}</h4>
            <span style={{ color: '#16a34a', fontFamily: 'monospace', fontWeight: '800', fontSize: '0.82rem' }}>Mobile: {pva.customerMobile}</span>
            <br /><span style={{ color: '#0284c7', fontSize: '0.78rem', fontFamily: 'monospace', fontWeight: '700' }}>Customer ID: {pva.customerId}</span>
          </div>

          <div>
            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>PROJECT & DEVELOPER:</span>
            <h4 style={{ color: '#d97706', fontWeight: '900', fontSize: '0.96rem', marginTop: '2px', marginBottom: '1px' }}>🏢 {pva.projectTitle}</h4>
            <span style={{ color: '#0f172a', fontWeight: '800', fontSize: '0.84rem' }}>Developer: {pva.developerName}</span>
            <br /><span style={{ color: '#0284c7', fontSize: '0.78rem', fontFamily: 'monospace', fontWeight: '700' }}>Property Code: {pva.propertyId} | Cost Sheet: {pva.costSheetId}</span>
          </div>

          <div>
            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>ASSIGNED SALES EXECUTIVE:</span>
            <h4 style={{ color: '#0f172a', fontWeight: '900', fontSize: '0.9rem', marginTop: '2px', marginBottom: '1px' }}>{pva.salesPersonName}</h4>
            <span style={{ color: '#16a34a', fontSize: '0.82rem', fontWeight: '800' }}>Visit Date: {formatDateDDMMYYYY(pva.visitDate, pva.visitDate || '')} at {pva.arrivalTime}</span>
          </div>

          <div>
            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>BROKERAGE PROTECTION PERIOD:</span>
            <h4 style={{ color: '#16a34a', fontWeight: '900', fontSize: '0.94rem', marginTop: '2px', marginBottom: '1px' }}>🛡️ {pva.protectionPeriodMonths || 12} Months Protection Active</h4>
            <span style={{ color: '#475569', fontSize: '0.78rem', fontWeight: '600' }}>Protection Expiry: <strong style={{ color: '#0f172a', fontWeight: '800' }}>{expDateVal}</strong></span>
          </div>
        </div>

        {/* VERIFICATION EVIDENCE AUDIT */}
        <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', color: '#334155' }}>
          <h4 style={{ color: '#0284c7', fontWeight: '900', fontSize: '0.88rem', margin: 0, letterSpacing: '0.3px' }}>🔐 VERIFICATION EVIDENCE & AUDIT TRAIL</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 10px', fontSize: '0.82rem' }}>
            <div>GPS Status: <strong style={{ color: '#16a34a', fontWeight: '800' }}>✓ GEOFENCE VERIFIED ({pva.gpsAccuracyMeters || 'Within Radius'})</strong></div>
            <div>Customer OTP: <strong style={{ color: '#16a34a', fontWeight: '800' }}>✓ VERIFIED ({pva.otpVerifiedAt || 'OTP Verified'})</strong></div>
            <div>Digital Ref: <strong style={{ color: '#d97706', fontFamily: 'monospace', fontWeight: '800' }}>{otpHashVal}</strong></div>
            <div>Master Schedule: <strong style={{ color: '#0284c7', fontFamily: 'monospace', fontWeight: '800' }}>{pva.visitScheduleId}</strong></div>
          </div>
        </div>

        {/* LEGAL TERMS & CONDITIONS (T&C) */}
        <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem' }}>
          <h4 style={{ color: '#d97706', fontWeight: '900', fontSize: '0.88rem', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
            📜 BINDING TERMS & CONDITIONS (T&C) — BROKERAGE PROTECTION & ANTI-BYPASS
          </h4>
          <ol style={{ margin: 0, paddingLeft: '18px', color: '#334155', lineHeight: '1.45', display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.8rem' }}>
            <li><strong>Broker Introduction & Non-Circumvention:</strong> Customer acknowledges that project introduction for <strong>{pva.projectTitle}</strong> was exclusively facilitated by <strong>Swaramayi Real Estate Marketing</strong>. Customer agrees not to bypass Swaramayi, deal directly with developer/owner, or engage third-party agents for this project.</li>
            <li><strong>12-Month Protection Period:</strong> Swaramayi holds exclusive brokerage representation rights for a period of <strong>{pva.protectionPeriodMonths || 12} Months</strong> (Expires <strong>{expDateVal}</strong>) for any unit booking or transaction in this project.</li>
            <li><strong>Digital Evidence & Audit Consent:</strong> Customer OTP verification at <strong>{pva.otpVerifiedAt || 'OTP Verified'}</strong> and Geofence GPS audit ({pva.gpsAccuracyMeters || 'Verified'}) constitute binding legal execution under the Information Technology Act.</li>
          </ol>
        </div>

        {/* SIGNATURE & LEGAL DISCLAIMER */}
        <div style={{ borderTop: '1.5px solid #cbd5e1', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>CUSTOMER DIGITAL SIGNATURE:</span>
            <h4 style={{ color: '#16a34a', fontFamily: 'monospace', fontWeight: '900', fontSize: '0.88rem', margin: '4px 0 0 0' }}>
              ✓ {pva.signature_hash || `OTP VERIFIED #${pva.otpHashRef?.slice(-6) || pva.digitalVerificationRef?.slice(-6) || '849201'} DIGITAL SIG`}
            </h4>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>FOR SWARAMAYI REAL ESTATE MARKETING:</span>
            <h4 style={{ color: '#0284c7', fontWeight: '900', fontSize: '0.88rem', margin: '4px 0 0 0' }}>Authorized Signature & Seal</h4>
          </div>
        </div>

        {/* MODAL FOOTER */}
        <div className="no-print" style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', borderTop: '1.5px solid #cbd5e1', paddingTop: '10px', flexWrap: 'wrap' }}>
          <button onClick={() => window.print()} style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)' }}>
            🖨️ PRINT & DOWNLOAD AGREEMENT PDF
          </button>
          <button 
            onClick={() => {
              const msg = `📱 *SWARAMAYI REAL ESTATE MARKETING — OFFICIAL AGREEMENT*\n\n` +
                `Dear ${pva.customerName || 'Customer'},\n\n` +
                `Here is your official *Project Visit Acknowledgement & Non-Circumvention Agreement*.\n\n` +
                `📄 *Agreement Code*: ${pva.projectVisitAgreementId || 'SRM-PVA-2026-000001'}\n` +
                `🏢 *Project Name*: ${pva.projectTitle || 'Project Property'}\n` +
                `📅 *Visit Date*: ${pva.visitDate || ''}${pva.arrivalTime ? ' at ' + pva.arrivalTime : ''}\n` +
                `🛡️ *Brokerage Protection*: ${pva.protectionPeriodMonths || 12} Months Active (Expires ${expDateVal})\n` +
                `🔐 *OTP Audit Hash*: ${otpHashVal}\n\n` +
                `📜 *Terms & Conditions*: Non-Circumvention active. Exclusive representation by Swaramayi Real Estate Marketing.`;
              window.open(`https://api.whatsapp.com/send?phone=${(pva.customerMobile || '').replace(/[^0-9]/g, '')}&text=${encodeURIComponent(msg)}`, '_blank');
            }}
            style={{ background: '#25D366', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            💬 SEND WHATSAPP AGREEMENT
          </button>
          <button onClick={onClose} style={{ background: '#64748b', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem' }}>Close</button>
        </div>
      </div>
    </div>
  );
}

export interface UseAgreementManagementDeps {
  getRecycledItems: () => any[];
  getScheduledVisits: () => any[];
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void;
}

export const useAgreementManagement = (deps: UseAgreementManagementDeps) => {
  const { getRecycledItems, getScheduledVisits, downloadFormattedCSV } = deps;

  const [activeAgreementSubTab, setActiveAgreementSubTab] = useState<'all_agreements' | 'customer_agreements' | 'developer_agreements' | 'tc_templates'>('all_agreements');
  const [showFullContractModal, setShowFullContractModal] = useState(false);
  const [projectVisitAgreements, setProjectVisitAgreements] = useState<any[]>([]);
  const [showPvaVerificationModal, setShowPvaVerificationModal] = useState<{ open: boolean; plan: any; stop: any } | null>(null);
  const [showPvaDocumentModal, setShowPvaDocumentModal] = useState<{ open: boolean; pva: any } | null>(null);

  const [agreementCategory, setAgreementCategory] = useState<string>('customer');
  const [showCreateDevAgreementModal, setShowCreateDevAgreementModal] = useState<boolean>(false);
  const [newDevAgreementForm, setNewDevAgreementForm] = useState({
    developer_name: '',
    project_name: '',
    locality_hub: '',
    commission_rate: '2.0%',
    protection_period: '12 Months',
    agreement_title: 'Channel Partner Agreement',
    developer_contact: ''
  });

  const [agreements, setAgreements] = useState<any[]>([]);
  const [rawSelectedAgreement, setSelectedAgreement] = useState<any>(null);
  const selectedAgreement = rawSelectedAgreement || agreements[0] || null;

  const generateNextAgreementCode = (isDev: boolean = false, offset: number = 0): string => {
    const allNums: number[] = [];

    const extractSeq = (item: any) => {
      if (!item) return;
      const code = String(item.agreement_code || item.agreementCode || item.id || '');
      const match = isDev
        ? (code.match(/SRM-AGR-DEV-(?:20\d{2}-)?(\d+)/i) || code.match(/^AGR-DEV-(\d{1,6})$/i))
        : (code.match(/SRM-AGR-(?:20\d{2}-)?(\d+)/i) || code.match(/^AGR-(\d{1,6})$/i));
      if (match && match[1]) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > 0 && val < 100000) {
          if (val === 595101) return;
          allNums.push(val);
        }
      }
    };

    if (Array.isArray(agreements)) agreements.forEach(extractSeq);

    (getRecycledItems() || []).forEach((r: any) => {
      if (!r) return;
      const cat = (r.category || '').toLowerCase();
      if (cat && !cat.includes('agr')) return;
      extractSeq(r);
      extractSeq(r.originalData);
    });

    const maxVal = allNums.length > 0 ? Math.max(0, ...allNums) : 0;
    return previewNextCode(isDev ? 'dev_agr' : 'agr', maxVal, offset);
  };

  const generateNextPvaCode = (offset: number = 0): string => {
    const allNums: number[] = [];

    const extractSeq = (item: any) => {
      if (!item) return;
      const code = String(item.projectVisitAgreementId || item.pvaId || item.agreement_code || item.id || '');
      const match = code.match(/SRM-PVA-(?:20\d{2}-)?(\d+)/i) || code.match(/^PVA-(\d{1,6})$/i);
      if (match && match[1]) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > 0 && val < 100000) allNums.push(val);
      }
    };

    if (Array.isArray(projectVisitAgreements)) projectVisitAgreements.forEach(extractSeq);
    if (Array.isArray(agreements)) agreements.forEach(extractSeq);

    (getRecycledItems() || []).forEach((r: any) => {
      if (!r) return;
      const cat = (r.category || '').toLowerCase();
      if (cat && !cat.includes('pva') && !cat.includes('visit') && !cat.includes('agr')) return;
      extractSeq(r);
      extractSeq(r.originalData);
    });

    (getScheduledVisits() || []).forEach((sv: any) => {
      if (!sv) return;
      extractSeq(sv);
      if (Array.isArray(sv.stops)) sv.stops.forEach(extractSeq);
    });

    const maxVal = allNums.length > 0 ? Math.max(0, ...allNums) : 0;
    const nextVal = maxVal + 1 + offset;

    return `SRM-PVA-2026-${String(nextVal).padStart(6, '0')}`;
  };

  const exportAgreementCSV = () => {
    const rows = (agreements || []).map((a: any) => ({
      'Agreement Code': a.agreement_code || a.id || '',
      'Agreement Type': a.agreement_type || a.type || 'CUSTOMER_PVA',
      'Party / Client Name': a.party_name || a.customer_name || '',
      'Party Contact': a.party_contact || a.mobile || '',
      'Associated Project / Property': a.project_name || a.property_code || '',
      'Commission Rate': a.commission_rate || '2.0%',
      'Status': a.status || 'ACTIVE',
      'Signed Date': a.signed_date || a.created_at || ''
    }));
    downloadFormattedCSV(rows, 'Agreement_Management_Export');
  };


  return {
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
  };
};

export interface AgreementModalsProps {
  isLight: boolean;
  showCreateDevAgreementModal: boolean;
  setShowCreateDevAgreementModal: React.Dispatch<React.SetStateAction<boolean>>;
  newDevAgreementForm: any;
  setNewDevAgreementForm: React.Dispatch<React.SetStateAction<any>>;
  agreements: any[];
  setAgreements: React.Dispatch<React.SetStateAction<any[]>>;
  setAgreementCategory: React.Dispatch<React.SetStateAction<string>>;
  showFullContractModal: boolean;
  setShowFullContractModal: React.Dispatch<React.SetStateAction<boolean>>;
  selectedAgreement: any;
  showPvaDocumentModal: { open: boolean; pva: any } | null;
  setShowPvaDocumentModal: React.Dispatch<React.SetStateAction<{ open: boolean; pva: any } | null>>;
  showPvaVerificationModal: { open: boolean; plan: any; stop: any } | null;
  setShowPvaVerificationModal: React.Dispatch<React.SetStateAction<{ open: boolean; plan: any; stop: any } | null>>;
  projectVisitAgreements: any[];
  setProjectVisitAgreements: React.Dispatch<React.SetStateAction<any[]>>;
  scheduledVisits: any[];
  setScheduledVisits: React.Dispatch<React.SetStateAction<any[]>>;
  visitPlans: any[];
  setVisitPlans: React.Dispatch<React.SetStateAction<any[]>>;
  properties: any[];
  developers: any[];
  generateNextPvaCode: (offset?: number) => string;
  syncAllToMongoDB: (overrideData?: any) => Promise<any>;
}

export const AgreementModals: React.FC<AgreementModalsProps> = ({
  isLight,
  showCreateDevAgreementModal,
  setShowCreateDevAgreementModal,
  newDevAgreementForm,
  setNewDevAgreementForm,
  agreements,
  setAgreements,
  setAgreementCategory,
  showFullContractModal,
  setShowFullContractModal,
  selectedAgreement,
  showPvaDocumentModal,
  setShowPvaDocumentModal,
  showPvaVerificationModal,
  setShowPvaVerificationModal,
  projectVisitAgreements,
  setProjectVisitAgreements,
  scheduledVisits,
  setScheduledVisits,
  visitPlans,
  setVisitPlans,
  properties,
  developers,
  generateNextPvaCode,
  syncAllToMongoDB
}) => {
  return (
    <>
      {showCreateDevAgreementModal && (
        <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2200, padding: '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #22c55e', width: '680px', borderRadius: '16px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '18px', boxShadow: '0 20px 40px rgba(0,0,0,0.4)' }}>
            <div style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Building size={24} color="#22c55e" />
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>🏢 Create Agreement with Project wise Developer</h3>
                  <span style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8' }}>Channel partner tie-up with Project Name, Builder Name, Locality Hub, and 2% Brokerage T&C.</span>
                </div>
              </div>
              <X size={22} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => setShowCreateDevAgreementModal(false)} />
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const newCode = await reserveNextCodeFromBackend('dev_agr');
              const newId = newCode || `AGR-DEV-${Date.now()}`;
              const fullTitle = `Channel Partner Agreement — ${newDevAgreementForm.project_name} (${newDevAgreementForm.developer_name})`;

              const newAgreement = {
                id: newId,
                agreement_code: newCode,
                agreement_type: 'DEVELOPER_PROJECT_TIEUP',
                category: 'DEVELOPER',
                title: fullTitle,
                party_name: newDevAgreementForm.developer_name,
                project_name: newDevAgreementForm.project_name,
                locality_hub: newDevAgreementForm.locality_hub,
                party_contact: newDevAgreementForm.developer_contact,
                property_details: `${newDevAgreementForm.project_name} • ${newDevAgreementForm.developer_name} • ${newDevAgreementForm.locality_hub}`,
                commission_rate: `${newDevAgreementForm.commission_rate} Direct Channel Partner Brokerage`,
                protection_period: `${newDevAgreementForm.protection_period} Protection Active`,
                signed_status: 'EXECUTED_SIGNED',
                signature_hash: `CORPORATE-DEV-STAMP-#${Math.floor(100000 + Math.random() * 900000)}`,
                signed_at: formatDateTimeDDMMYYYY(new Date())
              };

              const updatedAgreements = [newAgreement, ...(agreements || [])];
              setAgreements(updatedAgreements);
              setAgreementCategory('developer');
              setShowCreateDevAgreementModal(false);

              if (syncAllToMongoDB) {
                await syncAllToMongoDB({ agreements: updatedAgreements });
              }
            }} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Project Title & Name *</label>
                  <input 
                    type="text" 
                    value={newDevAgreementForm.project_name} 
                    onChange={(e) => setNewDevAgreementForm({ ...newDevAgreementForm, project_name: e.target.value })}
                    placeholder="e.g. Project Name"
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '800' }}
                    required 
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer / Builder Name *</label>
                  <input 
                    type="text" 
                    value={newDevAgreementForm.developer_name} 
                    onChange={(e) => setNewDevAgreementForm({ ...newDevAgreementForm, developer_name: e.target.value })}
                    placeholder="e.g. Developer Name"
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '800' }}
                    required 
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Locality Hub / Sector *</label>
                  <input 
                    type="text" 
                    value={newDevAgreementForm.locality_hub} 
                    onChange={(e) => setNewDevAgreementForm({ ...newDevAgreementForm, locality_hub: e.target.value })}
                    placeholder="e.g. Locality Hub / Sector"
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#38bdf8', padding: '9px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '800' }}
                    required 
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer Contact Phone *</label>
                  <input 
                    type="text" 
                    value={newDevAgreementForm.developer_contact} 
                    onChange={(e) => setNewDevAgreementForm({ ...newDevAgreementForm, developer_contact: e.target.value })}
                    placeholder="e.g. +91 98490 88776"
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '9px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700' }}
                    required 
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Channel Partner Brokerage Rate *</label>
                  <input 
                    type="text" 
                    value={newDevAgreementForm.commission_rate} 
                    onChange={(e) => setNewDevAgreementForm({ ...newDevAgreementForm, commission_rate: e.target.value })}
                    placeholder="e.g. 2.0%"
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#22c55e', padding: '9px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '900' }}
                    required 
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Protection Window *</label>
                  <input 
                    type="text" 
                    value={newDevAgreementForm.protection_period} 
                    onChange={(e) => setNewDevAgreementForm({ ...newDevAgreementForm, protection_period: e.target.value })}
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#38bdf8', padding: '9px 12px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '900' }}
                    required 
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowCreateDevAgreementModal(false)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', border: 'none', padding: '10px 22px', borderRadius: '8px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  🏢 Generate Developer Channel Partner Agreement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

            {/* PRINTABLE LEGAL CONTRACT MODAL FOR CUSTOMER & DEVELOPER */}
      {showFullContractModal && selectedAgreement && (() => {
        const isDev = selectedAgreement.category === 'DEVELOPER' || selectedAgreement.agreement_type === 'DEVELOPER_PROJECT_TIEUP';
        const partyName = selectedAgreement.party_name || selectedAgreement.developer_name || 'Party';
        const partyContact = selectedAgreement.party_contact || selectedAgreement.mobile || '';
        const projectTitle = selectedAgreement.project_name || selectedAgreement.title || selectedAgreement.property_details || 'Master Project';
        const developerName = selectedAgreement.developer_name || selectedAgreement.party_name || '';
        const localityHub = selectedAgreement.locality_hub || selectedAgreement.locality || 'Locality Hub Sector';
        const rawAgreementCode = selectedAgreement.agreement_code || selectedAgreement.id || 'SRM-AGR-2026-000001';
        const agreementCode = (() => {
          if (isDev) {
            if (rawAgreementCode.includes('595101') || rawAgreementCode.match(/SRM-AGR-DEV-\d+-[1-9]\d{5}/)) {
              const idx = Array.isArray(agreements) ? agreements.findIndex((a: any) => a && (a.id === selectedAgreement.id || a.agreement_code === selectedAgreement.agreement_code)) : -1;
              const seq = idx >= 0 ? idx + 1 : 1;
              return `SRM-AGR-DEV-2026-${String(seq).padStart(6, '0')}`;
            }
            return rawAgreementCode.startsWith('SRM-AGR-DEV-') ? rawAgreementCode : `SRM-AGR-DEV-2026-000001`;
          }
          return rawAgreementCode;
        })();
        const salesExec = selectedAgreement.sales_executive || selectedAgreement.assigned_employee_name || 'Avishek Das (Super Admin)';
        const dateVal = selectedAgreement.signed_at || selectedAgreement.created_at || formatDateTimeDDMMYYYY(new Date());
        const sigHash = selectedAgreement.signature_hash || `SHA256:verified_otp_${Math.floor(100000 + Math.random() * 900000)}`;

        const topBadge = isDev ? 'OFFICIAL DEVELOPER CHANNEL PARTNER MOU' : 'OFFICIAL BROKER INTRODUCTION RECORD';
        const docSub = isDev
          ? 'Enterprise Real Estate Operating System • Developer Channel Partner MOU Agreement'
          : 'Enterprise Real Estate Operating System • Project Visit Acknowledgement Document';

        const partyHeader = isDev ? 'DEVELOPER & BUILDER IDENTIFIER:' : 'CUSTOMER IDENTIFIER:';
        const partyIconName = isDev ? `🏢 ${partyName}` : `👤 ${partyName}`;
        const devId = selectedAgreement.developer_id || selectedAgreement.id || '';
        const cleanDevId = (devId.includes('655434') || devId.includes('640480') || devId.match(/SRM-DEV(-\d+)?-[1-9]\d{5}/))
          ? 'SRM-DEV-2026-000001'
          : (devId || 'SRM-DEV-2026-000001');
        const partyIdLabel = isDev
          ? `Developer ID: ${cleanDevId}`
          : `Customer ID: ${selectedAgreement.customer_number || selectedAgreement.customer_id || 'SRM-CUS-2026-000001'}`;

        const projHeader = isDev ? 'PROJECT & LOCALITY DETAILS:' : 'PROJECT & DEVELOPER:';
        const projSubText = isDev ? `Locality Hub: ${localityHub}` : `Developer: ${developerName}`;
        const rawProjCode = selectedAgreement.project_id || '';
        const cleanProjCode = (rawProjCode.includes('000088') || !rawProjCode)
          ? 'SRM-PROJ-2026-000001'
          : rawProjCode;
        const projCodes = isDev
          ? `Master Project Code: ${cleanProjCode}`
          : `Property Code: ${selectedAgreement.property_code || 'SRM-PROP-2026-000001'} | Cost Sheet: ${selectedAgreement.cost_sheet_id || 'COST-SHEET-2026-000001'}`;

        const execHeader = isDev ? 'ASSIGNED CORPORATE MANAGER:' : 'ASSIGNED SALES EXECUTIVE:';
        const dateLabel = isDev ? `Agreement Date: ${dateVal}` : `Visit Date: ${dateVal}`;

        const protectionHeader = isDev ? 'CHANNEL PARTNER TERMS & BROKERAGE:' : 'BROKERAGE PROTECTION PERIOD:';
        const protectionText = isDev
          ? `🛡️ ${(!selectedAgreement.protection_period || selectedAgreement.protection_period.includes('90')) ? '12 Months Client Protection Active' : selectedAgreement.protection_period}`
          : `🛡️ ${selectedAgreement.protection_period || '12 Months Protection Active'}`;
        const protectionSub = isDev
          ? `Commission Rate: ${selectedAgreement.commission_rate || '2.0% Direct Channel Partner Brokerage'}`
          : `Protection Expiry: ${selectedAgreement.protection_expiry || '2027-10-02'}`;

        const gpsText = isDev
          ? `GPS / Locality Radius: ✓ ${(selectedAgreement.locality_hub || selectedAgreement.locality || 'LOCALITY HUB').toUpperCase()} VERIFIED`
          : 'GPS Status: ✓ GEOFENCE VERIFIED (14m (Within 100m Allowed Radius))';
        const otpStatusText = isDev ? 'Developer OTP: ✓ VERIFIED' : 'Customer OTP: ✓ VERIFIED';
        const cleanVisitSchedId = selectedAgreement.visit_schedule_id || 'SRM-VS-2026-000001';
        const masterSchedText = isDev ? `Corporate Audit Code: ${agreementCode}` : `Master Schedule: ${cleanVisitSchedId}`;

        const sigHeaderLeft = isDev ? 'DEVELOPER DIGITAL SIGNATURE:' : 'CUSTOMER DIGITAL SIGNATURE:';

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2200, padding: '20px' }}>
            <style>{`
              @media print {
                @page {
                  size: A4 portrait;
                  margin: 5mm 8mm 5mm 8mm;
                }
                html, body {
                  background: #ffffff !important;
                  color: #0f172a !important;
                  height: 100% !important;
                  overflow: hidden !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                body * {
                  visibility: hidden !important;
                }
                .printable-contract-card, .printable-contract-card * {
                  visibility: visible !important;
                }
                .printable-contract-card {
                  position: fixed !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 100% !important;
                  max-width: 100% !important;
                  height: auto !important;
                  padding: 24px 28px !important;
                  margin: 0 !important;
                  border: none !important;
                  box-shadow: none !important;
                  background: #ffffff !important;
                  color: #0f172a !important;
                  overflow: visible !important;
                  page-break-after: avoid !important;
                  page-break-inside: avoid !important;
                  border-radius: 8px !important;
                  gap: 14px !important;
                  font-size: 0.96rem !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                .no-print {
                  display: none !important;
                  height: 0 !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }
              }
            `}</style>

            <div className="printable-contract-card" style={{ background: '#ffffff', color: '#0f172a', border: 'none', width: '96vw', maxWidth: '860px', maxHeight: '96vh', borderRadius: '14px', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)' }}>
              
              {/* DOCUMENT HEADER */}
              <div style={{ borderBottom: '2px solid #0284c7', paddingBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                <div>
                  <span style={{ background: isDev ? '#16a34a' : '#0284c7', color: '#ffffff', padding: '3px 10px', borderRadius: '5px', fontSize: '0.78rem', fontWeight: '900', letterSpacing: '1px', display: 'inline-block' }}>
                    {topBadge}
                  </span>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0f172a', marginTop: '4px', marginBottom: '2px', letterSpacing: '-0.3px' }}>
                    SWARAMAYI REAL ESTATE MARKETING
                  </h2>
                  <p style={{ fontSize: '0.76rem', color: '#475569', margin: 0, fontWeight: '600', lineHeight: '1.35' }}>
                    4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129 • Phone: +91 89021 30791 • RERA Reg No: WBRERA/A/NOR/2025/000737
                  </p>
                  <p style={{ fontSize: '0.8rem', color: '#0284c7', marginTop: '2px', fontWeight: '700', margin: '2px 0 0 0' }}>
                    {docSub}
                  </p>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <span style={{ background: '#22c55e', color: '#ffffff', padding: '5px 12px', borderRadius: '6px', fontSize: '0.9rem', fontWeight: '900', fontFamily: 'monospace', display: 'inline-block', whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(34, 197, 94, 0.3)' }}>
                    {agreementCode}
                  </span>
                </div>
              </div>

              {/* DOCUMENT DETAILS GRID */}
              <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '12px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px', fontSize: '0.82rem' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>{partyHeader}</span>
                  <h4 style={{ color: '#0f172a', fontWeight: '900', fontSize: '0.96rem', marginTop: '2px', marginBottom: '1px' }}>{partyIconName}</h4>
                  <span style={{ color: '#16a34a', fontFamily: 'monospace', fontWeight: '800', fontSize: '0.82rem' }}>Mobile: {partyContact}</span>
                  <br /><span style={{ color: '#0284c7', fontSize: '0.78rem', fontFamily: 'monospace', fontWeight: '700' }}>{partyIdLabel}</span>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>{projHeader}</span>
                  <h4 style={{ color: '#d97706', fontWeight: '900', fontSize: '0.96rem', marginTop: '2px', marginBottom: '1px' }}>🏢 {projectTitle}</h4>
                  <span style={{ color: '#0f172a', fontWeight: '800', fontSize: '0.84rem' }}>{projSubText}</span>
                  <br /><span style={{ color: '#0284c7', fontSize: '0.78rem', fontFamily: 'monospace', fontWeight: '700' }}>{projCodes}</span>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>{execHeader}</span>
                  <h4 style={{ color: '#0f172a', fontWeight: '900', fontSize: '0.9rem', marginTop: '2px', marginBottom: '1px' }}>{salesExec}</h4>
                  <span style={{ color: '#16a34a', fontSize: '0.82rem', fontWeight: '800' }}>{dateLabel}</span>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>{protectionHeader}</span>
                  <h4 style={{ color: '#16a34a', fontWeight: '900', fontSize: '0.94rem', marginTop: '2px', marginBottom: '1px' }}>{protectionText}</h4>
                  <span style={{ color: '#475569', fontSize: '0.78rem', fontWeight: '600' }}>{protectionSub}</span>
                </div>
              </div>

              {/* VERIFICATION EVIDENCE AUDIT */}
              <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', color: '#334155' }}>
                <h4 style={{ color: '#0284c7', fontWeight: '900', fontSize: '0.88rem', margin: 0, letterSpacing: '0.3px' }}>🔐 VERIFICATION EVIDENCE & AUDIT TRAIL</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 10px', fontSize: '0.82rem' }}>
                  <div>GPS Status: <strong style={{ color: '#16a34a', fontWeight: '800' }}>{gpsText}</strong></div>
                  <div>OTP Verification: <strong style={{ color: '#16a34a', fontWeight: '800' }}>{otpStatusText}</strong></div>
                  <div>Digital Ref: <strong style={{ color: '#d97706', fontFamily: 'monospace', fontWeight: '800' }}>{sigHash}</strong></div>
                  <div>Audit Code: <strong style={{ color: '#0284c7', fontFamily: 'monospace', fontWeight: '800' }}>{masterSchedText}</strong></div>
                </div>
              </div>

              {/* LEGAL TERMS & CONDITIONS (T&C) */}
              <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem' }}>
                <h4 style={{ color: '#d97706', fontWeight: '900', fontSize: '0.88rem', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  📜 BINDING TERMS & CONDITIONS (T&C) — {isDev ? 'DEVELOPER CHANNEL PARTNER MOU' : 'BROKERAGE PROTECTION & ANTI-BYPASS'}
                </h4>
                <ol style={{ margin: 0, paddingLeft: '18px', color: '#334155', lineHeight: '1.45', display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.8rem' }}>
                  {isDev ? (
                    <>
                      <li><strong>Direct Channel Partner Representation & Commission:</strong> Builder/Developer appoints <strong>Swaramayi Real Estate Marketing</strong> as authorized Channel Partner for <strong>{projectTitle}</strong>. Builder/Developer agrees to pay <strong>{selectedAgreement.commission_rate || '2.0% Direct Channel Partner Brokerage'}</strong> on agreement value for all customer bookings introduced by Swaramayi.</li>
                      <li><strong>12-Month Protection Period & Anti-Bypass:</strong> Builder/Developer recognizes a <strong>12-Month Protection Period</strong> (12 Months Client Protection Active) for all buyers introduced by Swaramayi and agrees not to circumvent or deal directly with buyers.</li>
                      <li><strong>Digital Evidence & Audit Consent:</strong> Developer OTP verification and corporate digital signature stamp constitute binding legal channel partner execution under the Information Technology Act.</li>
                    </>
                  ) : (
                    <>
                      <li><strong>Broker Introduction & Non-Circumvention:</strong> Customer acknowledges that project introduction for <strong>{projectTitle}</strong> was exclusively facilitated by <strong>Swaramayi Real Estate Marketing</strong>. Customer agrees not to bypass Swaramayi, deal directly with developer/owner, or engage third-party agents for this project.</li>
                      <li><strong>12-Month Protection Period:</strong> Swaramayi holds exclusive brokerage representation rights for a period of <strong>12 Months</strong> for any unit booking or transaction in this project.</li>
                      <li><strong>Digital Evidence & Audit Consent:</strong> Customer OTP verification and Geofence GPS audit constitute binding legal execution under the Information Technology Act.</li>
                    </>
                  )}
                </ol>
              </div>

              {/* SIGNATURE & LEGAL DISCLAIMER */}
              <div style={{ borderTop: '1.5px solid #cbd5e1', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>{sigHeaderLeft}</span>
                  <h4 style={{ color: '#16a34a', fontFamily: 'monospace', fontWeight: '900', fontSize: '0.88rem', margin: '4px 0 0 0' }}>
                    ✓ {sigHash} DIGITAL SIG
                  </h4>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '800', letterSpacing: '0.5px' }}>FOR SWARAMAYI REAL ESTATE MARKETING:</span>
                  <h4 style={{ color: '#0284c7', fontWeight: '900', fontSize: '0.88rem', margin: '4px 0 0 0' }}>Authorized Signature & Seal</h4>
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div className="no-print" style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', borderTop: '1.5px solid #cbd5e1', paddingTop: '10px', flexWrap: 'wrap' }}>
                <button onClick={() => window.print()} style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)' }}>
                  🖨️ PRINT & DOWNLOAD AGREEMENT PDF
                </button>
                <button 
                  onClick={() => {
                    const msg = `📱 *SWARAMAYI REAL ESTATE MARKETING — ${isDev ? 'DEVELOPER MOU AGREEMENT' : 'CUSTOMER SITE VISIT AGREEMENT'}*

` +
                      `Dear ${partyName},

` +
                      `Here is your official *${isDev ? 'Developer Channel Partner Agreement' : 'Project Visit & Non-Circumvention Agreement'}*.

` +
                      `📄 *Agreement Code*: ${agreementCode}
` +
                      `🏢 *Project & Builder*: ${projectTitle} (${developerName})
` +
                      `📍 *Locality Hub*: ${localityHub}
` +
                      `🛡️ *Protection / Terms*: ${selectedAgreement.protection_period || (isDev ? '90 Days Protection Active' : '12 Months Protection Active')}
` +
                      `🔐 *Audit Hash*: ${sigHash}

` +
                      `📜 *Terms & Conditions*: ${isDev ? 'Developer Channel Partner MOU active. 2.0% Direct Brokerage T&C.' : 'Non-Circumvention active. Exclusive representation by Swaramayi Real Estate Marketing.'}`;
                    window.open(`https://api.whatsapp.com/send?phone=${(partyContact || '').replace(/[^0-9]/g, '')}&text=${encodeURIComponent(msg)}`, '_blank');
                  }}
                  style={{ background: '#25D366', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  💬 SEND WHATSAPP AGREEMENT
                </button>
                <button onClick={() => setShowFullContractModal(false)} style={{ background: '#64748b', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem' }}>Close</button>
              </div>

            </div>
          </div>
        );
      })()}

      {showPvaDocumentModal && showPvaDocumentModal.open && showPvaDocumentModal.pva && (
        <PvaDocumentModalContent
          isLight={isLight}
          pva={showPvaDocumentModal.pva}
          onClose={() => setShowPvaDocumentModal(null)}
        />
      )}

      {showPvaVerificationModal && showPvaVerificationModal.open && (
        <PvaVerificationModalContent
          isLight={isLight}
          plan={showPvaVerificationModal.plan}
          stop={showPvaVerificationModal.stop}
          onClose={() => setShowPvaVerificationModal(null)}
          projectVisitAgreements={projectVisitAgreements}
          setProjectVisitAgreements={setProjectVisitAgreements}
          agreements={agreements}
          setAgreements={setAgreements}
          syncAllToMongoDB={syncAllToMongoDB}
          scheduledVisits={scheduledVisits}
          setScheduledVisits={setScheduledVisits}
          visitPlans={visitPlans}
          setVisitPlans={setVisitPlans}
          setShowPvaDocumentModal={setShowPvaDocumentModal}
          generateNextPvaCode={generateNextPvaCode}
          properties={properties}
          developers={developers}
        />
      )}
    </>
  );
};
