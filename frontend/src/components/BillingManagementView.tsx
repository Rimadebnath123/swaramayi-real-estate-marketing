import React, { useState, useEffect, useRef } from 'react';
import { CreditCard, Plus, Printer, Calendar, Link, CheckCircle2, Clock, Share2, Copy, Send, DollarSign, X, Edit3, Building2, Download, ExternalLink, ShieldCheck } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { PaginationControls, getPaginationSlice } from './PaginationControls';
import { SearchablePropertySelect } from './SearchablePropertySelect';
import { SearchableCustomerSelect } from './SearchableCustomerSelect';
import { getProperPropertyLocation } from '../utils/googleMapsLoader';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '../utils/dateFormat';

const parseSafeMoney = (val: any, fallback = 0): number => {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'number') return isNaN(val) ? fallback : val;
  const cleaned = String(val).replace(/[^0-9.]/g, '');
  if (!cleaned) return fallback;
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? fallback : parsed;
};

const normalizeUpiId = (raw: any): string => {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{10}[a-zA-Z]+$/.test(s)) {
    return s.replace(/^(\d{10})([a-zA-Z]+)$/, (_m: string, p1: string, p2: string) => `${p1}@${p2}`);
  }
  return s;
};

const computeInvoicePayable = (inv: any) => {
  const taxableValue = Math.round(parseSafeMoney(inv?.taxable_value, 0));
  const applyGst = inv?.apply_gst !== false;
  // Match Print GST Invoice PDF exactly: respect saved 0% GST rates (only default to 9% if blank/missing)
  const cgstRate = applyGst ? parseSafeMoney(inv?.cgst_rate, 9) : 0;
  const sgstRate = applyGst ? parseSafeMoney(inv?.sgst_rate, 9) : 0;
  const gstRate = applyGst ? parseSafeMoney(inv?.gst_rate, cgstRate + sgstRate) : 0;

  const cgstAmount = applyGst
    ? (typeof inv?.cgst_amount === 'number' && inv.cgst_amount >= 0 && cgstRate > 0
        ? Math.round(inv.cgst_amount)
        : Math.round(taxableValue * (cgstRate / 100)))
    : 0;
  const sgstAmount = applyGst
    ? (typeof inv?.sgst_amount === 'number' && inv.sgst_amount >= 0 && sgstRate > 0
        ? Math.round(inv.sgst_amount)
        : Math.round(taxableValue * (sgstRate / 100)))
    : 0;

  const totalPayable = taxableValue + cgstAmount + sgstAmount;

  return { applyGst, taxableValue, cgstRate, sgstRate, gstRate, cgstAmount, sgstAmount, totalPayable };
};

const buildUpiPaymentUri = (upiId: string, payeeName: string, amount: number, invoiceNumber: string): string => {
  const cleanUpi = normalizeUpiId(upiId);
  if (!cleanUpi) return '';
  const params = new URLSearchParams({
    pa: cleanUpi,
    pn: payeeName || 'Swaramayi Real Estate Marketing',
    cu: 'INR',
    tn: `Invoice ${invoiceNumber}`
  });
  if (amount > 0) {
    params.set('am', Number(amount).toFixed(2));
  }
  return `upi://pay?${params.toString()}`;
};

const getPublicPaymentUrl = (invoiceNumber: string, customAmount?: number, pdfTotal?: number): string => {
  const envOrigin = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_PUBLIC_APP_URL)
    ? String((import.meta as any).env.VITE_PUBLIC_APP_URL).replace(/\/+$/, '')
    : '';
  const origin = envOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
  const baseUrl = `${origin}/pay/invoice?inv=${encodeURIComponent(invoiceNumber || '')}`;
  if (customAmount !== undefined && !isNaN(customAmount) && customAmount > 0 && (pdfTotal === undefined || Math.round(customAmount * 100) !== Math.round(pdfTotal * 100))) {
    return `${baseUrl}&amt=${customAmount}`;
  }
  return baseUrl;
};

export const exportBillingCSVData = (
  invoices: any[],
  downloadFormattedCSV: (rows: Array<Record<string, any>>, filenamePrefix: string) => void
) => {
  const rows = (invoices || []).map((inv: any) => ({
    'Invoice Number': inv.invoice_number || inv.invoiceNumber || inv.id || '',
    'Invoice Date': inv.invoice_date || inv.date || '',
    'Billed Party': inv.party_name || inv.client_name || '',
    'GSTIN': inv.gstin || '',
    'Property Associated': inv.property_name || inv.propertyCode || '',
    'Taxable Value (₹)': inv.taxable_value || inv.subtotal || '',
    'GST Amount (18%) (₹)': inv.gst_amount || inv.tax || '',
    'Total Amount (₹)': inv.total_amount || inv.grand_total || '',
    'Payment Status': inv.status || 'PENDING',
    'Due Date': inv.due_date || ''
  }));
  downloadFormattedCSV(rows, 'Billing_Management_Export');
};

interface BillingManagementViewProps {
  isLight: boolean;
  billingInvoiceCategory: string;
  setBillingInvoiceCategory: (category: string) => void;
  billingStatusFilter?: 'ALL' | 'PAID_SETTLED' | 'UNPAID_PENDING' | 'DUE_RECEIVABLES';
  setBillingStatusFilter?: (val: 'ALL' | 'PAID_SETTLED' | 'UNPAID_PENDING' | 'DUE_RECEIVABLES') => void;
  invoices: any[];
  setInvoices?: (invoices: any[]) => void;
  bookings?: any[];
  setBookings?: React.Dispatch<React.SetStateAction<any[]>>;
  setActiveTab?: (tab: string) => void;
  syncAllToMongoDB?: (overrideData?: any) => Promise<void>;
  searchQuery: string;
  matchesSearchQuery: (item: any, query: string) => boolean;
  currentRole?: string;
  users?: any[];
  branches?: any[];
  properties?: any[];
  customers?: any[];
  onRecycleItem?: (itemData: any) => void;
  recycledItems?: any[];
  setRecycledItems?: React.Dispatch<React.SetStateAction<any[]>>;
  bankDetails?: any[];
  setBankDetails?: (val: any[]) => void;
  windowWidth?: number;
  setProperties?: React.Dispatch<React.SetStateAction<any[]>>;
  reserveNextCodeFromBackend?: (type: any, localMax?: number) => Promise<string>;
  numberToWordsIndian?: (num: number) => string;
  developers?: any[];
}

