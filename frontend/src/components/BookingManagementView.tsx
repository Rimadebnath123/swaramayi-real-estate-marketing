import React, { useState, useEffect } from 'react';
import { BookmarkCheck, Edit3, CheckCircle2, X } from 'lucide-react';

export const exportBookingCSVData = (
  bookings: any[],
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void
) => {
  const rows = (bookings || []).map((b: any) => ({
    'Booking ID': b.booking_code || b.bookingId || b.id || '',
    'Customer Tracking ID': b.customer_number || b.customerNumber || '',
    'Customer Name': b.customer_name || b.customerName || '',
    'Property Code': b.property_code || b.propertyCode || '',
    'Property Title': b.property_name || b.propertyTitle || '',
    'Unit / Flat No': b.flat_no || b.unit_number || '',
    'Agreement Cost (₹)': b.agreement_cost || b.booking_amount || '',
    'Token / Booking Amount Paid (₹)': b.token_amount || '',
    'Commission Earned (₹)': b.commission_amount || '',
    'Booking Status': b.status || 'CONFIRMED',
    'Booking Date': b.booking_date || b.created_at || '',
    'Handled By Executive': b.executive_name || ''
  }));
  downloadFormattedCSV(rows, 'Booking_Management_Export');
};

interface BookingManagementViewProps {
  currentRole?: string;
  isLight: boolean;
  windowWidth: number;
  bookings: any[];
  setBookings?: React.Dispatch<React.SetStateAction<any[]>>;
  invoices?: any[];
  setInvoices?: (invoices: any[]) => void;
  setActiveTab?: (tab: string) => void;
  setBillingInvoiceCategory?: (cat: string) => void;
  customers?: any[];
  properties?: any[];
  setProperties?: React.Dispatch<React.SetStateAction<any[]>>;
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  onRecycleItem?: (itemData: any) => void;
  projectVisitAgreements?: any[];
  agreements?: any[];
  recycledItems?: any[];
  generateNextBookingCode?: () => string;
  numberToWordsIndian?: (num: number) => string;
  bankDetails?: any[];
}

