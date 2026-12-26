import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Save, Edit } from 'lucide-react';
import { LocationAutocompleteInput } from './LocationAutocompleteInput';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { geocodeAddress } from '../utils/googleMapsLoader';

export const PROPERTY_CATEGORY_OPTIONS = [
  'Flat / Apartment (New / Builder)',
  'Flat / Apartment (Resale)',
  'Flat / Apartment (For Rent)',
  'Semi Complex (New / Builder)',
  'Semi Complex (Resale)',
  'Semi Complex (For Rent)',
  'Gated Villa (New / Builder)',
  'Gated Villa (Resale)',
  'Gated Villa (For Rent)',
  'Independent House / Bungalow (New / Builder)',
  'Independent House (Resale)',
  'Independent House (For Rent)',
  'Commercial Space (New / Builder)',
  'Commercial Space (Resale)',
  'Commercial Space (For Lease / Rent)',
  'Commercial Shop / Showroom',
  'Commercial Office Space',
  'PG / Co-Living Space (For Rent)',
  'Open Plot / Land (New / Builder)',
  'Open Plot / Land (Resale)',
  'Industrial Land / Warehouse'
];

export const GATED_AMENITY_OPTIONS = [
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
  { label: 'EV Charging Stations', icon: '🔌' }
];

export const FLOOR_PREFERENCE_CHIPS = [
  'Ground / Stilt',
  '1st–3rd Floor',
  '4th–7th Floor',
  '8th–12th Floor',
  '13th+ High-Rise',
  'Top Floor / Penthouse',
  'Any Floor'
];

export const AVOIDED_FLOOR_CHIPS = [
  'Ground Floor',
  '1st Floor',
  '2nd Floor',
  'Top Floor',
  '13th Floor',
  'None'
];

interface UpdateRequirementNineStepModalProps {
  isLight: boolean;
  customerInfo: any;
  customers: any[];
  setCustomers: React.Dispatch<React.SetStateAction<any[]>>;
  leadsList: any[];
  setLeadsList: React.Dispatch<React.SetStateAction<any[]>>;
  matchingRequestsQueue: any[];
  setMatchingRequestsQueue: React.Dispatch<React.SetStateAction<any[]>>;
  individualCostSheets: any[];
  setIndividualCostSheets: React.Dispatch<React.SetStateAction<any[]>>;
  scheduledVisits: any[];
  setScheduledVisits: React.Dispatch<React.SetStateAction<any[]>>;
  visitPlans: any[];
  setVisitPlans: React.Dispatch<React.SetStateAction<any[]>>;
  users: any[];
  dynamicSalesExecutives: any[];
  setSelectedMatchingId: (val: string) => void;
  setSelectedCust: (val: any) => void;
  setActiveTab: (val: any) => void;
  setActiveMatchingSubTab: (val: any) => void;
  syncAllToMongoDB?: (overrideData?: any) => void;
  onClose: () => void;
  renderLocalityInput?: (val: string, onChange: (val: string) => void) => React.ReactNode;
}