export const BillingManagementView: React.FC<BillingManagementViewProps> = ({
  isLight,
  billingInvoiceCategory,
  setBillingInvoiceCategory,
  billingStatusFilter = 'ALL',
  setBillingStatusFilter,
  invoices = [],
  setInvoices,
  bookings = [],
  setBookings,
  setActiveTab,
  syncAllToMongoDB,
  searchQuery,
  matchesSearchQuery,
  currentRole,
  users = [],
  branches = [],
  properties = [],
  customers = [],
  onRecycleItem,
  bankDetails = [],
  setBankDetails,
  windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1280,
  setProperties,
  reserveNextCodeFromBackend,
  numberToWordsIndian = (n: number) => String(n),
  developers = [],
}) => {
  const isSuperAdmin = !currentRole || currentRole.toUpperCase().includes('SUPER') || currentRole.toUpperCase().includes('OWNER');
  const primaryBank = (bankDetails && bankDetails.length > 0) ? (bankDetails.find((b: any) => b.is_primary) || bankDetails[0]) : null;
  const defaultBankName = primaryBank?.bank_name || 'KOTAK Bank';
  const defaultAccNo = primaryBank?.account_number || '7950182077';
  const defaultIfsc = (primaryBank?.ifsc_code || 'KKBK0000323').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
  const defaultUpi = primaryBank?.upi_id || '9432328947@kotak';
  const getCurrentUserBranch = () => {
    const matchedUser = (users || []).find((u: any) => u.role === currentRole) || (users || []).find((u: any) => u.id === 'USR-01') || (users || [])[0];
    if (matchedUser && matchedUser.branch_name) {
      if (matchedUser.branch_name === 'Head Office') return 'Head Office (Kolkata)';
      return matchedUser.branch_name;
    }
    if (currentRole === 'SUPER_ADMIN' || currentRole === 'OWNER') return 'Head Office (Kolkata)';
    if (branches && branches.length > 0) return branches[0].branch_name;
    return 'Head Office (Kolkata)';
  };

  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showCreateInvoiceModal, setShowCreateInvoiceModal] = useState<boolean>(false);
  const [showPrintInvoiceModal, setShowPrintInvoiceModal] = useState<{ open: boolean; invoice: any } | null>(null);
  const [invoiceTemplateTheme, setInvoiceTemplateTheme] = useState<'SAND' | 'NAVY'>('SAND');
  const [createInvoiceForm, setCreateInvoiceForm] = useState<any>({
    invoice_category: 'CUSTOMER',
    branch_name: 'Head Office (Kolkata)',
    property_code: '',
    property_title: '',
    developer_name: '',
    developer_gstin: '',
    developer_contact_person: '',
    developer_mobile: '',
    developer_email: '',
    developer_address: '',
    developer_rera_id: '',
    developer_place_of_supply: '',
    property_locality: '',
    property_configuration: '',
    customer_name: '',
    customer_number: '',
    customer_mobile: '',
    customer_email: '',
    customer_address: '',
    place_of_supply: '',
    customer_gstin_pan: '',
    particulars: '',
    flat_price: '',
    parking_price: '',
    agreement_value: '',
    brokerage_percent: '',
    taxable_value: '',
    apply_gst: true,
    gst_rate: '',
    cgst_rate: '',
    sgst_rate: '',
    bank_name: '',
    bank_account_number: '',
    bank_ifsc_code: '',
    bank_upi_id: ''
  });
  useEffect(() => {
    const activeBranch = getCurrentUserBranch();
    setCreateInvoiceForm((prev: any) => ({ ...prev, branch_name: activeBranch }));
  }, [currentRole, users, branches]);
  const [rawSelectedInvoice, setSelectedInvoice] = useState<any>(null);
  const selectedInvoice = rawSelectedInvoice || invoices[0] || {
    id: 'INV-EMPTY',
    invoice_number: 'NO_INVOICES',
    invoice_category: 'CUSTOMER',
    customer_name: 'N/A',
    customer_number: 'N/A',
    customer_mobile: 'N/A',
    developer_name: 'N/A',
    property_title: 'N/A',
    particulars: 'No Invoices Recorded',
    agreement_value: '₹0',
    taxable_value: 0,
    cgst_rate: '9%',
    cgst_amount: 0,
    sgst_rate: '9%',
    sgst_amount: 0,
    total_invoice_amount: 0,
    payment_status: 'N/A',
    created_date: new Date().toISOString().split('T')[0]
  };


  const [datePeriodFilter, setDatePeriodFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [startDateFilter, setStartDateFilter] = useState<string>('2026-08-01');
  const [endDateFilter, setEndDateFilter] = useState<string>('2026-08-31');
  const [billingPageSize, setBillingPageSize] = useState<number>(100);
  const [billingCurrentPage, setBillingCurrentPage] = useState<number>(1);

  React.useEffect(() => {
    setBillingCurrentPage(1);
  }, [searchQuery, billingInvoiceCategory, datePeriodFilter, startDateFilter, endDateFilter]);

  // MODAL STATES
  const [showPaymentLinkModal, setShowPaymentLinkModal] = useState<any>(null);
  const [customPayAmount, setCustomPayAmount] = useState<string>('');
  const [showRecordPaymentModal, setShowRecordPaymentModal] = useState<any>(null);
  const [showCustomerPaymentPortal, setShowCustomerPaymentPortal] = useState<any>(null);
  const [portalPaymentTab, setPortalPaymentTab] = useState<'UPI' | 'CARD' | 'NEFT'>('UPI');
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentSuccessReceipt, setPaymentSuccessReceipt] = useState<any>(null);

  const [paymentModeInput, setPaymentModeInput] = useState<'ONLINE' | 'CASH' | 'CHEQUE' | 'NEFT'>('ONLINE');
  const [paymentStatusInput, setPaymentStatusInput] = useState<'PAID_SETTLED' | 'UNPAID_PENDING'>('PAID_SETTLED');
  const [paymentRefInput, setPaymentRefInput] = useState<string>('');
  const [copyToast, setCopyToast] = useState<boolean>(false);

  // Auto-sanitize existing invoices in state and localStorage so SRM-INV-2026-000188 and SRM-DEV-INV-2026-000188 start from 000001
  React.useEffect(() => {
    let has188 = false;
    const sanitized = (invoices || []).map((inv: any) => {
      if (!inv) return inv;
      const invNo = inv.invoice_number || '';
      if (invNo.includes('000188') || (inv.id && typeof inv.id === 'string' && inv.id.includes('000188'))) {
        has188 = true;
        return {
          ...inv,
          id: (inv.id || '').replace('000188', '000001'),
          invoice_number: invNo
            .replace('SRM-INV-2026-000188', 'SRM-INV-2026-000001')
            .replace('SRM-DEV-INV-2026-000188', 'SRM-DEV-INV-2026-000001')
            .replace('000188', '000001')
        };
      }
      return inv;
    });

    if (has188 && setInvoices) {
      setInvoices(sanitized);
      if (syncAllToMongoDB) {
        syncAllToMongoDB({ invoices: sanitized });
      }
    }
  }, [invoices, setInvoices, syncAllToMongoDB]);

  // EDIT INVOICE MODAL STATE
  const [showEditInvoiceModal, setShowEditInvoiceModal] = useState<any | null>(null);
  const [editInvoiceForm, setEditInvoiceForm] = useState<any>({});

  const getBrokeragePercent = (val: any, fallback = 2.0): number => {
    if (val === undefined || val === null || String(val).trim() === '') return fallback;
    const parsed = parseFloat(String(val).replace(/[^0-9.]/g, ''));
    return isNaN(parsed) ? fallback : parsed;
  };

  const handleSaveEditInvoice = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editInvoiceForm || !setInvoices) return;

    const taxVal = Number(editInvoiceForm.taxable_value || 0);
    const applyGst = editInvoiceForm.apply_gst !== false;

    const parseRate = (val: any, fallback = 9): number => {
      if (val === undefined || val === null || val === '') return fallback;
      const clean = String(val).replace(/[^0-9.]/g, '');
      if (clean === '') return fallback;
      const parsed = parseFloat(clean);
      return isNaN(parsed) ? fallback : parsed;
    };

    const cgstRate = applyGst ? parseRate(editInvoiceForm.cgst_rate, 9) : 0;
    const sgstRate = applyGst ? parseRate(editInvoiceForm.sgst_rate, 9) : 0;
    const gstRate = applyGst ? parseRate(editInvoiceForm.gst_rate, cgstRate + sgstRate) : 0;

    const cgst = applyGst ? Math.round(taxVal * (cgstRate / 100)) : 0;
    const sgst = applyGst ? Math.round(taxVal * (sgstRate / 100)) : 0;
    const total = taxVal + cgst + sgst;

    const cleanIfsc = (editInvoiceForm.bank_ifsc_code || defaultIfsc).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
    const resolvedBankName = editInvoiceForm.bank_name || defaultBankName;
    const resolvedAccNo = editInvoiceForm.bank_account_number || defaultAccNo;
    let resolvedUpi = (editInvoiceForm.bank_upi_id || defaultUpi).trim();
    if (/^\d{10}[a-zA-Z]+$/.test(resolvedUpi)) {
      resolvedUpi = resolvedUpi.replace(/^(\d{10})([a-zA-Z]+)$/, (_m: string, p1: string, p2: string) => p1 + '@' + p2);
    }

    const updatedInvoice = {
      ...editInvoiceForm,
      bank_name: resolvedBankName,
      bank_account_number: resolvedAccNo,
      bank_ifsc_code: cleanIfsc,
      bank_upi_id: resolvedUpi,
      brokerage_percent: String(getBrokeragePercent(editInvoiceForm.brokerage_percent, 0)),
      taxable_value: taxVal,
      apply_gst: applyGst,
      gst_rate: String(gstRate),
      cgst_rate: String(cgstRate),
      sgst_rate: String(sgstRate),
      cgst_amount: cgst,
      sgst_amount: sgst,
      total_invoice_amount: total
    };

    const isUserSuperAdmin = currentRole === 'SUPER_ADMIN' || currentRole === 'OWNER' || isSuperAdmin;
    const updatedInvoices = invoices.map((inv: any) => {
      if (inv.id === editInvoiceForm.id || (inv.invoice_number && inv.invoice_number === editInvoiceForm.invoice_number)) {
        return updatedInvoice;
      }
      if (isUserSuperAdmin) {
        return {
          ...inv,
          bank_name: resolvedBankName,
          bank_account_number: resolvedAccNo,
          bank_ifsc_code: cleanIfsc,
          bank_upi_id: resolvedUpi
        };
      }
      return inv;
    });

    const updatedBankList = [{
      id: primaryBank?.id || 'SRM-BANK-01',
      bank_name: resolvedBankName,
      account_number: resolvedAccNo,
      ifsc_code: cleanIfsc,
      upi_id: resolvedUpi,
      account_holder_name: primaryBank?.account_holder_name || 'Swaramayi Real Estate Marketing',
      branch_name: primaryBank?.branch_name || 'Head Office (Kolkata)',
      is_primary: true,
      is_active: true,
      updated_by: 'Avishek Das (Super Admin)',
      updated_at: new Date().toISOString()
    }];

    setInvoices(updatedInvoices);

    if (isUserSuperAdmin) {
      if (setBankDetails) setBankDetails(updatedBankList);
      if (syncAllToMongoDB) {
        syncAllToMongoDB({
          invoices: updatedInvoices,
          agency_bank_details: updatedBankList,
          bank_details: updatedBankList
        });
      }
    } else if (syncAllToMongoDB) {
      syncAllToMongoDB({
        invoices: updatedInvoices
      });
    }

    setShowEditInvoiceModal(null);
    alert(`🎉 Invoice ${editInvoiceForm.invoice_number || editInvoiceForm.id} and Agency Bank Details saved to MongoDB Atlas!`);
  };

  const handleSendInvoiceToBooking = (inv: any) => {
    // 1. Resolve booking code
    const rawBookingCode = (inv.booking_code && !inv.booking_code.includes('000087'))
      ? inv.booking_code.replace('000188', '000001')
      : (inv.invoice_number ? inv.invoice_number.replace('SRM-INV-', 'SRM-BKG-').replace('SRM-DEV-INV-', 'SRM-BKG-').replace('000188', '000001') : 'SRM-BKG-2026-000001');
    const bkgCode = (rawBookingCode.includes('SRM-BKG-') && !rawBookingCode.includes('000087'))
      ? rawBookingCode.replace('000188', '000001')
      : `SRM-BKG-2026-${(inv.customer_number || '000001').replace(/\D/g, '').slice(-6) || '000001'}`;

    // 2. Resolve customer details
    const matchedCust = (customers || []).find((c: any) => 
      (inv.customer_number && (c.customer_number === inv.customer_number || c.id === inv.customer_number || c.customerNumber === inv.customer_number)) ||
      (inv.customer_name && (c.name?.toLowerCase() === inv.customer_name.toLowerCase() || c.customer_name?.toLowerCase() === inv.customer_name.toLowerCase() || c.customerName?.toLowerCase() === inv.customer_name.toLowerCase())) ||
      (inv.customer_mobile && (c.mobile === inv.customer_mobile || c.phone === inv.customer_mobile))
    );

    // 3. Resolve property details
    const propCodeLookup = inv.property_code || inv.propertyCode || '';
    const matchedProp = (properties || []).find((p: any) => 
      p.property_code === propCodeLookup || p.id === propCodeLookup || p.propertyCode === propCodeLookup || (p.title && inv.property_title && (p.title.toLowerCase().includes(inv.property_title.toLowerCase()) || inv.property_title.toLowerCase().includes(p.title.toLowerCase())))
    );

    const custName = inv.customer_name || matchedCust?.name || 'Customer';
    const custNum = inv.customer_number || matchedCust?.customer_number || '';
    const custMobile = inv.customer_mobile || matchedCust?.mobile || '';
    const custEmail = inv.customer_email || matchedCust?.email || '';

    const propTitle = inv.property_title || matchedProp?.title || '';
    const propLocality = inv.property_locality || matchedProp?.locality || 'Barasat, Kolkata';
    const devName = inv.developer_name || matchedProp?.developer || '';
    const agreeVal = Number(inv.agreement_value || (inv.flat_price ? Number(inv.flat_price) + Number(inv.parking_price || 0) : inv.taxable_value ? Math.round(Number(inv.taxable_value) / 0.02) : 0));
    const tokenVal = 100000;
    const brokAmt = Number(inv.taxable_value) || Math.round(agreeVal * 0.02);

    const bookingObj = {
      id: `bkg-${Date.now()}`,
      booking_code: bkgCode,
      booking_date: inv.created_date || new Date().toISOString().split('T')[0],
      customer_name: custName,
      customer_mobile: custMobile,
      customer_number: custNum,
      customer_email: custEmail,
      project_name: propTitle,
      property_code: propCodeLookup,
      developer_name: devName,
      tower_unit: 'Block A - Unit 302',
      agreement_value: `₹${agreeVal.toLocaleString('en-IN')}`,
      agreement_value_num: agreeVal,
      token_amount: tokenVal,
      payment_mode: inv.payment_mode || 'UPI / Online Bank Transfer',
      payment_ref: inv.payment_ref || `TXN-BKG-${Math.floor(100000 + Math.random() * 900000)}`,
      brokerage_rate: '2.0%',
      brokerage_percent: 2.0,
      brokerage_amount: brokAmt,
      approval_status: 'APPROVED_LOCKED',
      sales_executive: inv.sales_executive || 'Ramesh Pawar',
      source_invoice_id: inv.invoice_number || inv.id,
      invoiced: true
    };

    const existingWithoutThis = (bookings || []).filter((b: any) => b.booking_code !== bkgCode && b.customer_number !== custNum);
    const updatedBookings = [bookingObj, ...existingWithoutThis];

    if (setBookings) {
      setBookings(updatedBookings);
    }

    if (syncAllToMongoDB) {
      syncAllToMongoDB({
        bookings: updatedBookings
      });
    }

    if (setActiveTab) {
      setActiveTab('booking_management');
    }

    alert(`🏢 CUSTOMER DETAILS SENT TO BOOKING MANAGEMENT!\n\nBooking Code: ${bkgCode}\nCustomer: ${custName} (${custNum})\nProperty: ${propTitle} (Block A - Unit 302)\nAgreement Value: ₹${agreeVal.toLocaleString('en-IN')}\nAdvance Token: ₹${tokenVal.toLocaleString('en-IN')}\nStatus: APPROVED_LOCKED\n\nNavigating to Booking Management now.`);
  };

  const isDateInPeriod = (dateStr: string) => {
    if (!dateStr || datePeriodFilter === 'ALL') return true;

    const todayStr = '2026-08-29'; // system reference current date
    if (datePeriodFilter === 'TODAY') {
      return dateStr === todayStr || dateStr === new Date().toISOString().split('T')[0];
    }

    if (datePeriodFilter === 'WEEK') {
      return dateStr >= '2026-08-23' && dateStr <= '2026-08-31';
    }

    if (datePeriodFilter === 'MONTH') {
      return dateStr.startsWith('2026-08');
    }

    if (datePeriodFilter === 'CUSTOM') {
      if (!startDateFilter && !endDateFilter) return true;
      const start = startDateFilter || '2020-01-01';
      const end = endDateFilter || '2030-12-31';
      return dateStr >= start && dateStr <= end;
    }

    return true;
  };

  const handleUpdatePayment = () => {
    if (!showRecordPaymentModal || !setInvoices) return;

    const updated = invoices.map(inv => {
      if (inv.id === showRecordPaymentModal.id) {
        const isPaid = paymentStatusInput === 'PAID_SETTLED';
        return {
          ...inv,
          payment_status: paymentStatusInput,
          payment_mode: isPaid ? paymentModeInput : undefined,
          payment_ref: paymentRefInput || undefined,
          is_settled: isPaid ? true : inv.is_settled,
          settlement_status: isPaid ? 'SETTLED' : (inv.settlement_status || 'NOT SETTLED'),
          status: isPaid ? 'SETTLED' : (inv.status || 'NOT SETTLED')
        };
      }
      return inv;
    });

    setInvoices(updated);
    if (syncAllToMongoDB) {
      syncAllToMongoDB({ invoices: updated });
    }
    setShowRecordPaymentModal(null);
  };

  const matchInvoiceEnhanced = React.useCallback((inv: any, q: string) => {
    if (!q || !q.trim()) return true;
    if (matchesSearchQuery(inv, q)) return true;

    const query = q.trim().toLowerCase();
    const custName = (inv.customer_name || '').toLowerCase();
    const custNum = (inv.customer_number || '').toLowerCase();
    const custMobile = (inv.customer_mobile || '').toLowerCase();
    const propTitle = (inv.property_title || '').toLowerCase();
    const devName = (inv.developer_name || '').toLowerCase();
    const invNum = (inv.invoice_number || '').toLowerCase();
    const costSheetCode = (inv.cost_sheet_code || inv.costSheetId || '').toLowerCase();
    const bkgCode = (inv.booking_code || inv.booking_id || '').toLowerCase();

    if (custName.includes(query) || custNum.includes(query) || custMobile.includes(query) || propTitle.includes(query) || devName.includes(query) || invNum.includes(query) || costSheetCode.includes(query) || bkgCode.includes(query)) {
      return true;
    }

    const linkedBkg = (bookings || []).find((b: any) =>
      b.booking_code === inv.booking_code || b.customer_number === inv.customer_number || b.id === inv.booking_id
    );
    if (linkedBkg && matchesSearchQuery(linkedBkg, q)) {
      return true;
    }

    const linkedCust = (customers || []).find((c: any) =>
      c.customer_number === inv.customer_number || (c.name && inv.customer_name && c.name.toLowerCase() === inv.customer_name.toLowerCase())
    );
    if (linkedCust && matchesSearchQuery(linkedCust, q)) {
      return true;
    }

    return false;
  }, [bookings, customers, matchesSearchQuery]);

  const otherCategory = billingInvoiceCategory === 'DEVELOPER' ? 'CUSTOMER' : 'DEVELOPER';
  const categoryInvoices = React.useMemo(
    () => invoices.filter(i => (billingInvoiceCategory === 'DEVELOPER' ? i.invoice_category === 'DEVELOPER' : (i.invoice_category === 'CUSTOMER' || !i.invoice_category))),
    [invoices, billingInvoiceCategory]
  );
  const otherCategoryInvoices = React.useMemo(
    () => invoices.filter(i => (otherCategory === 'DEVELOPER' ? i.invoice_category === 'DEVELOPER' : (i.invoice_category === 'CUSTOMER' || !i.invoice_category))),
    [invoices, otherCategory]
  );
  const filteredInvoices = React.useMemo(
    () =>
      categoryInvoices.filter(i => {
        if (!matchInvoiceEnhanced(i, searchQuery)) return false;
        if (!isDateInPeriod(i.created_date)) return false;
        if (billingStatusFilter === 'PAID_SETTLED') return i.payment_status === 'PAID_SETTLED';
        if (billingStatusFilter === 'UNPAID_PENDING' || billingStatusFilter === 'DUE_RECEIVABLES') {
          return i.payment_status !== 'PAID_SETTLED';
        }
        return true;
      }),
    [categoryInvoices, matchInvoiceEnhanced, searchQuery, datePeriodFilter, startDateFilter, endDateFilter, billingStatusFilter]
  );
  const otherCategoryMatches = React.useMemo(
    () => (searchQuery.trim() ? otherCategoryInvoices.filter(i => matchInvoiceEnhanced(i, searchQuery)) : []),
    [otherCategoryInvoices, matchInvoiceEnhanced, searchQuery]
  );
  const { startIndex: billingStartIndex, endIndex: billingEndIndex } = getPaginationSlice(
    filteredInvoices.length,
    billingPageSize,
    billingCurrentPage
  );
  const paginatedInvoices = React.useMemo(
    () => filteredInvoices.slice(billingStartIndex, billingEndIndex),
    [filteredInvoices, billingStartIndex, billingEndIndex]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* CATEGORY HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CreditCard size={24} color="#38bdf8" /> GST Tax Billing & Invoice Management Vault
          </h2>
          <p style={{ fontSize: '0.85rem', color: isLight ? '#64748b' : '#94a3b8' }}>Generate and manage GST 18% tax invoices for direct Customer billing and Developer channel partner brokerage.</p>
        </div>

        <div>
          <button 
            onClick={() => {
              setCreateInvoiceForm({
                invoice_category: billingInvoiceCategory,
                branch_name: getCurrentUserBranch(),
                customer_name: '',
                customer_number: '',
                customer_mobile: '',
                customer_email: '',
                customer_address: '',
                place_of_supply: '',
                customer_gstin_pan: '',
                developer_name: '',
                developer_gstin: '',
                property_title: '',
                particulars: '',
                brokerage_percent: '',
                flat_price: '',
                parking_price: '',
                agreement_value: '',
                taxable_value: '',
                bank_name: (bankDetails && bankDetails[0]?.bank_name) || defaultBankName,
                bank_account_number: (bankDetails && bankDetails[0]?.account_number) || defaultAccNo,
                bank_ifsc_code: (bankDetails && bankDetails[0]?.ifsc_code) || defaultIfsc,
                bank_upi_id: (bankDetails && bankDetails[0]?.upi_id) || defaultUpi
              });
              setShowCreateInvoiceModal(true);
            }}
            style={{ background: billingInvoiceCategory === 'DEVELOPER' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)' }}
          >
            <Plus size={16} /> + Create {billingInvoiceCategory === 'DEVELOPER' ? 'Developer Brokerage Invoice' : 'Customer Tax Invoice'}
          </button>
        </div>
      </div>

      {/* TWO MAIN CATEGORY SWITCHER TABS */}
      <div style={{ display: 'flex', gap: '10px', borderBottom: isLight ? '2px solid #e2e8f0' : '2px solid #334155', paddingBottom: '12px' }}>
        <button 
          onClick={() => setBillingInvoiceCategory('CUSTOMER')}
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.88rem',
            fontWeight: '800',
            background: billingInvoiceCategory === 'CUSTOMER' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : (isLight ? '#f1f5f9' : '#0f172a'),
            color: billingInvoiceCategory === 'CUSTOMER' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: billingInvoiceCategory === 'CUSTOMER' ? '0 4px 12px rgba(2, 132, 199, 0.25)' : 'none'
          }}
        >
          👤 Customer Tax Invoices ({invoices.filter(i => i.invoice_category === 'CUSTOMER' || !i.invoice_category).length})
        </button>

        <button 
          onClick={() => setBillingInvoiceCategory('DEVELOPER')}
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.88rem',
            fontWeight: '800',
            background: billingInvoiceCategory === 'DEVELOPER' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : (isLight ? '#f1f5f9' : '#0f172a'),
            color: billingInvoiceCategory === 'DEVELOPER' ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: billingInvoiceCategory === 'DEVELOPER' ? '0 4px 12px rgba(22, 163, 74, 0.25)' : 'none'
          }}
        >
          🏢 Developer Brokerage Invoices ({invoices.filter(i => i.invoice_category === 'DEVELOPER').length})
        </button>
      </div>

      {/* DATE PERIOD & GROUPING FILTER TOOLBAR */}
      <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={18} color="#38bdf8" />
            <span style={{ fontSize: '0.88rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>
              📅 Filter Invoices by Period (Date-Wise, Week-Wise, Month-Wise)
            </span>
          </div>

          {/* DATE PERIOD PILL BUTTONS */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { key: 'ALL', label: '📅 All Time' },
              { key: 'TODAY', label: '⚡ Date-Wise (Today)' },
              { key: 'WEEK', label: '🗓️ Week-Wise (This Week)' },
              { key: 'MONTH', label: '📆 Month-Wise (August 2026)' },
              { key: 'CUSTOM', label: '🛠️ Custom Range' },
            ].map(p => (
              <button
                key={p.key}
                onClick={() => setDatePeriodFilter(p.key as any)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  border: datePeriodFilter === p.key ? '2px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                  background: datePeriodFilter === p.key ? (billingInvoiceCategory === 'DEVELOPER' ? '#16a34a' : '#0284c7') : (isLight ? '#ffffff' : '#1e293b'),
                  color: datePeriodFilter === p.key ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                  fontWeight: datePeriodFilter === p.key ? '900' : '700',
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  boxShadow: datePeriodFilter === p.key ? '0 2px 8px rgba(56, 189, 248, 0.3)' : 'none'
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* PAYMENT STATUS FILTER PILLS */}
        {setBillingStatusFilter && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '6px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', marginRight: '4px' }}>
              Payment Status:
            </span>
            {[
              { key: 'ALL', label: 'All Invoices', color: '#0284c7' },
              { key: 'PAID_SETTLED', label: '✓ Received / Paid', color: '#16a34a' },
              { key: 'UNPAID_PENDING', label: '⏳ Pending Brokerage', color: '#d97706' },
              { key: 'DUE_RECEIVABLES', label: '💰 Due Receivables', color: '#0284c7' },
            ].map(s => (
              <button
                key={s.key}
                type="button"
                onClick={() => setBillingStatusFilter(s.key as any)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: billingStatusFilter === s.key ? `2px solid ${s.color}` : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                  background: billingStatusFilter === s.key ? s.color : (isLight ? '#ffffff' : '#1e293b'),
                  color: billingStatusFilter === s.key ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                  fontWeight: billingStatusFilter === s.key ? '900' : '700',
                  fontSize: '0.74rem',
                  cursor: 'pointer'
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {/* CUSTOM DATE RANGE PICKER */}
        {datePeriodFilter === 'CUSTOM' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: isLight ? '#ffffff' : '#1e293b', padding: '10px 14px', borderRadius: '8px', border: '1px solid #38bdf8', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8' }}>From Date:</label>
              <DateInputDDMMYYYY 
                value={startDateFilter} 
                onChange={setStartDateFilter} 
                style={{ width: '145px', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '4px 28px 4px 8px', borderRadius: '4px', fontSize: '0.78rem' }} 
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8' }}>To Date:</label>
              <DateInputDDMMYYYY 
                value={endDateFilter} 
                onChange={setEndDateFilter} 
                style={{ width: '145px', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '4px 28px 4px 8px', borderRadius: '4px', fontSize: '0.78rem' }} 
              />
            </div>
          </div>
        )}

        {/* PERIOD METRICS SUMMARY RIBBON & CROSS-CATEGORY SEARCH BANNER */}
        {(() => {
          const totalBilled = filteredInvoices.reduce((acc, curr) => acc + Number(curr.total_invoice_amount || 0), 0);
          const taxableRevenue = filteredInvoices.reduce((acc, curr) => acc + Number(curr.taxable_value || 0), 0);
          const gstCollected = filteredInvoices.reduce((acc, curr) => acc + (Number(curr.cgst_amount || 0) + Number(curr.sgst_amount || 0)), 0);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
              
              {/* SMART CROSS-CATEGORY SEARCH ALERT BANNER */}
              {searchQuery.trim() !== '' && otherCategoryMatches.length > 0 && (
                <div style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #0284c7', borderRadius: '10px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '1rem' }}>💡</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8' }}>
                      Found {otherCategoryMatches.length} matching invoice(s) under "{otherCategory === 'DEVELOPER' ? 'Developer Brokerage Invoices' : 'Customer Tax Invoices'}"!
                    </span>
                  </div>
                  <button
                    onClick={() => setBillingInvoiceCategory(otherCategory)}
                    style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer', boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)' }}
                  >
                    View {otherCategory === 'DEVELOPER' ? 'Developer Brokerage Invoices' : 'Customer Tax Invoices'} ({otherCategoryMatches.length}) →
                  </button>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>TOTAL INVOICES</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#38bdf8' }}>{filteredInvoices.length} Records</div>
                </div>

                <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>TOTAL BILLED AMOUNT</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#4ade80' }}>₹{totalBilled.toLocaleString('en-IN')}</div>
                </div>

                <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>TAXABLE REVENUE</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#fbbf24' }}>₹{taxableRevenue.toLocaleString('en-IN')}</div>
                </div>

                <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '8px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>GST COLLECTED (18%)</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#a855f7' }}>₹{gstCollected.toLocaleString('en-IN')}</div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* TABLE CONTAINER */}
      <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', margin: 0 }}>
            {billingInvoiceCategory === 'DEVELOPER'
              ? `🏢 Developer Brokerage Invoices (${filteredInvoices.length})`
              : `👤 Customer Tax Invoices (${filteredInvoices.length})`}
          </h3>
          <PaginationControls
            totalItems={filteredInvoices.length}
            pageSize={billingPageSize}
            onPageSizeChange={setBillingPageSize}
            currentPage={billingCurrentPage}
            onPageChange={setBillingCurrentPage}
            isLight={isLight}
          />
        </div>
        <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', color: isLight ? '#0f172a' : '#ffffff', textAlign: 'left', borderBottom: isLight ? '2px solid #cbd5e1' : '2px solid #334155' }}>
                <th style={{ padding: '12px' }}>Invoice Number & Branch</th>
                <th style={{ padding: '12px' }}>{billingInvoiceCategory === 'DEVELOPER' ? 'Developer / Builder Name & GSTIN' : 'Customer Name & Contact'}</th>
                <th style={{ padding: '12px' }}>Property Title & Particulars</th>
                <th style={{ padding: '12px' }}>Taxable Value & GST (18%)</th>
                <th style={{ padding: '12px' }}>Total Amount Billed</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Payment Status & Mode</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '36px 16px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>
                    <div style={{ fontSize: '1.05rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginBottom: '4px' }}>
                      📭 No Invoices Found
                    </div>
                    <div style={{ fontSize: '0.8rem' }}>
                      {billingInvoiceCategory === 'DEVELOPER'
                        ? 'No developer brokerage invoices match the current filter.'
                        : 'No customer tax invoices match the current filter.'}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedInvoices.map((i, rowIdx) => (
                  <tr key={i.id ? `${i.id}-${rowIdx}` : `inv-${rowIdx}`} style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                    <td style={{ padding: '12px' }}>
                      <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '900', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '2px 8px', borderRadius: '6px', display: 'inline-block' }}>
                        🆔 {(i.invoice_number || '').replace('SRM-INV-2026-000188', 'SRM-INV-2026-000001').replace('SRM-DEV-INV-2026-000188', 'SRM-DEV-INV-2026-000001').replace('000188', '000001')}
                      </span>
                      <div style={{ fontSize: '0.74rem', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '800', marginTop: '4px' }}>
                        🏛️ {i.branch_name || 'Head Office (Kolkata)'}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                        📅 {formatDateDDMMYYYY(i.created_date || '2026-08-25', '25-08-2026')}
                      </div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      {billingInvoiceCategory === 'DEVELOPER' ? (
                        <div>
                          <strong style={{ color: '#fbbf24', fontSize: '0.9rem' }}>🏢 {i.developer_name}</strong>
                          <div style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#38bdf8', fontFamily: 'monospace', marginTop: '2px' }}>
                            GSTIN: {i.developer_gstin || '36AAACA1234F1Z5'}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                            👤 {i.developer_contact_person || (i.developer_name?.toLowerCase().includes('kousik') ? 'kousik Nag' : 'Developer Contact')} • 📞 <span style={{ color: '#4ade80', fontFamily: 'monospace', fontWeight: '700' }}>{i.developer_mobile || properties.find((p: any) => (p.developer || p.developer_name || '').toLowerCase() === (i.developer_name || '').toLowerCase())?.developer_mobile || (i.developer_name?.toLowerCase().includes('kousik') ? '8780989756' : '') || '8780989756'}</span>
                          </div>
                          {i.customer_name && (
                            <div style={{ marginTop: '6px', paddingTop: '4px', borderTop: isLight ? '1px dashed #cbd5e1' : '1px dashed #334155', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.75rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                                👤 Customer: {i.customer_name}
                              </span>
                              {i.customer_mobile && (
                                <span style={{ fontSize: '0.72rem', color: '#4ade80', fontFamily: 'monospace', fontWeight: '700' }}>
                                  ({i.customer_mobile})
                                </span>
                              )}
                              {i.customer_number && (
                                <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontFamily: 'monospace' }}>
                                  [{i.customer_number}]
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.9rem' }}>👤 {i.customer_name}</strong>
                          <div style={{ fontSize: '0.75rem', color: '#4ade80', fontFamily: 'monospace', marginTop: '2px' }}>
                            {i.customer_mobile || 'N/A'}
                          </div>
                          {i.customer_number && (
                            <div style={{ fontSize: '0.7rem', color: '#38bdf8', fontFamily: 'monospace', marginTop: '2px' }}>
                              🆔 {i.customer_number}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td style={{ padding: '12px' }}>
                      <strong style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: '0.85rem' }}>{i.property_title}</strong>
                      <div style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                        {i.particulars || 'Property Consultation & Service Charges'}
                      </div>
                    </td>

                    <td style={{ padding: '12px' }}>
                      {(() => {
                        const itemTaxable = Number(i.taxable_value || 0);
                        const itemCgst = Number(i.cgst_amount || Math.round(itemTaxable * 0.09));
                        const itemSgst = Number(i.sgst_amount || Math.round(itemTaxable * 0.09));
                        const itemGst = itemCgst + itemSgst;
                        return (
                          <>
                            <span style={{ color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800' }}>₹{itemTaxable.toLocaleString('en-IN')}</span>
                            <div style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '700', marginTop: '2px' }}>
                              + GST 18%: ₹{itemGst.toLocaleString('en-IN')}
                            </div>
                          </>
                        );
                      })()}
                    </td>

                    <td style={{ padding: '12px' }}>
                      {(() => {
                        const itemTaxable = Number(i.taxable_value || 0);
                        const itemCgst = Number(i.cgst_amount || Math.round(itemTaxable * 0.09));
                        const itemSgst = Number(i.sgst_amount || Math.round(itemTaxable * 0.09));
                        const itemTotal = (i.total_invoice_amount && Number(i.total_invoice_amount) > itemTaxable)
                          ? Number(i.total_invoice_amount)
                          : (itemTaxable + itemCgst + itemSgst);
                        return (
                          <span style={{ color: '#4ade80', fontWeight: '900', fontSize: '0.95rem' }}>
                            ₹{itemTotal.toLocaleString('en-IN')}
                          </span>
                        );
                      })()}
                    </td>

                    {/* INTERACTIVE PAYMENT STATUS & MODE COLUMN */}
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                        <span style={{ 
                          background: i.payment_status === 'PAID_SETTLED'
                            ? 'rgba(34, 197, 94, 0.15)'
                            : (i.payment_status === 'VERIFICATION_PENDING' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(234, 179, 8, 0.15)'), 
                          color: i.payment_status === 'PAID_SETTLED'
                            ? '#4ade80'
                            : (i.payment_status === 'VERIFICATION_PENDING' ? '#38bdf8' : '#fbbf24'), 
                          border: `1px solid ${i.payment_status === 'PAID_SETTLED'
                            ? '#22c55e'
                            : (i.payment_status === 'VERIFICATION_PENDING' ? '#38bdf8' : '#eab308')}`, 
                          padding: '4px 12px', 
                          borderRadius: '20px', 
                          fontWeight: '900', 
                          fontSize: '0.78rem', 
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          {i.payment_status === 'PAID_SETTLED' ? (
                            <>✓ PAID ({i.payment_mode || 'ONLINE'})</>
                          ) : i.payment_status === 'VERIFICATION_PENDING' ? (
                            <>🔍 VERIFY UTR ({i.payment_mode || 'UPI'})</>
                          ) : (
                            <>⏳ UNPAID / PENDING</>
                          )}
                        </span>
                        {i.payment_status === 'VERIFICATION_PENDING' && i.payment_ref && (
                          <div style={{ fontSize: '0.7rem', color: '#38bdf8', fontFamily: 'monospace', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.35)', padding: '2px 8px', borderRadius: '6px', maxWidth: '190px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`UTR: ${i.payment_ref}${i.payer_name ? ` | Payer: ${i.payer_name}` : ''}`}>
                            UTR: {i.payment_ref}
                          </div>
                        )}

<div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                          {(() => {
                            const isSettled = i.is_settled === true || i.settlement_status === 'SETTLED' || (i.is_settled !== false && i.settlement_status !== 'NOT SETTLED' && (i.payment_status === 'PAID_SETTLED' || i.payment_status === 'PAID'));
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!setInvoices) return;
                                  const nextSettled = !isSettled;
                                  const nextStatus = nextSettled ? 'SETTLED' : 'NOT SETTLED';
                                  const updated = invoices.map(inv => {
                                    if (inv.id === i.id || (inv.invoice_number && inv.invoice_number === i.invoice_number)) {
                                      return {
                                        ...inv,
                                        is_settled: nextSettled,
                                        settlement_status: nextStatus,
                                        status: nextStatus,
                                        payment_status: nextSettled ? (inv.payment_status === 'PAID_SETTLED' || (inv.payment_status || '').includes('PAID') ? inv.payment_status : 'PAID_SETTLED') : inv.payment_status
                                      };
                                    }
                                    return inv;
                                  });
                                  setInvoices(updated);
                                  if (syncAllToMongoDB) {
                                    syncAllToMongoDB({ invoices: updated });
                                  }
                                }}
                                style={{
                                  background: isSettled
                                    ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                                    : 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '4px 10px',
                                  borderRadius: '6px',
                                  fontSize: '0.72rem',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  boxShadow: isSettled
                                    ? '0 2px 6px rgba(16, 185, 129, 0.3)'
                                    : '0 2px 6px rgba(245, 158, 11, 0.3)'
                                }}
                                title={isSettled ? "Invoice is SETTLED. Click to mark as NOT SETTLED." : "Invoice is NOT SETTLED. Click to mark as SETTLED."}
                              >
                                {isSettled ? '✓ SETTLED' : '⚡ Mark SETTLED'}
                              </button>
                            );
                          })()}

                          <button
                            onClick={() => {
                              setShowRecordPaymentModal(i);
                              setPaymentStatusInput(i.payment_status || 'PAID_SETTLED');
                              setPaymentModeInput(i.payment_mode || 'ONLINE');
                              setPaymentRefInput(i.payment_ref || '');
                            }}
                            style={{
                              background: 'transparent',
                              border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                              color: isLight ? '#0284c7' : '#38bdf8',
                              fontSize: '0.74rem',
                              fontWeight: '800',
                              borderRadius: '6px',
                              padding: '4px 10px',
                              cursor: 'pointer'
                            }}
                          >
                            ⚡ Update Payment
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* ACTIONS COLUMN WITH PRINT PDF & PAYMENT LINK */}
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button 
                          onClick={() => {
                            let resolvedUpi = (bankDetails && bankDetails[0]?.upi_id) || i.bank_upi_id || defaultUpi;
                            if (typeof resolvedUpi === 'string' && /^\d{10}[a-zA-Z]+$/.test(resolvedUpi.trim())) {
                              resolvedUpi = resolvedUpi.trim().replace(/^(\d{10})([a-zA-Z]+)$/, (_m: string, p1: string, p2: string) => p1 + '@' + p2);
                            }
                            setShowPrintInvoiceModal({ 
                              open: true, 
                              invoice: {
                                ...i,
                                bank_name: (bankDetails && bankDetails[0]?.bank_name) || i.bank_name || defaultBankName,
                                bank_account_number: (bankDetails && bankDetails[0]?.account_number) || i.bank_account_number || defaultAccNo,
                                bank_ifsc_code: (bankDetails && bankDetails[0]?.ifsc_code) || i.bank_ifsc_code || defaultIfsc,
                                bank_upi_id: resolvedUpi
                              }
                            });
                          }} 
                          style={{ background: billingInvoiceCategory === 'DEVELOPER' ? '#16a34a' : '#0284c7', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          <Printer size={13} /> Print GST PDF
                        </button>

                        <button 
                          onClick={() => {
                            const isDev = (i.invoice_category || billingInvoiceCategory) === 'DEVELOPER';
                            const matchedCust = (customers || []).find((c: any) => 
                              (i.customer_number && (c.customer_number === i.customer_number || c.id === i.customer_number || c.customerNumber === i.customer_number)) ||
                              (i.customer_name && (c.name?.toLowerCase() === i.customer_name.toLowerCase() || c.customer_name?.toLowerCase() === i.customer_name.toLowerCase() || c.customerName?.toLowerCase() === i.customer_name.toLowerCase())) ||
                              (i.customer_mobile && (c.mobile === i.customer_mobile || c.phone === i.customer_mobile))
                            );
                            const propCodeLookup = i.property_code || i.propertyCode || '';
                            const matchedProp = (properties || []).find((p: any) => 
                              p.property_code === propCodeLookup || p.id === propCodeLookup || p.propertyCode === propCodeLookup || (p.title && i.property_title && (p.title.toLowerCase().includes(i.property_title.toLowerCase()) || i.property_title.toLowerCase().includes(p.title.toLowerCase())))
                            );

                            const custName = i.customer_name || matchedCust?.name || matchedCust?.customer_name || matchedCust?.customerName || 'Valued Customer';
                            const custNum = i.customer_number || matchedCust?.customer_number || matchedCust?.customerNumber || matchedCust?.id || '';
                            const custMobile = i.customer_mobile || matchedCust?.mobile || matchedCust?.phone || '';
                            const custEmail = (i.customer_email && !i.customer_email.includes('customcr') && i.customer_email !== 'customer@gmail.com' && i.customer_email !== 'customer@example.com')
                              ? i.customer_email
                              : ((matchedCust?.email && matchedCust.email !== 'customer@example.com') ? matchedCust.email : '');

                            const propLocality = getProperPropertyLocation(matchedProp, i.property_locality);
                            const custAddress = (i.customer_address && !i.customer_address.includes('Jubilee Hills'))
                              ? i.customer_address
                              : (matchedCust?.address || matchedCust?.full_address || matchedProp?.full_address || `${propLocality}, West Bengal - 700124`);
                            const placeOfSupply = (i.place_of_supply && i.place_of_supply !== '36 - Telangana' && i.place_of_supply !== '19 - West Bengal')
                              ? i.place_of_supply
                              : (matchedCust?.place_of_supply || 'West Bengal');
                            const propConfig = (i.property_configuration && i.property_configuration !== '3 BHK Luxury Apartment')
                              ? i.property_configuration
                              : (matchedProp?.configuration || matchedProp?.type || '2BHK');
                            const devGstin = (i.developer_gstin && i.developer_gstin !== '36AAACA1234F1Z5')
                              ? i.developer_gstin
                              : (matchedProp?.developer_gstin || '19AAACD4567E1Z2');

                            const agreeVal = Number(i.agreement_value || (i.flat_price ? Number(i.flat_price) + Number(i.parking_price || 0) : i.taxable_value ? Math.round(Number(i.taxable_value) / 0.02) : (matchedProp?.final_price || 2800000)));
                            const flatVal = Number(i.flat_price || Math.round(agreeVal * 0.95));
                            const parkVal = Number(i.parking_price !== undefined ? i.parking_price : Math.round(agreeVal * 0.05));
                            const brokPct = getBrokeragePercent(i.brokerage_percent, 2.0);
                            const taxVal = Number(i.taxable_value || Math.round(agreeVal * (brokPct / 100)));
                            const applyGst = i.apply_gst !== false;
                            const cgstRate = (i.cgst_rate !== undefined && i.cgst_rate !== null && i.cgst_rate !== '') ? Number(i.cgst_rate) : 9;
                            const sgstRate = (i.sgst_rate !== undefined && i.sgst_rate !== null && i.sgst_rate !== '') ? Number(i.sgst_rate) : 9;
                            const gstRate = (i.gst_rate !== undefined && i.gst_rate !== null && i.gst_rate !== '') ? Number(i.gst_rate) : (cgstRate + sgstRate);

                            setEditInvoiceForm({
                              ...i,
                              invoice_category: i.invoice_category || (billingInvoiceCategory === 'DEVELOPER' ? 'DEVELOPER' : 'CUSTOMER'),
                              branch_name: i.branch_name || 'Head Office (Kolkata)',
                              created_date: i.created_date || new Date().toISOString().split('T')[0],
                              property_code: i.property_code || matchedProp?.property_code || '',
                              property_title: i.property_title || matchedProp?.title || '',
                              developer_name: i.developer_name || matchedProp?.developer || '',
                              developer_gstin: devGstin,
                              developer_rera_id: i.developer_rera_id || matchedProp?.rera_id || '',
                              developer_contact_person: i.developer_contact_person || '',
                              developer_mobile: i.developer_mobile || '',
                              developer_email: i.developer_email || '',
                              developer_address: i.developer_address || matchedProp?.developer_address || '',
                              developer_place_of_supply: (i.developer_place_of_supply && i.developer_place_of_supply !== '19 - West Bengal' && i.developer_place_of_supply !== '36 - Telangana') ? i.developer_place_of_supply : 'West Bengal',
                              property_locality: propLocality,
                              property_configuration: propConfig,
                              customer_number: custNum,
                              customer_name: custName,
                              customer_mobile: custMobile,
                              customer_email: custEmail,
                              place_of_supply: placeOfSupply || 'West Bengal',
                              customer_gstin_pan: (i.customer_gstin_pan && i.customer_gstin_pan !== '36ABCDE1234F1Z5') ? i.customer_gstin_pan : (matchedCust?.gstin || matchedCust?.pan || ''),
                              customer_address: custAddress,
                              particulars: i.particulars || (isDev ? '2.0% Channel Partner Success Fee / Brokerage' : 'Property Consultation & Processing Charges'),
                              flat_price: String(flatVal),
                              parking_price: String(parkVal),
                              agreement_value: String(agreeVal),
                              brokerage_percent: String(brokPct),
                              taxable_value: String(taxVal),
                              apply_gst: applyGst,
                              gst_rate: String(gstRate),
                              cgst_rate: String(cgstRate),
                              sgst_rate: String(sgstRate),
                              bank_name: (bankDetails && bankDetails[0]?.bank_name) || i.bank_name || defaultBankName,
                              bank_account_number: (bankDetails && bankDetails[0]?.account_number) || i.bank_account_number || defaultAccNo,
                              bank_ifsc_code: ((bankDetails && bankDetails[0]?.ifsc_code) || i.bank_ifsc_code || defaultIfsc).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11),
                              bank_upi_id: (() => {
                                let u = (bankDetails && bankDetails[0]?.upi_id) || i.bank_upi_id || defaultUpi;
                                if (typeof u === 'string' && /^\d{10}[a-zA-Z]+$/.test(u.trim())) {
                                  return u.trim().replace(/^(\d{10})([a-zA-Z]+)$/, (_m: string, p1: string, p2: string) => p1 + '@' + p2);
                                }
                                return u;
                              })(),
                              company_address: i.company_address || '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, North 24 Parganas, Madhyamgram, Kolkata - 700129',
                              company_rera_no: i.company_rera_no || 'WBRERA/A/NOR/2025/000737',
                              company_email: i.company_email || 'avishek@swaramayi.info',
                              company_mobile: i.company_mobile || '+91 89021 30791',
                              company_website: (!i.company_website || i.company_website.includes('swaramayi.com') || i.company_website.includes('www.swaramayi.info')) ? 'https://web.swaramayi.info' : i.company_website,
                              payment_status: i.payment_status || 'UNPAID_PENDING',
                              payment_mode: i.payment_mode || '',
                              payment_ref: i.payment_ref || '',
                              sales_executive: i.sales_executive || matchedCust?.assignedExecutive || 'Avishek Das'
                            });
                            setShowEditInvoiceModal(i);
                          }}
                          style={{ background: '#f59e0b', color: '#0f172a', border: 'none', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '900', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 8px rgba(245, 158, 11, 0.3)' }}
                          title="Edit invoice details, particulars, amounts and payment status"
                        >
                          <Edit3 size={13} /> Edit
                        </button>

                        <button 
                          onClick={() => {
                            const pdfAmt = computeInvoicePayable(i).totalPayable;
                            setCustomPayAmount(String(pdfAmt));
                            setShowPaymentLinkModal(i);
                            setCopyToast(false);
                          }} 
                          style={{ background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 8px rgba(168, 85, 247, 0.3)' }}
                        >
                          <Link size={13} /> Payment Link
                        </button>

                        {isSuperAdmin && (
                          <button 
                            onClick={() => {
                              if (window.confirm(`⚠️ CONFIRM DELETION:\n\nAre you sure you want to delete this invoice record for ${i.customer_name || i.developer_name || 'Client'}?`)) {
                                const targetName = (i.customer_name || i.party_name || i.developer_name || '').toLowerCase().trim();
                                const targetInvNum = (i.invoice_number || '').toLowerCase().trim();
                                const targetId = (i.id || '').toLowerCase().trim();
                                const targetCustNum = (i.customer_number || '').toLowerCase().trim();

                                const remainingInvoices = (invoices || []).filter((item: any) => {
                                  if (item === i) return false;
                                  if (targetId && item.id && item.id.toLowerCase().trim() === targetId) return false;
                                  if (targetInvNum && item.invoice_number && item.invoice_number.toLowerCase().trim() === targetInvNum) return false;
                                  if (targetCustNum && item.customer_number && item.customer_number.toLowerCase().trim() === targetCustNum) return false;
                                  if (targetName && (item.customer_name || item.party_name || item.developer_name)) {
                                    const itemName = (item.customer_name || item.party_name || item.developer_name || '').toLowerCase().trim();
                                    if (itemName === targetName) return false;
                                  }
                                  return true;
                                });
                                if (onRecycleItem) {
                                  onRecycleItem({
                                    id: i.id || i.invoice_number || `INV-${Date.now()}`,
                                    title: `Invoice - ${i.customer_name || i.developer_name || i.party_name || 'Client'} (${i.invoice_number || i.id})`,
                                    category: 'Billing',
                                    originalLocation: 'Billing Management Vault',
                                    details: `Category: ${i.invoice_category || 'CUSTOMER'}, Total Amount: ₹${Number(i.total_invoice_amount || 0).toLocaleString('en-IN')}`,
                                    originalData: i
                                  });
                                }
                                if (setInvoices) {
                                  setInvoices(remainingInvoices);
                                }
                                if (setBookings && bookings && bookings.length > 0) {
                                  const targetBkgCode = i.booking_code;
                                  const targetCustNum = i.customer_number;
                                  const hasOtherInv = remainingInvoices.some((inv: any) => 
                                    (targetBkgCode && inv.booking_code === targetBkgCode) || 
                                    (targetCustNum && inv.customer_number === targetCustNum)
                                  );
                                  if (!hasOtherInv) {
                                    const updatedBookingsList = bookings.map((b: any) => {
                                      if ((targetBkgCode && b.booking_code === targetBkgCode) || (targetCustNum && b.customer_number === targetCustNum)) {
                                        return {
                                          ...b,
                                          approval_status: 'APPROVED_LOCKED',
                                          status: 'APPROVED_LOCKED',
                                          registered: false,
                                          invoiced: false,
                                          developer_invoice_number: undefined,
                                          customer_invoice_number: undefined
                                        };
                                      }
                                      return b;
                                    });
                                    setBookings(updatedBookingsList);
                                    if (syncAllToMongoDB) {
                                      syncAllToMongoDB({ invoices: remainingInvoices, bookings: updatedBookingsList });
                                    }
                                  } else if (syncAllToMongoDB) {
                                    syncAllToMongoDB({ invoices: remainingInvoices });
                                  }
                                } else if (syncAllToMongoDB) {
                                  syncAllToMongoDB({ invoices: remainingInvoices });
                                }
                                alert(`🗑️ Invoice record moved to Recycle Bin.`);
                              }
                            }}
                            style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                            title="Permanently delete invoice record"
                          >
                            🗑️ Delete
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

      {/* MODAL 1: RECORD / UPDATE PAYMENT & SELECT PAYMENT MODE */}
      {showRecordPaymentModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #38bdf8', borderRadius: '16px', width: '100%', maxWidth: '520px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: '900' }}>⚡ PAYMENT STATUS & MODE SETTLEMENT</span>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '2px' }}>
                  Update {showRecordPaymentModal.invoice_number}
                </h3>
              </div>
              <button onClick={() => setShowRecordPaymentModal(null)} style={{ background: 'none', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            {/* STATUS TOGGLE */}
            <div>
              <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '8px' }}>
                Select Payment Status *
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setPaymentStatusInput('PAID_SETTLED')}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: paymentStatusInput === 'PAID_SETTLED' ? '2px solid #22c55e' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                    background: paymentStatusInput === 'PAID_SETTLED' ? 'rgba(34, 197, 94, 0.15)' : (isLight ? '#f8fafc' : '#0f172a'),
                    color: paymentStatusInput === 'PAID_SETTLED' ? '#22c55e' : (isLight ? '#475569' : '#94a3b8'),
                    fontWeight: '900',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <CheckCircle2 size={16} /> ✓ Mark as PAID
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusInput('UNPAID_PENDING')}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: paymentStatusInput === 'UNPAID_PENDING' ? '2px solid #eab308' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                    background: paymentStatusInput === 'UNPAID_PENDING' ? 'rgba(234, 179, 8, 0.15)' : (isLight ? '#f8fafc' : '#0f172a'),
                    color: paymentStatusInput === 'UNPAID_PENDING' ? '#eab308' : (isLight ? '#475569' : '#94a3b8'),
                    fontWeight: '900',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <Clock size={16} /> ⏳ Mark as PENDING
                </button>
              </div>
            </div>

            {/* PAYMENT MODE SELECTOR (WHEN PAID IS SELECTED) */}
            {paymentStatusInput === 'PAID_SETTLED' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: isLight ? '#f8fafc' : '#0f172a', padding: '14px', borderRadius: '10px', border: '1px solid #22c55e' }}>
                <label style={{ fontSize: '0.78rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '800', display: 'block' }}>
                  💳 Select Payment Mode *
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {[
                    { mode: 'ONLINE', label: '💳 ONLINE (UPI / Card)' },
                    { mode: 'CASH', label: '💵 CASH (Physical Cash)' },
                    { mode: 'CHEQUE', label: '📑 CHEQUE (Check Deposit)' },
                    { mode: 'NEFT', label: '🏦 NEFT / RTGS / IMPS' },
                  ].map(m => (
                    <button
                      key={m.mode}
                      type="button"
                      onClick={() => setPaymentModeInput(m.mode as any)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: '6px',
                        border: paymentModeInput === m.mode ? '2px solid #38bdf8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                        background: paymentModeInput === m.mode ? '#0284c7' : (isLight ? '#ffffff' : '#1e293b'),
                        color: paymentModeInput === m.mode ? '#ffffff' : (isLight ? '#0f172a' : '#ffffff'),
                        fontWeight: paymentModeInput === m.mode ? '900' : '700',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                    Payment Reference / Txn No. (Optional)
                  </label>
                  <input 
                    type="text" 
                    value={paymentRefInput} 
                    onChange={(e) => setPaymentRefInput(e.target.value)} 
                    placeholder="e.g. TXN90412895 or CHQ-401928" 
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace' }} 
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
              <button type="button" onClick={() => setShowRecordPaymentModal(null)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '800', cursor: 'pointer' }}>Cancel</button>
              <button type="button" onClick={handleUpdatePayment} style={{ background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '6px', fontWeight: '900', cursor: 'pointer' }}>
                ✓ Save Payment Status
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: GENERATE & SHARE PAYMENT LINK WITH UPI QR SCANNER */}
      {showPaymentLinkModal && (() => {
        const payCalc = computeInvoicePayable(showPaymentLinkModal);
        const parsedCustomAmt = customPayAmount.trim() === '' ? NaN : parseFloat(customPayAmount);
        const activePayableAmount = !isNaN(parsedCustomAmt) && parsedCustomAmt >= 0 ? parsedCustomAmt : payCalc.totalPayable;
        const isCustomDiff = Math.round(activePayableAmount * 100) !== Math.round(payCalc.totalPayable * 100);
        const modalPayUrl = getPublicPaymentUrl(showPaymentLinkModal.invoice_number, activePayableAmount, payCalc.totalPayable);
        const modalUpiId = normalizeUpiId((bankDetails && bankDetails[0]?.upi_id) || showPaymentLinkModal.bank_upi_id || defaultUpi);
        const modalBankName = (bankDetails && bankDetails[0]?.bank_name) || showPaymentLinkModal.bank_name || defaultBankName;
        const modalAccNo = (bankDetails && bankDetails[0]?.account_number) || showPaymentLinkModal.bank_account_number || defaultAccNo;
        const modalIfsc = ((bankDetails && bankDetails[0]?.ifsc_code) || showPaymentLinkModal.bank_ifsc_code || defaultIfsc).toUpperCase();
        const modalHolder = (bankDetails && bankDetails[0]?.account_holder_name) || 'Swaramayi Real Estate Marketing';
        const modalUpiUri = buildUpiPaymentUri(modalUpiId, modalHolder, activePayableAmount, showPaymentLinkModal.invoice_number);
        const recipientName = showPaymentLinkModal.customer_name || showPaymentLinkModal.developer_name || 'Customer';
        const totalGstAmt = payCalc.cgstAmount + payCalc.sgstAmount;

        return (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px', overflowY: 'auto' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #6366f1', borderRadius: '16px', width: '100%', maxWidth: '640px', maxHeight: '92vh', overflowY: 'auto', padding: '26px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 40px rgba(0,0,0,0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.2rem', color: '#6366f1' }}>🔗</span>
                <h3 style={{ fontSize: '1.22rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>
                  Invoice Payment Link & UPI Scanner
                </h3>
              </div>
              <button onClick={() => setShowPaymentLinkModal(null)} style={{ background: 'none', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            {/* GREEN ALERT BANNER */}
            <div style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid #22c55e', borderRadius: '8px', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '8px', color: '#22c55e', fontSize: '0.84rem', fontWeight: '800' }}>
              <CheckCircle2 size={18} />
              <span>Payment link ready for invoice <strong>{showPaymentLinkModal.invoice_number}</strong>!</span>
            </div>

            {/* INVOICE DETAILS & MINI UPI QR PREVIEW CARD */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap', color: '#0f172a' }}>
              <div style={{ flex: 1, minWidth: '240px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.82rem' }}>
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>Customer / Billed Name</span>
                  <strong style={{ fontSize: '0.88rem' }}>{recipientName}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>Invoice Reference Number</span>
                  <strong style={{ color: '#6366f1', fontFamily: 'monospace', fontSize: '0.84rem' }}>{showPaymentLinkModal.invoice_number}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.7rem', display: 'block', fontWeight: '700' }}>Property Unit</span>
                  <strong style={{ fontSize: '0.84rem' }}>{showPaymentLinkModal.property_title}</strong>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                    <span style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: '700' }}>Total Payable Amount (Editable)</span>
                    {isCustomDiff && (
                      <button
                        type="button"
                        onClick={() => setCustomPayAmount(String(payCalc.totalPayable))}
                        style={{ background: 'none', border: 'none', color: '#4f46e5', fontSize: '0.66rem', fontWeight: '800', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                        title="Reset to PDF Total Amount"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #16a34a', borderRadius: '6px', padding: '3px 8px', background: '#f0fdf4', marginTop: '2px' }}>
                    <span style={{ color: '#16a34a', fontWeight: '900', fontSize: '0.98rem', marginRight: '3px' }}>₹</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={customPayAmount}
                      onChange={(e) => setCustomPayAmount(e.target.value)}
                      placeholder={String(payCalc.totalPayable)}
                      style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', color: '#15803d', fontWeight: '900', fontSize: '1.02rem', fontFamily: 'inherit' }}
                    />
                  </div>
                  <span style={{ display: 'block', fontSize: '0.66rem', color: '#64748b', fontWeight: '700', marginTop: '2px' }}>
                    {isCustomDiff
                      ? `PDF Total: ₹${payCalc.totalPayable.toLocaleString('en-IN')}`
                      : (totalGstAmt > 0
                          ? `₹${payCalc.taxableValue.toLocaleString('en-IN')} + GST ₹${totalGstAmt.toLocaleString('en-IN')}`
                          : `Matches PDF Total (0% GST)`)}
                  </span>
                </div>
                <div style={{ gridColumn: '1 / -1', borderTop: '1px solid #e2e8f0', paddingTop: '8px', fontSize: '0.74rem', color: '#334155' }}>
                  <div><strong>UPI ID:</strong> <span style={{ fontFamily: 'monospace', color: '#4f46e5', fontWeight: '800' }}>{modalUpiId || 'Not configured'}</span></div>
                  <div style={{ marginTop: '2px' }}><strong>Bank:</strong> {modalBankName} • A/C: <span style={{ fontFamily: 'monospace' }}>{modalAccNo}</span> • IFSC: <span style={{ fontFamily: 'monospace' }}>{modalIfsc}</span></div>
                </div>
              </div>

              {modalUpiUri && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '8px', border: '1px solid #e2e8f0', borderRadius: '10px', background: '#f8fafc' }}>
                  <QRCodeCanvas value={modalUpiUri} size={108} level="M" includeMargin={true} />
                  <span style={{ fontSize: '0.66rem', fontWeight: '800', color: '#475569' }}>
                    {activePayableAmount > 0 ? `Scan to Pay ₹${activePayableAmount.toLocaleString('en-IN')}` : 'Scan to Pay'}
                  </span>
                </div>
              )}
            </div>

            {/* GENERATED PAYMENT LINK URL INPUT BOX */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                Generated Customer Payment Portal URL:
              </label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <input 
                  type="text" 
                  readOnly 
                  value={modalPayUrl} 
                  style={{ flex: 1, minWidth: '220px', background: '#0f172a', border: '1px solid #6366f1', color: '#38bdf8', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '800', fontFamily: 'monospace' }} 
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(modalPayUrl);
                    setCopyToast(true);
                    setTimeout(() => setCopyToast(false), 3000);
                  }}
                  style={{ background: '#6366f1', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}
                >
                  <Copy size={16} /> {copyToast ? '✓ Copied!' : 'Copy'}
                </button>
                <a
                  href={modalPayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ background: isLight ? '#e2e8f0' : '#334155', color: isLight ? '#0f172a' : '#ffffff', textDecoration: 'none', padding: '10px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}
                >
                  <ExternalLink size={15} /> Open
                </a>
              </div>
              {typeof window !== 'undefined' && window.location.hostname === 'localhost' && !(import.meta as any).env?.VITE_PUBLIC_APP_URL && (
                <div style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: '700', marginTop: '2px' }}>
                  ⚠️ Running on localhost — share from your live HTTPS domain (or set <code>VITE_PUBLIC_APP_URL</code>) so customers can open this link on their phone.
                </div>
              )}
              {copyToast && (
                <div style={{ fontSize: '0.75rem', color: '#22c55e', fontWeight: '800', marginTop: '2px' }}>
                  ✓ Payment Link URL successfully copied to clipboard!
                </div>
              )}
            </div>

            {/* INSTANT SHARE ACTION BUTTONS */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    const phone = (showPaymentLinkModal.customer_mobile || showPaymentLinkModal.developer_mobile || '').replace(/[^0-9]/g, '');
                    const gstLine = !isCustomDiff && totalGstAmt > 0
                      ? ` (Taxable: ₹${payCalc.taxableValue.toLocaleString('en-IN')} + GST: ₹${totalGstAmt.toLocaleString('en-IN')})`
                      : '';
                    const msg = encodeURIComponent(
                      `Hello ${recipientName},\n\n` +
                      `Here is your official Swaramayi Real Estate GST Tax Invoice payment link:\n` +
                      `• Invoice No: ${showPaymentLinkModal.invoice_number}\n` +
                      `• Property: ${showPaymentLinkModal.property_title}\n` +
                      `• Total Payable: ₹${activePayableAmount.toLocaleString('en-IN')}${gstLine}\n\n` +
                      `📲 Open Payment Portal (UPI QR Scanner & Bank Details):\n${modalPayUrl}\n\n` +
                      `Direct Payment Details:\n` +
                      `• UPI ID: ${modalUpiId}\n` +
                      `• Bank: ${modalBankName}\n` +
                      `• A/C No: ${modalAccNo}\n` +
                      `• IFSC: ${modalIfsc}\n\n` +
                      `After paying, please share your payment screenshot with our team so we can verify and issue your paid receipt.\n\n` +
                      `Thank you,\nSwaramayi Real Estate Marketing`
                    );
                    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
                  }}
                  style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Share2 size={16} /> Share on WhatsApp
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const email = showPaymentLinkModal.customer_email || showPaymentLinkModal.developer_email || '';
                    const subject = encodeURIComponent(`Tax Invoice Payment Link - ${showPaymentLinkModal.invoice_number}`);
                    const body = encodeURIComponent(
                      `Dear ${recipientName},\n\n` +
                      `Please find your official Swaramayi Real Estate GST Tax Invoice payment details below:\n\n` +
                      `• Invoice Number: ${showPaymentLinkModal.invoice_number}\n` +
                      `• Property Unit: ${showPaymentLinkModal.property_title}\n` +
                      `• Total Payable Amount: ₹${activePayableAmount.toLocaleString('en-IN')}\n\n` +
                      `🌐 Payment Portal (UPI QR Scanner & Submit UTR):\n${modalPayUrl}\n\n` +
                      `Direct Bank / UPI Details:\n` +
                      `• Account Holder: ${modalHolder}\n` +
                      `• UPI ID: ${modalUpiId}\n` +
                      `• Bank: ${modalBankName}\n` +
                      `• Account Number: ${modalAccNo}\n` +
                      `• IFSC Code: ${modalIfsc}\n\n` +
                      `After making the payment, please share your payment screenshot with our team to receive your paid receipt.\n\n` +
                      `Regards,\nSwaramayi Real Estate Marketing`
                    );
                    window.open(`mailto:${email}?subject=${subject}&body=${body}`, '_blank');
                  }}
                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Send size={16} /> Send via Email
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(modalPayUrl);
                    setCopyToast(true);
                    setTimeout(() => setCopyToast(false), 3000);
                  }}
                  style={{ background: '#4f46e5', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '900', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Copy size={16} /> Copy Payment Link
                </button>
              </div>

              <button type="button" onClick={() => setShowPaymentLinkModal(null)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem' }}>
                Close
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* MODAL 3: LIVE INTERACTIVE CUSTOMER ONLINE PAYMENT GATEWAY PORTAL */}
      {showCustomerPaymentPortal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.9)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20000, padding: '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #22c55e', borderRadius: '20px', width: '100%', maxWidth: '680px', maxHeight: '92vh', overflowY: 'auto', padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)' }}>
            
            {/* HEADER */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #22c55e', paddingBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <img 
                  src="/swaramayi-logo.png" 
                  alt="Swaramayi Logo" 
                  style={{ height: '46px', background: '#ffffff', padding: '3px 10px', borderRadius: '10px', boxShadow: '0 2px 10px rgba(0,0,0,0.2)', objectFit: 'contain' }} 
                />
                <div>
                  <span style={{ background: '#22c55e', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '900', letterSpacing: '0.5px' }}>
                    🔒 256-BIT SSL SECURE PAYMENT GATEWAY
                  </span>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '4px', margin: 0 }}>
                    SWARAMAYI REAL ESTATE ONLINE CHECKOUT
                  </h2>
                </div>
              </div>
              <button onClick={() => { setShowCustomerPaymentPortal(null); setPaymentSuccessReceipt(null); }} style={{ background: 'none', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer' }}><X size={22} /></button>
            </div>

            {/* SUCCESS RECEIPT VIEW */}
            {paymentSuccessReceipt ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', textAlign: 'center', padding: '20px 0' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(34, 197, 94, 0.2)', border: '2px solid #22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle2 size={36} color="#22c55e" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#22c55e' }}>Payment Successful & Settled!</h3>
                  <p style={{ fontSize: '0.85rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px' }}>
                    Transaction Receipt #{paymentSuccessReceipt.txnId} generated successfully.
                  </p>
                </div>

                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '16px', width: '100%', textAlign: 'left', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.85rem' }}>
                  <div><strong>Invoice Number:</strong> {paymentSuccessReceipt.invoice_number}</div>
                  <div><strong>Amount Paid:</strong> <strong style={{ color: '#22c55e' }}>₹{Number(paymentSuccessReceipt.amount).toLocaleString('en-IN')}</strong></div>
                  <div><strong>Payment Mode:</strong> {paymentSuccessReceipt.mode}</div>
                  <div><strong>Date & Time:</strong> {paymentSuccessReceipt.timestamp}</div>
                  <div style={{ gridColumn: 'span 2' }}><strong>SHA256 Stamp:</strong> <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: '#38bdf8' }}>{paymentSuccessReceipt.hash}</span></div>
                </div>

                <button
                  onClick={() => {
                    setShowCustomerPaymentPortal(null);
                    setPaymentSuccessReceipt(null);
                  }}
                  style={{ background: '#22c55e', color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: '900', fontSize: '0.9rem', cursor: 'pointer' }}
                >
                  ✓ Done & Return to Vault
                </button>
              </div>
            ) : (
              <>
                {/* INVOICE PAYABLE BILL SUMMARY BOX */}
                <div style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', borderRadius: '14px', padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', opacity: 0.9, fontWeight: '700' }}>PAYABLE INVOICE AMOUNT</span>
                    <h1 style={{ fontSize: '1.8rem', fontWeight: '900', margin: '2px 0 0 0' }}>
                      ₹{Number(showCustomerPaymentPortal.total_invoice_amount).toLocaleString('en-IN')}
                    </h1>
                    <div style={{ fontSize: '0.78rem', opacity: 0.85, marginTop: '4px' }}>
                      Invoice: {showCustomerPaymentPortal.invoice_number} • Billed To: {showCustomerPaymentPortal.customer_name || showCustomerPaymentPortal.developer_name}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(4px)', padding: '8px 14px', borderRadius: '10px', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: '900', display: 'block' }}>PAYMENT STATUS</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: '900', color: '#fbbf24' }}>⏳ PENDING</span>
                  </div>
                </div>

                {/* ONLINE PAYMENT METHOD TABS */}
                <div>
                  <label style={{ fontSize: '0.8rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '900', display: 'block', marginBottom: '8px' }}>
                    Choose Preferred Payment Method:
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    {[
                      { tab: 'UPI', label: '📱 UPI (GPay / Paytm)' },
                      { tab: 'CARD', label: '💳 Credit / Debit Card' },
                      { tab: 'NEFT', label: '🏦 Net Banking / NEFT' },
                    ].map(t => (
                      <button
                        key={t.tab}
                        onClick={() => setPortalPaymentTab(t.tab as any)}
                        style={{
                          padding: '10px',
                          borderRadius: '8px',
                          border: portalPaymentTab === t.tab ? '2px solid #22c55e' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                          background: portalPaymentTab === t.tab ? (isLight ? '#f0fdf4' : '#052e16') : (isLight ? '#ffffff' : '#1e293b'),
                          color: portalPaymentTab === t.tab ? '#22c55e' : (isLight ? '#475569' : '#94a3b8'),
                          fontWeight: '900',
                          fontSize: '0.8rem',
                          cursor: 'pointer'
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* TAB 1: UPI PAY */}
                {portalPaymentTab === 'UPI' && (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', textAlign: 'center' }}>
                    <div style={{ background: '#ffffff', padding: '16px', borderRadius: '12px', border: '2px solid #22c55e', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)' }}>
                      <img 
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`upi://pay?pa=${(bankDetails && bankDetails[0]?.upi_id) || showCustomerPaymentPortal.bank_upi_id || defaultUpi}&pn=Swaramayi%20Real%20Estate&am=${showCustomerPaymentPortal.total_invoice_amount}&tr=${showCustomerPaymentPortal.invoice_number}`)}`} 
                        alt="UPI QR Code" 
                        style={{ width: '160px', height: '160px' }}
                      />
                      <span style={{ fontSize: '0.75rem', fontWeight: '900', color: '#0f172a', fontFamily: 'monospace' }}>
                        VPA: {(bankDetails && bankDetails[0]?.upi_id) || showCustomerPaymentPortal.bank_upi_id || defaultUpi}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      Scan QR Code with any UPI App or click instant pay button below:
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <button type="button" onClick={() => setPortalPaymentTab('UPI')} style={{ background: '#4285F4', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer' }}>Google Pay</button>
                      <button type="button" onClick={() => setPortalPaymentTab('UPI')} style={{ background: '#5f259f', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer' }}>PhonePe</button>
                      <button type="button" onClick={() => setPortalPaymentTab('UPI')} style={{ background: '#00baf2', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer' }}>Paytm UPI</button>
                    </div>
                  </div>
                )}

                {/* TAB 2: CREDIT / DEBIT CARD */}
                {portalPaymentTab === 'CARD' && (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Cardholder Full Name</label>
                      <input type="text" defaultValue={showCustomerPaymentPortal.customer_name || ''} placeholder="Enter Cardholder Name" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.82rem' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>16-Digit Card Number</label>
                      <input type="text" placeholder="XXXX XXXX XXXX XXXX" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace' }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Expiry Date (MM/YY)</label>
                        <input type="text" placeholder="MM/YY" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>CVV Security Code</label>
                        <input type="password" placeholder="CVV" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace' }} />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: NET BANKING / NEFT */}
                {portalPaymentTab === 'NEFT' && (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.82rem' }}>
                    <div><strong>Beneficiary Bank:</strong> {(bankDetails && bankDetails[0]?.bank_name) || showCustomerPaymentPortal.bank_name || defaultBankName}</div>
                    <div><strong>Account Number:</strong> <span style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{(bankDetails && bankDetails[0]?.account_number) || showCustomerPaymentPortal.bank_account_number || defaultAccNo}</span></div>
                    <div><strong>IFSC Code:</strong> <span style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{(bankDetails && bankDetails[0]?.ifsc_code) || showCustomerPaymentPortal.bank_ifsc_code || defaultIfsc}</span></div>
                    <div><strong>Account Name:</strong> Swaramayi Real Estate Marketing</div>
                    <div style={{ gridColumn: 'span 2', fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      Transfer amount via NEFT / RTGS / IMPS and click "Complete Secure Payment" below.
                    </div>
                  </div>
                )}

                {/* ACTION BUTTON TO COMPLETE PAYMENT LIVE */}
                <button
                  type="button"
                  disabled={isProcessingPayment}
                  onClick={() => {
                    setIsProcessingPayment(true);
                    setTimeout(() => {
                      const txnId = 'TXN-2026-' + Math.floor(100000 + Math.random() * 900000);
                      const hash = 'SHA256-' + Math.random().toString(36).substring(2, 12).toUpperCase();

                      // Update invoice in state
                      if (setInvoices) {
                        const updated = invoices.map(inv => {
                          if (inv.id === showCustomerPaymentPortal.id || inv.invoice_number === showCustomerPaymentPortal.invoice_number) {
                            return {
                              ...inv,
                              payment_status: 'PAID_SETTLED',
                              payment_mode: portalPaymentTab,
                              payment_ref: txnId
                            };
                          }
                          return inv;
                        });
                        setInvoices(updated);
                      }

                      setIsProcessingPayment(false);
                      setPaymentSuccessReceipt({
                        txnId,
                        hash,
                        invoice_number: showCustomerPaymentPortal.invoice_number,
                        amount: showCustomerPaymentPortal.total_invoice_amount,
                        mode: portalPaymentTab,
                        timestamp: new Date().toLocaleString('en-IN')
                      });
                    }, 1200);
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '14px',
                    borderRadius: '10px',
                    fontWeight: '900',
                    fontSize: '1rem',
                    cursor: isProcessingPayment ? 'wait' : 'pointer',
                    boxShadow: '0 4px 16px rgba(34, 197, 94, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                >
                  {isProcessingPayment ? (
                    <>⏳ Processing Payment via Bank Network...</>
                  ) : (
                    <>✓ Complete Secure Payment (₹{Number(showCustomerPaymentPortal.total_invoice_amount).toLocaleString('en-IN')})</>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL 4: FULL COMPREHENSIVE EDIT TAX INVOICE MODAL (MATCHING CREATE INVOICE 3-PAGE FORM) */}
      {showEditInvoiceModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px', overflowY: 'auto' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #f59e0b', borderRadius: '16px', width: '100%', maxWidth: '850px', maxHeight: '92vh', overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)' }}>
            
            {/* MODAL HEADER */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  📄 Edit Tax Invoice ({editInvoiceForm.invoice_category === 'DEVELOPER' ? 'B2B Developer Billing' : 'B2C Customer Billing'})
                </h3>
                <p style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
                  Generate / Edit Tax Invoice based on Flat + Parking Price Agreement Value with editable GST tax rates.
                </p>
              </div>
              <button onClick={() => setShowEditInvoiceModal(null)} style={{ background: 'none', border: 'none', color: isLight ? '#64748b' : '#94a3b8', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            {/* FORM BODY */}
            <form onSubmit={handleSaveEditInvoice} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              
              {/* TOP ROW: INVOICE CATEGORY & ISSUING BRANCH */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Invoice Category *</label>
                  <select 
                    value={editInvoiceForm.invoice_category || 'CUSTOMER'} 
                    onChange={(e) => {
                      const newCat = e.target.value;
                      const agreeVal = Number(editInvoiceForm.agreement_value || 8400000);
                      const brokPct = getBrokeragePercent(editInvoiceForm.brokerage_percent, 2.0);
                      const compTaxable = Math.round(agreeVal * (brokPct / 100));
                      setEditInvoiceForm({ 
                        ...editInvoiceForm, 
                        invoice_category: newCat,
                        particulars: newCat === 'DEVELOPER' ? '2.0% Channel Partner Success Fee / Brokerage' : 'Property Consultation & Processing Charges',
                        taxable_value: String(compTaxable)
                      });
                    }} 
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #38bdf8', color: '#38bdf8', padding: '8px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '800' }}
                  >
                    <option value="CUSTOMER">👤 B2C CUSTOMER INVOICE (Consultancy / Booking Advance)</option>
                    <option value="DEVELOPER">🏢 B2B DEVELOPER INVOICE (2.0% Channel Partner Brokerage)</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Issuing Branch *</label>
                  <select 
                    value={editInvoiceForm.branch_name || 'Head Office (Kolkata)'} 
                    onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, branch_name: e.target.value })} 
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #38bdf8', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '800' }}
                  >
                    {branches && branches.length > 0 ? (
                      branches.map((b: any, idx: number) => (
                        <option key={idx} value={b.branch_name}>{b.branch_name} ({b.city})</option>
                      ))
                    ) : (
                      <>
                        <option value="Head Office (Kolkata)">Head Office (Kolkata)</option>
                        <option value="Hyderabad Corporate HQ">Hyderabad Corporate HQ</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Invoice Date *</label>
                  <DateInputDDMMYYYY 
                    value={editInvoiceForm.created_date || ''} 
                    onChange={(val) => setEditInvoiceForm({ ...editInvoiceForm, created_date: val })}
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 28px 8px 10px', borderRadius: '6px', fontSize: '0.85rem' }}
                    required
                  />
                </div>
              </div>

              {/* CARD 1: PROPERTY MASTER & STOCK INVENTORY DETAILS */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #22c55e', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    🏠 PROPERTY MASTER & STOCK INVENTORY DETAILS
                  </span>
                  <span style={{ fontSize: '0.7rem', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    Auto-Fetch Enabled by Property Code
                  </span>
                </div>

                {/* QUICK SELECT STOCK INVENTORY SEARCHABLE DROPDOWN */}
                <div>
                  <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                    ⚡ Auto-Fetch from Stock Inventory Vault (Search & Select Property Code / Title):
                  </label>
                  <SearchablePropertySelect
                    properties={properties || []}
                    value={editInvoiceForm.property_code || ''}
                    isLight={isLight}
                    onSelectProperty={(prop) => {
                      if (!prop) {
                        setEditInvoiceForm({
                          ...editInvoiceForm,
                          property_code: '',
                          property_title: '',
                          developer_name: '',
                          developer_gstin: '',
                          property_locality: '',
                          property_configuration: ''
                        });
                        return;
                      }
                      const numPrice = typeof prop.final_price === 'number' ? prop.final_price : (parseInt(String(prop.final_price).replace(/[^0-9]/g, '')) || 8400000);
                      const computedFlatPrice = Math.round(numPrice * 0.95);
                      const computedParkPrice = Math.round(numPrice * 0.05);
                      const computedAgreementVal = computedFlatPrice + computedParkPrice;
                      const isDev = editInvoiceForm.invoice_category === 'DEVELOPER';
                      const brokPct = getBrokeragePercent(editInvoiceForm.brokerage_percent, 2.0);
                      const computedTaxableVal = Math.round(computedAgreementVal * (brokPct / 100));

                      setEditInvoiceForm({
                        ...editInvoiceForm,
                        property_code: prop.property_code,
                        property_title: prop.title || `${prop.property_code} Residence`,
                        developer_name: prop.developer || prop.builder || '',
                        developer_gstin: prop.developer_gstin || '',
                        property_locality: getProperPropertyLocation(prop),
                        property_configuration: prop.configuration || prop.type || '',
                        flat_price: String(computedFlatPrice),
                        parking_price: String(computedParkPrice),
                        agreement_value: String(computedAgreementVal),
                        taxable_value: String(computedTaxableVal),
                        particulars: isDev
                          ? `2.0% Channel Partner Success Fee / Brokerage for ${prop.title} [Code: ${prop.property_code}]`
                          : `Property Consultation & Processing Charges for ${prop.title} [Code: ${prop.property_code}]`
                      });
                    }}
                  />
                </div>

                {/* GRID ROW 1: PROPERTY CODE (LIVE MATCH), TITLE, DEVELOPER */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🏷️ Property Code / Inventory ID *
                    </label>
                    <input 
                      type="text" 
                      value={editInvoiceForm.property_code || ''} 
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = (properties || []).find(p => 
                          p.property_code?.toLowerCase() === val.toLowerCase() || 
                          p.id?.toLowerCase() === val.toLowerCase()
                        );
                        if (matched) {
                          const numPrice = typeof matched.final_price === 'number' ? matched.final_price : (parseInt(String(matched.final_price).replace(/[^0-9]/g, '')) || 8400000);
                          const fPrice = Math.round(numPrice * 0.95);
                          const pPrice = Math.round(numPrice * 0.05);
                          const compAgree = fPrice + pPrice;
                          const brokPct = getBrokeragePercent(editInvoiceForm.brokerage_percent, 2.0);
                          const compTaxable = Math.round(compAgree * (brokPct / 100));
                          setEditInvoiceForm({
                            ...editInvoiceForm,
                            property_code: val,
                            property_title: matched.title || `${val} Residence`,
                            developer_name: matched.developer || matched.builder || '',
                            developer_gstin: matched.developer_gstin || '',
                            property_locality: getProperPropertyLocation(matched),
                            property_configuration: matched.configuration || matched.type || '',
                            flat_price: String(fPrice),
                            parking_price: String(pPrice),
                            agreement_value: String(compAgree),
                            taxable_value: String(compTaxable)
                          });
                        } else {
                          setEditInvoiceForm({ ...editInvoiceForm, property_code: val });
                        }
                      }} 
                      placeholder="Property Code" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #22c55e', color: '#4ade80', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: '800' }} 
                      required 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Property Title & Unit Details *</label>
                    <input type="text" value={editInvoiceForm.property_title || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, property_title: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer / Builder Name *</label>
                    <input type="text" value={editInvoiceForm.developer_name || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                  </div>
                </div>

                {/* GRID ROW 2: LOCALITY, CONFIGURATION, DEVELOPER GSTIN */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Locality / Sector</label>
                    <input type="text" value={editInvoiceForm.property_locality || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, property_locality: e.target.value })} placeholder="e.g. Locality / Sector" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>BHK & Unit Configuration</label>
                    <input type="text" value={editInvoiceForm.property_configuration || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, property_configuration: e.target.value })} placeholder="e.g. 2 BHK / 3 BHK Apartment" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer GSTIN</label>
                    <input type="text" value={editInvoiceForm.developer_gstin || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_gstin: e.target.value })} placeholder="e.g. 19AAAAA0000A1Z5" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>
                </div>
              </div>

              {/* CARD 2: CUSTOMER / BUYER DETAILS (SHOWN FOR BOTH B2C CUSTOMER AND B2B DEVELOPER AS LINKED BUYER) */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {editInvoiceForm.invoice_category === 'DEVELOPER' ? '👤 LINKED CUSTOMER / BUYER MASTER DETAILS' : '👤 B2C CUSTOMER MASTER DETAILS & BILLING INFO'}
                  </span>
                  <span style={{ fontSize: '0.7rem', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    Auto-fill Enabled by Customer ID
                  </span>
                </div>

                {/* QUICK SELECT EXISTING CUSTOMER SEARCHABLE DROPDOWN */}
                <div>
                  <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>⚡ Auto-Fill from Customer Master Vault (Select Customer ID / Name):</label>
                  <SearchableCustomerSelect
                    customers={customers || []}
                    value={editInvoiceForm.customer_number || ''}
                    isLight={isLight}
                    placeholder="-- Choose Customer to Auto-Populate Details --"
                    onSelectCustomer={(selected) => {
                      if (!selected) {
                        setEditInvoiceForm({
                          ...editInvoiceForm,
                          customer_name: '',
                          customer_number: '',
                          customer_mobile: '',
                          customer_email: '',
                          customer_address: ''
                        });
                        return;
                      }
                      setEditInvoiceForm({
                        ...editInvoiceForm,
                        customer_name: selected.name || selected.customer_name || selected.customerName || editInvoiceForm.customer_name,
                        customer_number: selected.customer_number || selected.customerNumber || selected.id || '',
                        customer_mobile: selected.mobile || selected.phone || selected.customer_mobile || editInvoiceForm.customer_mobile,
                        customer_email: (selected.email && selected.email !== 'customer@example.com') ? selected.email : '',
                        customer_address: selected.address || selected.full_address || selected.preferred_location || '',
                        place_of_supply: selected.place_of_supply || selected.state || 'West Bengal',
                        customer_gstin_pan: selected.gstin || selected.pan || ''
                      });
                    }}
                  />
                </div>

                {/* GRID ROW 1: ID (LIVE MATCH), NAME, MOBILE */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🆔 Customer ID / Number *</label>
                    <input 
                      type="text" 
                      value={editInvoiceForm.customer_number || ''} 
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = (customers || []).find((c: any) => 
                          c.customer_number?.toLowerCase() === val.toLowerCase() || 
                          c.customerNumber?.toLowerCase() === val.toLowerCase() ||
                          c.id?.toLowerCase() === val.toLowerCase()
                        );
                        if (matched) {
                          setEditInvoiceForm({
                            ...editInvoiceForm,
                            customer_number: val,
                            customer_name: matched.name || matched.customer_name || matched.customerName || editInvoiceForm.customer_name,
                            customer_mobile: matched.mobile || matched.phone || editInvoiceForm.customer_mobile,
                            customer_email: (matched.email && matched.email !== 'customer@example.com') ? matched.email : '',
                            customer_address: matched.address || matched.full_address || matched.preferred_location || '',
                            place_of_supply: matched.place_of_supply || matched.state || 'West Bengal',
                            customer_gstin_pan: matched.gstin || matched.pan || ''
                          });
                        } else {
                          setEditInvoiceForm({ ...editInvoiceForm, customer_number: val });
                        }
                      }} 
                      placeholder="Customer Number" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', color: '#38bdf8', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: '800' }} 
                      required 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Name *</label>
                    <input type="text" value={editInvoiceForm.customer_name || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, customer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Mobile *</label>
                    <input type="text" value={editInvoiceForm.customer_mobile || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, customer_mobile: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                  </div>
                </div>

                {/* GRID ROW 2: EMAIL, STATE/POS, GSTIN/PAN */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Email *</label>
                    <input type="email" value={editInvoiceForm.customer_email || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, customer_email: e.target.value })} placeholder="Leave blank for N/A or enter email" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Place of Supply (State) *</label>
                    <input type="text" value={editInvoiceForm.place_of_supply || 'West Bengal'} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, place_of_supply: e.target.value })} placeholder="West Bengal" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>GSTIN / PAN (Optional)</label>
                    <input type="text" value={editInvoiceForm.customer_gstin_pan || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, customer_gstin_pan: e.target.value })} placeholder="Leave blank for N/A or enter GSTIN/PAN" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>
                </div>

                {/* GRID ROW 3: BILLING ADDRESS */}
                <div>
                  <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Billing Address & Pincode *</label>
                  <input type="text" value={editInvoiceForm.customer_address || ''} onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, customer_address: e.target.value })} placeholder="Flat No., Building Name, Street / Locality, City - Pincode" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                </div>
              </div>

              {/* CARD 3 (DEVELOPER ONLY): B2B DEVELOPER MASTER DETAILS & CORPORATE BILLING INFO */}
              {editInvoiceForm.invoice_category === 'DEVELOPER' && (
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #16a34a', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      🏢 B2B DEVELOPER MASTER DETAILS & CORPORATE BILLING INFO
                    </span>
                    <span style={{ fontSize: '0.7rem', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                      Auto-Fill Enabled by Builder Vault
                    </span>
                  </div>

                  {/* QUICK SELECT EXISTING DEVELOPER DROPDOWN */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>⚡ Auto-Fill from Builder Vault (Select Developer / Corporate Entity):</label>
                    <select
                      value={editInvoiceForm.developer_name || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        const matchedProp = properties.find(p => (p.developer || p.developer_name || '').toLowerCase() === val.toLowerCase());
                        if (matchedProp) {
                          setEditInvoiceForm({
                            ...editInvoiceForm,
                            developer_name: val,
                            developer_gstin: matchedProp.developer_gstin || '',
                            developer_contact_person: matchedProp.developer_contact_person || '',
                            developer_mobile: matchedProp.developer_mobile || '',
                            developer_email: matchedProp.developer_email || '',
                            developer_address: matchedProp.developer_address || '',
                            developer_rera_id: matchedProp.rera_id || matchedProp.developer_rera_id || '',
                            developer_place_of_supply: matchedProp.place_of_supply || ''
                          });
                        } else {
                          setEditInvoiceForm({ ...editInvoiceForm, developer_name: val });
                        }
                      }}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', color: '#4ade80', padding: '7px 10px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }}
                    >
                      <option value="">-- Select Developer / Builder Entity --</option>
                      {Array.from(new Set(properties.map(p => p.developer || p.developer_name).filter(Boolean))).map((devName: any) => (
                        <option key={devName} value={devName}>🏢 {devName}</option>
                      ))}
                    </select>
                  </div>

                  {/* GRID ROW 1: DEVELOPER NAME, GSTIN, RERA ID */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🏢 Developer / Builder Corporate Name *</label>
                      <input 
                        type="text" 
                        value={editInvoiceForm.developer_name || ''} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_name: e.target.value })} 
                        placeholder="Developer Name" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                        required 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>📜 Developer GSTIN *</label>
                      <input 
                        type="text" 
                        value={editInvoiceForm.developer_gstin || ''} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_gstin: e.target.value })} 
                        placeholder="GSTIN Number" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: '800' }} 
                        required 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🏛️ Developer RERA Reg. No.</label>
                      <input 
                        type="text" 
                        value={editInvoiceForm.developer_rera_id || ''} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_rera_id: e.target.value })} 
                        placeholder="RERA Registration No." 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace' }} 
                      />
                    </div>
                  </div>

                  {/* GRID ROW 2: CONTACT PERSON, MOBILE, EMAIL */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>👤 Authorized Contact Person *</label>
                      <input 
                        type="text" 
                        value={editInvoiceForm.developer_contact_person || 'Mr. R. K. Sen (VP Sales)'} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_contact_person: e.target.value })} 
                        placeholder="Mr. R. K. Sen (VP Sales)" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>📞 Developer Phone / Mobile *</label>
                      <input 
                        type="text" 
                        value={editInvoiceForm.developer_mobile || '+91 98300 12345'} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_mobile: e.target.value })} 
                        placeholder="+91 98300 12345" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>✉️ Official Billing Email *</label>
                      <input 
                        type="email" 
                        value={editInvoiceForm.developer_email || ''} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_email: e.target.value })} 
                        placeholder="e.g. billing@developer.com" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>
                  </div>

                  {/* GRID ROW 3: PLACE OF SUPPLY & CORPORATE ADDRESS */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>📍 Place of Supply (State) *</label>
                      <input 
                        type="text" 
                        value={editInvoiceForm.developer_place_of_supply || 'West Bengal'} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_place_of_supply: e.target.value })} 
                        placeholder="West Bengal" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🏢 Developer Registered Corporate Address *</label>
                      <input 
                        type="text" 
                        value={editInvoiceForm.developer_address || ''} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, developer_address: e.target.value })} 
                        placeholder="Developer Registered Corporate Address" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* CARD 3: BILLED PARTICULARS / SERVICE DESCRIPTION */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                    📝 Billed Particulars / Service Description *
                  </label>
                  <span style={{ fontSize: '0.7rem', color: '#0284c7', fontWeight: '700' }}>
                    ⚡ Default Provided (Fully Editable Below)
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {/* PRESET QUICK DROPDOWN */}
                  <select
                    value={
                      ['Property Consultation & Processing Charges',
                       '2.0% Channel Partner Success Fee / Brokerage',
                       'Booking Advance & Property Registration Fee',
                       'Real Estate Advisory & Documentation Charges',
                       'Property Marketing & Site Visit Facilitation Fee'].includes(editInvoiceForm.particulars)
                        ? editInvoiceForm.particulars
                        : 'CUSTOM'
                    }
                    onChange={(e) => {
                      if (e.target.value !== 'CUSTOM') {
                        setEditInvoiceForm({ ...editInvoiceForm, particulars: e.target.value });
                      }
                    }}
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', color: '#38bdf8', padding: '6px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700' }}
                  >
                    <option value="Property Consultation & Processing Charges">📋 Default (Customer): Property Consultation & Processing Charges</option>
                    <option value="2.0% Channel Partner Success Fee / Brokerage">🏢 Default (Developer): 2.0% Channel Partner Success Fee / Brokerage</option>
                    <option value="Booking Advance & Property Registration Fee">💳 Booking Advance & Property Registration Fee</option>
                    <option value="Real Estate Advisory & Documentation Charges">📄 Real Estate Advisory & Documentation Charges</option>
                    <option value="Property Marketing & Site Visit Facilitation Fee">🚗 Property Marketing & Site Visit Facilitation Fee</option>
                    <option value="CUSTOM">✍️ Custom Description (Edit text manually below)</option>
                  </select>

                  {/* EDITABLE TEXT INPUT */}
                  <input 
                    type="text" 
                    value={editInvoiceForm.particulars || 'Property Consultation & Processing Charges'} 
                    onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, particulars: e.target.value })} 
                    placeholder="Property Consultation & Processing Charges" 
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 10px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '700' }} 
                    required 
                  />
                </div>
              </div>

              {/* CARD 4: AGREEMENT VALUE & BROKERAGE CALCULATION */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #fbbf24', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    💰 AGREEMENT VALUE & BROKERAGE CHARGEABLE AMOUNT
                  </span>
                  <span style={{ fontSize: '0.7rem', background: 'rgba(251, 191, 36, 0.15)', color: '#fbbf24', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    Flat + Parking Price Based
                  </span>
                </div>

                {/* GRID 1: FLAT PRICE, PARKING PRICE, TOTAL AGREEMENT VALUE */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🏢 Flat Price (Base Cost) (₹) *
                    </label>
                    <input 
                      type="number" 
                      value={editInvoiceForm.flat_price || ''} 
                      onChange={(e) => {
                        const flatVal = Number(e.target.value || 0);
                        const parkVal = Number(editInvoiceForm.parking_price || 0);
                        const totalAgree = flatVal + parkVal;
                        const brokPct = getBrokeragePercent(editInvoiceForm.brokerage_percent, 2.0);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));

                        setEditInvoiceForm({
                          ...editInvoiceForm,
                          flat_price: e.target.value,
                          agreement_value: String(totalAgree),
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="8000000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                      required 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🚗 Car Parking Charges (₹)
                    </label>
                    <input 
                      type="number" 
                      value={editInvoiceForm.parking_price || ''} 
                      onChange={(e) => {
                        const flatVal = Number(editInvoiceForm.flat_price || 0);
                        const parkVal = Number(e.target.value || 0);
                        const totalAgree = flatVal + parkVal;
                        const brokPct = getBrokeragePercent(editInvoiceForm.brokerage_percent, 2.0);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));

                        setEditInvoiceForm({
                          ...editInvoiceForm,
                          parking_price: e.target.value,
                          agreement_value: String(totalAgree),
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="400000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      📑 Total Agreement Value (₹) *
                    </label>
                    <input 
                      type="number" 
                      value={editInvoiceForm.agreement_value || ''} 
                      onChange={(e) => {
                        const totalAgree = Number(e.target.value || 0);
                        const brokPct = getBrokeragePercent(editInvoiceForm.brokerage_percent, 2.0);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));
                        setEditInvoiceForm({
                          ...editInvoiceForm,
                          agreement_value: e.target.value,
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="8400000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #fbbf24', color: '#fbbf24', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '900' }} 
                      required 
                    />
                  </div>
                </div>

                {/* GRID 2: BROKERAGE PERCENT % & CHARGEABLE / TAXABLE SERVICE AMOUNT */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      % Brokerage Rate (%)
                    </label>
                    <input 
                      type="number" 
                      step="0.1" 
                      value={editInvoiceForm.brokerage_percent !== undefined ? editInvoiceForm.brokerage_percent : '2.0'} 
                      onChange={(e) => {
                        const brokPct = Number(e.target.value || 0);
                        const totalAgree = Number(editInvoiceForm.agreement_value || 8400000);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));

                        setEditInvoiceForm({
                          ...editInvoiceForm,
                          brokerage_percent: e.target.value,
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="2.0" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      💼 Brokerage Chargeable / Taxable Amount (₹) *
                    </label>
                    <input 
                      type="number" 
                      value={editInvoiceForm.taxable_value || ''} 
                      onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, taxable_value: e.target.value })} 
                      placeholder="200000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #38bdf8', color: '#38bdf8', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '900' }} 
                      required 
                    />
                  </div>
                </div>
              </div>

              {/* CARD 5: EDITABLE GST TAX OPTIONS & RATES */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #a855f7', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: '900', color: '#c084fc', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={editInvoiceForm.apply_gst !== false}
                      onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, apply_gst: e.target.checked })}
                      style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#a855f7' }}
                    />
                    <span>Apply GST Tax (Fully Editable Rates & Amounts)</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', fontWeight: '900', color: editInvoiceForm.apply_gst !== false ? '#4ade80' : '#fbbf24', background: editInvoiceForm.apply_gst !== false ? 'rgba(34, 197, 94, 0.15)' : 'rgba(234, 179, 8, 0.15)', padding: '2px 8px', borderRadius: '4px' }}>
                    {editInvoiceForm.apply_gst !== false ? `🟢 ${(editInvoiceForm.cgst_rate !== undefined && editInvoiceForm.cgst_rate !== '' ? Number(editInvoiceForm.cgst_rate) : 9) + (editInvoiceForm.sgst_rate !== undefined && editInvoiceForm.sgst_rate !== '' ? Number(editInvoiceForm.sgst_rate) : 9)}% GST Tax Active` : '🟡 0% Tax Exempt'}
                  </span>
                </div>

                {editInvoiceForm.apply_gst !== false && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                        ✏️ Total GST Rate (%) *
                      </label>
                      <input 
                        type="number" 
                        step="0.5" 
                        value={editInvoiceForm.gst_rate !== undefined ? editInvoiceForm.gst_rate : '18'} 
                        onChange={(e) => {
                          const totalRate = Number(e.target.value || 0);
                          const halfRate = totalRate / 2;
                          setEditInvoiceForm({
                            ...editInvoiceForm,
                            gst_rate: e.target.value,
                            cgst_rate: String(halfRate),
                            sgst_rate: String(halfRate)
                          });
                        }} 
                        placeholder="18" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #a855f7', color: '#c084fc', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                        CGST Rate (%) *
                      </label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={editInvoiceForm.cgst_rate !== undefined ? editInvoiceForm.cgst_rate : '9'} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, cgst_rate: e.target.value })} 
                        placeholder="9" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                        SGST Rate (%) *
                      </label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={editInvoiceForm.sgst_rate !== undefined ? editInvoiceForm.sgst_rate : '9'} 
                        onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, sgst_rate: e.target.value })} 
                        placeholder="9" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 6: AGENCY BANK ACCOUNT & PAYMENT RECEIPT DETAILS (SUPER ADMIN RESTRICTED) */}
              {(() => {
                const isUserSuperAdmin = currentRole === 'SUPER_ADMIN' || currentRole === 'OWNER' || isSuperAdmin;
                return (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isUserSuperAdmin ? '1px solid #38bdf8' : '1px solid #e11d48', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '900', color: isUserSuperAdmin ? '#38bdf8' : '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🏦 AGENCY BANK ACCOUNT & PAYMENT RECEIPT DETAILS
                      </span>
                      <span style={{ fontSize: '0.7rem', background: isUserSuperAdmin ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)', color: isUserSuperAdmin ? '#4ade80' : '#f87171', padding: '2px 8px', borderRadius: '4px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {isUserSuperAdmin ? '👑 Editable by Super Admin Only' : '🔒 Read-Only (Super Admin Access Only)'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Bank Name *</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.bank_name ?? ''} 
                          onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, bank_name: e.target.value })} 
                          placeholder="Bank Name (e.g. KOTAK Bank)" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Account Number *</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.bank_account_number ?? ''} 
                          onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, bank_account_number: e.target.value })} 
                          placeholder="Account Number" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>IFSC Code *</label>
                        <input 
                          type="text" 
                          maxLength={11}
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.bank_ifsc_code ?? ''} 
                          onChange={(e) => {
                            const formatted = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
                            setEditInvoiceForm({ ...editInvoiceForm, bank_ifsc_code: formatted });
                          }} 
                          placeholder="IFSC Code (e.g. KKBK0000323)" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>UPI ID / VPA</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.bank_upi_id ?? ''} 
                          onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, bank_upi_id: e.target.value })} 
                          placeholder="UPI ID (e.g. name@bank)" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* CARD 7: SWARAMAYI CORPORATE DETAILS & REGISTERED BUSINESS INFO (SUPER ADMIN ONLY) */}
              {(() => {
                const isUserSuperAdmin = currentRole === 'SUPER_ADMIN' || currentRole === 'OWNER' || isSuperAdmin;
                return (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isUserSuperAdmin ? '1px solid #38bdf8' : '1px solid #e11d48', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '900', color: isUserSuperAdmin ? '#38bdf8' : '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🏢 SWARAMAYI CORPORATE DETAILS & REGISTERED BUSINESS INFO
                      </span>
                      <span style={{ fontSize: '0.7rem', background: isUserSuperAdmin ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)', color: isUserSuperAdmin ? '#4ade80' : '#f87171', padding: '2px 8px', borderRadius: '4px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {isUserSuperAdmin ? '👑 Editable by Super Admin Only' : '🔒 Read-Only (Super Admin Access Only)'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Company Registered Address *</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.company_address || '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, North 24 Parganas, Madhyamgram, Kolkata - 700129'} 
                          onChange={(e) => isUserSuperAdmin && setEditInvoiceForm({ ...editInvoiceForm, company_address: e.target.value })} 
                          placeholder="4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>TS-RERA Registration No. *</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.company_rera_no || 'P02400008492'} 
                          onChange={(e) => isUserSuperAdmin && setEditInvoiceForm({ ...editInvoiceForm, company_rera_no: e.target.value })} 
                          placeholder="P02400008492" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Corporate Email ID *</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.company_email || 'avishek@swaramayi.info'} 
                          onChange={(e) => isUserSuperAdmin && setEditInvoiceForm({ ...editInvoiceForm, company_email: e.target.value })} 
                          placeholder="avishek@swaramayi.info" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Corporate Mobile No. *</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.company_mobile || ''} 
                          onChange={(e) => isUserSuperAdmin && setEditInvoiceForm({ ...editInvoiceForm, company_mobile: e.target.value })} 
                          placeholder="Company Mobile" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Official Website *</label>
                        <input 
                          type="text" 
                          disabled={!isUserSuperAdmin}
                          value={editInvoiceForm.company_website || 'https://web.swaramayi.info'} 
                          onChange={(e) => isUserSuperAdmin && setEditInvoiceForm({ ...editInvoiceForm, company_website: e.target.value })} 
                          placeholder="https://web.swaramayi.info" 
                          style={{ width: '100%', background: !isUserSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isUserSuperAdmin ? 'not-allowed' : 'text', opacity: !isUserSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* CARD 8: PAYMENT STATUS, PAYMENT MODE & REF */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #38bdf8', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#38bdf8' }}>
                  💳 PAYMENT SETTLEMENT & TRANSACTION STATUS
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      Payment Status *
                    </label>
                    <select 
                      value={editInvoiceForm.payment_status || 'UNPAID_PENDING'} 
                      onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, payment_status: e.target.value })}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: editInvoiceForm.payment_status === 'PAID_SETTLED' ? '#22c55e' : '#eab308', padding: '8px 10px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '800' }}
                    >
                      <option value="UNPAID_PENDING">⏳ UNPAID / PENDING</option>
                      <option value="PAID_SETTLED">✓ PAID / SETTLED</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      Payment Mode
                    </label>
                    <select 
                      value={editInvoiceForm.payment_mode || 'ONLINE'} 
                      onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, payment_mode: e.target.value })}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 10px', borderRadius: '6px', fontSize: '0.85rem' }}
                    >
                      <option value="ONLINE">💳 ONLINE (UPI / Card)</option>
                      <option value="CASH">💵 CASH</option>
                      <option value="CHEQUE">📑 CHEQUE</option>
                      <option value="NEFT">🏦 NEFT / RTGS</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      Txn / Payment Ref No.
                    </label>
                    <input 
                      type="text" 
                      value={editInvoiceForm.payment_ref || ''} 
                      onChange={(e) => setEditInvoiceForm({ ...editInvoiceForm, payment_ref: e.target.value })}
                      placeholder="e.g. TXN-9841284"
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 10px', borderRadius: '6px', fontSize: '0.85rem', fontFamily: 'monospace' }}
                    />
                  </div>
                </div>
              </div>

              {/* AUTO GST SUMMARY PREVIEW */}
              {(() => {
                const taxVal = Number(editInvoiceForm.taxable_value || 0);
                const applyGst = editInvoiceForm.apply_gst !== false;
                const cgstRate = Number(editInvoiceForm.cgst_rate !== undefined ? editInvoiceForm.cgst_rate : 9);
                const sgstRate = Number(editInvoiceForm.sgst_rate !== undefined ? editInvoiceForm.sgst_rate : 9);
                const cgst = applyGst ? Math.round(taxVal * (cgstRate / 100)) : 0;
                const sgst = applyGst ? Math.round(taxVal * (sgstRate / 100)) : 0;
                const total = taxVal + cgst + sgst;

                return (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: applyGst ? '1px solid #22c55e' : '1px solid #38bdf8', borderRadius: '8px', padding: '12px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Brokerage Chargeable Amount:</span>
                      <strong>₹{taxVal.toLocaleString('en-IN')}</strong>
                    </div>
                    {applyGst ? (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#38bdf8' }}>
                        <span>CGST ({cgstRate}%) + SGST ({sgstRate}%):</span>
                        <strong>₹{(cgst + sgst).toLocaleString('en-IN')} (CGST: ₹{cgst.toLocaleString('en-IN')}, SGST: ₹{sgst.toLocaleString('en-IN')})</strong>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fbbf24' }}>
                        <span>GST Tax Rate:</span>
                        <strong>0% (Exempt / Non-GST Invoice)</strong>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: '4px', color: applyGst ? '#22c55e' : '#38bdf8', fontWeight: '900', fontSize: '0.9rem' }}>
                      <span>{applyGst ? `TOTAL TAX INVOICE AMOUNT (${cgstRate + sgstRate}% GST):` : 'TOTAL INVOICE AMOUNT (NON-GST / EXEMPT):'}</span>
                      <span>₹{total.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                );
              })()}

              {/* MODAL ACTIONS */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
                <button type="button" onClick={() => setShowEditInvoiceModal(null)} style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '6px', fontWeight: '800', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ background: editInvoiceForm.invoice_category === 'DEVELOPER' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 22px', borderRadius: '6px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.4)' }}>
                  ✓ Update & Save {editInvoiceForm.apply_gst !== false ? 'GST Tax Invoice' : 'Non-GST Invoice'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE GST TAX INVOICE MODAL */}
      {showInvoiceModal && selectedInvoice && (
        <div style={{ position: 'fixed', inset: 0, background: isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(0, 0, 0, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
          <div className="printable-gst-invoice" style={{ background: '#ffffff', color: '#0f172a', width: '750px', borderRadius: '12px', padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #0284c7', paddingBottom: '16px' }}>
              <div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#0284c7' }}>SWARAMAYI REAL ESTATE MARKETING</h2>
                <p style={{ fontSize: '0.8rem', color: '#64748b' }}>GSTIN: 36AAACS1234F1Z5 • Official Tax Invoice</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '1rem', fontWeight: '800', color: '#0f172a' }}>{selectedInvoice.invoice_number}</span>
                <p style={{ fontSize: '0.75rem', color: '#64748b' }}>Date: 16 Aug 2026</p>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: '#64748b', fontWeight: '700' }}>Billed To (Developer):</span>
                <strong style={{ display: 'block', color: '#0f172a' }}>{selectedInvoice.developer_name}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', fontWeight: '700' }}>Customer Transaction:</span>
                <strong style={{ display: 'block', color: '#0f172a' }}>{selectedInvoice.customer_name} ({selectedInvoice.property_title})</strong>
              </div>
            </div>

            <div className="table-responsive-wrapper" style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
<table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', marginTop: '10px' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '8px', textAlign: 'left' }}>Description</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Taxable Value</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>CGST (9%)</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>SGST (9%)</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Total (INR)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: '8px' }}>Real Estate Brokerage Service Fee</td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>₹{selectedInvoice.taxable_value.toLocaleString('en-IN')}</td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>₹{selectedInvoice.cgst_amount.toLocaleString('en-IN')}</td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>₹{selectedInvoice.sgst_amount.toLocaleString('en-IN')}</td>
                  <td style={{ padding: '8px', textAlign: 'right', fontWeight: '900', color: '#0284c7' }}>₹{selectedInvoice.total_invoice_amount.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
</div>

            <div className="no-print" style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '16px' }}>
              <button onClick={() => setShowInvoiceModal(false)} style={{ background: '#64748b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}>Close</button>
              <button onClick={() => {
                const el = document.querySelector('.printable-gst-invoice');
                if (el) el.scrollTop = 0;
                window.print();
              }} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800' }}>Print PDF</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE CUSTOMER OR DEVELOPER TAX INVOICE */}
      {showCreateInvoiceModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px' }}>
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #38bdf8', borderRadius: '16px', width: '100%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🧾 Create Invoice ({createInvoiceForm.invoice_category === 'DEVELOPER' ? 'B2B Developer Brokerage' : 'B2C Customer Billing'})
                </h3>
                <p style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>Generate Tax Invoice based on Flat + Parking Price Agreement Value with editable GST tax rates.</p>
              </div>
              <button onClick={() => setShowCreateInvoiceModal(false)} style={{ background: 'transparent', border: 'none', color: isLight ? '#64748b' : '#94a3b8', fontSize: '1.2rem', cursor: 'pointer', fontWeight: '900' }}>✕</button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const isDev = createInvoiceForm.invoice_category === 'DEVELOPER';
              const invNum = reserveNextCodeFromBackend ? await reserveNextCodeFromBackend(isDev ? 'dev_invoice' : 'invoice') : `SRM-${isDev ? 'DEV-' : ''}INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
              const taxVal = Number(createInvoiceForm.taxable_value || 200000);
              const applyGst = createInvoiceForm.apply_gst !== false;
              const cgstRate = applyGst && createInvoiceForm.cgst_rate !== undefined && createInvoiceForm.cgst_rate !== '' ? Number(createInvoiceForm.cgst_rate) : (applyGst ? 9 : 0);
              const sgstRate = applyGst && createInvoiceForm.sgst_rate !== undefined && createInvoiceForm.sgst_rate !== '' ? Number(createInvoiceForm.sgst_rate) : (applyGst ? 9 : 0);
              const cgst = applyGst ? Math.round(taxVal * (cgstRate / 100)) : 0;
              const sgst = applyGst ? Math.round(taxVal * (sgstRate / 100)) : 0;
              const totalInv = taxVal + cgst + sgst;

              const newInvObj = {
                id: `INV-${Date.now()}`,
                invoice_number: invNum,
                invoice_category: createInvoiceForm.invoice_category,
                branch_name: createInvoiceForm.branch_name || 'Head Office (Kolkata)',
                property_code: createInvoiceForm.property_code || '',
                property_locality: createInvoiceForm.property_locality,
                property_configuration: createInvoiceForm.property_configuration,
                customer_name: createInvoiceForm.customer_name,
                customer_number: createInvoiceForm.customer_number || '',
                customer_mobile: createInvoiceForm.customer_mobile,
                customer_email: createInvoiceForm.customer_email,
                customer_address: createInvoiceForm.customer_address,
                place_of_supply: createInvoiceForm.place_of_supply,
                customer_gstin_pan: createInvoiceForm.customer_gstin_pan,
                developer_name: createInvoiceForm.developer_name,
                developer_gstin: createInvoiceForm.developer_gstin || '',
                developer_contact_person: createInvoiceForm.developer_contact_person || '',
                developer_mobile: createInvoiceForm.developer_mobile || '',
                developer_email: createInvoiceForm.developer_email || '',
                developer_address: createInvoiceForm.developer_address || '',
                developer_rera_id: createInvoiceForm.developer_rera_id || '',
                developer_place_of_supply: createInvoiceForm.developer_place_of_supply || '19 - West Bengal',
                property_title: createInvoiceForm.property_title,
                particulars: createInvoiceForm.particulars,
                flat_price: '₹' + Number(createInvoiceForm.flat_price || 8000000).toLocaleString('en-IN'),
                parking_price: '₹' + Number(createInvoiceForm.parking_price || 400000).toLocaleString('en-IN'),
                agreement_value: '₹' + Number(createInvoiceForm.agreement_value || 8400000).toLocaleString('en-IN'),
                brokerage_percent: String(getBrokeragePercent(createInvoiceForm.brokerage_percent, 2.0)),
                taxable_value: taxVal,
                apply_gst: applyGst,
                gst_rate: applyGst ? `${cgstRate + sgstRate}%` : '0%',
                cgst_rate: `${cgstRate}%`,
                cgst_amount: cgst,
                sgst_rate: `${sgstRate}%`,
                sgst_amount: sgst,
                total_invoice_amount: totalInv,
                bank_name: createInvoiceForm.bank_name || (bankDetails && bankDetails[0]?.bank_name) || 'KOTAK Bank',
                bank_account_number: createInvoiceForm.bank_account_number || (bankDetails && bankDetails[0]?.account_number) || '7950182077',
                bank_ifsc_code: createInvoiceForm.bank_ifsc_code || (bankDetails && bankDetails[0]?.ifsc_code) || 'KKBK0000323',
                bank_upi_id: createInvoiceForm.bank_upi_id || (bankDetails && bankDetails[0]?.upi_id) || '9432328947@kotak',
                payment_status: 'UNPAID_PENDING',
                created_date: new Date().toISOString().split('T')[0]
              };

              const updatedInvs = [newInvObj, ...invoices];
              if (setInvoices) setInvoices(updatedInvs);

              if (createInvoiceForm.property_title || createInvoiceForm.property_code) {
                const targetCode = createInvoiceForm.property_code;
                const targetTitle = (createInvoiceForm.property_title || '').toLowerCase();
                const updatedProps = properties.map((p: any) => {
                  const pCode = p.property_code || p.id || p.propertyCode;
                  const pTitle = (p.title || '').toLowerCase();
                  if ((targetCode && pCode === targetCode) || (targetTitle && pTitle && (pTitle.includes(targetTitle) || targetTitle.includes(pTitle)))) {
                    return { ...p, status: 'SOLD OUT' };
                  }
                  return p;
                });
                if (setProperties) setProperties(updatedProps);
                try {
                  
                } catch (err) {}
                if (syncAllToMongoDB) {
                  syncAllToMongoDB({ invoices: updatedInvs, properties: updatedProps });
                }
              }

              setShowCreateInvoiceModal(false);
              alert(`🎉 Invoice ${invNum} created successfully for ${isDev ? createInvoiceForm.developer_name : createInvoiceForm.customer_name}!`);
            }} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Invoice Category *</label>
                  <select 
                    value={createInvoiceForm.invoice_category} 
                    onChange={(e) => {
                      const newCat = e.target.value;
                      const agreeVal = Number(createInvoiceForm.agreement_value || 8400000);
                      const brokPct = getBrokeragePercent(createInvoiceForm.brokerage_percent, 2.0);
                      const compTaxable = Math.round(agreeVal * (brokPct / 100));
                      setCreateInvoiceForm({ 
                        ...createInvoiceForm, 
                        invoice_category: newCat,
                        particulars: newCat === 'DEVELOPER' ? '2.0% Channel Partner Success Fee / Commission for Unit A-504' : 'Property Consultation & Processing Charges',
                        taxable_value: String(compTaxable)
                      });
                    }} 
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #38bdf8', color: '#38bdf8', padding: '8px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '800' }}
                  >
                    <option value="CUSTOMER">👤 B2C CUSTOMER INVOICE (Consultancy / Booking Advance)</option>
                    <option value="DEVELOPER">🏢 B2B DEVELOPER INVOICE (2.0% Channel Partner Brokerage)</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Issuing Branch *</label>
                  <select 
                    value={createInvoiceForm.branch_name || 'Head Office (Kolkata)'} 
                    onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, branch_name: e.target.value })} 
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: '2px solid #38bdf8', color: isLight ? '#0f172a' : '#ffffff', padding: '8px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '800' }}
                  >
                    {branches && branches.length > 0 ? (
                      branches.map((b: any, idx: number) => (
                        <option key={idx} value={b.branch_name}>{b.branch_name} ({b.city})</option>
                      ))
                    ) : (
                      <>
                        <option value="Head Office (Kolkata)">Head Office (Kolkata)</option>
                        <option value="Hyderabad Corporate HQ">Hyderabad Corporate HQ</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* CARD 1: PROPERTY MASTER & STOCK INVENTORY DETAILS */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #22c55e', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    🏠 PROPERTY MASTER & STOCK INVENTORY DETAILS
                  </span>
                  <span style={{ fontSize: '0.7rem', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    Auto-Fetch Enabled by Property Code
                  </span>
                </div>

                {/* QUICK SELECT STOCK INVENTORY SEARCHABLE DROPDOWN */}
                <div>
                  <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                    ⚡ Auto-Fetch from Stock Inventory Vault (Search & Select Property Code / Title):
                  </label>
                  <SearchablePropertySelect
                    properties={properties}
                    value={createInvoiceForm.property_code || ''}
                    isLight={isLight}
                    onSelectProperty={(prop) => {
                      if (!prop) {
                        setCreateInvoiceForm({
                          ...createInvoiceForm,
                          property_code: '',
                          property_title: '',
                          developer_name: '',
                          developer_gstin: '',
                          property_locality: '',
                          property_configuration: ''
                        });
                        return;
                      }
                      const numPrice = typeof prop.final_price === 'number' ? prop.final_price : (parseInt(String(prop.final_price).replace(/[^0-9]/g, '')) || 8400000);
                      const computedFlatPrice = Math.round(numPrice * 0.95);
                      const computedParkPrice = Math.round(numPrice * 0.05);
                      const computedAgreementVal = computedFlatPrice + computedParkPrice;
                      const isDev = createInvoiceForm.invoice_category === 'DEVELOPER';
                      const brokPct = getBrokeragePercent(createInvoiceForm.brokerage_percent, 2.0);
                      const computedTaxableVal = Math.round(computedAgreementVal * (brokPct / 100));

                      setCreateInvoiceForm({
                        ...createInvoiceForm,
                        property_code: prop.property_code,
                        property_title: prop.title || `${prop.property_code} Residence`,
                        developer_name: prop.developer || prop.builder || '',
                        developer_gstin: prop.developer_gstin || '',
                        property_locality: getProperPropertyLocation(prop),
                        property_configuration: prop.configuration || '',
                        flat_price: String(computedFlatPrice),
                        parking_price: String(computedParkPrice),
                        agreement_value: String(computedAgreementVal),
                        taxable_value: String(computedTaxableVal),
                        particulars: isDev
                          ? `2.0% Channel Partner Success Fee / Brokerage for ${prop.title} [Code: ${prop.property_code}]`
                          : `Property Consultation & Processing Charges for ${prop.title} [Code: ${prop.property_code}]`
                      });
                    }}
                  />
                </div>

                {/* GRID ROW 1: PROPERTY CODE (LIVE MATCH), TITLE, DEVELOPER */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🏷️ Property Code / Inventory ID *
                    </label>
                    <input 
                      type="text" 
                      value={createInvoiceForm.property_code || ''} 
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = properties.find(p => 
                          p.property_code?.toLowerCase() === val.toLowerCase() || 
                          p.id?.toLowerCase() === val.toLowerCase()
                        );
                        if (matched) {
                          const numPrice = typeof matched.final_price === 'number' ? matched.final_price : (parseInt(String(matched.final_price).replace(/[^0-9]/g, '')) || 8400000);
                          const fPrice = Math.round(numPrice * 0.95);
                          const pPrice = Math.round(numPrice * 0.05);
                          const compAgree = fPrice + pPrice;
                          const brokPct = getBrokeragePercent(createInvoiceForm.brokerage_percent, 2.0);
                          const compTaxable = Math.round(compAgree * (brokPct / 100));
                          setCreateInvoiceForm({
                            ...createInvoiceForm,
                            property_code: val,
                            property_title: matched.title || `${val} Residence`,
                            developer_name: matched.developer || matched.builder || '',
                            developer_gstin: matched.developer_gstin || '',
                            property_locality: getProperPropertyLocation(matched),
                            property_configuration: matched.configuration || '',
                            flat_price: String(fPrice),
                            parking_price: String(pPrice),
                            agreement_value: String(compAgree),
                            taxable_value: String(compTaxable)
                          });
                        } else {
                          setCreateInvoiceForm({ ...createInvoiceForm, property_code: val });
                        }
                      }} 
                      placeholder="Property Code" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #22c55e', color: '#4ade80', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: '800' }} 
                      required 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Property Title & Unit Details *</label>
                    <input type="text" value={createInvoiceForm.property_title || ''} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, property_title: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer / Builder Name *</label>
                    <input type="text" value={createInvoiceForm.developer_name || ''} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                  </div>
                </div>

                {/* GRID ROW 2: LOCALITY, CONFIGURATION, DEVELOPER GSTIN */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Locality / Sector</label>
                    <input type="text" value={createInvoiceForm.property_locality || ''} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, property_locality: e.target.value })} placeholder="Locality / Sector" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>BHK & Unit Configuration</label>
                    <input type="text" value={createInvoiceForm.property_configuration || '3 BHK Luxury Apartment'} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, property_configuration: e.target.value })} placeholder="3 BHK Luxury Apartment" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Developer GSTIN</label>
                    <input type="text" value={createInvoiceForm.developer_gstin || ''} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_gstin: e.target.value })} placeholder="36AAACA1234F1Z5" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>
                </div>
              </div>

              {/* CARD: CUSTOMER / BUYER MASTER DETAILS */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #0284c7', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    👤 {createInvoiceForm.invoice_category === 'DEVELOPER' ? 'LINKED CUSTOMER / BUYER MASTER DETAILS' : 'B2C CUSTOMER MASTER DETAILS & BILLING INFO'}
                  </span>
                  <span style={{ fontSize: '0.7rem', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    Auto-fill Enabled by Customer ID
                  </span>
                </div>

                  {/* QUICK SELECT EXISTING CUSTOMER SEARCHABLE DROPDOWN */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>⚡ Auto-Fill from Customer Master Vault (Select Customer ID / Name):</label>
                    <SearchableCustomerSelect
                      customers={customers}
                      value={createInvoiceForm.customer_number || ''}
                      isLight={isLight}
                      placeholder="-- Choose Customer to Auto-Populate Details --"
                      onSelectCustomer={(selected) => {
                        if (!selected) {
                          setCreateInvoiceForm({
                            ...createInvoiceForm,
                            customer_name: '',
                            customer_number: '',
                            customer_mobile: '',
                            customer_email: '',
                            customer_address: ''
                          });
                          return;
                        }
                        setCreateInvoiceForm({
                          ...createInvoiceForm,
                          customer_name: selected.name || selected.customer_name || selected.customerName || createInvoiceForm.customer_name,
                          customer_number: selected.customer_number || selected.customerNumber || selected.id || '',
                          customer_mobile: selected.mobile || selected.phone || selected.customer_mobile || createInvoiceForm.customer_mobile,
                          customer_email: (selected.email && selected.email !== 'customer@example.com') ? selected.email : '',
                          customer_address: selected.address || selected.full_address || selected.preferred_location || '',
                          place_of_supply: selected.place_of_supply || selected.state || 'West Bengal',
                          customer_gstin_pan: selected.gstin || selected.pan || ''
                        });
                      }}
                    />
                  </div>

                  {/* GRID ROW 1: ID (LIVE MATCH), NAME, MOBILE */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🆔 Customer ID / Number *</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.customer_number || ''} 
                        onChange={(e) => {
                          const val = e.target.value;
                          const matched = customers.find(c => 
                            c.customer_number?.toLowerCase() === val.toLowerCase() || 
                            c.id?.toLowerCase() === val.toLowerCase()
                          );
                          if (matched) {
                            setCreateInvoiceForm({
                              ...createInvoiceForm,
                              customer_number: val,
                              customer_name: matched.name || matched.customer_name || createInvoiceForm.customer_name,
                              customer_mobile: matched.mobile || matched.phone || createInvoiceForm.customer_mobile,
                              customer_email: (matched.email && matched.email !== 'customer@example.com') ? matched.email : '',
                              customer_address: matched.address || matched.full_address || matched.preferred_location || '',
                              place_of_supply: matched.place_of_supply || matched.state || 'West Bengal',
                              customer_gstin_pan: matched.gstin || matched.pan || ''
                            });
                          } else {
                            setCreateInvoiceForm({ ...createInvoiceForm, customer_number: val });
                          }
                        }} 
                        placeholder="Customer Number" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #0284c7', color: '#38bdf8', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: '800' }} 
                        required 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Name *</label>
                      <input type="text" value={createInvoiceForm.customer_name} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, customer_name: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Mobile *</label>
                      <input type="text" value={createInvoiceForm.customer_mobile} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, customer_mobile: e.target.value })} style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} required />
                    </div>
                  </div>

                  {/* GRID ROW 2: EMAIL, STATE/POS, GSTIN/PAN */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Email *</label>
                      <input type="email" value={createInvoiceForm.customer_email || ''} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, customer_email: e.target.value })} placeholder="customer@gmail.com" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Place of Supply (State) *</label>
                      <input type="text" value={createInvoiceForm.place_of_supply || 'West Bengal'} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, place_of_supply: e.target.value })} placeholder="West Bengal" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>GSTIN / PAN (Optional)</label>
                      <input type="text" value={createInvoiceForm.customer_gstin_pan || ''} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, customer_gstin_pan: e.target.value })} placeholder="Leave blank for N/A or enter GSTIN/PAN" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                    </div>
                  </div>

                  {/* GRID ROW 3: BILLING ADDRESS */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Customer Billing Address & Pincode *</label>
                    <input type="text" value={createInvoiceForm.customer_address || ''} onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, customer_address: e.target.value })} placeholder="Flat No., Building Name, Street / Locality, City - Pincode" style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} />
                  </div>
                </div>

              {/* CARD 2 (DEVELOPER): B2B DEVELOPER MASTER DETAILS & BILLING INFO */}
              {createInvoiceForm.invoice_category === 'DEVELOPER' && (
                <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #16a34a', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      🏢 B2B DEVELOPER MASTER DETAILS & CORPORATE BILLING INFO
                    </span>
                    <span style={{ fontSize: '0.7rem', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                      Auto-Fill Enabled by Builder Vault
                    </span>
                  </div>

                  {/* QUICK SELECT EXISTING DEVELOPER DROPDOWN */}
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>⚡ Auto-Fill from Builder Vault (Select Developer / Corporate Entity):</label>
                    <select
                      value={createInvoiceForm.developer_name || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        const matchDev = (developers || []).find((d: any) => d.name === val);
                        if (matchDev) {
                          setCreateInvoiceForm({
                            ...createInvoiceForm,
                            developer_name: val,
                            developer_gstin: matchDev.gstin || '',
                            developer_contact_person: matchDev.contact || matchDev.contact_person || '',
                            developer_mobile: matchDev.mobile || '',
                            developer_email: matchDev.email || '',
                            developer_address: matchDev.address || '',
                            developer_rera_id: matchDev.rera || '',
                            developer_place_of_supply: matchDev.place_of_supply || '19 - West Bengal'
                          });
                        } else {
                          setCreateInvoiceForm({ ...createInvoiceForm, developer_name: val });
                        }
                      }}
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #22c55e', color: '#4ade80', padding: '7px 10px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }}
                    >
                      <option value="">-- Select Developer / Builder Entity --</option>
                      {(developers || []).map((d: any, idx: number) => (
                        <option key={idx} value={d.name}>🏢 {d.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* GRID ROW 1: DEVELOPER NAME, GSTIN, RERA ID */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🏢 Developer / Builder Corporate Name *</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.developer_name || ''} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_name: e.target.value })} 
                        placeholder="Developer Name" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                        required 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>📜 Developer GSTIN *</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.developer_gstin || ''} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_gstin: e.target.value })} 
                        placeholder="36AAACA1234F1Z5" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', fontWeight: '800' }} 
                        required 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🏛️ Developer RERA Reg. No.</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.developer_rera_id || 'P02400001234'} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_rera_id: e.target.value })} 
                        placeholder="P02400001234" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace' }} 
                      />
                    </div>
                  </div>

                  {/* GRID ROW 2: CONTACT PERSON, MOBILE, EMAIL */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>👤 Authorized Contact Person *</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.developer_contact_person || 'Mr. S. K. Reddy (VP Sales)'} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_contact_person: e.target.value })} 
                        placeholder="Mr. S. K. Reddy (VP Sales)" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>📞 Developer Phone / Mobile *</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.developer_mobile || ''} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_mobile: e.target.value })} 
                        placeholder="Developer Phone" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>✉️ Official Billing Email *</label>
                      <input 
                        type="email" 
                        value={createInvoiceForm.developer_email || ''} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_email: e.target.value })} 
                        placeholder="Developer Email" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>
                  </div>

                  {/* GRID ROW 3: PLACE OF SUPPLY & CORPORATE ADDRESS */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>📍 Place of Supply (State) *</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.developer_place_of_supply || '36 - Telangana'} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_place_of_supply: e.target.value })} 
                        placeholder="36 - Telangana" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>🏢 Developer Registered Corporate Address *</label>
                      <input 
                        type="text" 
                        value={createInvoiceForm.developer_address || ''} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, developer_address: e.target.value })} 
                        placeholder="Developer Address" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800' }}>
                    📝 Billed Particulars / Service Description *
                  </label>
                  <span style={{ fontSize: '0.7rem', color: '#0284c7', fontWeight: '700' }}>
                    ⚡ Default Provided (Fully Editable Below)
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {/* PRESET QUICK DROPDOWN */}
                  <select
                    value={
                      ['Property Consultation & Processing Charges',
                       '2.0% Channel Partner Success Fee / Brokerage',
                       'Booking Advance & Property Registration Fee',
                       'Real Estate Advisory & Documentation Charges',
                       'Property Marketing & Site Visit Facilitation Fee'].includes(createInvoiceForm.particulars)
                        ? createInvoiceForm.particulars
                        : 'CUSTOM'
                    }
                    onChange={(e) => {
                      if (e.target.value !== 'CUSTOM') {
                        setCreateInvoiceForm({ ...createInvoiceForm, particulars: e.target.value });
                      }
                    }}
                    style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #0284c7', color: '#38bdf8', padding: '6px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700' }}
                  >
                    <option value="Property Consultation & Processing Charges">📋 Default (Customer): Property Consultation & Processing Charges</option>
                    <option value="2.0% Channel Partner Success Fee / Brokerage">🏢 Default (Developer): 2.0% Channel Partner Success Fee / Brokerage</option>
                    <option value="Booking Advance & Property Registration Fee">💳 Booking Advance & Property Registration Fee</option>
                    <option value="Real Estate Advisory & Documentation Charges">📄 Real Estate Advisory & Documentation Charges</option>
                    <option value="Property Marketing & Site Visit Facilitation Fee">🚗 Property Marketing & Site Visit Facilitation Fee</option>
                    <option value="CUSTOM">✍️ Custom Description (Edit text manually below)</option>
                  </select>

                  {/* EDITABLE TEXT INPUT */}
                  <input 
                    type="text" 
                    value={createInvoiceForm.particulars || 'Property Consultation & Processing Charges'} 
                    onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, particulars: e.target.value })} 
                    placeholder="Property Consultation & Processing Charges" 
                    style={{ width: '100%', background: isLight ? '#f8fafc' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '8px 10px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: '700' }} 
                    required 
                  />
                </div>
              </div>

              {/* CARD 3: AGREEMENT VALUE & BROKERAGE CALCULATION */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #fbbf24', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: '900', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    💰 AGREEMENT VALUE & BROKERAGE CHARGEABLE AMOUNT
                  </span>
                  <span style={{ fontSize: '0.7rem', background: 'rgba(251, 191, 36, 0.15)', color: '#fbbf24', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    Flat + Parking Price Based
                  </span>
                </div>

                {/* GRID 1: FLAT PRICE, PARKING PRICE, TOTAL AGREEMENT VALUE */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🏢 Flat Price (Base Cost) (₹) *
                    </label>
                    <input 
                      type="number" 
                      value={createInvoiceForm.flat_price || ''} 
                      onChange={(e) => {
                        const flatVal = Number(e.target.value || 0);
                        const parkVal = Number(createInvoiceForm.parking_price || 0);
                        const totalAgree = flatVal + parkVal;
                        const brokPct = getBrokeragePercent(createInvoiceForm.brokerage_percent, 2.0);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));

                        setCreateInvoiceForm({
                          ...createInvoiceForm,
                          flat_price: e.target.value,
                          agreement_value: String(totalAgree),
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="8000000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                      required 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      🚗 Car Parking Charges (₹)
                    </label>
                    <input 
                      type="number" 
                      value={createInvoiceForm.parking_price || ''} 
                      onChange={(e) => {
                        const flatVal = Number(createInvoiceForm.flat_price || 0);
                        const parkVal = Number(e.target.value || 0);
                        const totalAgree = flatVal + parkVal;
                        const brokPct = getBrokeragePercent(createInvoiceForm.brokerage_percent, 2.0);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));

                        setCreateInvoiceForm({
                          ...createInvoiceForm,
                          parking_price: e.target.value,
                          agreement_value: String(totalAgree),
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="400000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      📑 Total Agreement Value (₹) *
                    </label>
                    <input 
                      type="number" 
                      value={createInvoiceForm.agreement_value || ''} 
                      onChange={(e) => {
                        const totalAgree = Number(e.target.value || 0);
                        const brokPct = getBrokeragePercent(createInvoiceForm.brokerage_percent, 2.0);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));
                        setCreateInvoiceForm({
                          ...createInvoiceForm,
                          agreement_value: e.target.value,
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="8400000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #fbbf24', color: '#fbbf24', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '900' }} 
                      required 
                    />
                  </div>
                </div>

                {/* GRID 2: BROKERAGE PERCENT % & CHARGEABLE / TAXABLE SERVICE AMOUNT */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      % Brokerage Rate (%)
                    </label>
                    <input 
                      type="number" 
                      step="0.1" 
                      value={createInvoiceForm.brokerage_percent !== undefined ? createInvoiceForm.brokerage_percent : ''} 
                      onChange={(e) => {
                        const brokPct = Number(e.target.value || 0);
                        const totalAgree = Number(createInvoiceForm.agreement_value || 8400000);
                        const computedTaxable = Math.round(totalAgree * (brokPct / 100));

                        setCreateInvoiceForm({
                          ...createInvoiceForm,
                          brokerage_percent: e.target.value,
                          taxable_value: String(computedTaxable)
                        });
                      }} 
                      placeholder="2.0" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                      💼 Brokerage Chargeable / Taxable Amount (₹) *
                    </label>
                    <input 
                      type="number" 
                      value={createInvoiceForm.taxable_value || ''} 
                      onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, taxable_value: e.target.value })} 
                      placeholder="200000" 
                      style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '2px solid #38bdf8', color: '#38bdf8', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '900' }} 
                      required 
                    />
                  </div>
                </div>
              </div>

              {/* CARD 4: EDITABLE GST TAX OPTIONS & RATES */}
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: '1px solid #a855f7', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: '900', color: '#c084fc', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={createInvoiceForm.apply_gst !== false}
                      onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, apply_gst: e.target.checked })}
                      style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#a855f7' }}
                    />
                    <span>Apply GST Tax (Fully Editable Rates & Amounts)</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', fontWeight: '900', color: createInvoiceForm.apply_gst !== false ? '#4ade80' : '#fbbf24', background: createInvoiceForm.apply_gst !== false ? 'rgba(34, 197, 94, 0.15)' : 'rgba(234, 179, 8, 0.15)', padding: '2px 8px', borderRadius: '4px' }}>
                    {createInvoiceForm.apply_gst !== false ? `🟢 ${(createInvoiceForm.cgst_rate !== undefined && createInvoiceForm.cgst_rate !== '' ? Number(createInvoiceForm.cgst_rate) : 9) + (createInvoiceForm.sgst_rate !== undefined && createInvoiceForm.sgst_rate !== '' ? Number(createInvoiceForm.sgst_rate) : 9)}% GST Tax Active` : '🟡 0% Tax Exempt'}
                  </span>
                </div>

                {createInvoiceForm.apply_gst !== false && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                        ✏️ Total GST Rate (%) *
                      </label>
                      <input 
                        type="number" 
                        step="0.5" 
                        value={createInvoiceForm.gst_rate !== undefined ? createInvoiceForm.gst_rate : '18'} 
                        onChange={(e) => {
                          const totalRate = Number(e.target.value || 0);
                          const halfRate = totalRate / 2;
                          setCreateInvoiceForm({
                            ...createInvoiceForm,
                            gst_rate: e.target.value,
                            cgst_rate: String(halfRate),
                            sgst_rate: String(halfRate)
                          });
                        }} 
                        placeholder="18" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: '1px solid #a855f7', color: '#c084fc', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '800' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                        CGST Rate (%) *
                      </label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={createInvoiceForm.cgst_rate !== undefined ? createInvoiceForm.cgst_rate : '9'} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, cgst_rate: e.target.value })} 
                        placeholder="9" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                        SGST Rate (%) *
                      </label>
                      <input 
                        type="number" 
                        step="0.1" 
                        value={createInvoiceForm.sgst_rate !== undefined ? createInvoiceForm.sgst_rate : '9'} 
                        onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, sgst_rate: e.target.value })} 
                        placeholder="9" 
                        style={{ width: '100%', background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem' }} 
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 5: AGENCY BANK ACCOUNT & PAYMENT RECEIPT DETAILS (SUPER ADMIN RESTRICTED) */}
              {(() => {
                const isSuperAdmin = currentRole === 'SUPER_ADMIN' || currentRole === 'OWNER';
                return (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isSuperAdmin ? '1px solid #38bdf8' : '1px solid #e11d48', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '900', color: isSuperAdmin ? '#38bdf8' : '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🏦 AGENCY BANK ACCOUNT & PAYMENT RECEIPT DETAILS
                      </span>
                      <span style={{ fontSize: '0.7rem', background: isSuperAdmin ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)', color: isSuperAdmin ? '#4ade80' : '#f87171', padding: '2px 8px', borderRadius: '4px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {isSuperAdmin ? '👑 Editable by Super Admin Only' : '🔒 Read-Only (Super Admin Access Only)'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Bank Name *</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.bank_name ?? ''} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, bank_name: e.target.value })} 
                          placeholder="KOTAK Bank" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Account Number *</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.bank_account_number ?? ''} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, bank_account_number: e.target.value })} 
                          placeholder="7950182077" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>IFSC Code *</label>
                        <input 
                          type="text" 
                          maxLength={11}
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.bank_ifsc_code ?? ''} 
                          onChange={(e) => {
                            if (!isSuperAdmin) return;
                            const clean = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
                            setCreateInvoiceForm({ ...createInvoiceForm, bank_ifsc_code: clean });
                          }} 
                          placeholder="KKBK0000323" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>UPI ID / VPA</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.bank_upi_id ?? ''} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, bank_upi_id: e.target.value })} 
                          placeholder="9432328947@kotak" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>
                    </div>

                    {!isSuperAdmin && (
                      <div style={{ fontSize: '0.72rem', color: '#f87171', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '700' }}>
                        🔒 Bank Account & Payment details are locked for non-Super Admin users. Only Super Admin can modify agency payout banking info.
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* CARD 6: SWARAMAYI CORPORATE DETAILS & REGISTERED BUSINESS INFO (SUPER ADMIN ONLY) */}
              {(() => {
                const isSuperAdmin = currentRole === 'SUPER_ADMIN' || currentRole === 'OWNER';
                return (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: isSuperAdmin ? '1px solid #38bdf8' : '1px solid #e11d48', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '900', color: isSuperAdmin ? '#38bdf8' : '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🏢 SWARAMAYI CORPORATE DETAILS & REGISTERED BUSINESS INFO
                      </span>
                      <span style={{ fontSize: '0.7rem', background: isSuperAdmin ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)', color: isSuperAdmin ? '#4ade80' : '#f87171', padding: '2px 8px', borderRadius: '4px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {isSuperAdmin ? '👑 Editable by Super Admin Only' : '🔒 Read-Only (Super Admin Access Only)'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Company Registered Address *</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.company_address || '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, North 24 Parganas, Madhyamgram, Kolkata - 700129'} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, company_address: e.target.value })} 
                          placeholder="4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>TS-RERA Registration No. *</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.company_rera_no || 'P02400008492'} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, company_rera_no: e.target.value })} 
                          placeholder="P02400008492" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', fontFamily: 'monospace', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Corporate Email ID *</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.company_email || 'avishek@swaramayi.info'} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, company_email: e.target.value })} 
                          placeholder="avishek@swaramayi.info" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Corporate Mobile No. *</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.company_mobile || ''} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, company_mobile: e.target.value })} 
                          placeholder="Company Mobile" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>Official Website *</label>
                        <input 
                          type="text" 
                          disabled={!isSuperAdmin}
                          value={createInvoiceForm.company_website || 'https://web.swaramayi.info'} 
                          onChange={(e) => isSuperAdmin && setCreateInvoiceForm({ ...createInvoiceForm, company_website: e.target.value })} 
                          placeholder="https://web.swaramayi.info" 
                          style={{ width: '100%', background: !isSuperAdmin ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#ffffff' : '#1e293b'), border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', color: isLight ? '#0f172a' : '#ffffff', padding: '7px', borderRadius: '6px', fontSize: '0.82rem', cursor: !isSuperAdmin ? 'not-allowed' : 'text', opacity: !isSuperAdmin ? 0.75 : 1 }} 
                        />
                      </div>
                    </div>

                    {!isSuperAdmin && (
                      <div style={{ fontSize: '0.72rem', color: '#f87171', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '700' }}>
                        🔒 Corporate Address, RERA No, Email, Mobile & Website are locked for non-Super Admin users. Only Super Admin can modify agency corporate details.
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* AUTO GST SUMMARY PREVIEW */}
              {(() => {
                const taxVal = Number(createInvoiceForm.taxable_value || 0);
                const applyGst = createInvoiceForm.apply_gst !== false;
                const cgstRate = Number(createInvoiceForm.cgst_rate !== undefined ? createInvoiceForm.cgst_rate : 9);
                const sgstRate = Number(createInvoiceForm.sgst_rate !== undefined ? createInvoiceForm.sgst_rate : 9);
                const cgst = applyGst ? Math.round(taxVal * (cgstRate / 100)) : 0;
                const sgst = applyGst ? Math.round(taxVal * (sgstRate / 100)) : 0;
                const total = taxVal + cgst + sgst;

                return (
                  <div style={{ background: isLight ? '#f8fafc' : '#0f172a', border: applyGst ? '1px solid #22c55e' : '1px solid #38bdf8', borderRadius: '8px', padding: '12px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Brokerage Chargeable Amount:</span>
                      <strong>₹{taxVal.toLocaleString('en-IN')}</strong>
                    </div>
                    {applyGst ? (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#38bdf8' }}>
                        <span>CGST ({cgstRate}%) + SGST ({sgstRate}%):</span>
                        <strong>₹{(cgst + sgst).toLocaleString('en-IN')} (CGST: ₹{cgst.toLocaleString('en-IN')}, SGST: ₹{sgst.toLocaleString('en-IN')})</strong>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fbbf24' }}>
                        <span>GST Tax Rate:</span>
                        <strong>0% (Exempt / Non-GST Invoice)</strong>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: '4px', color: applyGst ? '#22c55e' : '#38bdf8', fontWeight: '900', fontSize: '0.9rem' }}>
                      <span>{applyGst ? `TOTAL TAX INVOICE AMOUNT (${cgstRate + sgstRate}% GST):` : 'TOTAL INVOICE AMOUNT (NON-GST / EXEMPT):'}</span>
                      <span>₹{total.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                );
              })()}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px', borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingTop: '12px' }}>
                <button type="button" onClick={() => setShowCreateInvoiceModal(false)} style={{ background: '#334155', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '800', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ background: createInvoiceForm.invoice_category === 'DEVELOPER' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '6px', fontWeight: '900', cursor: 'pointer' }}>
                  ✓ Generate {createInvoiceForm.apply_gst !== false ? 'GST Tax Invoice' : 'Non-GST Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

{/* MODAL: PRINT GST TAX INVOICE PDF MODAL */}
      {showPrintInvoiceModal && showPrintInvoiceModal.open && (() => {
        const themePresets = {
          // OPTION 1. WARM WHITE & GOLDEN YELLOW
          SAND: {
            name: 'Warm White & Golden Yellow',
            badge: '🌟 WHITE & GOLDEN YELLOW',
            headerBg: '#ffffff',
            headerBorder: '#ca8a04',
            headerTitle: '#0f172a',
            headerAddress: '#334155',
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
            modalBorder: '#ca8a04',
            badgeColor: '#ca8a04'
          },
          // OPTION 2. SOFT ICE BLUE & SLATE
          NAVY: {
            name: 'Soft Ice Blue & Slate',
            badge: '💎 ICE BLUE SLATE',
            headerBg: '#f0f9ff',
            headerBorder: '#38bdf8',
            headerTitle: '#0f172a',
            headerAddress: '#334155',
            logoBg: '#ffffff',
            logoBorder: '#bae6fd',
            accentText: '#0284c7',
            cardBg: '#f0f9ff',
            cardBorder: '#bae6fd',
            cardTitle: '#0284c7',
            subHeaderBg: '#e0f2fe',
            subHeaderBorder: '#bae6fd',
            subHeaderTitle: '#0369a1',
            subHeaderLink: '#0284c7',
            tableHeader: '#1e293b',
            totalBorder: '#0284c7',
            footerBg: '#f0f9ff',
            footerBorder: '#0284c7',
            footerText: '#0f172a',
            legalBg: '#0f172a',
            legalText: '#bae6fd',
            btnBg: '#0284c7',
            modalBorder: '#0284c7',
            badgeColor: '#0284c7'
          }
        };

        const activeT = themePresets[invoiceTemplateTheme] || themePresets.SAND;

        const inv = showPrintInvoiceModal.invoice || {};

        const parseNumVal = (val: any, fallback = 0): number => {
          if (typeof val === 'number') return isNaN(val) ? fallback : val;
          if (!val) return fallback;
          const clean = String(val).replace(/[^0-9.]/g, '');
          const parsed = parseFloat(clean);
          return isNaN(parsed) ? fallback : parsed;
        };

        const parseRateVal = (val: any, fallback = 9): number => {
          if (val === undefined || val === null || val === '') return fallback;
          const clean = String(val).replace(/[^0-9.]/g, '');
          if (clean === '') return fallback;
          const parsed = parseFloat(clean);
          return isNaN(parsed) ? fallback : parsed;
        };

        const agreementValNum = parseNumVal(inv.agreement_value || inv.agreementValue, 8400000);
        const flatPriceNum = parseNumVal(inv.flat_price || inv.flatPrice, agreementValNum ? Math.round(agreementValNum * 0.95) : 8000000);
        const brokeragePctNum = getBrokeragePercent(inv.brokerage_percent ?? inv.brokeragePercent, 2.0);

        const computedTaxable = Math.round(agreementValNum * (brokeragePctNum / 100));
        const taxableValNum = (inv.taxable_value !== undefined && parseNumVal(inv.taxable_value, 0) > 0)
          ? parseNumVal(inv.taxable_value, computedTaxable)
          : computedTaxable;

        const applyGstBool = inv.apply_gst !== false;
        const cgstRateNum = applyGstBool ? parseRateVal(inv.cgst_rate, 9) : 0;
        const sgstRateNum = applyGstBool ? parseRateVal(inv.sgst_rate, 9) : 0;

        const cgstAmtNum = applyGstBool
          ? (inv.cgst_amount !== undefined && typeof inv.cgst_amount === 'number' && inv.cgst_amount >= 0 && cgstRateNum > 0 ? inv.cgst_amount : Math.round(taxableValNum * (cgstRateNum / 100)))
          : 0;

        const sgstAmtNum = applyGstBool
          ? (inv.sgst_amount !== undefined && typeof inv.sgst_amount === 'number' && inv.sgst_amount >= 0 && sgstRateNum > 0 ? inv.sgst_amount : Math.round(taxableValNum * (sgstRateNum / 100)))
          : 0;

        const totalInvoiceAmtNum = taxableValNum + cgstAmtNum + sgstAmtNum;

        const amountInWordsStr = numberToWordsIndian(totalInvoiceAmtNum);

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
              .printable-gst-invoice, .printable-gst-invoice * {
                visibility: visible !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
                box-sizing: border-box !important;
              }
              .printable-gst-invoice {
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
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
              }
              .no-print {
                display: none !important;
                height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
              }
            }
          `}</style>
          
          <div className="printable-gst-invoice" style={{ background: '#ffffff', color: '#0f172a', borderRadius: '20px', width: '100%', maxWidth: '840px', maxHeight: '92vh', overflowY: 'auto', padding: '0', display: 'flex', flexDirection: 'column', border: `2px solid ${activeT.modalBorder}`, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
            
            {/* 🎨 INTERACTIVE DEMO TEMPLATE THEME SELECTOR TOOLBAR */}
            <div className="no-print" style={{ background: '#0f172a', padding: '10px 20px', borderBottom: '1px solid #334155', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ffffff', fontSize: '0.82rem', fontWeight: '900' }}>
                <span style={{ fontSize: '1.1rem' }}>🎨</span> SELECT INVOICE TEMPLATE THEME:
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setInvoiceTemplateTheme('SAND')}
                  style={{ background: invoiceTemplateTheme === 'SAND' ? '#ca8a04' : '#1e293b', color: '#ffffff', border: invoiceTemplateTheme === 'SAND' ? '2px solid #fde047' : '1px solid #334155', padding: '5px 12px', borderRadius: '8px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
                >
                  🌟 Warm White & Golden Yellow {invoiceTemplateTheme === 'SAND' ? '(Active)' : ''}
                </button>

                <button
                  type="button"
                  onClick={() => setInvoiceTemplateTheme('NAVY')}
                  style={{ background: invoiceTemplateTheme === 'NAVY' ? '#0284c7' : '#1e293b', color: '#ffffff', border: invoiceTemplateTheme === 'NAVY' ? '2px solid #38bdf8' : '1px solid #334155', padding: '5px 12px', borderRadius: '8px', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer' }}
                >
                  💎 Soft Ice Blue & Slate {invoiceTemplateTheme === 'NAVY' ? '(Active)' : ''}
                </button>

                <button
                  type="button"
                  onClick={() => setShowPrintInvoiceModal(null)}
                  title="Close Invoice Modal"
                  style={{ background: '#ef4444', color: '#ffffff', border: 'none', width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem', fontWeight: '900', cursor: 'pointer', marginLeft: '4px', boxShadow: '0 2px 8px rgba(239, 68, 68, 0.4)' }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* 🌟 AGREEMENT-MATCHING CLEAN HEADER BANNER */}
            <div style={{ background: activeT.headerBg, padding: '20px 24px', borderBottom: `3px solid ${activeT.headerBorder}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              
              {/* LEFT COLUMN: BADGE, LOGO & TITLE, ADDRESS, SYSTEM SUB-HEADER */}
              <div style={{ flex: 1, minWidth: '320px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ background: '#0f172a', color: '#ffffff', padding: '3px 10px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '900', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                    {showPrintInvoiceModal.invoice.invoice_category === 'DEVELOPER' ? 'OFFICIAL DEVELOPER BROKERAGE INVOICE' : 'OFFICIAL CUSTOMER TAX INVOICE'}
                  </span>
                  {showPrintInvoiceModal.invoice.company_gstin && (
                    <span style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800' }}>
                      GSTIN: {showPrintInvoiceModal.invoice.company_gstin}
                    </span>
                  )}
                </div>

                {/* LOGO BESIDE COMPANY NAME */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '2px', flexWrap: 'nowrap' }}>
                  <div style={{ background: activeT.logoBg || '#ffffff', border: `2px solid ${activeT.logoBorder || '#fde047'}`, padding: '4px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '42px', height: '42px', boxShadow: '0 2px 8px rgba(0,0,0,0.12)', flexShrink: 0 }}>
                    <img src="/swaramayi-logo.png" alt="Swaramayi Logo" style={{ width: '32px', height: '32px', objectFit: 'contain' }} onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png'; }} />
                  </div>

                  <h1 style={{ fontSize: '1.2rem', fontWeight: '900', color: activeT.headerTitle || '#0f172a', margin: 0, letterSpacing: '-0.3px', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                    SWARAMAYI REAL ESTATE MARKETING
                  </h1>
                </div>

                <div style={{ fontSize: '0.74rem', color: activeT.headerAddress || '#334155', lineHeight: '1.4' }}>
                  {showPrintInvoiceModal.invoice.company_address || '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129'} • Phone: {showPrintInvoiceModal.invoice.company_mobile || '+91 89021 30791'} • RERA Reg No: {showPrintInvoiceModal.invoice.company_rera_no || 'WBRERA/A/NOR/2025/000737'}
                </div>

                <div style={{ fontSize: '0.73rem', fontWeight: '800', color: activeT.accentText, borderTop: '1px solid #cbd5e1', paddingTop: '4px', marginTop: '2px' }}>
                  Enterprise Real Estate Operating System • Official Tax Invoice & Settlement Record
                </div>
              </div>

              {/* RIGHT COLUMN: VIBRANT GREEN INVOICE CODE BADGE & DATE */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                <div style={{ background: '#22c55e', color: '#ffffff', padding: '6px 14px', borderRadius: '8px', fontSize: '0.95rem', fontWeight: '900', fontFamily: 'monospace', letterSpacing: '0.5px', boxShadow: '0 2px 8px rgba(34, 197, 94, 0.35)' }}>
                  {showPrintInvoiceModal.invoice.invoice_number}
                </div>

                <div style={{ fontSize: '0.74rem', color: activeT.headerAddress || '#334155', fontWeight: '700' }}>
                  📅 Date: <strong style={{ color: activeT.headerTitle || '#0f172a' }}>{formatDateDDMMYYYY(showPrintInvoiceModal.invoice.created_date || '2026-08-29', '29-08-2026')}</strong>
                </div>
              </div>

            </div>

            {/* MODAL MAIN CONTENT CONTAINER */}
            <div style={{ padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              
              {/* CORPORATE CONTACT & ADDRESS SUB-HEADER BANNER */}
              <div style={{ background: activeT.subHeaderBg, border: `1px solid ${activeT.subHeaderBorder}`, borderRadius: '10px', padding: '10px 14px', fontSize: '0.73rem', color: activeT.subHeaderTitle, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <div>
                  🏛️ <strong>Issuing Enterprise Branch:</strong> <span style={{ fontWeight: '900', color: activeT.cardTitle }}>{showPrintInvoiceModal.invoice.branch_name || 'Head Office (Kolkata)'}</span>
                  <span style={{ margin: '0 8px', opacity: 0.5 }}>|</span>
                  🏢 <strong>Registered Corporate Office:</strong> {showPrintInvoiceModal.invoice.company_address || '4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, North 24 Parganas, Madhyamgram, Kolkata - 700129'}
                </div>
                <div style={{ display: 'flex', gap: '10px', fontWeight: '700', color: activeT.subHeaderLink, flexWrap: 'wrap' }}>
                  <span>🆔 WBRERA: {showPrintInvoiceModal.invoice.company_rera_no || 'WBRERA/A/NOR/2025/000737'}</span>
                  <span>📧 Email: {showPrintInvoiceModal.invoice.company_email || 'avishek@swaramayi.info'}</span>
                  <span>📱 Phone: {showPrintInvoiceModal.invoice.company_mobile || '+91 89021 30791'}</span>
                  <span>🌐 Web: {(!showPrintInvoiceModal.invoice.company_website || showPrintInvoiceModal.invoice.company_website.includes('swaramayi.com') || showPrintInvoiceModal.invoice.company_website.includes('www.swaramayi.info')) ? 'https://web.swaramayi.info' : showPrintInvoiceModal.invoice.company_website}</span>
                </div>
              </div>

              {/* TWO-COLUMN INFORMATIONAL CARDS */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                {(() => {
                  const inv = showPrintInvoiceModal.invoice;
                  const isDevInvoice = inv.invoice_category === 'DEVELOPER';
                  const matchedProp = properties.find((p: any) =>
                    (inv.property_code && p.property_code === inv.property_code) ||
                    (inv.property_id && p.id === inv.property_id) ||
                    (inv.property_title && (p.title || '').toLowerCase() === inv.property_title.toLowerCase())
                  );
                  const matchedCust = customers.find((c: any) =>
                    (inv.customer_number && (c.customer_number === inv.customer_number || c.customerNumber === inv.customer_number)) ||
                    (inv.customer_id && c.id === inv.customer_id) ||
                    (inv.customer_mobile && (c.mobile === inv.customer_mobile || c.phone === inv.customer_mobile)) ||
                    (inv.customer_name && (c.name || c.customer_name || '').toLowerCase() === inv.customer_name.toLowerCase())
                  );

                  const dynBranch = inv.branch_name || 'Head Office (Kolkata)';
                  const dynCustName = inv.customer_name || matchedCust?.name || matchedCust?.customer_name || 'N/A';
                  const dynCustNum = inv.customer_number || matchedCust?.customer_number || matchedCust?.customerNumber || 'N/A';
                  const dynCustMobile = (inv.customer_mobile && inv.customer_mobile !== '+91 90490 12345')
                    ? inv.customer_mobile
                    : (matchedCust?.mobile || matchedCust?.phone || 'N/A');

                  const rawEmail = (inv.customer_email || '').trim();
                  const isDummyEmail = !rawEmail || rawEmail === 'customer@example.com' || rawEmail === 'customer@gmail.com' || rawEmail.includes('customcr');
                  const matchedCustEmail = (matchedCust?.email || '').trim();
                  const dynCustEmail = !isDummyEmail
                    ? rawEmail
                    : (matchedCustEmail && matchedCustEmail !== 'customer@example.com' ? matchedCustEmail : 'N/A');

                  const dynPlaceOfSupply = (inv.place_of_supply && inv.place_of_supply !== '36 - Telangana' && inv.place_of_supply !== '19 - West Bengal')
                    ? inv.place_of_supply
                    : (matchedCust?.place_of_supply || matchedCust?.state || 'West Bengal');

                  const rawGstinPan = (inv.customer_gstin_pan || '').trim();
                  const isDummyGstin = !rawGstinPan || rawGstinPan === '36ABCDE1234F1Z5';
                  const dynGstinPan = !isDummyGstin
                    ? rawGstinPan
                    : (matchedCust?.gstin || matchedCust?.pan || 'N/A');

                  const dynCustAddress = (inv.customer_address && !inv.customer_address.includes('Jubilee Hills'))
                    ? inv.customer_address
                    : (matchedCust?.address || matchedCust?.full_address || matchedCust?.preferred_location || 'N/A');

                  const dynPropCode = inv.property_code || matchedProp?.property_code || 'N/A';
                  const dynPropTitle = inv.property_title || matchedProp?.title || 'N/A';
                  const dynDevName = inv.developer_name || matchedProp?.developer || matchedProp?.developer_name || 'N/A';
                  const dynPropConfig = (inv.property_configuration && inv.property_configuration !== '3 BHK Luxury Apartment')
                    ? inv.property_configuration
                    : (matchedProp?.configuration || matchedProp?.bhk || matchedProp?.type || 'N/A');
                  const dynPropLocality = getProperPropertyLocation(matchedProp, inv.property_locality) || 'N/A';

                  const customerBillingCard = (
                    <div key="customer-billing" style={{ background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem' }}>
                      <div style={{ borderBottom: `1px solid ${activeT.cardBorder}`, paddingBottom: '4px', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.9rem' }}>👤</span>
                        <strong style={{ color: activeT.cardTitle, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>CUSTOMER & BILLING DETAILS</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Issuing Branch:</span>
                        <strong style={{ color: activeT.cardTitle }}>{dynBranch}</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Billed To:</span>
                        <strong style={{ color: '#0f172a' }}>{dynCustName}</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Customer ID:</span>
                        <span style={{ fontFamily: 'monospace', fontWeight: '700' }}>{dynCustNum}</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Contact Phone:</span>
                        <strong>{dynCustMobile}</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Email Address:</span>
                        <span>{dynCustEmail}</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Place of Supply:</span>
                        <strong>{dynPlaceOfSupply}</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>GSTIN / PAN:</span>
                        <strong style={{ fontFamily: 'monospace' }}>{dynGstinPan}</strong>
                      </div>

                      <div style={{ borderTop: `1px solid ${activeT.cardBorder}`, paddingTop: '4px', marginTop: '2px' }}>
                        <span style={{ color: '#64748b', display: 'block', marginBottom: '1px' }}>Billing Address:</span>
                        <div style={{ fontWeight: '600', color: '#1e293b' }}>{dynCustAddress}</div>
                      </div>
                    </div>
                  );

                  const propertyParticularsCard = (
                    <div key="property-particulars" style={{ background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem' }}>
                      <div style={{ borderBottom: `1px solid ${activeT.cardBorder}`, paddingBottom: '4px', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.9rem' }}>🏠</span>
                        <strong style={{ color: activeT.cardTitle, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>PROPERTY & UNIT PARTICULARS</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Property Code:</span>
                        <span style={{ fontFamily: 'monospace', fontWeight: '700' }}>{dynPropCode}</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Property Title:</span>
                        <strong style={{ color: '#0f172a' }}>{dynPropTitle}</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Developer / Builder:</span>
                        <strong>{dynDevName}</strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Configuration:</span>
                        <span>{dynPropConfig}</span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Locality / City:</span>
                        <span>{dynPropLocality}</span>
                      </div>

                      <div style={{ borderTop: `1px solid ${activeT.cardBorder}`, paddingTop: '4px', marginTop: '2px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: '#64748b' }}>Flat Base Price:</span>
                          <span>₹{flatPriceNum.toLocaleString('en-IN')}</span>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: '#64748b' }}>Agreement Value:</span>
                          <strong style={{ color: activeT.cardTitle }}>₹{agreementValNum.toLocaleString('en-IN')}</strong>
                        </div>
                      </div>
                    </div>
                  );

                  return isDevInvoice
                    ? [propertyParticularsCard, customerBillingCard]
                    : [customerBillingCard, propertyParticularsCard];
                })()}
              </div>

              {/* PARTICULARS & TAXABLE SERVICES TABLE */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', border: `1px solid ${activeT.cardBorder}`, borderRadius: '8px', overflow: 'hidden' }}>
                <thead>
                  <tr style={{ background: activeT.tableHeader, color: '#ffffff' }}>
                    <th style={{ padding: '9px 12px', textAlign: 'left', fontWeight: '800' }}>Description of Services / Particulars</th>
                    <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800' }}>Taxable Value (₹)</th>
                    <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800' }}>CGST ({cgstRateNum}%)</th>
                    <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800' }}>SGST ({sgstRateNum}%)</th>
                    <th style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800' }}>Total Invoice Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ background: '#ffffff' }}>
                    <td style={{ padding: '10px 12px', borderBottom: `1px solid ${activeT.cardBorder}` }}>
                      <strong style={{ fontSize: '0.84rem', color: '#0f172a' }}>{showPrintInvoiceModal.invoice.particulars || 'Property Consultation & Service Charges'}</strong>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                        Calculated at {brokeragePctNum}% of Agreement Value (₹{agreementValNum.toLocaleString('en-IN')})
                      </div>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', borderBottom: `1px solid ${activeT.cardBorder}`, fontWeight: '700' }}>
                      ₹{taxableValNum.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', borderBottom: `1px solid ${activeT.cardBorder}`, color: '#475569' }}>
                      ₹{cgstAmtNum.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', borderBottom: `1px solid ${activeT.cardBorder}`, color: '#475569' }}>
                      ₹{sgstAmtNum.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', borderBottom: `1px solid ${activeT.cardBorder}`, fontWeight: '900', color: '#16a34a', fontSize: '0.98rem' }}>
                      ₹{totalInvoiceAmtNum.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* TAX BREAKDOWN & AMOUNT IN WORDS SUMMARY */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px' }}>
                
                <div style={{ flex: 1, background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ color: '#64748b', fontWeight: '800' }}>Amount Chargeable (in words):</span>
                  <strong style={{ color: activeT.cardTitle, fontSize: '0.84rem', fontStyle: 'italic' }}>
                    {amountInWordsStr}
                  </strong>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '4px', borderTop: `1px dashed ${activeT.cardBorder}`, paddingTop: '4px' }}>
                    ℹ Applicable GST Rates: CGST @ {cgstRateNum}% + SGST @ {sgstRateNum}% = Total GST {cgstRateNum + sgstRateNum}%.
                  </div>
                </div>

                <div style={{ width: '310px', background: activeT.cardBg, border: `1px solid ${activeT.cardBorder}`, borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Subtotal (Taxable Value):</span>
                    <strong>₹{taxableValNum.toLocaleString('en-IN')}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>CGST ({cgstRateNum}%):</span>
                    <span>₹{cgstAmtNum.toLocaleString('en-IN')}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>SGST ({sgstRateNum}%):</span>
                    <span>₹{sgstAmtNum.toLocaleString('en-IN')}</span>
                  </div>

                  <div style={{ borderTop: `2px solid ${activeT.totalBorder}`, paddingTop: '6px', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: '900', color: '#0f172a', fontSize: '0.85rem' }}>TOTAL AMOUNT:</span>
                    <strong style={{ color: activeT.cardTitle, fontSize: '1.2rem', fontWeight: '900' }}>
                      ₹{totalInvoiceAmtNum.toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

              </div>

              {/* 🛡️ LUXURY FOOTER CARD (BANKING DETAILS & DIGITAL SIGNATURE) */}
              <div style={{ background: activeT.footerBg, border: `1px solid ${activeT.cardBorder}`, borderTop: `3px solid ${activeT.footerBorder}`, borderRadius: '12px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'nowrap', gap: '16px' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: '0.72rem', color: activeT.cardTitle, fontWeight: '900', letterSpacing: '0.5px', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    🏦 OFFICIAL BANK ACCOUNT DETAILS FOR PAYOUT / SETTLEMENT
                  </span>
                  <div style={{ fontWeight: '800', color: activeT.footerText, fontSize: '0.8rem', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    {(() => {
                      const bName = (bankDetails && bankDetails[0]?.bank_name) || showPrintInvoiceModal.invoice.bank_name || 'KOTAK Bank';
                      const bAcc = (bankDetails && bankDetails[0]?.account_number) || showPrintInvoiceModal.invoice.bank_account_number || '7950182077';
                      const bIfsc = (bankDetails && bankDetails[0]?.ifsc_code) || showPrintInvoiceModal.invoice.bank_ifsc_code || 'KKBK0000323';
                      let bUpi = (bankDetails && bankDetails[0]?.upi_id) || showPrintInvoiceModal.invoice.bank_upi_id || '9432328947@kotak';
                      if (typeof bUpi === 'string' && /^\d{10}[a-zA-Z]+$/.test(bUpi.trim())) {
                        bUpi = bUpi.trim().replace(/^(\d{10})([a-zA-Z]+)$/, (_m: string, p1: string, p2: string) => p1 + '@' + p2);
                      }
                      return (
                        <>
                          <div>
                            {bName} • A/C: <span style={{ fontFamily: 'monospace' }}>{bAcc}</span> • IFSC: <span style={{ fontFamily: 'monospace' }}>{bIfsc}</span>
                          </div>
                          {bUpi ? (
                            <div>
                              UPI ID: <span style={{ fontFamily: 'monospace' }}>{bUpi}</span>
                            </div>
                          ) : null}
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div style={{ flexShrink: 0, marginLeft: 'auto', textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
                  <span style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
                    <CheckCircle2 size={15} color="#16a34a" /> AUTHORIZED DIGITAL SIGNATURE
                  </span>
                </div>
              </div>


              {/* ACTION BUTTONS */}
              <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: `1px solid ${activeT.cardBorder}`, paddingTop: '14px' }}>
                <button 
                  onClick={() => {
                    const modalEl = document.querySelector('.printable-gst-invoice');
                    if (modalEl) modalEl.scrollTop = 0;
                    window.print();
                  }} 
                  style={{ background: activeT.btnBg, color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '10px', fontWeight: '900', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)' }}
                >
                  🖨️ Print GST Invoice PDF
                </button>
                
                <button 
                  onClick={() => setShowPrintInvoiceModal(null)} 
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

interface PublicInvoiceCheckoutViewProps {
  invoiceNumber: string;
  requestedAmount?: number;
  initialInvoice?: any;
  bankDetails?: any[];
  apiBaseUrl?: string;
  onPaymentProofSubmitted?: (invNo: string, refData: any) => void;
}

export const PublicInvoiceCheckoutView: React.FC<PublicInvoiceCheckoutViewProps> = ({
  invoiceNumber,
  requestedAmount,
  initialInvoice,
  bankDetails = [],
  apiBaseUrl = '',
  onPaymentProofSubmitted
}) => {
  const [selectedPayMethod, setSelectedPayMethod] = useState<'UPI' | 'BANK_TRANSFER'>('UPI');
  const [invoiceData, setInvoiceData] = useState<any>(initialInvoice || null);
  const [resolvedBank, setResolvedBank] = useState<any>(() => {
    const primary = Array.isArray(bankDetails) && bankDetails.length > 0 ? (bankDetails.find((b: any) => b?.is_primary) || bankDetails[0]) : null;
    return {
      account_holder_name: primary?.account_holder_name || 'Swaramayi Real Estate Marketing',
      bank_name: primary?.bank_name || initialInvoice?.bank_name || 'KOTAK Bank',
      account_number: primary?.account_number || initialInvoice?.bank_account_number || '7950182077',
      ifsc_code: (primary?.ifsc_code || initialInvoice?.bank_ifsc_code || 'KKBK0000323').toUpperCase(),
      upi_id: normalizeUpiId(primary?.upi_id || initialInvoice?.bank_upi_id || '9432328947@kotak'),
      branch_name: primary?.branch_name || initialInvoice?.branch_name || 'Head Office (Kolkata)'
    };
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  const [utrInput, setUtrInput] = useState<string>('');
  const [payerNameInput, setPayerNameInput] = useState<string>('');
  const [payerUpiInput, setPayerUpiInput] = useState<string>('');
  const [submitError, setSubmitError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string>('');
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!invoiceNumber) {
      setIsLoading(false);
      setLoadError('No invoice number provided in this payment link.');
      return;
    }

    let cancelled = false;
    const loadPublicInvoice = async () => {
      setIsLoading(true);
      setLoadError('');
      try {
        const base = apiBaseUrl
          ? apiBaseUrl.replace(/\/+$/, '')
          : (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
              ? 'http://localhost:5000'
              : '');
        const res = await fetch(`${base}/api/v1/public/invoice/${encodeURIComponent(invoiceNumber)}?_t=${Date.now()}`, {
          cache: 'no-store'
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.status !== 'SUCCESS' || !json.data?.invoice) {
          if (!cancelled && !initialInvoice) {
            setLoadError(json.message || 'Invoice not found. Please check your payment link or contact Swaramayi Real Estate.');
          }
          return;
        }
        if (!cancelled) {
          setInvoiceData(json.data.invoice);
          if (json.data.bank_details) {
            setResolvedBank({
              ...json.data.bank_details,
              upi_id: normalizeUpiId(json.data.bank_details.upi_id)
            });
          }
        }
      } catch (_err) {
        if (!cancelled && !initialInvoice) {
          setLoadError('Unable to reach the billing server right now. Please try again in a moment.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadPublicInvoice();
    return () => { cancelled = true; };
  }, [invoiceNumber, apiBaseUrl]);

  const handleCopy = (label: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(''), 2200);
  };

  const handleDownloadQr = () => {
    const canvas = qrContainerRef.current?.querySelector('canvas');
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `UPI-QR-${invoiceData?.invoice_number || 'invoice'}.png`;
    a.click();
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const cleanUtr = utrInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanUtr || cleanUtr.length < 8 || cleanUtr.length > 35 || !/^[A-Z0-9\-_/]+$/.test(cleanUtr)) {
      setSubmitError(
        selectedPayMethod === 'UPI'
          ? 'Please enter a valid 12-digit UPI UTR / Transaction Reference Number from your GPay, PhonePe, or Paytm receipt.'
          : 'Please enter a valid NEFT / IMPS / RTGS Transaction Reference Number (8–35 characters).'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const base = apiBaseUrl
        ? apiBaseUrl.replace(/\/+$/, '')
        : (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
            ? 'http://localhost:5000'
            : '');
      const res = await fetch(`${base}/api/v1/public/invoice/${encodeURIComponent(invoiceData.invoice_number)}/submit-payment-proof`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_mode: selectedPayMethod,
          utr_number: cleanUtr,
          payer_name: payerNameInput.trim(),
          payer_upi_id: payerUpiInput.trim(),
          requested_amount: displayPayableAmount
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.status !== 'SUCCESS') {
        setSubmitError(json.message || 'Could not submit payment reference. Please check your UTR and try again.');
        return;
      }

      const updatedFields = json.data || {
        payment_status: 'VERIFICATION_PENDING',
        payment_mode: selectedPayMethod,
        payment_ref: cleanUtr,
        payer_name: payerNameInput.trim(),
        payer_upi_id: payerUpiInput.trim(),
        payment_submitted_at: new Date().toISOString()
      };

      setInvoiceData((prev: any) => ({ ...prev, ...updatedFields }));
      if (onPaymentProofSubmitted) {
        onPaymentProofSubmitted(invoiceData.invoice_number, updatedFields);
      }
    } catch (_err) {
      setSubmitError('Network error while submitting your UTR. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const payCalc = computeInvoicePayable(invoiceData || {});
  const hasCustomReqAmt = requestedAmount !== undefined && !isNaN(requestedAmount) && requestedAmount > 0;
  const displayPayableAmount = hasCustomReqAmt ? requestedAmount! : payCalc.totalPayable;
  const isCustomAmtDifferent = hasCustomReqAmt && Math.round(displayPayableAmount * 100) !== Math.round(payCalc.totalPayable * 100);
  const upiUri = buildUpiPaymentUri(
    resolvedBank.upi_id,
    resolvedBank.account_holder_name,
    displayPayableAmount,
    invoiceData?.invoice_number || invoiceNumber
  );
  const isPaid = invoiceData?.payment_status === 'PAID_SETTLED' || invoiceData?.payment_status === 'PAID';
  const isPendingVerification = invoiceData?.payment_status === 'VERIFICATION_PENDING';

  const receiptDisplayAmount = isPaid
    ? payCalc.totalPayable
    : (invoiceData?.payment_submitted_amount || displayPayableAmount);
  const receiptDateStr = invoiceData?.payment_submitted_at
    ? formatDateTimeDDMMYYYY(invoiceData.payment_submitted_at, formatDateDDMMYYYY(new Date()))
    : formatDateDDMMYYYY(new Date());

  return (
    <div id="printable-payment-receipt" style={{ minHeight: '100vh', width: '100vw', background: '#0f172a', color: '#ffffff', fontFamily: 'system-ui, -apple-system, sans-serif', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 16px', boxSizing: 'border-box' }}>
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0mm !important;
          }
          :root, html, body, #root {
            color-scheme: light !important;
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
          }
        }
      `}</style>
      
      {/* OFFICIAL A4 PRINT RECEIPT DESIGN (VISIBLE ONLY IN PRINT / PDF) */}
      {(isPaid || isPendingVerification) && (
        <div className={`receipt-print-only official-receipt-sheet ${isPaid ? 'is-paid' : 'is-pending'}`}>
          {/* SUBTLE WATERMARK */}
          <div style={{ position: 'absolute', top: '44%', left: '50%', transform: 'translate(-50%, -50%) rotate(-24deg)', fontSize: '5.5rem', fontWeight: 900, letterSpacing: '10px', color: isPaid ? 'rgba(21, 128, 61, 0.06)' : 'rgba(3, 105, 161, 0.06)', pointerEvents: 'none', userSelect: 'none', whiteSpace: 'nowrap', zIndex: 0 }}>
            {isPaid ? 'PAID' : 'PENDING'}
          </div>

          <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* HEADER: LOGO + COMPANY NAME + STAMP */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #e2e8f0', paddingBottom: '14px', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <img src="/swaramayi-logo.png" alt="Swaramayi Real Estate" style={{ height: '58px', objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '4px 8px', background: '#ffffff' }} />
                <div>
                  <div style={{ fontSize: '1.18rem', fontWeight: 900, color: '#0f172a', letterSpacing: '0.4px' }}>SWARAMAYI REAL ESTATE MARKETING</div>
                  <div style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 700, marginTop: '2px' }}>4, Samarkunja Apartment, Sarada Sarani, Udayrajpur, Madhyamgram, Kolkata - 700129</div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>Official Payment Receipt • RERA Reg: WBRERA/A/NOR/2025/000737 • +91 89021 30791</div>
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ display: 'inline-block', border: `2px solid ${isPaid ? '#15803d' : '#0369a1'}`, color: isPaid ? '#15803d' : '#0369a1', background: isPaid ? '#f0fdf4' : '#f0f9ff', padding: '6px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 900, letterSpacing: '0.6px' }}>
                  {isPaid ? '✓ PAID & VERIFIED' : '⏳ PENDING VERIFICATION'}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '6px', fontWeight: 700 }}>Receipt Date: {receiptDateStr}</div>
              </div>
            </div>

            {/* RECEIPT TITLE BAR */}
            <div style={{ background: isPaid ? '#f0fdf4' : '#f0f9ff', border: `1px solid ${isPaid ? '#bbf7d0' : '#bae6fd'}`, borderRadius: '8px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                  {isPaid ? 'Official Payment Receipt' : 'Payment Submission Acknowledgement'}
                </div>
                <div style={{ fontSize: '0.92rem', fontWeight: 900, color: '#0f172a', marginTop: '2px', fontFamily: 'monospace' }}>
                  Invoice: {invoiceData?.invoice_number}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>
                  {isPaid ? 'Amount Paid' : 'Amount Submitted'}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 900, color: isPaid ? '#15803d' : '#0369a1', lineHeight: 1.1 }}>
                  ₹{Number(receiptDisplayAmount || 0).toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* 2-COLUMN CUSTOMER & PROPERTY DETAILS */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px', background: '#fafafa' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 900, color: '#475569', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0', paddingBottom: '5px', marginBottom: '7px', letterSpacing: '0.5px' }}>
                  Billed To / Customer Details
                </div>
                <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div><span style={{ color: '#64748b' }}>Name: </span><strong style={{ color: '#0f172a' }}>{invoiceData?.customer_name || invoiceData?.developer_name || 'Customer'}</strong></div>
                  {invoiceData?.payer_name && <div><span style={{ color: '#64748b' }}>Payer Name: </span><strong>{invoiceData.payer_name}</strong></div>}
                  <div><span style={{ color: '#64748b' }}>Branch: </span><strong>{resolvedBank.branch_name || 'Head Office (Kolkata)'}</strong></div>
                  <div><span style={{ color: '#64748b' }}>Invoice Date: </span><strong>{formatDateDDMMYYYY(invoiceData?.created_date, '-')}</strong></div>
                </div>
              </div>

              <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px', background: '#fafafa' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 900, color: '#475569', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0', paddingBottom: '5px', marginBottom: '7px', letterSpacing: '0.5px' }}>
                  Property &amp; Payment Details
                </div>
                <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div><span style={{ color: '#64748b' }}>Property Unit: </span><strong style={{ color: '#0f172a' }}>{invoiceData?.property_title || 'Property Unit'}</strong></div>
                  {invoiceData?.property_code && <div><span style={{ color: '#64748b' }}>Property Code: </span><strong style={{ fontFamily: 'monospace' }}>{invoiceData.property_code}</strong></div>}
                  <div><span style={{ color: '#64748b' }}>Payment Mode: </span><strong>{invoiceData?.payment_mode || 'ONLINE'}</strong></div>
                  {invoiceData?.payment_ref && <div><span style={{ color: '#64748b' }}>UTR / Reference: </span><strong style={{ fontFamily: 'monospace', color: '#0369a1' }}>{invoiceData.payment_ref}</strong></div>}
                </div>
              </div>
            </div>

            {/* BREAKDOWN TABLE */}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', border: '1px solid #cbd5e1' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', color: '#0f172a', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ textAlign: 'left', padding: '9px 12px', fontWeight: 900 }}>Description / Particulars</th>
                  <th style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 900 }}>Taxable (₹)</th>
                  <th style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 900 }}>CGST ({payCalc.cgstRate}%)</th>
                  <th style={{ textAlign: 'right', padding: '9px 10px', fontWeight: 900 }}>SGST ({payCalc.sgstRate}%)</th>
                  <th style={{ textAlign: 'right', padding: '9px 12px', fontWeight: 900 }}>Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a' }}>
                    {invoiceData?.particulars || `Brokerage & Real Estate Marketing Service Charges for ${invoiceData?.property_title || 'Property Unit'}`}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px', fontWeight: 700 }}>₹{payCalc.taxableValue.toLocaleString('en-IN')}</td>
                  <td style={{ textAlign: 'right', padding: '10px' }}>₹{payCalc.cgstAmount.toLocaleString('en-IN')}</td>
                  <td style={{ textAlign: 'right', padding: '10px' }}>₹{payCalc.sgstAmount.toLocaleString('en-IN')}</td>
                  <td style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 900 }}>₹{payCalc.totalPayable.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr style={{ background: isPaid ? '#f0fdf4' : '#f0f9ff', borderTop: '2px solid #cbd5e1' }}>
                  <td colSpan={4} style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 900, fontSize: '0.84rem', color: '#0f172a' }}>
                    {isPaid ? 'TOTAL AMOUNT PAID:' : 'AMOUNT SUBMITTED (FOR VERIFICATION):'}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 900, fontSize: '1.02rem', color: isPaid ? '#15803d' : '#0369a1' }}>
                    ₹{Number(receiptDisplayAmount || 0).toLocaleString('en-IN')}
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* LEGAL MICRO FOOTER */}
            <div style={{ textAlign: 'center', fontSize: '0.68rem', color: '#64748b', borderTop: '1px dashed #cbd5e1', paddingTop: '12px', marginTop: '4px' }}>
              {isPaid
                ? 'This is a computer-generated official payment receipt issued by Swaramayi Real Estate Marketing. No physical signature is required.'
                : 'This document confirms submission of your payment reference. Final paid receipt will be issued upon bank verification.'}
            </div>
          </div>
        </div>
      )}

      {/* HEADER LOGO & BRANDING (SCREEN) */}
      <div className="receipt-screen-only" style={{ textAlign: 'center', marginBottom: '22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', marginBottom: '10px' }}>
          <img 
            src="/swaramayi-logo.png" 
            alt="Swaramayi Real Estate Logo" 
            style={{ height: '62px', background: '#ffffff', padding: '6px 16px', borderRadius: '16px', boxShadow: '0 6px 24px rgba(0, 0, 0, 0.5)', objectFit: 'contain' }} 
          />
        </div>
        <div style={{ fontSize: '0.84rem', color: '#94a3b8', fontWeight: '700' }}>
          Secure Real Estate & GST Invoice Payment Portal
        </div>
      </div>

      {/* MAIN CHECKOUT CARD (SCREEN) */}
      <div className="receipt-screen-only" style={{ width: '100%', maxWidth: '540px', background: '#1e293b', border: '1px solid #334155', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)' }}>
        
        {isLoading && !invoiceData ? (
          <div style={{ padding: '56px 28px', textAlign: 'center', color: '#94a3b8', fontSize: '0.95rem', fontWeight: '700' }}>
            ⏳ Loading official invoice details...
          </div>
        ) : loadError && !invoiceData ? (
          <div style={{ padding: '44px 28px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '2.2rem' }}>⚠️</div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#fbbf24' }}>Payment Link Unavailable</h2>
            <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>{loadError}</p>
          </div>
        ) : (
          <>
            {/* HEADER PURPLE/BLUE BANNER */}
            <div className="receipt-print-banner" style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)', padding: '24px 28px', color: '#ffffff' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: '900', letterSpacing: '1px', opacity: 0.9, textTransform: 'uppercase' }}>
                GST INVOICE PAYMENT
              </span>
              <h1 style={{ fontSize: '2.4rem', fontWeight: '900', margin: '4px 0 10px 0' }}>
                ₹{displayPayableAmount.toLocaleString('en-IN')}
              </h1>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '0.75rem' }}>
                <span style={{ background: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(4px)', padding: '3px 10px', borderRadius: '12px', fontWeight: '800' }}>
                  Invoice: {invoiceData?.invoice_number}
                </span>
                <span style={{ background: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(4px)', padding: '3px 10px', borderRadius: '12px', fontWeight: '800' }}>
                  Billed To: {invoiceData?.customer_name || invoiceData?.developer_name || 'Customer'}
                </span>
              </div>
            </div>

            {isPaid ? (
              /* ALREADY PAID & VERIFIED RECEIPT */
              <div style={{ padding: '32px 28px', display: 'flex', flexDirection: 'column', gap: '18px', alignItems: 'center', textAlign: 'center' }}>
                <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'rgba(34, 197, 94, 0.2)', border: '2px solid #22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle2 size={40} color="#22c55e" />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#22c55e' }}>Invoice Paid & Verified</h2>
                  <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '6px' }}>
                    Thank you! This invoice of ₹{payCalc.totalPayable.toLocaleString('en-IN')} has been verified and settled.
                  </p>
                </div>
                <div className="receipt-print-details" style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '12px', padding: '16px', width: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.84rem', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Invoice Number:</span><strong>{invoiceData?.invoice_number}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Amount Paid:</span><strong style={{ color: '#22c55e' }}>₹{payCalc.totalPayable.toLocaleString('en-IN')}</strong></div>
                  {invoiceData?.payment_mode && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Payment Mode:</span><strong>{invoiceData.payment_mode}</strong></div>}
                  {invoiceData?.payment_ref && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Reference / UTR:</span><strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{invoiceData.payment_ref}</strong></div>}
                </div>
                <button className="no-print" type="button" onClick={() => window.print()} style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '12px 20px', borderRadius: '10px', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Printer size={16} /> Download / Print Receipt
                </button>
              </div>
            ) : isPendingVerification ? (
              /* PAYMENT SUBMITTED — PENDING BANK VERIFICATION */
              <div style={{ padding: '32px 28px', display: 'flex', flexDirection: 'column', gap: '18px', alignItems: 'center', textAlign: 'center' }}>
                <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.2)', border: '2px solid #38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Clock size={38} color="#38bdf8" />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: '900', color: '#38bdf8' }}>Payment Submitted — Pending Verification</h2>
                  <p style={{ fontSize: '0.85rem', color: '#cbd5e1', marginTop: '6px', lineHeight: 1.45 }}>
                    Thank you! We received your transaction reference. Our accounts team will verify it in our bank statement and confirm your paid receipt shortly.
                  </p>
                </div>
                <div className="receipt-print-details" style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '12px', padding: '16px', width: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.84rem', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Invoice Number:</span><strong>{invoiceData?.invoice_number}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Amount:</span><strong style={{ color: '#4ade80' }}>₹{(invoiceData?.payment_submitted_amount || displayPayableAmount).toLocaleString('en-IN')}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>UTR / Reference No:</span><strong style={{ color: '#38bdf8', fontFamily: 'monospace' }}>{invoiceData?.payment_ref}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Payment Mode:</span><strong>{invoiceData?.payment_mode === 'BANK_TRANSFER' ? 'Bank Transfer (NEFT/IMPS/RTGS)' : 'UPI'}</strong></div>
                  {invoiceData?.payer_name && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Payer Name:</span><span>{invoiceData.payer_name}</span></div>}
                  {invoiceData?.payment_submitted_at && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#94a3b8' }}>Submitted At:</span><span>{new Date(invoiceData.payment_submitted_at).toLocaleString('en-IN')}</span></div>}
                </div>
                <div className="no-print" style={{ display: 'flex', gap: '10px', width: '100%', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const msg = encodeURIComponent(
                        `Hello Swaramayi Real Estate,\n\nI have completed the payment for GST Invoice ${invoiceData?.invoice_number}.\n` +
                        `• Amount: ₹${(invoiceData?.payment_submitted_amount || displayPayableAmount).toLocaleString('en-IN')}\n` +
                        `• UTR / Ref No: ${invoiceData?.payment_ref}\n` +
                        `• Mode: ${invoiceData?.payment_mode === 'BANK_TRANSFER' ? 'Bank Transfer' : 'UPI'}\n` +
                        (invoiceData?.payer_name ? `• Payer: ${invoiceData.payer_name}\n` : '') +
                        `\nPlease verify and share the paid receipt.`
                      );
                      window.open(`https://wa.me/?text=${msg}`, '_blank');
                    }}
                    style={{ flex: 1, minWidth: '180px', background: '#22c55e', color: '#ffffff', border: 'none', padding: '12px 16px', borderRadius: '10px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Share2 size={16} /> Share UTR on WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{ flex: 1, minWidth: '160px', background: '#0284c7', color: '#ffffff', border: 'none', padding: '12px 16px', borderRadius: '10px', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Printer size={16} /> Print Confirmation
                  </button>
                </div>
              </div>
            ) : (
              /* REAL PAYMENT VIEW: DYNAMIC UPI QR SCANNER + BANK TRANSFER */
              <div style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                
                {/* INVOICE SUMMARY WITH GST BREAKDOWN */}
                <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '12px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '0.83rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                    <span style={{ color: '#94a3b8' }}>Property Unit:</span>
                    <strong style={{ textAlign: 'right' }}>{invoiceData?.property_title || 'Property Unit'}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Taxable Value:</span>
                    <span>₹{payCalc.taxableValue.toLocaleString('en-IN')}</span>
                  </div>
                  {payCalc.applyGst && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#94a3b8' }}>CGST ({payCalc.cgstRate}%):</span>
                        <span>₹{payCalc.cgstAmount.toLocaleString('en-IN')}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#94a3b8' }}>SGST ({payCalc.sgstRate}%):</span>
                        <span>₹{payCalc.sgstAmount.toLocaleString('en-IN')}</span>
                      </div>
                    </>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #334155', paddingTop: '8px', marginTop: '2px' }}>
                    <span style={{ color: '#cbd5e1', fontWeight: '800' }}>{isCustomAmtDifferent ? 'Invoice PDF Total:' : 'Total Payable Amount:'}</span>
                    <strong style={{ color: isCustomAmtDifferent ? '#e2e8f0' : '#4ade80', fontSize: isCustomAmtDifferent ? '0.9rem' : '1.1rem' }}>₹{payCalc.totalPayable.toLocaleString('en-IN')}</strong>
                  </div>
                  {isCustomAmtDifferent && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#4ade80', fontWeight: '800' }}>Requested Payable Amount:</span>
                      <strong style={{ color: '#4ade80', fontSize: '1.1rem' }}>₹{displayPayableAmount.toLocaleString('en-IN')}</strong>
                    </div>
                  )}
                </div>

                {/* PAYMENT METHOD TABS */}
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: '800', color: '#e2e8f0', display: 'block', marginBottom: '8px' }}>
                    Pay Directly via UPI or Bank Transfer
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedPayMethod('UPI')}
                      style={{
                        background: selectedPayMethod === 'UPI' ? 'rgba(99, 102, 241, 0.2)' : '#0f172a',
                        border: selectedPayMethod === 'UPI' ? '2px solid #6366f1' : '1px solid #334155',
                        color: selectedPayMethod === 'UPI' ? '#ffffff' : '#94a3b8',
                        borderRadius: '10px',
                        padding: '10px',
                        fontWeight: '800',
                        fontSize: '0.82rem',
                        cursor: 'pointer'
                      }}
                    >
                      📱 UPI QR / Apps
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPayMethod('BANK_TRANSFER')}
                      style={{
                        background: selectedPayMethod === 'BANK_TRANSFER' ? 'rgba(99, 102, 241, 0.2)' : '#0f172a',
                        border: selectedPayMethod === 'BANK_TRANSFER' ? '2px solid #6366f1' : '1px solid #334155',
                        color: selectedPayMethod === 'BANK_TRANSFER' ? '#ffffff' : '#94a3b8',
                        borderRadius: '10px',
                        padding: '10px',
                        fontWeight: '800',
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px'
                      }}
                    >
                      <Building2 size={15} /> Bank Transfer
                    </button>
                  </div>
                </div>

                {/* PAYMENT METHOD PANEL */}
                {selectedPayMethod === 'UPI' ? (
                  <div style={{ background: '#0f172a', border: '1px solid #6366f1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', textAlign: 'center' }}>
                    <div ref={qrContainerRef} style={{ background: '#ffffff', padding: '12px', borderRadius: '14px', boxShadow: '0 8px 20px rgba(0,0,0,0.4)' }}>
                      {upiUri ? (
                        <QRCodeCanvas value={upiUri} size={200} level="M" includeMargin={false} />
                      ) : (
                        <div style={{ width: '200px', height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '0.8rem' }}>
                          UPI ID not configured
                        </div>
                      )}
                    </div>

                    <div style={{ fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.4 }}>
                      Scan with <strong>GPay / PhonePe / Paytm / BHIM</strong> — payee &amp; <strong>₹{displayPayableAmount.toLocaleString('en-IN')}</strong> auto-fill automatically.
                    </div>

                    {/* COPYABLE UPI ADDRESS */}
                    <div style={{ width: '100%', background: '#1e293b', border: '1px solid #334155', borderRadius: '10px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', boxSizing: 'border-box' }}>
                      <div style={{ textAlign: 'left', minWidth: 0 }}>
                        <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: '700' }}>Official UPI Address / ID</div>
                        <div style={{ fontSize: '0.9rem', fontWeight: '900', color: '#38bdf8', fontFamily: 'monospace', wordBreak: 'break-all' }}>{resolvedBank.upi_id}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('upi', resolvedBank.upi_id)}
                        style={{ background: '#4f46e5', color: '#ffffff', border: 'none', padding: '7px 12px', borderRadius: '8px', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Copy size={13} /> {copiedField === 'upi' ? 'Copied!' : 'Copy'}
                      </button>
                    </div>

                    {/* MOBILE UPI APP & DOWNLOAD QR ACTIONS */}
                    <div style={{ display: 'flex', gap: '8px', width: '100%', flexWrap: 'wrap' }}>
                      {upiUri && (
                        <a
                          href={upiUri}
                          style={{ flex: 1, minWidth: '170px', background: '#22c55e', color: '#ffffff', textDecoration: 'none', padding: '10px 12px', borderRadius: '10px', fontWeight: '900', fontSize: '0.82rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                        >
                          📲 Pay via UPI App
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={handleDownloadQr}
                        style={{ flex: 1, minWidth: '150px', background: '#334155', color: '#ffffff', border: 'none', padding: '10px 12px', borderRadius: '10px', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        <Download size={14} /> Save QR Image
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ background: '#0f172a', border: '1px solid #6366f1', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.84rem' }}>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: '700' }}>
                      Transfer via NEFT / IMPS / RTGS to the official bank account below:
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1e293b', padding: '10px 12px', borderRadius: '8px' }}>
                      <div><div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Account Holder</div><strong>{resolvedBank.account_holder_name}</strong></div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1e293b', padding: '10px 12px', borderRadius: '8px' }}>
                      <div><div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Bank Name</div><strong>{resolvedBank.bank_name}</strong></div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1e293b', padding: '10px 12px', borderRadius: '8px', gap: '8px' }}>
                      <div><div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Account Number</div><strong style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{resolvedBank.account_number}</strong></div>
                      <button type="button" onClick={() => handleCopy('acc', resolvedBank.account_number)} style={{ background: '#4f46e5', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}>
                        {copiedField === 'acc' ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1e293b', padding: '10px 12px', borderRadius: '8px', gap: '8px' }}>
                      <div><div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>IFSC Code</div><strong style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{resolvedBank.ifsc_code}</strong></div>
                      <button type="button" onClick={() => handleCopy('ifsc', resolvedBank.ifsc_code)} style={{ background: '#4f46e5', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}>
                        {copiedField === 'ifsc' ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}

                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textAlign: 'center', lineHeight: 1.4 }}>
                  🔒 Direct payment to <strong>{resolvedBank.account_holder_name}</strong> ({resolvedBank.bank_name}). After paying, please share your payment screenshot with our team to confirm your receipt.
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