export const BookingManagementView: React.FC<BookingManagementViewProps> = ({
  currentRole,
  isLight,
  windowWidth,
  bookings = [],
  setBookings,
  invoices = [],
  setInvoices,
  setActiveTab,
  setBillingInvoiceCategory,
  customers = [],
  properties = [],
  setProperties,
  syncAllToMongoDB,
  onRecycleItem,
  projectVisitAgreements = [],
  agreements = [],
  recycledItems = [],
  generateNextBookingCode,
  numberToWordsIndian = (n: number) => String(n),
  bankDetails = []
}) => {
  const [activeBookingSubTab, setActiveBookingSubTab] = useState<'all_bookings' | 'create_booking' | 'booking_approvals'>('all_bookings');
  const [showNewBookingModal, setShowNewBookingModal] = useState<boolean>(false);
  const [isNewBookingModalMinimized, setIsNewBookingModalMinimized] = useState<boolean>(false);
  useEffect(() => {
    if (!showNewBookingModal) setIsNewBookingModalMinimized(false);
  }, [showNewBookingModal]);
  const [showAllotmentModal, setShowAllotmentModal] = useState<{ open: boolean; booking: any } | null>(null);
  const [newBookingForm, setNewBookingForm] = useState({
    customer_name: '',
    customer_number: '',
    customer_mobile: '',
    project_name: '',
    developer_name: '',
    property_title: '',
    tower_unit: '',
    agreement_value: '',
    token_amount: '',
    payment_mode: 'Bank Transfer / NEFT',
    payment_ref: '',
    sales_executive: 'Unassigned'
  });
  const isSuperAdmin = !currentRole || currentRole.toUpperCase().includes('SUPER') || currentRole.toUpperCase().includes('OWNER');

  const [showEditBookingModal, setShowEditBookingModal] = useState<any | null>(null);
  const [editBookingForm, setEditBookingForm] = useState<any>({});

  const handleSaveEditBooking = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editBookingForm || !setBookings) return;

    const agrValNum = Number(editBookingForm.agreement_value_input || editBookingForm.agreement_value_num || 0);
    const tokAmt = Number(editBookingForm.token_amount_input !== undefined ? editBookingForm.token_amount_input : (editBookingForm.token_amount || 100000));
    const brokPct = Number(editBookingForm.brokerage_percent || 2.0);
    const brokAmt = Math.round(agrValNum * (brokPct / 100));

    const updatedBooking = {
      ...editBookingForm,
      agreement_value: `₹${agrValNum.toLocaleString('en-IN')}`,
      agreement_value_num: agrValNum,
      token_amount: tokAmt,
      brokerage_amount: brokAmt
    };

    const updatedBookings = (bookings || []).map((b: any) => {
      if (b.id === editBookingForm.id || (b.booking_code && b.booking_code === editBookingForm.booking_code)) {
        return updatedBooking;
      }
      return b;
    });

    setBookings(updatedBookings);

    if (syncAllToMongoDB) {
      syncAllToMongoDB({ bookings: updatedBookings });
    }

    setShowEditBookingModal(null);
    alert(`🎉 Booking ${editBookingForm.booking_code} updated successfully!`);
  };

  const handleTransferToBilling = (b: any) => {
    const rawBookingCode = (b.booking_code && !b.booking_code.includes('000087')) ? b.booking_code.replace('000188', '000001') : 'SRM-BKG-2026-000001';
    const cleanBkgCode = rawBookingCode.replace('000188', '000001');
    const bkgSeqMatch = cleanBkgCode.match(/\d+$/);
    const seqStr = bkgSeqMatch ? bkgSeqMatch[0].slice(-6).padStart(6, '0') : '000001';

    const generatedCustomerInvoiceNumber = cleanBkgCode.includes('SRM-BKG-')
      ? cleanBkgCode.replace('SRM-BKG-', 'SRM-INV-')
      : `SRM-INV-2026-${seqStr}`;

    const generatedDeveloperInvoiceNumber = cleanBkgCode.includes('SRM-BKG-')
      ? cleanBkgCode.replace('SRM-BKG-', 'SRM-DEV-INV-')
      : `SRM-DEV-INV-2026-${seqStr}`;

    const brokerageAmt = Number(b.brokerage_amount) || 0;
    const taxableVal = brokerageAmt;
    const cgst = Math.round(taxableVal * 0.09);
    const sgst = Math.round(taxableVal * 0.09);
    const totalAmt = taxableVal + cgst + sgst;

    // Look up real customer details from customers list
    const matchedCust = (customers || []).find((c: any) => 
      (b.customer_number && (c.customer_number === b.customer_number || c.id === b.customer_number || c.customerNumber === b.customer_number)) ||
      (b.customer_name && (c.name?.toLowerCase() === b.customer_name.toLowerCase() || c.customer_name?.toLowerCase() === b.customer_name.toLowerCase() || c.customerName?.toLowerCase() === b.customer_name.toLowerCase())) ||
      (b.customer_mobile && (c.mobile === b.customer_mobile || c.phone === b.customer_mobile))
    );

    const propCodeLookup = b.property_code || b.propertyCode || '';
    const matchedProp = (properties || []).find((p: any) => 
      p.property_code === propCodeLookup || p.id === propCodeLookup || p.propertyCode === propCodeLookup || (p.title && b.project_name && (p.title.toLowerCase().includes(b.project_name.toLowerCase()) || b.project_name.toLowerCase().includes(p.title.toLowerCase())))
    );

    const custName = b.customer_name || matchedCust?.name || matchedCust?.customer_name || matchedCust?.customerName || 'Valued Customer';
    const custNum = b.customer_number || matchedCust?.customer_number || matchedCust?.customerNumber || matchedCust?.id || '';
    const custMobile = b.customer_mobile || matchedCust?.mobile || matchedCust?.phone || '';
    const custEmail = (b.customer_email && !b.customer_email.includes('customcr') && b.customer_email !== 'customer@gmail.com')
      ? b.customer_email
      : (matchedCust?.email || '');

    const propTitle = b.project_name || matchedProp?.title || '';
    const propLocality = matchedProp?.locality || b.locality || (b.project_name?.includes('Barasat') || b.project_name?.includes('Kolkata') ? 'Barasat, Kolkata' : 'Barasat, Kolkata');
    const custAddress = b.customer_address || matchedCust?.address || matchedCust?.full_address || matchedProp?.full_address || (matchedCust?.preferredArea ? `Jessore Road, ${matchedCust.preferredArea}, West Bengal - 700124` : 'Jessore Road, Barasat, Kolkata, West Bengal - 700124');
    const placeOfSupply = b.place_of_supply || matchedCust?.place_of_supply || matchedCust?.state || (propLocality.includes('Kolkata') || propTitle.includes('Kolkata') || (matchedCust?.preferredArea && matchedCust.preferredArea.includes('Kolkata')) ? '19 - West Bengal' : '19 - West Bengal');
    const gstinPan = b.customer_gstin_pan || matchedCust?.gstin || matchedCust?.pan || '';

    const propConfig = matchedProp?.configuration || b.configuration || b.property_configuration || '2BHK Luxury Apartment';
    const devName = b.developer_name || matchedProp?.developer || matchedProp?.builder || '';
    const devGstin = b.developer_gstin || matchedProp?.developer_gstin || '';
    const devRera = matchedProp?.rera_id || b.developer_rera_id || '';
    const devContact = b.developer_contact_person || (devName?.toLowerCase().includes('kousik') ? 'kousik Nag' : '') || devName || 'kousik Nag';
    const devMobile = b.developer_mobile || matchedProp?.developer_mobile || (devName?.toLowerCase().includes('kousik') ? '8780989756' : '') || '8780989756';
    const devEmail = matchedProp?.developer_email || b.developer_email || '';
    const devAddress = matchedProp?.developer_address || b.developer_address || '';
    const devPos = placeOfSupply || '19 - West Bengal';
    const branchName = b.branch_name || (propLocality.includes('Kolkata') ? 'Head Office (Kolkata)' : 'Head Office (Kolkata)');
    const agreeVal = String(b.agreement_value_num || 0);
    const flatVal = String(b.flat_price || Math.round(Number(agreeVal) * 0.95));
    const parkVal = String(b.parking_price || Math.round(Number(agreeVal) * 0.05));
    const brokPct = String(b.brokerage_percent || 2.0);

    // 1. CUSTOMER TAX INVOICE (B2C)
    const customerInvoiceObj = {
      id: `inv-cus-${Date.now()}`,
      invoice_number: generatedCustomerInvoiceNumber,
      booking_code: b.booking_code,
      customer_name: custName,
      customer_mobile: custMobile,
      customer_number: custNum,
      customer_email: custEmail,
      customer_address: custAddress,
      place_of_supply: placeOfSupply,
      customer_gstin_pan: gstinPan,
      property_title: propTitle,
      property_code: propCodeLookup,
      property_locality: propLocality,
      property_configuration: propConfig,
      developer_name: devName,
      developer_gstin: devGstin,
      developer_rera_id: devRera,
      developer_contact_person: devContact,
      developer_mobile: devMobile,
      developer_email: devEmail,
      developer_address: devAddress,
      developer_place_of_supply: devPos,
      branch_name: branchName,
      invoice_category: 'CUSTOMER',
      particulars: b.particulars || `Brokerage & Real Estate Marketing Service Charges for ${propTitle} (${b.tower_unit || 'Unit 302'})`,
      flat_price: flatVal,
      parking_price: parkVal,
      agreement_value: agreeVal,
      brokerage_percent: brokPct,
      taxable_value: taxableVal,
      apply_gst: true,
      gst_rate: '18',
      cgst_rate: '9',
      sgst_rate: '9',
      cgst_amount: cgst,
      sgst_amount: sgst,
      total_invoice_amount: totalAmt,
      payment_status: 'UNPAID_PENDING',
      payment_mode: undefined,
      payment_ref: undefined,
      created_date: new Date().toISOString().split('T')[0],
      sales_executive: b.sales_executive || 'Ramesh Pawar'
    };

    // 2. DEVELOPER BROKERAGE INVOICE (B2B)
    const developerInvoiceObj = {
      id: `inv-dev-${Date.now() + 1}`,
      invoice_number: generatedDeveloperInvoiceNumber,
      booking_code: b.booking_code,
      customer_name: custName,
      customer_mobile: custMobile,
      customer_number: custNum,
      customer_email: custEmail,
      customer_address: custAddress,
      place_of_supply: placeOfSupply,
      customer_gstin_pan: gstinPan,
      property_title: propTitle,
      property_code: propCodeLookup,
      property_locality: propLocality,
      property_configuration: propConfig,
      developer_name: devName,
      developer_gstin: devGstin,
      developer_rera_id: devRera,
      developer_contact_person: devContact,
      developer_mobile: devMobile,
      developer_email: devEmail,
      developer_address: devAddress,
      developer_place_of_supply: devPos,
      branch_name: branchName,
      invoice_category: 'DEVELOPER',
      particulars: `2.0% Channel Partner Success Fee / Brokerage for ${propTitle} (${b.tower_unit || 'Unit 302'})`,
      flat_price: flatVal,
      parking_price: parkVal,
      agreement_value: agreeVal,
      brokerage_percent: brokPct,
      taxable_value: taxableVal,
      apply_gst: true,
      gst_rate: '18',
      cgst_rate: '9',
      sgst_rate: '9',
      cgst_amount: cgst,
      sgst_amount: sgst,
      total_invoice_amount: totalAmt,
      payment_status: 'UNPAID_PENDING',
      payment_mode: undefined,
      payment_ref: undefined,
      created_date: new Date().toISOString().split('T')[0],
      sales_executive: b.sales_executive || 'Ramesh Pawar'
    };

    const registeredBookingObj = {
      ...b,
      approval_status: 'REGISTER_DONE',
      status: 'REGISTER_DONE',
      registered: true,
      invoiced: true,
      registration_date: new Date().toISOString().split('T')[0],
      developer_invoice_number: generatedDeveloperInvoiceNumber,
      customer_invoice_number: generatedCustomerInvoiceNumber
    };

    const updatedInvoices = [developerInvoiceObj, customerInvoiceObj, ...(invoices || []).filter((inv: any) => inv.booking_code !== b.booking_code && inv.invoice_number !== generatedCustomerInvoiceNumber && inv.invoice_number !== generatedDeveloperInvoiceNumber)];
    
    const updatedBookings = (bookings || []).map((item: any) => {
      if (item.id === b.id || item.booking_code === b.booking_code) {
        return registeredBookingObj;
      }
      return item;
    });

    if (!updatedBookings.some((item: any) => item.booking_code === b.booking_code)) {
      updatedBookings.unshift(registeredBookingObj);
    }

    // Update matching property status to SOLD OUT in Project Management
    let updatedProps: any[] = [];
    if (setProperties && properties.length > 0) {
      updatedProps = properties.map((p: any) => {
        const pCode = p.property_code || p.id || p.propertyCode;
        const pTitle = (p.title || '').toString().toLowerCase();
        const bProject = (b.project_name || '').toString().toLowerCase();

        const isMatch = (
          (pCode && propCodeLookup && pCode === propCodeLookup) ||
          false && (pTitle && bProject && (pTitle.includes(bProject) || bProject.includes(pTitle)))
        );

        if (isMatch) {
          return { ...p, status: 'SOLD OUT', listing_status: 'SOLD OUT', updated_at: new Date().toISOString() };
        }
        return p;
      });

      setProperties(updatedProps);
      try {

      } catch (e) {}
    }

    if (setInvoices) {
      setInvoices(updatedInvoices);
    }

    if (setBookings) {
      setBookings(updatedBookings);
    }

    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        bookings: updatedBookings,
        invoices: updatedInvoices,
        properties: updatedProps.length > 0 ? updatedProps : properties
      });
    }

    if (setBillingInvoiceCategory) {
      setBillingInvoiceCategory('DEVELOPER');
    }

    if (setActiveTab) {
      setActiveTab('billing_management');
    }

    alert(`🎉 PROPERTY UNIT REGISTRATION COMPLETED!\n\nBooking Code: ${b.booking_code}\nCustomer: ${custName} (${custNum})\nProperty: ${propTitle} (${b.tower_unit || 'Unit 302'})\nAgreement Value: ₹${Number(agreeVal).toLocaleString('en-IN')}\n\nGenerated Billing Invoices:\n1. 🏢 Developer Brokerage: ${generatedDeveloperInvoiceNumber}\n2. 👤 Customer Tax Invoice: ${generatedCustomerInvoiceNumber}\n\nNavigating to Billing Management.`);
  };

  const allCombinedBookings = React.useMemo(() => {
    const list = (bookings || []).filter((b: any) => {
      if (!b) return false;
      if (recycledItems && Array.isArray(recycledItems)) {
        const isRecycled = recycledItems.some((r: any) => 
          r.id === b.id || r.id === b.booking_code || (r.originalData && (r.originalData.id === b.id || r.originalData.booking_code === b.booking_code))
        );
        if (isRecycled) return false;
      }
      return true;
    }).map((b: any) => {
      if (b && typeof b === 'object' && b.booking_code && b.booking_code.includes('000087')) {
        return { ...b, booking_code: 'SRM-BKG-2026-000001' };
      }
      return b;
    });

    return list;
  }, [bookings, recycledItems]);

  const registeredDoneBookings = React.useMemo(() => {
    const matched = (allCombinedBookings || []).filter((b: any) => {
      const hasActiveInvoice = invoices && Array.isArray(invoices) && invoices.some((inv: any) => {
        if (b.booking_code && inv.booking_code) {
          return String(inv.booking_code).trim().toLowerCase() === String(b.booking_code).trim().toLowerCase();
        }
        if (b.id && inv.booking_id && String(inv.booking_id).trim().toLowerCase() === String(b.id).trim().toLowerCase()) {
          return true;
        }
        return !b.booking_code && !inv.booking_code && Boolean(b.customer_number && inv.customer_number === b.customer_number);
      });
      if (hasActiveInvoice) return true;

      return (
        b.approval_status === 'REGISTER_DONE' ||
        b.status === 'REGISTER_DONE' ||
        b.registered === true
      );
    });

    // Also include billed bookings present in invoices if missing from bookings array
    const seenKeys = new Set<string>(
      matched.flatMap((b: any) => [b.booking_code, b.customer_number].filter(Boolean).map((x: any) => String(x).toLowerCase()))
    );
    const derivedFromInvoices: any[] = [];
    (invoices || []).forEach((inv: any) => {
      if (!inv) return;
      const bCode = String(inv.booking_code || '').trim();
      const cNum = String(inv.customer_number || '').trim();
      const key = (bCode || cNum).toLowerCase();
      if (!key || seenKeys.has(key)) return;
      if (recycledItems && recycledItems.some((r: any) => r.id === bCode || r.originalData?.booking_code === bCode)) return;
      seenKeys.add(key);
      if (bCode) seenKeys.add(bCode.toLowerCase());
      if (cNum) seenKeys.add(cNum.toLowerCase());
      derivedFromInvoices.push({
        id: bCode || `BKG-INV-${inv.id}`,
        booking_code: bCode || `SRM-BKG-2026-INV`,
        customer_name: inv.customer_name || 'Customer',
        customer_number: cNum,
        customer_mobile: inv.customer_mobile || '',
        project_name: inv.property_title || '',
        status: 'REGISTER_DONE',
        registered: true
      });
    });

    return [...matched, ...derivedFromInvoices];
  }, [allCombinedBookings, invoices, recycledItems]);

  const pendingApprovalBookings = (allCombinedBookings || []).filter((b: any) => 
    b.approval_status === 'APPROVED_LOCKED' && b.approval_status !== 'REGISTER_DONE' && !b.registered && !registeredDoneBookings.some((rb: any) => rb.booking_code === b.booking_code)
  );

  const activePendingBookings = (allCombinedBookings || []).filter((b: any) => 
    !registeredDoneBookings.some((rb: any) => rb.booking_code === b.booking_code || (rb.id && b.id && rb.id === b.id))
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* CATEGORY HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: windowWidth <= 640 ? '1.1rem' : '1.4rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BookmarkCheck size={windowWidth <= 640 ? 20 : 24} color="#38bdf8" /> Property Unit Booking Management & Token Vault
          </h2>
          <p style={{ fontSize: windowWidth <= 640 ? '0.78rem' : '0.85rem', color: isLight ? '#64748b' : '#94a3b8' }}>Register new property unit bookings, lock units, record token advances, manage manager approvals, and issue Allotment Letters.</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', width: windowWidth <= 640 ? '100%' : 'auto' }}>
          <button 
            onClick={() => setShowNewBookingModal(true)}
            style={{ width: windowWidth <= 640 ? '100%' : 'auto', justifyContent: 'center', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)' }}
          >
            <BookmarkCheck size={16} /> + Register New Unit Booking
          </button>
        </div>
      </div>

      {/* SUB-TAB SELECTOR BAR */}
      <div style={{ display: 'flex', gap: '10px', borderBottom: isLight ? '2px solid #e2e8f0' : '2px solid #334155', paddingBottom: '12px', flexWrap: 'wrap' }}>
        {[
          { id: 'all_bookings', label: `🏢 All Bookings Vault (${activePendingBookings.length})` },
          { id: 'register_done', label: `✅ Registration Done (${registeredDoneBookings.length})` },
          { id: 'booking_approvals', label: `⚖️ Approvals & Token Lock (${pendingApprovalBookings.length})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              if (tab.id === 'register_done') {
                if (setBillingInvoiceCategory) setBillingInvoiceCategory('DEVELOPER');
                if (setActiveTab) setActiveTab('billing_management');
              } else {
                setActiveBookingSubTab(tab.id as any);
              }
            }}
            style={{
              flex: windowWidth <= 640 ? '1 1 100%' : '1 1 auto',
              padding: '10px 18px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontWeight: '800',
              textAlign: 'center',
              background: activeBookingSubTab === tab.id ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : (isLight ? '#f1f5f9' : '#0f172a'),
              color: activeBookingSubTab === tab.id ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
              boxShadow: activeBookingSubTab === tab.id ? '0 4px 12px rgba(2, 132, 199, 0.3)' : 'none'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: ALL BOOKINGS VAULT */}
      {activeBookingSubTab === 'all_bookings' && (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: windowWidth <= 640 ? '12px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>📋 Master Property Unit Booking Vault</h3>
              <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Central database of confirmed unit bookings, token advance receipts, and allotment statuses.</p>
            </div>
          </div>

          <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                  <th style={{ padding: '12px' }}>Booking Code & Date</th>
                  <th style={{ padding: '12px' }}>Customer Name & Contact</th>
                  <th style={{ padding: '12px' }}>Project, Builder & Unit Details</th>
                  <th style={{ padding: '12px' }}>Agreement Value & Advance Token</th>
                  <th style={{ padding: '12px' }}>Payment Mode & Ref</th>
                  <th style={{ padding: '12px' }}>Channel Partner Brokerage</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Approval Status</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activePendingBookings.map((b: any) => (
                  <tr key={b.id} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                    <td style={{ padding: '12px' }}>
                      <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '2px 8px', borderRadius: '6px', display: 'inline-block' }}>
                        🆔 {b.booking_code}
                      </span>
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                        📅 {b.booking_date}
                      </div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.9rem' }}>{b.customer_name}</strong>
                      <br /><span style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace' }}>{b.customer_mobile}</span>
                      <div style={{ fontSize: '0.72rem', color: '#38bdf8', fontFamily: 'monospace' }}>{b.customer_number}</div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <strong style={{ color: '#fbbf24', fontSize: '0.88rem' }}>🏢 {b.project_name}</strong>
                      <div style={{ marginTop: '3px', marginBottom: '3px' }}>
                        <span style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', color: '#38bdf8', fontSize: '0.72rem', fontWeight: '900', padding: '2px 7px', borderRadius: '4px', fontFamily: 'monospace', display: 'inline-block' }}>
                          🏢 Property Code: {b.property_code || b.propertyCode || (properties || []).find((p: any) => (p.title && b.project_name && p.title.toLowerCase().trim() === b.project_name.toLowerCase().trim()) || (p.property_title && b.project_name && p.property_title.toLowerCase().trim() === b.project_name.toLowerCase().trim()))?.property_code || 'SRM-PROP-2026-000001'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700', marginTop: '2px' }}>
                        {b.developer_name} • {b.tower_unit}
                      </div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <span style={{ color: '#4ade80', fontWeight: '900', fontSize: '0.9rem' }}>{b.agreement_value}</span>
                      <div style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: '800', marginTop: '2px' }}>
                        💸 Advance Paid: ₹{Number(b.token_amount).toLocaleString('en-IN')}
                      </div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <span style={{ background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8', padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800' }}>
                        💳 {b.payment_mode}
                      </span>
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontFamily: 'monospace', marginTop: '2px' }}>
                        Ref: {b.payment_ref}
                      </div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      <span style={{ color: '#22c55e', fontWeight: '900', fontSize: '0.82rem' }}>💰 {b.brokerage_rate || '2.0%'} Brokerage</span>
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                        Earned: ₹{Number(b.brokerage_amount || 168000).toLocaleString('en-IN')}
                      </div>
                    </td>

                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <span style={{ background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', border: '1px solid #22c55e', padding: '4px 10px', borderRadius: '20px', fontWeight: '900', fontSize: '0.75rem', display: 'inline-block' }}>
                        ✓ {b.approval_status || 'APPROVED_LOCKED'}
                      </span>
                    </td>

                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button 
                          onClick={() => setShowAllotmentModal({ open: true, booking: b })} 
                          style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          📄 Allotment PDF
                        </button>
                        <button 
                          onClick={() => {
                            setEditBookingForm({
                              ...b,
                              agreement_value_input: b.agreement_value_num || String(b.agreement_value || '').replace(/\D/g, '') || '',
                              token_amount_input: b.token_amount || 100000
                            });
                            setShowEditBookingModal(b);
                          }} 
                          style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 6px rgba(245, 158, 11, 0.3)' }}
                          title="Edit booking particulars and customer details"
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                        <button 
                          onClick={() => handleTransferToBilling(b)} 
                          style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '900', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 6px rgba(16, 185, 129, 0.3)' }}
                          title="Confirm unit registration done, generate Tax Invoice, and transfer to Billing Management"
                        >
                          <CheckCircle2 size={13} /> Registration Done
                        </button>
                        {isSuperAdmin && (
                          <button 
                            onClick={() => {
                              if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete Booking record ${b.booking_code || b.id} for ${b.customer_name || 'Customer'}? It will be moved to Recycle Bin.`)) {
                                if (onRecycleItem) {
                                  onRecycleItem({
                                    id: b.id || `BKG-${Date.now()}`,
                                    title: `Booking - ${b.customer_name || 'Client'} (${b.booking_code || b.id})`,
                                    category: 'Booking',
                                    originalLocation: 'Booking & Allotment Vault',
                                    details: `Project: ${b.project_name || 'N/A'}, Unit: ${b.unit_number || 'N/A'}`,
                                    originalData: b
                                  });
                                }
                                const updatedBookings = (bookings || []).filter((item: any) => {
                                  if (b.id && item.id === b.id) return false;
                                  if (b.booking_code && item.booking_code === b.booking_code) return false;
                                  if (b.customer_number && b.property_code && item.customer_number === b.customer_number && item.property_code === b.property_code) return false;
                                  return true;
                                });
                                if (setBookings) {
                                  setBookings(updatedBookings);
                                }
                                if (syncAllToMongoDB) {
                                  syncAllToMongoDB({ bookings: updatedBookings });
                                }
                                alert(`🗑️ Booking record ${b.booking_code || b.id} moved to Recycle Bin.`);
                              }
                            }}
                            style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                            title="Move booking record to Recycle Bin"
                          >
                            🗑️ Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: BOOKING APPROVALS & TOKEN LOCK */}
      {activeBookingSubTab === 'booking_approvals' && (
        <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>⚖️ Manager Token Verification & Unit Lock Approval Queue</h3>
          <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #22c55e', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h4 style={{ color: '#4ade80', fontWeight: '900' }}>✓ All Current Bookings Verified & Locked</h4>
              <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Token advance payments verified by finance manager. Locked inventory units will not be available for other prospects.</p>
            </div>
            <span style={{ background: '#22c55e', color: '#ffffff', padding: '6px 14px', borderRadius: '20px', fontWeight: '900', fontSize: '0.8rem' }}>
              LOCKING SYSTEM ACTIVE
            </span>
          </div>
        </div>
      )}



      {/* MODAL: EDIT BOOKING DETAILS */}
      {showEditBookingModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: windowWidth <= 640 ? '8px' : '20px' }}>
          <div className="custom-modal-scrollbar" style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #38bdf8', borderRadius: '16px', width: windowWidth <= 640 ? '98vw' : windowWidth <= 1024 ? '95vw' : '650px', maxWidth: '96vw', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', padding: windowWidth <= 640 ? '14px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Edit3 size={20} color="#38bdf8" /> Edit Property Unit Booking ({showEditBookingModal.booking_code})
                </h3>
                <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Update customer booking parameters, property details, and locked financial values.</p>
              </div>
              <button onClick={() => setShowEditBookingModal(null)} style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.2rem', cursor: 'pointer', fontWeight: '900' }}>✕</button>
            </div>

            <form onSubmit={handleSaveEditBooking} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Name *</label>
                  <input type="text" value={editBookingForm.customer_name || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, customer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Mobile *</label>
                  <input type="text" value={editBookingForm.customer_mobile || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, customer_mobile: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Project Name *</label>
                  <input type="text" value={editBookingForm.project_name || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, project_name: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer / Builder *</label>
                  <input type="text" value={editBookingForm.developer_name || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, developer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Tower, Floor & Unit Number *</label>
                <input type="text" value={editBookingForm.tower_unit || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, tower_unit: e.target.value })} placeholder="e.g. Block A - Unit 302" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Total Agreement Value (₹) *</label>
                  <input type="number" value={editBookingForm.agreement_value_input || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, agreement_value_input: e.target.value })} placeholder="Agreement Value" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Advance Token Amount Paid (₹) *</label>
                  <input type="number" value={editBookingForm.token_amount_input !== undefined ? editBookingForm.token_amount_input : ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, token_amount_input: e.target.value })} placeholder="100000" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Payment Mode *</label>
                  <select value={editBookingForm.payment_mode || 'UPI / Online Bank Transfer'} onChange={(e) => setEditBookingForm({ ...editBookingForm, payment_mode: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <option value="UPI / Online Bank Transfer">UPI / Online Bank Transfer</option>
                    <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                    <option value="Cheque / RTGS">Cheque / RTGS</option>
                    <option value="Credit Card / POS">Credit Card / POS</option>
                    <option value="Cash Token Advance">Cash Token Advance</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Payment Reference / Transaction ID</label>
                  <input type="text" value={editBookingForm.payment_ref || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, payment_ref: e.target.value })} placeholder="TXN-SRM-576683" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Sales Executive</label>
                  <input type="text" value={editBookingForm.sales_executive || ''} onChange={(e) => setEditBookingForm({ ...editBookingForm, sales_executive: e.target.value })} placeholder="Ramesh Pawar" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Approval Status</label>
                  <select value={editBookingForm.approval_status || 'APPROVED_LOCKED'} onChange={(e) => setEditBookingForm({ ...editBookingForm, approval_status: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: '#4ade80', fontWeight: '800', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <option value="APPROVED_LOCKED">✓ APPROVED_LOCKED</option>
                    <option value="PENDING_MANAGER_APPROVAL">⏳ PENDING_MANAGER_APPROVAL</option>
                    <option value="REGISTER_DONE">🏆 REGISTER_DONE</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
                <button type="button" onClick={() => setShowEditBookingModal(null)} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '800', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '6px', fontWeight: '900', cursor: 'pointer' }}>✓ Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNewBookingModal && (
        <>
          {isNewBookingModalMinimized && (
            <div
              style={{
                position: 'fixed',
                bottom: '20px',
                right: '20px',
                zIndex: 10050,
                background: isLight ? '#ffffff' : '#0f172a',
                border: '2px solid #38bdf8',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
                maxWidth: '420px'
              }}
            >
              <span style={{ fontSize: '1.2rem' }}>🏢</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: '900', color: '#38bdf8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  REGISTER UNIT BOOKING (MINIMIZED)
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: '700', color: isLight ? '#0f172a' : '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {newBookingForm.customer_name || 'New Booking'}{newBookingForm.project_name ? ` · ${newBookingForm.project_name}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewBookingModalMinimized(false)}
                style={{
                  background: '#0284c7',
                  color: '#ffffff',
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
              <button
                type="button"
                onClick={() => {
                  setShowNewBookingModal(false);
                  setIsNewBookingModalMinimized(false);
                }}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '1rem', cursor: 'pointer', fontWeight: '900', flexShrink: 0 }}
              >
                ✕
              </button>
            </div>
          )}

          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(6px)', display: isNewBookingModalMinimized ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: windowWidth <= 640 ? '8px' : '20px' }}>
            <div className="custom-modal-scrollbar" style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #38bdf8', borderRadius: '16px', width: windowWidth <= 640 ? '98vw' : windowWidth <= 1024 ? '95vw' : '650px', maxWidth: '96vw', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', padding: windowWidth <= 640 ? '14px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: windowWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    🏢 Register New Property Unit Booking & Lock Token Advance
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Generate official booking code, record advance token payment, and lock unit in inventory board.</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  <button
                    type="button"
                    title="Minimize container"
                    onClick={() => setIsNewBookingModalMinimized(true)}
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
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewBookingModal(false);
                      setIsNewBookingModalMinimized(false);
                    }}
                    style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.2rem', cursor: 'pointer', fontWeight: '900' }}
                  >
                    ✕
                  </button>
                </div>
              </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const newBkgCode = generateNextBookingCode ? generateNextBookingCode() : `SRM-BKG-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
              const tokAmt = Number(newBookingForm.token_amount || 500000);
              const agrValNum = Number(newBookingForm.agreement_value || 8400000);
              const brokAmt = Math.round(agrValNum * 0.02);

              const cleanMob = String(newBookingForm.customer_mobile || '').replace(/\D/g, '').slice(-10);
              const matchedCust = (customers || []).find((c: any) =>
                (newBookingForm.customer_number && c.customer_number === newBookingForm.customer_number) ||
                (cleanMob && c.mobile && String(c.mobile).replace(/\D/g, '').slice(-10) === cleanMob) ||
                (newBookingForm.customer_name && (c.name || c.full_name || '').toLowerCase() === newBookingForm.customer_name.toLowerCase())
              );
              const formPropCode = String((newBookingForm as any).property_code || '').trim().toLowerCase();
              const matchedProp = (properties || []).find((p: any) =>
                (formPropCode && String(p.property_code || p.code || p.id || '').trim().toLowerCase() === formPropCode) ||
                (!formPropCode && newBookingForm.property_title && (p.title || '').toLowerCase() === newBookingForm.property_title.toLowerCase()) ||
                (!formPropCode && newBookingForm.project_name && (p.title || '').toLowerCase().includes(newBookingForm.project_name.toLowerCase()))
              );
              const resolvedCustNum = newBookingForm.customer_number || matchedCust?.customer_number || '';
              const resolvedPropCode = (newBookingForm as any).property_code || matchedProp?.property_code || matchedProp?.code || matchedProp?.id || '';

              const newBkgObj = {
                id: newBkgCode || `BKG-${Date.now()}`,
                booking_code: newBkgCode,
                customer_name: newBookingForm.customer_name,
                customer_number: resolvedCustNum,
                customer_mobile: newBookingForm.customer_mobile,
                project_name: newBookingForm.project_name,
                developer_name: newBookingForm.developer_name || matchedProp?.developer || '',
                property_title: newBookingForm.property_title || newBookingForm.project_name,
                property_code: resolvedPropCode,
                propertyCode: resolvedPropCode,
                tower_unit: newBookingForm.tower_unit,
                agreement_value: '₹' + agrValNum.toLocaleString('en-IN'),
                agreement_value_num: agrValNum,
                token_amount: tokAmt,
                payment_mode: newBookingForm.payment_mode,
                payment_ref: newBookingForm.payment_ref,
                booking_date: new Date().toISOString().split('T')[0],
                sales_executive: newBookingForm.sales_executive,
                brokerage_rate: '2.0%',
                brokerage_amount: brokAmt,
                approval_status: 'APPROVED_LOCKED',
                status: 'CONFIRMED'
              };

              const updatedBookings = [newBkgObj, ...(bookings || [])];
              if (setBookings) setBookings(updatedBookings);

              // Update ONLY the exact matching property_code status to BOOKED in Project Management + MongoDB
              let updatedProps: any[] = [];
              if (setProperties && properties && properties.length > 0 && resolvedPropCode) {
                const targetCode = String(resolvedPropCode).trim().toLowerCase();
                updatedProps = properties.map((p: any) => {
                  const pCode = String(p.property_code || p.code || p.id || '').trim().toLowerCase();
                  if (pCode && pCode === targetCode) {
                    return { ...p, status: 'BOOKED', listing_status: 'BOOKED', updated_at: new Date().toISOString() };
                  }
                  return p;
                });
                setProperties(updatedProps);
              }

              setShowNewBookingModal(false);
              if (syncAllToMongoDB) {
                await syncAllToMongoDB({
                  bookings: updatedBookings,
                  ...(updatedProps.length > 0 ? { properties: updatedProps } : {})
                });
              }
              alert(`🎉 Property Unit Booking ${newBkgCode} registered & saved to MongoDB successfully!`);
            }} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Name *</label>
                  <input type="text" value={newBookingForm.customer_name} onChange={(e) => setNewBookingForm({ ...newBookingForm, customer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Mobile *</label>
                  <input type="text" value={newBookingForm.customer_mobile} onChange={(e) => setNewBookingForm({ ...newBookingForm, customer_mobile: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Project Name *</label>
                  <input type="text" value={newBookingForm.project_name} onChange={(e) => setNewBookingForm({ ...newBookingForm, project_name: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer / Builder *</label>
                  <input type="text" value={newBookingForm.developer_name} onChange={(e) => setNewBookingForm({ ...newBookingForm, developer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Tower, Floor & Unit Number *</label>
                <input type="text" value={newBookingForm.tower_unit} onChange={(e) => setNewBookingForm({ ...newBookingForm, tower_unit: e.target.value })} placeholder="e.g. Tower A - Unit A-504 (3BHK)" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Total Agreement Value (₹) *</label>
                  <input type="number" value={newBookingForm.agreement_value} onChange={(e) => setNewBookingForm({ ...newBookingForm, agreement_value: e.target.value })} placeholder="8400000" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Advance Token Amount Paid (₹) *</label>
                  <input type="number" value={newBookingForm.token_amount} onChange={(e) => setNewBookingForm({ ...newBookingForm, token_amount: e.target.value })} placeholder="500000" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Payment Mode *</label>
                  <select value={newBookingForm.payment_mode} onChange={(e) => setNewBookingForm({ ...newBookingForm, payment_mode: e.target.value })} style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                    <option value="Cheque / RTGS">Cheque / RTGS</option>
                    <option value="UPI / Online Transfer">UPI / Online Transfer</option>
                    <option value="Credit Card / POS">Credit Card / POS</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Payment Reference / Transaction ID *</label>
                  <input type="text" value={newBookingForm.payment_ref} onChange={(e) => setNewBookingForm({ ...newBookingForm, payment_ref: e.target.value })} placeholder="NEFT-AXIS-994821" style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem' }} required />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
                <button type="button" onClick={() => { setShowNewBookingModal(false); setIsNewBookingModalMinimized(false); }} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '800', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '6px', fontWeight: '900', cursor: 'pointer' }}>✓ Register Booking & Lock Unit</button>
              </div>
            </form>
          </div>
        </div>
        </>
      )}

      {showAllotmentModal && showAllotmentModal.open && showAllotmentModal.booking && (() => {
        const bkg = showAllotmentModal.booking || {};
        const parseNum = (val: any, fallback = 0): number => {
          if (typeof val === 'number') return isNaN(val) ? fallback : val;
          if (!val) return fallback;
          const clean = String(val).replace(/[^0-9.]/g, '');
          const parsed = parseFloat(clean);
          return isNaN(parsed) ? fallback : parsed;
        };

        const agreeValNum = parseNum(bkg.agreement_value_num || bkg.agreement_value || bkg.agreementValue, 0);
        const tokenValNum = parseNum(bkg.token_amount || bkg.tokenAmount, 100000);
        const balanceValNum = Math.max(0, agreeValNum - tokenValNum);
        const tokenInWordsStr = numberToWordsIndian(tokenValNum);

        const bkgCode = (() => {
          const rawCode = bkg.booking_code || bkg.bookingCode;
          if (!rawCode) {
            const idx = Array.isArray(bookings)
              ? bookings.findIndex((item: any) => item && (item.id === bkg.id || item.booking_code === bkg.booking_code || (item.customer_name === bkg.customer_name && item.project_name === bkg.project_name)))
              : -1;
            const seq = idx >= 0 ? idx + 1 : 1;
            return `SRM-BKG-2026-${String(seq).padStart(6, '0')}`;
          }
          return rawCode;
        })();
        const bkgDate = bkg.booking_date || bkg.created_date || new Date().toISOString().split('T')[0];

        const activeT = {
          headerBg: '#ffffff',
          headerBorder: '#ca8a04',
          logoBg: '#ffffff',
          logoBorder: '#fde047',
          accentText: '#ca8a04',
          cardBg: '#fefce8',
          cardBorder: '#fde047',
          cardTitle: '#ca8a04',
          subHeaderBg: '#fef9c3',
          subHeaderBorder: '#fde047',
          subHeaderTitle: '#854d0e',
          subHeaderLink: '#ca8a04',
          tableHeader: 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)',
          totalBorder: '#ca8a04',
          footerBg: '#fefce8',
          footerBorder: '#ca8a04',
          footerText: '#713f12',
          legalBg: '#713f12',
          legalText: '#fef08a',
          btnBg: 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)',
          modalBorder: '#ca8a04'
        };

        return (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px' }}>
          <style>{`
            @media print {
              @page {
                size: A4 portrait;
                margin: 0mm;
              }
              html, body {
                background: #ffffff !important;
                color: #0f172a !important;
                margin: 0 !important;
                padding: 0 !important;
                width: 100% !important;
                height: 100vh !important;
                max-height: 100vh !important;
                overflow: hidden !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
              }
              body * {
                visibility: hidden !important;
              }
              .printable-booking-allotment, .printable-booking-allotment * {
                visibility: visible !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
                box-sizing: border-box !important;
              }
              .printable-booking-allotment {
                position: fixed !important;
                left: 0 !important;
                top: 0 !important;
                right: 0 !important;
                bottom: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
                height: 100% !important;
                max-height: 100vh !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                background: #ffffff !important;
                color: #0f172a !important;
                page-break-before: avoid !important;
                page-break-after: avoid !important;
                page-break-inside: avoid !important;
                break-before: avoid !important;
                break-after: avoid !important;
                break-inside: avoid !important;
                overflow: hidden !important;
                border-radius: 0 !important;
                transform: none !important;
              }
              .no-print {
                display: none !important;
                height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
              }
            }
          `}</style>

          <div className="printable-booking-allotment" style={{ background: '#ffffff', color: '#0f172a', borderRadius: '20px', width: '100%', maxWidth: '840px', maxHeight: '92vh', overflowY: 'auto', padding: '0', display: 'flex', flexDirection: 'column', border: `2px solid ${activeT.modalBorder}`, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
            
            {/* 🌟 CLEAN WHITE & GOLDEN YELLOW HEADER BANNER */}
            <div style={{ background: activeT.headerBg, padding: '20px 24px', borderBottom: `3px solid ${activeT.headerBorder}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              
              {/* LEFT COLUMN: BADGE, TITLE, ADDRESS, SYSTEM SUB-HEADER */}
              <div style={{ flex: 1, minWidth: '320px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ background: '#0f172a', color: '#ffffff', padding: '3px 10px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                    OFFICIAL UNIT ALLOTMENT & ADVANCE RECEIPT
                  </span>
                  <span style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>
                    STATUS: {bkg.approval_status || 'APPROVED_LOCKED'}
                  </span>
                </div>

                {/* LOGO BESIDE COMPANY NAME */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '2px' }}>
                  <div style={{ background: activeT.logoBg || '#ffffff', border: `2px solid ${activeT.logoBorder || '#fde047'}`, padding: '4px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '46px', height: '46px', boxShadow: '0 2px 8px rgba(0,0,0,0.12)', flexShrink: 0 }}>
                    <img src="/swaramayi-logo.png" alt="Swaramayi Logo" style={{ width: '36px', height: '36px', objectFit: 'contain' }} onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png'; }} />
                  </div>

                  <h1 style={{ fontSize: '1.45rem', fontWeight: '900', color: '#0f172a', margin: 0, letterSpacing: '-0.3px', textTransform: 'uppercase' }}>
                    SWARAMAYI REAL ESTATE MARKETING
                  </h1>
                </div>

                <div style={{ fontSize: '0.74rem', color: '#475569', lineHeight: '1.4' }}>
                  4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129 • Phone: +91 89021 30791 • RERA Reg No: WBRERA/A/NOR/2025/000737
                </div>

                <div style={{ fontSize: '0.73rem', fontWeight: '800', color: activeT.accentText, borderTop: '1px solid #e2e8f0', paddingTop: '4px', marginTop: '2px' }}>
                  Enterprise Real Estate Operating System • Official Property Allotment & Settlement Record
                </div>
              </div>

              {/* RIGHT COLUMN: VIBRANT GREEN BOOKING CODE BADGE & DATE */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                <div style={{ background: '#22c55e', color: '#ffffff', padding: '6px 14px', borderRadius: '8px', fontSize: '0.95rem', fontWeight: '900', fontFamily: 'monospace', letterSpacing: '0.5px', boxShadow: '0 2px 8px rgba(34, 197, 94, 0.35)' }}>
                  {bkgCode}
                </div>

                <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: '700' }}>
                  📅 Date: <strong style={{ color: '#0f172a' }}>{bkgDate}</strong>
                </div>
              </div>

            </div>

            {/* MODAL MAIN CONTENT CONTAINER */}
            <div style={{ padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              
              {/* CORPORATE CONTACT & ADDRESS SUB-HEADER BANNER */}
              <div style={{ background: activeT.subHeaderBg, border: `1px solid ${activeT.subHeaderBorder}`, borderRadius: '10px', padding: '10px 14px', fontSize: '0.73rem', color: activeT.subHeaderTitle, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <div>
                  🏛️ <strong>Issuing Enterprise Branch:</strong> <span style={{ fontWeight: '900', color: activeT.cardTitle }}>{bkg.branch_name || 'Head Office (Kolkata)'}</span>
                  <span style={{ margin: '0 8px', opacity: 0.5 }}>|</span>
                  🏢 <strong>Registered Corporate Office:</strong> 4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, North 24 Parganas, Madhyamgram, Kolkata - 700129
                </div>
                <div style={{ display: 'flex', gap: '10px', fontWeight: '700', color: activeT.subHeaderLink, flexWrap: 'wrap' }}>
                  <span>🆔 WBRERA: WBRERA/A/NOR/2025/000737</span>
                  <span>📧 Email: avishek@swaramayi.info</span>
                  <span>📱 Phone: +91 89021 30791</span>
                  <span>🌐 Web: https://web.swaramayi.info</span>
                </div>
              </div>

              {/* TWO-COLUMN INFORMATIONAL CARDS */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                
                {/* CARD 1: ALLOTTEE & CUSTOMER DETAILS */}
                <div style={{ background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem' }}>
                  <div style={{ borderBottom: `1px solid ${activeT.cardBorder}`, paddingBottom: '4px', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.9rem' }}>👤</span>
                    <strong style={{ color: activeT.cardTitle, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>ALLOTTEE & CUSTOMER DETAILS</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Issuing Branch:</span>
                    <strong style={{ color: activeT.cardTitle }}>{bkg.branch_name || 'Head Office (Kolkata)'}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Billed / Allotted To:</span>
                    <strong style={{ color: '#0f172a' }}>{bkg.customer_name}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Customer ID:</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: '700' }}>{bkg.customer_number || 'N/A'}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Contact Phone:</span>
                    <strong>{bkg.customer_mobile || ''}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Email Address:</span>
                    <span>{bkg.customer_email || ''}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Sales Executive:</span>
                    <strong style={{ color: '#0f172a' }}>{bkg.sales_executive || 'Ramesh Pawar'}</strong>
                  </div>

                  <div style={{ borderTop: `1px solid ${activeT.cardBorder}`, paddingTop: '4px', marginTop: '2px' }}>
                    <span style={{ color: '#64748b', display: 'block', marginBottom: '1px' }}>Customer Address:</span>
                    <div style={{ fontWeight: '600', color: '#1e293b' }}>{bkg.customer_address || 'Jessore Road, Barasat, Kolkata, West Bengal - 700124'}</div>
                  </div>
                </div>

                {/* CARD 2: ALLOTTED PROPERTY & FINANCIAL DETAILS */}
                <div style={{ background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem' }}>
                  <div style={{ borderBottom: `1px solid ${activeT.cardBorder}`, paddingBottom: '4px', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.9rem' }}>🏠</span>
                    <strong style={{ color: activeT.cardTitle, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>ALLOTTED PROPERTY & FINANCIAL DETAILS</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Property Code:</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: '700' }}>{bkg.property_code || 'N/A'}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Project Title:</span>
                    <strong style={{ color: '#0f172a' }}>{bkg.project_name || bkg.property_title || ''}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Developer / Builder:</span>
                    <strong>{bkg.developer_name || ''}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Allotted Unit / Tower:</span>
                    <strong style={{ color: activeT.cardTitle, fontSize: '0.85rem' }}>{bkg.tower_unit || ''}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Approval & Lock Status:</span>
                    <span style={{ background: '#22c55e', color: '#ffffff', padding: '1px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>✓ {bkg.approval_status || 'APPROVED_LOCKED'}</span>
                  </div>

                  <div style={{ borderTop: `1px solid ${activeT.cardBorder}`, paddingTop: '4px', marginTop: '2px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#64748b' }}>Total Agreement Value:</span>
                      <strong style={{ color: activeT.cardTitle, fontSize: '0.86rem' }}>₹{agreeValNum.toLocaleString('en-IN')}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#64748b' }}>Advance Token Paid:</span>
                      <strong style={{ color: '#16a34a' }}>₹{tokenValNum.toLocaleString('en-IN')}</strong>
                    </div>
                  </div>
                </div>

              </div>

              {/* PARTICULARS & ADVANCE TOKEN PAYMENT TABLE */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', border: `1px solid ${activeT.cardBorder}`, borderRadius: '8px', overflow: 'hidden' }}>
                <thead>
                  <tr style={{ background: activeT.tableHeader, color: '#ffffff' }}>
                    <th style={{ padding: '9px 12px', textAlign: 'left', fontWeight: '800' }}>Description of Allotment Particulars</th>
                    <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800' }}>Agreement Value (₹)</th>
                    <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800' }}>Token Amount Paid (₹)</th>
                    <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800' }}>Payment Mode & TXN Ref</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ background: '#ffffff' }}>
                    <td style={{ padding: '10px 12px', borderBottom: `1px solid ${activeT.cardBorder}` }}>
                      <strong style={{ fontSize: '0.84rem', color: '#0f172a' }}>Advance Booking Token Payment for {bkg.project_name || 'Property'} ({bkg.tower_unit || 'Unit 302'})</strong>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                        Official Inventory Unit Lock & Registration Processing Advance
                      </div>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', borderBottom: `1px solid ${activeT.cardBorder}`, fontWeight: '700' }}>
                      ₹{agreeValNum.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', borderBottom: `1px solid ${activeT.cardBorder}`, fontWeight: '900', color: '#16a34a', fontSize: '0.98rem' }}>
                      ₹{tokenValNum.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', borderBottom: `1px solid ${activeT.cardBorder}`, color: '#475569', fontSize: '0.78rem' }}>
                      <div>{bkg.payment_mode || 'UPI / Online Bank Transfer'}</div>
                      <div style={{ fontFamily: 'monospace', fontWeight: '700', color: '#0284c7' }}>{bkg.payment_ref || 'TXN-SRM-576683'}</div>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* TAX BREAKDOWN & AMOUNT IN WORDS SUMMARY */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px' }}>
                
                <div style={{ flex: 1, background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ color: '#64748b', fontWeight: '800' }}>Advance Token Amount Paid (in words):</span>
                  <strong style={{ color: activeT.cardTitle, fontSize: '0.84rem', fontStyle: 'italic' }}>
                    {tokenInWordsStr}
                  </strong>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '4px', borderTop: `1px dashed ${activeT.cardBorder}`, paddingTop: '4px' }}>
                    ℹ Unit {bkg.tower_unit || 'Unit 302'} in {bkg.project_name || 'Project'} is LOCKED & RESERVED for {bkg.customer_name}. Balance payable as per developer payment schedule.
                  </div>
                </div>

                <div style={{ width: '330px', background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Total Agreement Value:</span>
                    <strong>₹{agreeValNum.toLocaleString('en-IN')}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Less Advance Token Paid:</span>
                    <strong style={{ color: '#16a34a' }}>- ₹{tokenValNum.toLocaleString('en-IN')}</strong>
                  </div>

                  <div style={{ borderTop: `2px solid ${activeT.totalBorder}`, paddingTop: '6px', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: '900', color: '#0f172a', fontSize: '0.82rem' }}>BALANCE AGREEMENT PAYABLE:</span>
                    <strong style={{ color: activeT.cardTitle, fontSize: '1.15rem', fontWeight: '900' }}>
                      ₹{balanceValNum.toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

              </div>

              {/* 🛡️ LUXURY FOOTER CARD (BANKING DETAILS & DIGITAL SIGNATURE) */}
              <div style={{ background: activeT.footerBg, border: `1px solid ${activeT.cardBorder}`, borderTop: `3px solid ${activeT.footerBorder}`, borderRadius: '12px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: activeT.cardTitle, fontWeight: '900', letterSpacing: '0.5px', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    🏦 OFFICIAL BANK ACCOUNT DETAILS FOR ALLOTMENT SETTLEMENT
                  </span>
                  <div style={{ fontWeight: '800', color: activeT.footerText, fontSize: '0.8rem', marginTop: '3px' }}>
                    {(bankDetails && bankDetails[0]?.bank_name) || 'KOTAK Bank'} • A/C: <span style={{ fontFamily: 'monospace' }}>{(bankDetails && bankDetails[0]?.account_number) || '7950182077'}</span> • IFSC: <span style={{ fontFamily: 'monospace' }}>{(bankDetails && bankDetails[0]?.ifsc_code) || 'KKBK0000323'}</span> • UPI ID: {(bankDetails && bankDetails[0]?.upi_id) || '9432328947@kotak'}
                  </div>
                </div>

                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
                  <span style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle2 size={15} color="#16a34a" /> AUTHORIZED DIGITAL SIGNATURE
                  </span>
                  <div style={{ background: '#ffffff', border: `1px solid ${activeT.cardBorder}`, padding: '3px 8px', borderRadius: '6px', fontSize: '0.68rem', color: activeT.footerText, fontFamily: 'monospace', fontWeight: '700' }}>
                    SHA256-BKG-STAMP-#904128
                  </div>
                </div>
              </div>

              {/* 🔒 BOTTOM SLIM LEGAL BAR */}
              <div style={{ background: activeT.legalBg, color: activeT.legalText, padding: '8px 14px', borderRadius: '8px', textAlign: 'center', fontSize: '0.7rem', fontWeight: '600' }}>
                🔒 Official Computer-Generated Property Unit Allotment Letter & Advance Token Receipt • Swaramayi Real Estate Marketing
              </div>

              {/* ACTION BUTTONS */}
              <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: `1px solid ${activeT.cardBorder}`, paddingTop: '14px' }}>
                <button 
                  onClick={() => {
                    const modalEl = document.querySelector('.printable-booking-allotment');
                    if (modalEl) modalEl.scrollTop = 0;
                    window.print();
                  }} 
                  style={{ background: activeT.btnBg, color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '10px', fontWeight: '900', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)' }}
                >
                  🖨️ Print Allotment PDF
                </button>
                
                <button 
                  onClick={() => setShowAllotmentModal(null)} 
                  style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 22px', borderRadius: '10px', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer' }}
                >
                  Close
                </button>
              </div>

            </div>

          </div>
        </div>
        );
      })()}
    </div>
  );
};