export const UpdateRequirementNineStepModal: React.FC<UpdateRequirementNineStepModalProps> = ({
  isLight,
  customerInfo,
  customers,
  setCustomers,
  leadsList,
  setLeadsList,
  matchingRequestsQueue,
  setMatchingRequestsQueue,
  individualCostSheets,
  setIndividualCostSheets,
  scheduledVisits,
  setScheduledVisits,
  setVisitPlans,
  users,
  dynamicSalesExecutives,
  setSelectedMatchingId,
  setSelectedCust,
  setActiveTab,
  setActiveMatchingSubTab,
  syncAllToMongoDB,
  onClose,
  renderLocalityInput
}) => {
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;

  const salesExecOptions = useMemo(() => {
    const raw = (Array.isArray(users) && users.length > 0) ? users : (dynamicSalesExecutives || []);
    const seen = new Set<string>();
    const list: Array<{ id: string; value: string; label: string }> = [];
    raw.forEach((u: any, idx: number) => {
      const val = String(u?.full_name || u?.name || u?.value || u?.username || '').replace(/\(.*\)/, '').trim();
      if (!val || seen.has(val.toLowerCase())) return;
      seen.add(val.toLowerCase());
      const desig = String(u?.designation || u?.role || '').replace(/_/g, ' ').trim();
      list.push({
        id: String(u?.id || `EXEC-${idx}`),
        value: val,
        label: desig ? `${val} (${desig})` : val
      });
    });
    if (list.length === 0) {
      list.push({ id: 'USR-01', value: 'Avishek Das', label: 'Avishek Das (SUPER ADMIN)' });
    }
    return list;
  }, [users, dynamicSalesExecutives]);

  const initialRecord = useMemo(() => {
    const info = customerInfo || {};
    const cleanCustNo = String(info.custCode || info.customerNumber || info.customerId || '').trim().toLowerCase();
    const cleanMob = String(info.mobile || info.custMobile || '').replace(/\D/g, '');
    const cleanName = String(info.custName || info.customerName || info.name || '').trim().toLowerCase();

    const matchesRec = (rec: any) => {
      if (!rec) return false;
      const rCustNo = String(rec.customerNumber || rec.customerId || rec.customer_number || rec.customer_id || '').trim().toLowerCase();
      if (cleanCustNo && rCustNo && rCustNo === cleanCustNo) return true;
      const rMob = String(rec.mobile || rec.phone || rec.customerMobile || rec.customerSnapshot?.mobile || '').replace(/\D/g, '');
      if (cleanMob && cleanMob.length >= 7 && rMob && rMob.length >= 7 && (rMob === cleanMob || rMob.endsWith(cleanMob) || cleanMob.endsWith(rMob))) return true;
      const rName = String(rec.customerName || rec.customer_name || rec.name || rec.full_name || rec.customerSnapshot?.customerName || '').trim().toLowerCase();
      if (cleanName && rName && rName === cleanName) return true;
      return false;
    };

    const cust = (customers || []).find(matchesRec) || {};
    const lead = (leadsList || []).find(matchesRec) || {};
    const req = (matchingRequestsQueue || []).find(matchesRec) || {};
    const cs = (individualCostSheets || []).find(matchesRec) || {};
    const csSnap = cs.customerSnapshot || {};

    const pick = (...vals: any[]) => {
      for (const v of vals) {
        if (Array.isArray(v)) {
          if (v.length > 0) return v;
        } else if (v !== undefined && v !== null && String(v).trim() !== '') {
          return v;
        }
      }
      return '';
    };

    const toList = (val: any): string[] => {
      if (Array.isArray(val)) return val.map(x => String(x).trim()).filter(Boolean);
      if (typeof val === 'string') return val.split(',').map(s => s.trim()).filter(Boolean);
      return [];
    };

    const toRupees = (val: any, unit?: any): number | '' => {
      if (val === undefined || val === null || String(val).trim() === '') return '';
      const rawStr = String(val).trim();
      const numMatch = rawStr.replace(/,/g, '').match(/[\d.]+/);
      if (!numMatch) return '';
      const num = parseFloat(numMatch[0]);
      if (Number.isNaN(num)) return '';
      if (/cr/i.test(rawStr)) return Math.round(num * 10000000);
      if (/lakh/i.test(rawStr)) return Math.round(num * 100000);
      if (num >= 1000) return Math.round(num);
      if (/cr/i.test(String(unit || ''))) return Math.round(num * 10000000);
      if (/lakh/i.test(String(unit || ''))) return Math.round(num * 100000);
      return Math.round(num * 100000);
    };

    const resolvedBudgetMin = toRupees(
      pick(cust.budget_min, lead.budget_min, req.budget_min, csSnap.budget_min, info.budget_min),
      pick(cust.budget_min_unit, cust.budget_unit, lead.budget_min_unit, lead.budget_unit)
    );
    const resolvedBudgetMax = toRupees(
      pick(cust.budget_max, lead.budget_max, req.budget_max, csSnap.budget_max, info.budget_max),
      pick(cust.budget_max_unit, cust.budget_unit, lead.budget_max_unit, lead.budget_unit)
    );

    const propTypes = toList(pick(
      cust.selected_property_types, cust.property_type, cust.propertyType,
      lead.selected_property_types, lead.property_type,
      req.property_type, req.propertyType, req.propertyCategory
    ));

    const prefFloors = toList(pick(
      cust.preferred_floors, cust.floor_pref, cust.floor_preference,
      lead.preferred_floors, lead.floor_pref, req.preferred_floors
    ));
    const avoidFloors = toList(pick(
      cust.avoided_floors, cust.non_preferred_floor,
      lead.avoided_floors, lead.non_preferred_floor, req.avoided_floors
    ));
    const amenitiesList = toList(pick(cust.amenities, lead.amenities, req.amenities));

    const rawExec = pick(
      cust.assigned_employee_name, cust.assigned_salesperson,
      lead.assigned_employee_name, req.assignedExecutive, csSnap.assignedSalesperson
    );
    const cleanExec = String(rawExec || '').replace(/\(.*\)/, '').trim() || (salesExecOptions[0]?.value || 'Avishek Das');

    const rawLoan = pick(cust.loan_required, lead.loan_required, req.loan_required);
    const loanReqStr = rawLoan === false || String(rawLoan).toLowerCase() === 'no' ? 'No' : 'Yes';

    return {
      id: pick(cust.id, info.custCode, csSnap.customerId) || '',
      customer_number: pick(cust.customer_number, req.customerNumber, lead.customer_number, csSnap.customerNumber, info.custCode) || '',
      lead_number: pick(lead.lead_number, cust.lead_number, req.leadId) || '',
      matchingId: pick(req.matchingId, req.requestId, info.matchId, cs.matchId, cs.matchingId) || '',
      // Step 1
      lead_source: pick(cust.lead_source, cust.source, lead.lead_source, lead.source, req.source) || 'Meta / Facebook / Instagram',
      campaign_id: pick(cust.campaign_id, cust.project_posting_id, lead.campaign_id, lead.project_posting_id) || '',
      searched_property_code: pick(cust.searched_property_code, cust.utm_source, lead.searched_property_code, info.propertyCode) || '',
      referrer: pick(cust.referrer, cust.referral_name, lead.referrer, lead.referral_name) || '',
      // Step 2
      call_disposition: pick(cust.call_disposition, lead.call_disposition, lead.lead_status) || 'CONNECTED_INTERESTED',
      name: pick(cust.name, cust.full_name, lead.customer_name, lead.name, req.customerName, csSnap.customerName, info.custName) || 'Customer',
      mobile: pick(cust.mobile, cust.phone, lead.mobile, req.mobile, csSnap.mobile, info.mobile, info.custMobile) || '',
      secondary_phone: pick(
        cust.secondary_phone, cust.alternate_mobile,
        lead.secondary_phone, lead.alternate_mobile,
        req.secondary_phone, req.alternate_mobile,
        csSnap.secondary_phone, csSnap.alternate_mobile,
        info.secondary_phone, info.alternate_mobile
      ) || '',
      whatsapp: pick(cust.whatsapp, lead.whatsapp, req.whatsapp, cust.mobile, info.mobile) || '',
      email: pick(cust.email, lead.email, req.email, csSnap.email) || '',
      language: pick(cust.language, lead.language, req.language) || 'Bengali',
      city: pick(cust.city, lead.city, req.city) || 'Kolkata',
      locality: pick(cust.locality, cust.address, lead.locality, lead.address, req.locality, info.prefArea) || '',
      pincode: pick(cust.pincode, cust.pin_code, lead.pincode, lead.pin_code) || '',
      followup_date: pick(cust.followup_date, lead.followup_date) || '',
      followup_time: pick(cust.followup_time, lead.followup_time) || '',
      followup_remarks: pick(cust.followup_remarks, lead.followup_remarks) || '',
      // Step 3
      investment_purpose: pick(cust.investment_purpose, cust.purpose, lead.investment_purpose, req.investment_purpose) || 'BUY / OUTRIGHT PURCHASE',
      selected_property_types: propTypes.length > 0 ? propTypes : ['Flat / Apartment (New / Builder)'],
      property_type: (propTypes.length > 0 ? propTypes : ['Flat / Apartment (New / Builder)']).join(', '),
      // Step 4
      configuration: pick(cust.configuration, cust.bhk, lead.configuration, req.configuration) || '2 BHK',
      possession_status: pick(cust.possession_status, cust.property_condition, lead.possession_status, req.possessionStatus, req.possession_status) || 'Ready to Move',
      preferred_floors: prefFloors,
      avoided_floors: avoidFloors,
      // Step 5
      preferredArea: pick(cust.preferredArea, cust.preferred_location, req.preferredArea, lead.preferredArea, info.prefArea, info.locality, cust.locality) || '',
      secondary_areas: pick(cust.secondary_areas, cust.secondaryAreas, req.secondary_areas, lead.secondary_areas) || '',
      radius_km: Number(pick(cust.radius_km, req.radius_km, lead.radius_km)) || 2,
      facing: pick(cust.facing, lead.facing, req.facing) || 'East Facing (Poorva)',
      // Step 6
      budget_min: resolvedBudgetMin !== '' ? resolvedBudgetMin : 4000000,
      budget_max: resolvedBudgetMax !== '' ? resolvedBudgetMax : 6000000,
      budget_flexibility: pick(cust.budget_flexibility, lead.budget_flexibility, req.budget_flexibility) || '🔒 Strict Fixed (0% Stretch)',
      carpet_area_min: pick(cust.carpet_area_min, lead.carpet_area_min, req.carpet_area_min) || '',
      carpet_area_max: pick(cust.carpet_area_max, lead.carpet_area_max, req.carpet_area_max) || '',
      area_unit: pick(cust.area_unit, lead.area_unit, req.area_unit) || 'Sq.Ft. (Square Feet)',
      // Step 7
      parking: pick(cust.parking, cust.parking_type, lead.parking, req.parking) || 'Required',
      amenities: amenitiesList,
      amenities_summary: pick(cust.amenities_summary, lead.amenities_summary, req.amenities_summary) || amenitiesList.join(', '),
      // Step 8
      loan_required: loanReqStr,
      loan_status: pick(cust.loan_status, lead.loan_status, req.loan_status) || '🟢 Pre-Approved',
      decision_timeline: pick(cust.decision_timeline, cust.purchase_timeline, lead.decision_timeline, lead.purchase_timeline, req.decision_timeline) || '🔥 Immediate (< 30 Days)',
      brokerage_rate: pick(cust.brokerage_rate, lead.brokerage_rate, req.brokerage_rate) || '2.0% (Standard Channel Partner Brokerage)',
      billing_channel: pick(cust.billing_channel, cust.brokerage_payer, lead.billing_channel, req.billing_channel) || '👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)',
      // Step 9
      assigned_employee_name: cleanExec,
      priority: pick(cust.priority, lead.priority, req.priority) || 'HOT',
      score: Number(pick(cust.score, cust.quality_score, lead.score, req.score, req.matchScore)) || 88,
      status: pick(cust.status, cust.customer_status) || 'COST_SHEET_SHARED',
      notes: pick(cust.notes, lead.notes, req.notes) || '',
      dislike_reason: info.reason || ''
    };
  }, [customerInfo, customers, leadsList, matchingRequestsQueue, individualCostSheets, salesExecOptions]);

  const [er, setEr] = useState<any>(initialRecord);
  const lastCustomerKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const info = customerInfo || {};
    const nextKey = `${info.custCode || info.customerNumber || info.customerId || ''}|${info.mobile || info.custMobile || ''}|${info.visitId || ''}|${info.costSheetId || ''}|${info.matchId || ''}`;
    if (lastCustomerKeyRef.current !== nextKey) {
      lastCustomerKeyRef.current = nextKey;
      setEr(initialRecord);
    }
  }, [customerInfo, initialRecord]);

  const cardBg = isLight ? '#f8fafc' : '#0f172a';
  const cardBorder = isLight ? '1px solid #cbd5e1' : '1px solid #334155';
  const inputBg = isLight ? '#ffffff' : '#1e293b';
  const labelColor = isLight ? '#475569' : '#94a3b8';
  const valColor = isLight ? '#0f172a' : '#ffffff';

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    borderRadius: '8px',
    border: cardBorder,
    background: inputBg,
    color: valColor,
    fontSize: '0.84rem',
    fontWeight: '700',
    boxSizing: 'border-box'
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '0.7rem',
    fontWeight: '800',
    color: labelColor,
    display: 'block',
    marginBottom: '4px',
    textTransform: 'uppercase',
    letterSpacing: '0.35px'
  };

  const renderStepHeader = (stepNo: number, title: string, accent: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
      <span style={{
        background: accent,
        color: '#ffffff',
        padding: '2px 9px',
        borderRadius: '6px',
        fontSize: '0.7rem',
        fontWeight: '900',
        letterSpacing: '0.5px'
      }}>
        STEP {stepNo}
      </span>
      <h4 style={{ margin: 0, fontSize: '0.86rem', fontWeight: '900', color: valColor }}>
        {title}
      </h4>
    </div>
  );

  const gridCols = windowWidth <= 640 ? '1fr' : windowWidth <= 900 ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))';

  const selectedPropTypes: string[] = Array.isArray(er.selected_property_types)
    ? er.selected_property_types
    : (er.property_type ? String(er.property_type).split(',').map((s: string) => s.trim()).filter(Boolean) : []);
  const allPropOptions = Array.from(new Set([...PROPERTY_CATEGORY_OPTIONS, ...selectedPropTypes]));

  const preferredFloorsArr: string[] = Array.isArray(er.preferred_floors)
    ? er.preferred_floors
    : (er.preferred_floors ? String(er.preferred_floors).split(',').map((s: string) => s.trim()).filter(Boolean) : []);
  const avoidedFloorsArr: string[] = Array.isArray(er.avoided_floors)
    ? er.avoided_floors
    : (er.avoided_floors ? String(er.avoided_floors).split(',').map((s: string) => s.trim()).filter(Boolean) : []);
  const selectedAmenitiesArr: string[] = Array.isArray(er.amenities)
    ? er.amenities
    : (er.amenities ? String(er.amenities).split(',').map((s: string) => s.trim()).filter(Boolean) : []);

  const formatRupeeShort = (val: any) => {
    const n = Number(val);
    if (!n || Number.isNaN(n)) return '0';
    if (n >= 10000000) return `₹${(n / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    return `₹${(n / 100000).toFixed(2).replace(/\.00$/, '')} Lakhs`;
  };

  const editAuditChecks = [
    er.name,
    er.mobile,
    er.lead_source,
    er.investment_purpose,
    selectedPropTypes.join(', '),
    er.configuration,
    er.preferredArea || er.locality,
    er.budget_min || er.budget_max,
    er.possession_status,
    er.facing,
    er.parking,
    er.assigned_employee_name
  ];
  const editFilledCount = editAuditChecks.filter(v => Boolean(v && String(v).trim())).length;
  const editCompletenessPct = Math.round((editFilledCount / editAuditChecks.length) * 100);

  const handleSave = async (reRankMatches: boolean) => {
    const formatRupeeChunk = (val: any) => {
      const n = Number(val);
      if (!n || Number.isNaN(n)) return '';
      if (n >= 10000000) return `${(n / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
      return `${(n / 100000).toFixed(2).replace(/\.00$/, '')} Lakhs`;
    };

    const minStr = formatRupeeChunk(er.budget_min);
    const maxStr = formatRupeeChunk(er.budget_max);
    const computedBudget = (minStr && maxStr)
      ? `₹${minStr} - ₹${maxStr}`
      : (maxStr ? `Upto ₹${maxStr}` : '₹40 Lakhs - ₹60 Lakhs');

    const propertyTypeStr = selectedPropTypes.join(', ') || er.property_type || 'Flat / Apartment (New / Builder)';
    const preferredAreaVal = er.preferredArea || er.locality || '';

    let resolvedPrefLat = er.preferredLat;
    let resolvedPrefLng = er.preferredLng;
    if (preferredAreaVal && (!resolvedPrefLat || !resolvedPrefLng)) {
      try {
        const geo = await geocodeAddress(preferredAreaVal);
        if (geo) {
          resolvedPrefLat = geo.lat;
          resolvedPrefLng = geo.lng;
        }
      } catch {}
    }

    const updatedCustFields = {
      ...er,
      // Step 1
      lead_source: er.lead_source,
      source: er.lead_source,
      campaign_id: er.campaign_id,
      project_posting_id: er.campaign_id,
      searched_property_code: er.searched_property_code,
      utm_source: er.searched_property_code,
      referrer: er.referrer,
      referral_name: er.referrer,
      referral_source: er.referrer,
      // Step 2
      call_disposition: er.call_disposition,
      name: er.name,
      full_name: er.name,
      customer_name: er.name,
      mobile: er.mobile,
      phone: er.mobile,
      secondary_phone: er.secondary_phone,
      alternate_mobile: er.secondary_phone,
      whatsapp: er.whatsapp,
      email: er.email,
      language: er.language,
      city: er.city,
      locality: er.locality || preferredAreaVal,
      address: er.locality || preferredAreaVal,
      pincode: er.pincode,
      pin_code: er.pincode,
      followup_date: er.followup_date,
      followup_time: er.followup_time,
      followup_remarks: er.followup_remarks,
      // Step 3
      investment_purpose: er.investment_purpose,
      selected_property_types: selectedPropTypes,
      property_type: propertyTypeStr,
      // Step 4
      configuration: er.configuration,
      bhk: er.configuration,
      possession_status: er.possession_status,
      property_condition: er.possession_status,
      preferred_floors: preferredFloorsArr,
      floor_pref: preferredFloorsArr.join(', '),
      avoided_floors: avoidedFloorsArr,
      non_preferred_floor: avoidedFloorsArr.join(', '),
      // Step 5
      preferredArea: preferredAreaVal,
      preferred_location: preferredAreaVal,
      preferredLat: resolvedPrefLat,
      preferredLng: resolvedPrefLng,
      secondary_areas: er.secondary_areas,
      secondaryAreas: er.secondary_areas,
      radius_km: Number(er.radius_km) || 2,
      facing: er.facing,
      // Step 6
      budget: computedBudget,
      budget_min: Number(er.budget_min) || 0,
      budget_max: Number(er.budget_max) || 0,
      budget_unit: 'Lakhs (L)',
      budget_flexibility: er.budget_flexibility,
      carpet_area_min: er.carpet_area_min,
      carpet_area_max: er.carpet_area_max,
      super_builtup_area_min: er.carpet_area_min,
      super_builtup_area_max: er.carpet_area_max,
      area_unit: er.area_unit,
      // Step 7
      parking: er.parking,
      parking_type: er.parking,
      amenities: selectedAmenitiesArr,
      amenities_summary: er.amenities_summary || selectedAmenitiesArr.join(', '),
      // Step 8
      loan_required: er.loan_required === 'No' ? false : true,
      loan_status: er.loan_status,
      decision_timeline: er.decision_timeline,
      purchase_timeline: er.decision_timeline,
      brokerage_rate: er.brokerage_rate,
      billing_channel: er.billing_channel,
      brokerage_payer: er.billing_channel,
      // Step 9
      assigned_employee_id: er.assigned_employee_name,
      assigned_employee_name: er.assigned_employee_name,
      assigned_salesperson: er.assigned_employee_name,
      priority: er.priority,
      score: Number(er.score) || 88,
      quality_score: Number(er.score) || 88,
      status: er.status,
      customer_status: er.status,
      notes: er.notes,
      updated_at: new Date().toISOString()
    };

    const cleanCustCode = String(updatedCustFields.customer_number || updatedCustFields.id || '').toLowerCase().trim();
    const cleanMob = String(updatedCustFields.mobile || '').replace(/\D/g, '');
    const cleanName = String(updatedCustFields.name || '').toLowerCase().trim();

    const matchesTarget = (rec: any, extraFields?: { code?: any; mob?: any; name?: any }) => {
      const cCode = String(extraFields?.code || rec.customer_number || rec.customerNumber || rec.customerId || rec.customer_id || rec.id || '').toLowerCase().trim();
      const cMob = String(extraFields?.mob || rec.mobile || rec.phone || rec.custMobile || '').replace(/\D/g, '');
      const cName = String(extraFields?.name || rec.name || rec.full_name || rec.customer_name || rec.customerName || '').toLowerCase().trim();
      if (cleanCustCode && cCode && cCode === cleanCustCode) return true;
      if (cleanMob && cleanMob.length >= 7 && cMob && cMob === cleanMob) return true;
      if (cleanName && cName && cName === cleanName) return true;
      return false;
    };

    // 1. Update customers
    const existingMatchedCust = (customers || []).some(c => matchesTarget(c));
    const nextCustomers = existingMatchedCust
      ? (customers || []).map(c => (matchesTarget(c) ? { ...c, ...updatedCustFields } : c))
      : [{ ...updatedCustFields, id: updatedCustFields.id || `CUS-${Date.now()}`, created_at: new Date().toISOString() }, ...(customers || [])];
    setCustomers(nextCustomers);

    // 2. Update leadsList
    const nextLeads = (leadsList || []).map(l => {
      if (matchesTarget(l)) {
        return {
          ...l,
          ...updatedCustFields,
          customer_name: updatedCustFields.name,
          name: updatedCustFields.name,
          preferred_location: updatedCustFields.preferredArea,
          updated_at: new Date().toISOString()
        };
      }
      return l;
    });
    setLeadsList(nextLeads);

    // 3. Update matchingRequestsQueue
    const info = customerInfo || {};
    const visitId = String(info.visitId || '');
    const costSheetId = String(info.costSheetId || '');
    const targetMatchId = String(er.matchingId || info.matchId || '');

    let selectedMatchCode = targetMatchId;
    const matchedReqExists = (matchingRequestsQueue || []).some(r =>
      (targetMatchId && (r.requestId === targetMatchId || r.matchingId === targetMatchId)) || matchesTarget(r)
    );

    const matchingUpdateFields = {
      customerName: updatedCustFields.name,
      customerNumber: updatedCustFields.customer_number,
      mobile: updatedCustFields.mobile,
      secondary_phone: updatedCustFields.secondary_phone,
      alternate_mobile: updatedCustFields.secondary_phone,
      email: updatedCustFields.email,
      source: updatedCustFields.lead_source,
      investment_purpose: updatedCustFields.investment_purpose,
      configuration: updatedCustFields.configuration,
      bhk: updatedCustFields.configuration,
      property_type: updatedCustFields.property_type,
      propertyType: updatedCustFields.property_type,
      propertyCategory: updatedCustFields.property_type,
      possessionStatus: updatedCustFields.possession_status,
      possession_status: updatedCustFields.possession_status,
      preferred_floors: updatedCustFields.preferred_floors,
      avoided_floors: updatedCustFields.avoided_floors,
      preferredArea: updatedCustFields.preferredArea,
      secondary_areas: updatedCustFields.secondary_areas,
      secondaryAreas: updatedCustFields.secondary_areas,
      radius_km: updatedCustFields.radius_km,
      facing: updatedCustFields.facing,
      budget: updatedCustFields.budget,
      budget_min: updatedCustFields.budget_min,
      budget_max: updatedCustFields.budget_max,
      budget_flexibility: updatedCustFields.budget_flexibility,
      carpet_area_min: updatedCustFields.carpet_area_min,
      carpet_area_max: updatedCustFields.carpet_area_max,
      area_unit: updatedCustFields.area_unit,
      parking: updatedCustFields.parking,
      amenities: updatedCustFields.amenities,
      amenities_summary: updatedCustFields.amenities_summary,
      loan_required: updatedCustFields.loan_required,
      loan_status: updatedCustFields.loan_status,
      decision_timeline: updatedCustFields.decision_timeline,
      brokerage_rate: updatedCustFields.brokerage_rate,
      billing_channel: updatedCustFields.billing_channel,
      brokerage_payer: updatedCustFields.billing_channel,
      assignedExecutive: updatedCustFields.assigned_employee_name,
      assigned_employee_name: updatedCustFields.assigned_employee_name,
      priority: updatedCustFields.priority,
      score: updatedCustFields.score,
      notes: updatedCustFields.notes
    };

    let nextMatching: any[];
    if (visitId) {
      const rerankCode = visitId.includes('SRM-VS-') ? visitId.replace('SRM-VS-', 'SRM-RRK-') : `SRM-RRK-2026-000${(matchingRequestsQueue?.length || 0) + 88}`;
      selectedMatchCode = rerankCode;
      const newMatchingReq = {
        requestId: rerankCode,
        matchingId: rerankCode,
        requirementId: `SRM-REQ-2026-000${(matchingRequestsQueue?.length || 0) + 95}`,
        requestDate: new Date().toISOString().split('T')[0],
        customerType: 'RE-RANKED FROM SITE VISIT',
        propertyCode: '',
        propCode: '',
        status: 'RE_RANKED_FROM_VISIT',
        matchScore: Number(updatedCustFields.score) || 92,
        sourceVisitId: visitId,
        sourceCostSheetId: costSheetId,
        ...matchingUpdateFields
      };
      nextMatching = [
        newMatchingReq,
        ...(matchingRequestsQueue || []).filter(r => r.requestId !== rerankCode && r.customerNumber !== updatedCustFields.customer_number)
      ];
      setScheduledVisits(prev => (prev || []).filter(v => v.visitId !== visitId && v.costSheetId !== costSheetId));
      setVisitPlans(prev => (prev || []).filter(v => v.visitId !== visitId && v.costSheetId !== costSheetId));
    } else if (matchedReqExists) {
      nextMatching = (matchingRequestsQueue || []).map(r => {
        if ((targetMatchId && (r.requestId === targetMatchId || r.matchingId === targetMatchId)) || matchesTarget(r)) {
          selectedMatchCode = selectedMatchCode || r.requestId || r.matchingId;
          return {
            ...r,
            ...matchingUpdateFields,
            status: reRankMatches ? 'REQUIREMENT_UPDATED' : (r.status || 'COST_SHEET_CREATED')
          };
        }
        return r;
      });
    } else {
      const newReqCode = selectedMatchCode || `SRM-MAT-2026-000${(matchingRequestsQueue?.length || 0) + 1}`;
      selectedMatchCode = newReqCode;
      nextMatching = [
        {
          requestId: newReqCode,
          matchingId: newReqCode,
          requestDate: new Date().toISOString().split('T')[0],
          status: 'REQUIREMENT_UPDATED',
          matchScore: Number(updatedCustFields.score) || 88,
          ...matchingUpdateFields
        },
        ...(matchingRequestsQueue || [])
      ];
    }
    setMatchingRequestsQueue(nextMatching);

    // 4. Cascade customer identity updates to individualCostSheets & scheduledVisits
    const nextCostSheets = (individualCostSheets || []).map(cs => {
      if (matchesTarget(cs, {
        code: cs.customerId || cs.customerSnapshot?.customerNumber,
        mob: cs.customerSnapshot?.mobile || cs.mobile,
        name: cs.customerSnapshot?.customerName || cs.customerName
      })) {
        return {
          ...cs,
          customerName: updatedCustFields.name,
          mobile: updatedCustFields.mobile,
          secondary_phone: updatedCustFields.secondary_phone,
          alternate_mobile: updatedCustFields.secondary_phone,
          customerSnapshot: {
            ...cs.customerSnapshot,
            customerName: updatedCustFields.name,
            mobile: updatedCustFields.mobile,
            secondary_phone: updatedCustFields.secondary_phone,
            alternate_mobile: updatedCustFields.secondary_phone,
            email: updatedCustFields.email,
            address: updatedCustFields.locality,
            budget: updatedCustFields.budget,
            assignedSalesperson: updatedCustFields.assigned_employee_name
          }
        };
      }
      return cs;
    });
    setIndividualCostSheets(nextCostSheets);

    const nextVisits = (visitId ? (scheduledVisits || []).filter(v => v.visitId !== visitId && v.costSheetId !== costSheetId) : (scheduledVisits || []))
      .map(v => {
        if (matchesTarget(v, { code: v.customerNumber || v.customerId, mob: v.mobile || v.custMobile, name: v.customerName })) {
          return {
            ...v,
            customerName: updatedCustFields.name,
            mobile: updatedCustFields.mobile,
            custMobile: updatedCustFields.mobile,
            secondary_phone: updatedCustFields.secondary_phone,
            alternate_mobile: updatedCustFields.secondary_phone,
            assignedExecutive: updatedCustFields.assigned_employee_name
          };
        }
        return v;
      });
    setScheduledVisits(nextVisits);

    const updatedCustObj = nextCustomers.find(c => matchesTarget(c)) || updatedCustFields;
    setSelectedCust(updatedCustObj);
    if (selectedMatchCode) setSelectedMatchingId(selectedMatchCode);

    // 5. Persist all updated collections to MongoDB
    if (typeof syncAllToMongoDB === 'function') {
      syncAllToMongoDB({
        customers: nextCustomers,
        leads: nextLeads,
        matching_requests: nextMatching,
        cost_sheets: nextCostSheets,
        site_visits: nextVisits
      });
    }

    onClose();

    if (reRankMatches) {
      setActiveTab('matching_management');
      setActiveMatchingSubTab('ai_matching_engine');
      alert(`✅ 1–9 STEP REQUIREMENT UPDATED & RE-RANKED FOR ${updatedCustFields.name.toUpperCase()}!\n\nNew Budget: ${computedBudget}\nPreferred Area: ${preferredAreaVal || 'Any'}\nBHK: ${updatedCustFields.configuration}\n\nSwitched to Matching Management -> AI Matching Engine to show updated matched properties.`);
    } else {
      alert(`✅ Complete 1–9 Step Customer Requirement updated for ${updatedCustFields.name} (${updatedCustFields.customer_number || 'Customer'}) and saved to MongoDB!`);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100000, padding: windowWidth <= 640 ? '10px' : '20px' }}>
      <div style={{ background: inputBg, color: valColor, border: '2px solid #f59e0b', width: '96vw', maxWidth: '980px', maxHeight: '92vh', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 60px rgba(0,0,0,0.75)' }}>

        {/* MODAL HEADER */}
        <div style={{ background: cardBg, borderBottom: cardBorder, padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', width: '42px', height: '42px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', flexShrink: 0, boxShadow: '0 4px 12px rgba(245, 158, 11, 0.35)' }}>
              <Edit size={22} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: windowWidth <= 640 ? '1rem' : '1.15rem', fontWeight: '900', color: valColor }}>
                  UPDATE REQUIREMENT — COMPLETE 1–9 STEP PROFILE ({er.name})
                </h3>
                {er.customer_number && (
                  <span style={{ background: '#0284c7', color: '#ffffff', padding: '2px 10px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: '900', fontFamily: 'monospace' }}>
                    {er.customer_number}
                  </span>
                )}
                {er.matchingId && (
                  <span style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc', border: '1px solid #a855f7', padding: '2px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: '800', fontFamily: 'monospace' }}>
                    {er.matchingId}
                  </span>
                )}
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                All 9 Lead Intake &amp; Customer Master steps • Active Budget: {formatRupeeShort(er.budget_min)} – {formatRupeeShort(er.budget_max)} • Real-time cross-module sync
              </p>
            </div>
          </div>
          <X size={24} color={isLight ? '#64748b' : '#94a3b8'} style={{ cursor: 'pointer', flexShrink: 0 }} onClick={onClose} />
        </div>

        {/* BODY: STEPS 1 TO 9 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(true);
          }}
          style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}
        >
          <div style={{ overflowY: 'auto', padding: windowWidth <= 640 ? '14px' : '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* OPTIONAL VISIT OBJECTION BANNER IF OPENED FROM VISIT FEEDBACK */}
            {customerInfo?.reason && (
              <div style={{ background: cardBg, border: '1px solid #ef4444', borderRadius: '10px', padding: '12px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ color: '#ef4444', fontWeight: '900', fontSize: '0.75rem' }}>📌 REASON FOR DISLIKE / OBJECTION FROM VISIT:</span>
                <p style={{ color: valColor, fontWeight: '800', margin: 0 }}>"{customerInfo.reason}"</p>
                {customerInfo.propTitle && (
                  <span style={{ fontSize: '0.72rem', color: labelColor }}>Visited Property: {customerInfo.propTitle} ({customerInfo.locality || 'N/A'})</span>
                )}
              </div>
            )}

            {/* STEP 1: LEAD SOURCE ATTRIBUTION & MARKETING DETAILS */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(1, 'Lead Source Attribution & Marketing Details', '#0284c7')}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Lead Source *</label>
                  <select
                    value={er.lead_source || 'Meta / Facebook / Instagram'}
                    onChange={e => setEr({ ...er, lead_source: e.target.value })}
                    style={inputStyle}
                  >
                    {![
                      'Meta / Facebook / Instagram',
                      'Google Search Ads',
                      'Direct Intake / Inbound Call',
                      '99acres',
                      'MagicBricks',
                      'Housing.com',
                      'Customer / Partner Referral',
                      'Walk-in Visitor',
                      'Cost Sheet Generation'
                    ].includes(er.lead_source) && er.lead_source && (
                      <option value={er.lead_source}>{er.lead_source}</option>
                    )}
                    <option value="Meta / Facebook / Instagram">Meta / Facebook / Instagram</option>
                    <option value="Google Search Ads">Google Search Ads</option>
                    <option value="Direct Intake / Inbound Call">Direct Intake / Inbound Call</option>
                    <option value="99acres">99acres</option>
                    <option value="MagicBricks">MagicBricks</option>
                    <option value="Housing.com">Housing.com</option>
                    <option value="Customer / Partner Referral">Customer / Partner Referral</option>
                    <option value="Walk-in Visitor">Walk-in Visitor</option>
                    <option value="Cost Sheet Generation">Cost Sheet Generation</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Project Posting / Campaign ID</label>
                  <input
                    type="text"
                    value={er.campaign_id || ''}
                    onChange={e => setEr({ ...er, campaign_id: e.target.value })}
                    placeholder="e.g. PRJ-POST-1001"
                    style={{ ...inputStyle, fontFamily: 'monospace' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Searched Property Code</label>
                  <input
                    type="text"
                    value={er.searched_property_code || ''}
                    onChange={e => setEr({ ...er, searched_property_code: e.target.value })}
                    placeholder="e.g. SRM-PROP-..."
                    style={{ ...inputStyle, color: '#38bdf8', fontFamily: 'monospace' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Referrer Name &amp; Contact</label>
                  <input
                    type="text"
                    value={er.referrer || ''}
                    onChange={e => setEr({ ...er, referrer: e.target.value })}
                    placeholder="e.g. Dr. Rajesh Sharma (+91 98480 12345)"
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>

            {/* STEP 2: CUSTOMER IDENTITY, CONTACT & ENGAGEMENT STATUS */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(2, 'Customer Identity, Contact & Engagement Status', '#10b981')}
              <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Call Disposition / Engagement Status</label>
                  <select
                    value={er.call_disposition || 'CONNECTED_INTERESTED'}
                    onChange={e => setEr({ ...er, call_disposition: e.target.value })}
                    style={inputStyle}
                  >
                    {!['CONNECTED_INTERESTED', 'NOT_INTERESTED', 'NO_RESPONSE', 'CALL_BACK_LATER', 'PENDING_CALL'].includes(er.call_disposition) && er.call_disposition && (
                      <option value={er.call_disposition}>{er.call_disposition}</option>
                    )}
                    <option value="CONNECTED_INTERESTED">📞 Connected &amp; Interested</option>
                    <option value="NOT_INTERESTED">❌ Not Interested</option>
                    <option value="NO_RESPONSE">📵 No Response / Unanswered</option>
                    <option value="CALL_BACK_LATER">⏳ Call Back Later / Busy</option>
                    <option value="PENDING_CALL">📞 Pending Call</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>System Customer Code (Locked)</label>
                  <input
                    type="text"
                    readOnly
                    value={er.customer_number || er.id || ''}
                    style={{ ...inputStyle, color: '#38bdf8', fontFamily: 'monospace', opacity: 0.85, cursor: 'not-allowed' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Customer Full Name *</label>
                  <input
                    type="text"
                    required
                    value={er.name || ''}
                    onChange={e => setEr({ ...er, name: e.target.value })}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Primary Mobile Phone *</label>
                  <input
                    type="tel"
                    required
                    value={er.mobile || ''}
                    onChange={e => setEr({ ...er, mobile: e.target.value })}
                    style={{ ...inputStyle, color: '#4ade80', fontFamily: 'monospace' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Alternative Phone Number</label>
                  <input
                    type="tel"
                    value={er.secondary_phone || ''}
                    onChange={e => setEr({ ...er, secondary_phone: e.target.value })}
                    placeholder="+91 00000 00000"
                    style={{ ...inputStyle, fontFamily: 'monospace' }}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>WhatsApp Number</label>
                    <button
                      type="button"
                      onClick={() => setEr({ ...er, whatsapp: er.mobile || '' })}
                      style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.68rem', fontWeight: '800', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                    >
                      Same as Mobile
                    </button>
                  </div>
                  <input
                    type="tel"
                    value={er.whatsapp || ''}
                    onChange={e => setEr({ ...er, whatsapp: e.target.value })}
                    placeholder="+91 00000 00000"
                    style={{ ...inputStyle, color: '#22c55e', fontFamily: 'monospace' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Email Address</label>
                  <input
                    type="email"
                    value={er.email || ''}
                    onChange={e => setEr({ ...er, email: e.target.value })}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Preferred Language</label>
                  <select
                    value={er.language || 'Bengali'}
                    onChange={e => setEr({ ...er, language: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="Bengali">Bengali</option>
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>City</label>
                  <input
                    type="text"
                    value={er.city || 'Kolkata'}
                    onChange={e => setEr({ ...er, city: e.target.value })}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Current Residential Locality / Address</label>
                  <input
                    type="text"
                    value={er.locality || ''}
                    onChange={e => setEr({ ...er, locality: e.target.value })}
                    placeholder="e.g. Madhyamgram, Kolkata"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>PIN Code</label>
                  <input
                    type="text"
                    value={er.pincode || ''}
                    onChange={e => setEr({ ...er, pincode: e.target.value })}
                    placeholder="e.g. 700129"
                    style={{ ...inputStyle, fontFamily: 'monospace' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Next Follow-Up Date</label>
                  <DateInputDDMMYYYY
                    value={er.followup_date || ''}
                    onChange={val => setEr({ ...er, followup_date: val })}
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>

            {/* STEP 3: PROPERTY PURCHASE PURPOSE & CATEGORY TYPE */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(3, 'Property Purchase Purpose & Category Type', '#8b5cf6')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Property Transaction Purpose *</label>
                  <select
                    value={er.investment_purpose || 'BUY / OUTRIGHT PURCHASE'}
                    onChange={e => setEr({ ...er, investment_purpose: e.target.value })}
                    style={{ ...inputStyle, color: '#22c55e', fontWeight: '900' }}
                  >
                    {![
                      'BUY / OUTRIGHT PURCHASE',
                      'RESIDENTIAL RENT / LEASE',
                      'COMMERCIAL LEASE / RENT',
                      'INVESTMENT (Capital Appreciation)',
                      'RENTAL YIELD INVESTOR'
                    ].includes(er.investment_purpose) && er.investment_purpose && (
                      <option value={er.investment_purpose}>{er.investment_purpose}</option>
                    )}
                    <option value="BUY / OUTRIGHT PURCHASE">🏠 BUY / OUTRIGHT PURCHASE</option>
                    <option value="RESIDENTIAL RENT / LEASE">🔑 RESIDENTIAL RENT / LEASE</option>
                    <option value="COMMERCIAL LEASE / RENT">🏢 COMMERCIAL LEASE / RENT</option>
                    <option value="INVESTMENT (Capital Appreciation)">📈 INVESTMENT (Capital Appreciation)</option>
                    <option value="RENTAL YIELD INVESTOR">💰 RENTAL YIELD INVESTOR</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Property Category Type (Multi-Select Allowed — {selectedPropTypes.length} Selected)</label>
                  <div style={{
                    background: inputBg,
                    border: cardBorder,
                    borderRadius: '10px',
                    maxHeight: '190px',
                    overflowY: 'auto',
                    display: 'grid',
                    gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                    gap: '4px',
                    padding: '8px'
                  }}>
                    {allPropOptions.map(pt => {
                      const isChecked = selectedPropTypes.includes(pt);
                      return (
                        <label
                          key={pt}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            background: isChecked ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.2)') : 'transparent',
                            border: isChecked ? '1px solid #0284c7' : '1px solid transparent',
                            fontSize: '0.78rem',
                            fontWeight: isChecked ? '800' : '600',
                            color: isChecked ? (isLight ? '#0369a1' : '#38bdf8') : valColor
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              const updated = isChecked
                                ? selectedPropTypes.filter(x => x !== pt)
                                : [...selectedPropTypes, pt];
                              setEr({
                                ...er,
                                selected_property_types: updated,
                                property_type: updated.join(', ')
                              });
                            }}
                            style={{ accentColor: '#0284c7', width: '15px', height: '15px', cursor: 'pointer' }}
                          />
                          <span>{pt}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 4: REQUIRED BHK CONFIGURATION, POSSESSION STATUS & FLOOR PREFERENCE */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(4, 'Required BHK Configuration, Possession Status & Floor Preference', '#f59e0b')}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>BHK Configuration *</label>
                  <select
                    value={er.configuration || '2 BHK'}
                    onChange={e => setEr({ ...er, configuration: e.target.value })}
                    style={inputStyle}
                  >
                    {![
                      '1 BHK', '2 BHK', '2.5 BHK', '3 BHK', '3.5 BHK', '4 BHK',
                      '4+ BHK / Duplex', '5+ BHK / Villa', 'Studio Apartment',
                      'Commercial', 'Commercial Space', 'Residential Plot'
                    ].includes(er.configuration) && er.configuration && (
                      <option value={er.configuration}>{er.configuration}</option>
                    )}
                    <option value="1 BHK">1 BHK (Studio / Compact)</option>
                    <option value="2 BHK">2 BHK (Standard Apartment)</option>
                    <option value="2.5 BHK">2.5 BHK (Family with Study)</option>
                    <option value="3 BHK">3 BHK (Premium Family Flat)</option>
                    <option value="3.5 BHK">3.5 BHK (Luxury 3 Bed + Study)</option>
                    <option value="4 BHK">4 BHK (Executive Residence)</option>
                    <option value="4+ BHK / Duplex">4+ BHK / Duplex</option>
                    <option value="5+ BHK / Villa">5+ BHK / Penthouse / Villa</option>
                    <option value="Studio Apartment">Studio Apartment</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Commercial Space">Commercial Space / Office</option>
                    <option value="Residential Plot">Residential Plot / Land</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Possession Status / Condition *</label>
                  <select
                    value={er.possession_status || 'Ready to Move'}
                    onChange={e => setEr({ ...er, possession_status: e.target.value })}
                    style={{ ...inputStyle, color: '#22c55e', fontWeight: '900' }}
                  >
                    {!['Ready to Move', 'Under Construction', 'New Launch / Soft Launch', 'Resale Property', 'Any Condition'].includes(er.possession_status) && er.possession_status && (
                      <option value={er.possession_status}>{er.possession_status}</option>
                    )}
                    <option value="Ready to Move">Ready to Move</option>
                    <option value="Under Construction">Under Construction</option>
                    <option value="New Launch / Soft Launch">New Launch / Soft Launch</option>
                    <option value="Resale Property">Resale Property</option>
                    <option value="Any Condition">Any Condition</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Preferred Floor Numbers</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '6px' }}>
                    {FLOOR_PREFERENCE_CHIPS.map(chip => {
                      const active = preferredFloorsArr.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            const next = active ? preferredFloorsArr.filter(x => x !== chip) : [...preferredFloorsArr, chip];
                            setEr({ ...er, preferred_floors: next });
                          }}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.7rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            background: active ? '#0284c7' : inputBg,
                            color: active ? '#ffffff' : labelColor,
                            border: active ? '1px solid #0284c7' : cardBorder
                          }}
                        >
                          {active ? '✓ ' : ''}{chip}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={preferredFloorsArr.join(', ')}
                    onChange={e => setEr({ ...er, preferred_floors: e.target.value })}
                    placeholder="e.g. 4th–7th Floor, 8th–12th Floor"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Non-Preferred / Avoided Floors</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '6px' }}>
                    {AVOIDED_FLOOR_CHIPS.map(chip => {
                      const active = avoidedFloorsArr.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            const next = active ? avoidedFloorsArr.filter(x => x !== chip) : [...avoidedFloorsArr, chip];
                            setEr({ ...er, avoided_floors: next });
                          }}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.7rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            background: active ? '#ef4444' : inputBg,
                            color: active ? '#ffffff' : labelColor,
                            border: active ? '1px solid #ef4444' : cardBorder
                          }}
                        >
                          {active ? '✕ ' : ''}{chip}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={avoidedFloorsArr.join(', ')}
                    onChange={e => setEr({ ...er, avoided_floors: e.target.value })}
                    placeholder="e.g. Ground Floor, Top Floor"
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>

            {/* STEP 5: LOCATION REQUIREMENTS, SECONDARY LOCALITIES & MAP RADIUS */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(5, 'Location Requirements, Secondary Localities & Map Radius', '#ec4899')}
              <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Primary Preferred Locality *</label>
                  <LocationAutocompleteInput
                    isLight={isLight}
                    value={er.preferredArea || ''}
                    onChange={(val: string) => setEr({ ...er, preferredArea: val, preferredLat: undefined, preferredLng: undefined })}
                    onSelectLocation={(loc) => setEr((prev: any) => ({ ...prev, preferredArea: loc.fullText, preferredLat: loc.lat, preferredLng: loc.lng }))}
                    placeholder="e.g. Madhyamgram, Kolkata"
                    required={true}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Secondary Preferred Localities</label>
                  <LocationAutocompleteInput
                    isLight={isLight}
                    isMulti={true}
                    value={er.secondary_areas || ''}
                    onChange={(val: string) => setEr({ ...er, secondary_areas: val })}
                    placeholder="e.g. Barasat, Sodepur"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Maximum Map Radius Distance (KM)</label>
                  <select
                    value={Number(er.radius_km) || 2}
                    onChange={e => setEr({ ...er, radius_km: Number(e.target.value) })}
                    style={inputStyle}
                  >
                    <option value={1}>Within 1 KM Radius</option>
                    <option value={2}>Within 2 KM Radius</option>
                    <option value={5}>Within 5 KM Radius</option>
                    <option value={10}>Within 10 KM Radius</option>
                    <option value={15}>Within 15+ KM Radius</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Vastu Facing Preference</label>
                  <select
                    value={er.facing || 'East Facing (Poorva)'}
                    onChange={e => setEr({ ...er, facing: e.target.value })}
                    style={inputStyle}
                  >
                    {[
                      'East Facing (Poorva)',
                      'North-East Facing (Ishan)',
                      'North Facing (Uttara)',
                      'South-East Facing (Agneya)',
                      'West Facing (Pashchima)',
                      'South Facing (Dakshina)',
                      'Open / Any Facing'
                    ].includes(er.facing) ? null : (er.facing ? <option value={er.facing}>{er.facing}</option> : null)}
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

            {/* STEP 6: FINANCIAL BUDGET & AREA DIMENSIONS PROFILING */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(6, 'Financial Budget & Area Dimensions Profiling', '#22c55e')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: '800', color: '#4ade80' }}>
                    Active Range: {formatRupeeShort(er.budget_min)} – {formatRupeeShort(er.budget_max)} ({er.budget_flexibility || 'Strict Fixed'})
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {[
                      { label: '₹15L–₹20L', min: 1500000, max: 2000000 },
                      { label: '₹25L–₹35L', min: 2500000, max: 3500000 },
                      { label: '₹35L–₹50L', min: 3500000, max: 5000000 },
                      { label: '₹50L–₹75L', min: 5000000, max: 7500000 },
                      { label: '₹75L–₹1Cr', min: 7500000, max: 10000000 },
                      { label: '₹1.2Cr–₹1.8Cr', min: 12000000, max: 18000000 }
                    ].map(p => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setEr({ ...er, budget_min: p.min, budget_max: p.max })}
                        style={{
                          background: Number(er.budget_min) === p.min && Number(er.budget_max) === p.max ? 'rgba(34, 197, 94, 0.2)' : inputBg,
                          color: Number(er.budget_min) === p.min && Number(er.budget_max) === p.max ? '#4ade80' : labelColor,
                          border: Number(er.budget_min) === p.min && Number(er.budget_max) === p.max ? '1px solid #22c55e' : cardBorder,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.7rem',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        ⚡ {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '12px' }}>
                  <div>
                    <label style={labelStyle}>Minimum Budget (₹)</label>
                    <input
                      type="number"
                      step="100000"
                      value={er.budget_min ?? ''}
                      onChange={e => setEr({ ...er, budget_min: e.target.value })}
                      style={{ ...inputStyle, color: '#22c55e', fontWeight: '900' }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Maximum Budget (₹)</label>
                    <input
                      type="number"
                      step="100000"
                      value={er.budget_max ?? ''}
                      onChange={e => setEr({ ...er, budget_max: e.target.value })}
                      style={{ ...inputStyle, color: '#22c55e', fontWeight: '900' }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Budget Flexibility Stretch</label>
                    <select
                      value={er.budget_flexibility || '🔒 Strict Fixed (0% Stretch)'}
                      onChange={e => setEr({ ...er, budget_flexibility: e.target.value })}
                      style={{ ...inputStyle, color: '#fbbf24' }}
                    >
                      {[
                        '🔒 Strict Fixed (0% Stretch)',
                        '⚡ Flexible (± 5% Stretch)',
                        '📈 Stretchable (± 10% Stretch)',
                        '🚀 Highly Flexible (± 15%+ Stretch)'
                      ].includes(er.budget_flexibility) ? null : (er.budget_flexibility ? <option value={er.budget_flexibility}>{er.budget_flexibility}</option> : null)}
                      <option value="🔒 Strict Fixed (0% Stretch)">🔒 Strict Fixed (0% Stretch)</option>
                      <option value="⚡ Flexible (± 5% Stretch)">⚡ Flexible (± 5% Stretch)</option>
                      <option value="📈 Stretchable (± 10% Stretch)">📈 Stretchable (± 10% Stretch)</option>
                      <option value="🚀 Highly Flexible (± 15%+ Stretch)">🚀 Highly Flexible (± 15%+ Stretch)</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Min Area Dimension</label>
                    <input
                      type="text"
                      value={er.carpet_area_min || ''}
                      onChange={e => setEr({ ...er, carpet_area_min: e.target.value })}
                      placeholder="e.g. 1000"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Max Area Dimension</label>
                    <input
                      type="text"
                      value={er.carpet_area_max || ''}
                      onChange={e => setEr({ ...er, carpet_area_max: e.target.value })}
                      placeholder="e.g. 1600"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Area Measurement Unit</label>
                    <select
                      value={er.area_unit || 'Sq.Ft. (Square Feet)'}
                      onChange={e => setEr({ ...er, area_unit: e.target.value })}
                      style={{ ...inputStyle, color: '#38bdf8' }}
                    >
                      {[
                        'Sq.Ft. (Square Feet)',
                        'Sq.M. (Square Meters)',
                        'Katha (West Bengal)',
                        'Bigha',
                        'Acre'
                      ].includes(er.area_unit) ? null : (er.area_unit ? <option value={er.area_unit}>{er.area_unit}</option> : null)}
                      <option value="Sq.Ft. (Square Feet)">Sq.Ft. (Square Feet)</option>
                      <option value="Sq.M. (Square Meters)">Sq.M. (Square Meters)</option>
                      <option value="Katha (West Bengal)">Katha (West Bengal)</option>
                      <option value="Bigha">Bigha</option>
                      <option value="Acre">Acre</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 7: PARKING REQUIREMENTS & GATED AMENITIES */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(7, 'Parking Requirements & Gated Amenities', '#06b6d4')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Parking Type Required *</label>
                  <select
                    value={er.parking || 'Required'}
                    onChange={e => setEr({ ...er, parking: e.target.value })}
                    style={inputStyle}
                  >
                    {!['Required', 'Not Required'].includes(er.parking) && er.parking && (
                      <option value={er.parking}>{er.parking}</option>
                    )}
                    <option value="Required">Required</option>
                    <option value="Not Required">Not Required</option>
                  </select>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                    <label style={{ ...labelStyle, marginBottom: 0, color: '#38bdf8' }}>
                      Required Gated Amenities ({selectedAmenitiesArr.length} Selected)
                    </label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const all = GATED_AMENITY_OPTIONS.map(a => a.label);
                          setEr({ ...er, amenities: all, amenities_summary: all.join(', ') });
                        }}
                        style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '3px 9px', borderRadius: '5px', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        Select All (16)
                      </button>
                      <button
                        type="button"
                        onClick={() => setEr({ ...er, amenities: [], amenities_summary: '' })}
                        style={{ background: isLight ? '#cbd5e1' : '#334155', color: valColor, border: 'none', padding: '3px 9px', borderRadius: '5px', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr 1fr' : 'repeat(4, minmax(0, 1fr))', gap: '6px' }}>
                    {GATED_AMENITY_OPTIONS.map(item => {
                      const isChecked = selectedAmenitiesArr.includes(item.label);
                      return (
                        <label
                          key={item.label}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            background: isChecked ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.2)') : inputBg,
                            border: isChecked ? '1px solid #0284c7' : cardBorder,
                            fontSize: '0.72rem',
                            fontWeight: isChecked ? '800' : '600',
                            color: isChecked ? (isLight ? '#0369a1' : '#38bdf8') : labelColor
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              const updated = isChecked
                                ? selectedAmenitiesArr.filter(a => a !== item.label)
                                : [...selectedAmenitiesArr, item.label];
                              setEr({
                                ...er,
                                amenities: updated,
                                amenities_summary: updated.join(', ')
                              });
                            }}
                            style={{ accentColor: '#0284c7', width: '14px', height: '14px', cursor: 'pointer' }}
                          />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.icon} {item.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Selected Amenities Summary / Custom Requirements</label>
                  <input
                    type="text"
                    value={er.amenities_summary || ''}
                    onChange={e => setEr({ ...er, amenities_summary: e.target.value })}
                    placeholder="e.g. Swimming Pool, Clubhouse, EV Charging Stations..."
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>

            {/* STEP 8: HOME LOAN READINESS, POSSESSION TIMELINE & BROKERAGE TERMS */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(8, 'Home Loan Readiness, Possession Timeline & Brokerage Terms', '#16a34a')}
              <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Bank Loan Required *</label>
                  <select
                    value={er.loan_required || 'Yes'}
                    onChange={e => setEr({ ...er, loan_required: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No (Self Funded Outright)</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Loan Pre-Approval Status</label>
                  <select
                    value={er.loan_status || '🟢 Pre-Approved'}
                    onChange={e => setEr({ ...er, loan_status: e.target.value })}
                    style={inputStyle}
                  >
                    {![
                      '🟢 Pre-Approved',
                      '🟡 In Process / Applied',
                      '⚪ Not Applied Yet',
                      '🔴 Loan Ineligible / Rejected'
                    ].includes(er.loan_status) && er.loan_status && (
                      <option value={er.loan_status}>{er.loan_status}</option>
                    )}
                    <option value="🟢 Pre-Approved">🟢 Pre-Approved</option>
                    <option value="🟡 In Process / Applied">🟡 In Process / Applied</option>
                    <option value="⚪ Not Applied Yet">⚪ Not Applied Yet</option>
                    <option value="🔴 Loan Ineligible / Rejected">🔴 Loan Ineligible / Rejected</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Expected Decision / Purchase Timeline</label>
                  <select
                    value={er.decision_timeline || '🔥 Immediate (< 30 Days)'}
                    onChange={e => setEr({ ...er, decision_timeline: e.target.value })}
                    style={{ ...inputStyle, color: '#fbbf24', fontWeight: '900' }}
                  >
                    {![
                      '🔥 Immediate (< 30 Days)',
                      '⚡ 1-3 Months',
                      '⏳ 3-6 Months',
                      '🗓️ 6+ Months / Long Term'
                    ].includes(er.decision_timeline) && er.decision_timeline && (
                      <option value={er.decision_timeline}>{er.decision_timeline}</option>
                    )}
                    <option value="🔥 Immediate (< 30 Days)">🔥 Immediate (&lt; 30 Days)</option>
                    <option value="⚡ 1-3 Months">⚡ 1-3 Months</option>
                    <option value="⏳ 3-6 Months">⏳ 3-6 Months</option>
                    <option value="🗓️ 6+ Months / Long Term">🗓️ 6+ Months / Long Term</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Agreed Brokerage Rate (%) *</label>
                  <select
                    value={er.brokerage_rate || '2.0% (Standard Channel Partner Brokerage)'}
                    onChange={e => setEr({ ...er, brokerage_rate: e.target.value })}
                    style={{ ...inputStyle, color: '#22c55e', fontWeight: '900' }}
                  >
                    {![
                      '0.0% (Zero Brokerage for Buyer)',
                      '1.0% (Discounted Brokerage)',
                      '2.0% (Standard Channel Partner Brokerage)',
                      '3.0% (Premium Service Brokerage)',
                      '4.0%+ (Commercial / Exclusive Mandate)'
                    ].includes(er.brokerage_rate) && er.brokerage_rate && (
                      <option value={er.brokerage_rate}>{er.brokerage_rate}</option>
                    )}
                    <option value="0.0% (Zero Brokerage for Buyer)">0.0% (Zero Brokerage for Buyer)</option>
                    <option value="1.0% (Discounted Brokerage)">1.0% (Discounted Brokerage)</option>
                    <option value="2.0% (Standard Channel Partner Brokerage)">2.0% (Standard Channel Partner Brokerage)</option>
                    <option value="3.0% (Premium Service Brokerage)">3.0% (Premium Service Brokerage)</option>
                    <option value="4.0%+ (Commercial / Exclusive Mandate)">4.0%+ (Commercial / Exclusive Mandate)</option>
                  </select>
                </div>
                <div style={{ gridColumn: windowWidth <= 640 ? undefined : 'span 2' }}>
                  <label style={labelStyle}>Payer &amp; Billing Channel *</label>
                  <select
                    value={er.billing_channel || '👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)'}
                    onChange={e => setEr({ ...er, billing_channel: e.target.value })}
                    style={inputStyle}
                  >
                    {![
                      '👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)',
                      '🏗️ Billed to Builder / Developer (B2B Commission)',
                      '🤝 Split Brokerage (50% Buyer / 50% Builder)',
                      '🚫 Zero Fee / Direct Transaction'
                    ].includes(er.billing_channel) && er.billing_channel && (
                      <option value={er.billing_channel}>{er.billing_channel}</option>
                    )}
                    <option value="👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)">👨‍💼 Billed to Customer Buyer (B2C Consultancy Fee)</option>
                    <option value="🏗️ Billed to Builder / Developer (B2B Commission)">🏗️ Billed to Builder / Developer (B2B Commission)</option>
                    <option value="🤝 Split Brokerage (50% Buyer / 50% Builder)">🤝 Split Brokerage (50% Buyer / 50% Builder)</option>
                    <option value="🚫 Zero Fee / Direct Transaction">🚫 Zero Fee / Direct Transaction</option>
                  </select>
                </div>
              </div>
            </div>

            {/* STEP 9: REQUIREMENT COMPLETENESS AUDIT, EXECUTIVE HANDOFF & NOTES */}
            <div style={{ background: cardBg, border: cardBorder, borderRadius: '12px', padding: '14px' }}>
              {renderStepHeader(9, 'Requirement Completeness Audit, Executive Handoff & Notes', '#0284c7')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{
                  background: editCompletenessPct >= 80 ? (isLight ? '#dcfce7' : 'rgba(34, 197, 94, 0.12)') : (isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.12)'),
                  border: `1px solid ${editCompletenessPct >= 80 ? '#22c55e' : '#f59e0b'}`,
                  borderRadius: '8px',
                  padding: '8px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: '900', color: editCompletenessPct >= 80 ? '#22c55e' : '#fbbf24' }}>
                    📊 Requirement Completeness Audit: {editCompletenessPct}% Complete ({editFilledCount}/{editAuditChecks.length} Core Fields Filled)
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: '800', color: labelColor }}>
                    {editCompletenessPct >= 80 ? 'HIGH ACCURACY PROFILE' : 'BASIC PROFILE'}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: windowWidth <= 640 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={labelStyle}>Assigned Sales Executive / CRM</label>
                    <select
                      value={er.assigned_employee_name || (salesExecOptions[0]?.value || '')}
                      onChange={e => setEr({ ...er, assigned_employee_name: e.target.value })}
                      style={inputStyle}
                    >
                      {er.assigned_employee_name && !salesExecOptions.some(opt => opt.value === er.assigned_employee_name) && (
                        <option value={er.assigned_employee_name}>👤 {er.assigned_employee_name}</option>
                      )}
                      {salesExecOptions.map(opt => (
                        <option key={opt.id || opt.value} value={opt.value}>👤 {opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Priority</label>
                    <select
                      value={er.priority || 'HOT'}
                      onChange={e => setEr({ ...er, priority: e.target.value })}
                      style={{ ...inputStyle, color: er.priority === 'HOT' ? '#ef4444' : er.priority === 'WARM' ? '#fbbf24' : '#38bdf8', fontWeight: '800' }}
                    >
                      <option value="HOT">🔥 HOT (High Intent / Ready)</option>
                      <option value="WARM">⚡ WARM (Evaluating)</option>
                      <option value="COLD">❄️ COLD (Passive)</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Quality Score (0 - 100)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={er.score ?? 88}
                      onChange={e => setEr({ ...er, score: Number(e.target.value) })}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Lifecycle Status</label>
                    <select
                      value={er.status || 'COST_SHEET_SHARED'}
                      onChange={e => setEr({ ...er, status: e.target.value })}
                      style={{ ...inputStyle, color: '#38bdf8' }}
                    >
                      <option value="LEADS_INTAKE_RECORDED">Leads Intake Recorded</option>
                      <option value="MATCHING_PROPERTIES_SHORTLISTED">Matching Properties Shortlisted</option>
                      <option value="COST_SHEET_SHARED">Cost Sheet Shared</option>
                      <option value="SITE_VISIT_SCHEDULED">Site Visit Scheduled</option>
                      <option value="VISIT_COMPLETED">Site Visit Completed</option>
                      <option value="BOOKING_CONFIRMED">Unit Booking Confirmed</option>
                      <option value="INVOICE_GENERATED">Tax Invoice Generated</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>📝 Customer Notes &amp; Special Instructions</label>
                  <textarea
                    rows={3}
                    value={er.notes || ''}
                    onChange={e => setEr({ ...er, notes: e.target.value })}
                    placeholder="Enter floor preferences, payment flexibility, specific project interests, or conversation summary..."
                    style={{ ...inputStyle, fontWeight: '600', resize: 'vertical' }}
                  />
                </div>
              </div>
            </div>

          </div>

          {/* MODAL FOOTER */}
          <div style={{ background: cardBg, borderTop: cardBorder, padding: '14px 20px', display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onClose}
              style={{ background: isLight ? '#e2e8f0' : '#334155', color: valColor, border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Save size={16} />
              <span>Save 1–9 Step Update</span>
            </button>
            <button
              type="submit"
              style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', padding: '10px 22px', borderRadius: '8px', fontWeight: '900', fontSize: '0.88rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 14px rgba(34, 197, 94, 0.35)' }}
            >
              <span>💾 Save &amp; Re-Rank AI Matches</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
