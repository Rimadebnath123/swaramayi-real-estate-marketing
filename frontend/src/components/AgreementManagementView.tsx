import React from 'react';
import { ShieldCheck, Building, UserCheck, AlertTriangle, Printer } from 'lucide-react';
import { PaginationControls, getPaginationSlice } from './PaginationControls';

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
          signed_at: `${pva.visitDate} ${pva.otpVerifiedAt || '10:20 AM'}`,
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
