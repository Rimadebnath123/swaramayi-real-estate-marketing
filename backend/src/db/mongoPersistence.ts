import mongoose from 'mongoose';
import { resolvePropertyLocation, isGenericLocation } from '../utils/locationResolver.js';

// Flexible options schema for all collections
const options = { timestamps: true, strict: false };

// Mongoose Schemas & Models
export const UserSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
UserSchema.index({ email: 1 });
export const PropertySchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
PropertySchema.index({ property_code: 1 });
PropertySchema.index({ status: 1 });
PropertySchema.index({ created_at: -1 });
PropertySchema.index({ updated_at: -1 });
export const CustomerSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
CustomerSchema.index({ customer_number: 1 });
CustomerSchema.index({ mobile: 1 });
CustomerSchema.index({ created_at: -1 });
CustomerSchema.index({ updated_at: -1 });
export const LeadSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
LeadSchema.index({ created_at: -1 });
LeadSchema.index({ updated_at: -1 });
LeadSchema.index({ lead_number: 1 });
LeadSchema.index({ customer_number: 1 });
LeadSchema.index({ mobile: 1 });
export const BookingSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
BookingSchema.index({ property_code: 1 });
BookingSchema.index({ customer_number: 1 });
export const InvoiceSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
InvoiceSchema.index({ invoice_number: 1 });
InvoiceSchema.index({ property_code: 1 });
export const AgreementSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
export const SiteVisitSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
SiteVisitSchema.index({ customer_number: 1 });
export const BrokerageSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const FollowupSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
FollowupSchema.index({ customer_number: 1 });
export const TeamSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const BranchSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);

export const CostSheetSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
CostSheetSchema.index({ costSheetId: 1 });
CostSheetSchema.index({ customerNumber: 1 });
CostSheetSchema.index({ mobile: 1 });
export const MatchingRequestSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
MatchingRequestSchema.index({ customerNumber: 1 });
MatchingRequestSchema.index({ mobile: 1 });
export const ProjectVisitAgreementSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
export const SourcingRequestSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
SourcingRequestSchema.index({ customerNumber: 1 });
SourcingRequestSchema.index({ mobile: 1 });
SourcingRequestSchema.index({ status: 1 });
export const VisitFeedbackSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const DeveloperSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const RatingInviteSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const RecycleBinSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const FileSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const AgencyBankDetailSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const CostSheetShareSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
export const PropertyUnitSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
export const ParkingStockSchema = new mongoose.Schema({ id: { type: String, unique: true } }, options);
export const RolePermissionSchema = new mongoose.Schema({ role_key: { type: String, unique: true, sparse: true } }, options);
export const CustomRoleSchema = new mongoose.Schema({ key: { type: String, unique: true, sparse: true } }, options);
export const NotificationSchema = new mongoose.Schema({ id: { type: String, unique: true, sparse: true } }, options);
export const UserSessionSchema = new mongoose.Schema({
  session_id: { type: String, required: true, unique: true },
  id: { type: String, index: true },
  user_id: { type: String, required: true, index: true },
  username: { type: String },
  email: { type: String },
  role: { type: String },
  current_role: { type: String },
  ip_address: { type: String },
  device_info: { type: String },
  login_time: { type: Date, default: Date.now },
  last_active: { type: Date, default: Date.now },
  revoked: { type: Boolean, default: false },
  status: { type: String, enum: ['ACTIVE', 'REVOKED'], default: 'ACTIVE' },
  expires_at: { type: Date, required: true }
}, { timestamps: true, strict: false });
UserSessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });
export const VerifiedDevProjectSchema = new mongoose.Schema({
  key: { type: String, unique: true, sparse: true }
}, options);
export const WebsiteFavoriteSchema = new mongoose.Schema({
  visitor_id: { type: String, required: true, unique: true },
  favorites: { type: [mongoose.Schema.Types.Mixed], default: [] },
  updated_at: { type: Date, default: Date.now }
}, { timestamps: true, strict: false });
WebsiteFavoriteSchema.index({ updated_at: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });
export const CounterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
}, { timestamps: true });
export const AuditLogSchema = new mongoose.Schema({}, options);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const PropertyModel = mongoose.models.Property || mongoose.model('Property', PropertySchema);
export const CustomerModel = mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);
export const LeadModel = mongoose.models.Lead || mongoose.model('Lead', LeadSchema);
export const BookingModel = mongoose.models.Booking || mongoose.model('Booking', BookingSchema);
export const InvoiceModel = mongoose.models.Invoice || mongoose.model('Invoice', InvoiceSchema);
export const AgreementModel = mongoose.models.Agreement || mongoose.model('Agreement', AgreementSchema);
export const SiteVisitModel = mongoose.models.SiteVisit || mongoose.model('SiteVisit', SiteVisitSchema);
export const BrokerageModel = mongoose.models.Brokerage || mongoose.model('Brokerage', BrokerageSchema);
export const FollowupModel = mongoose.models.Followup || mongoose.model('Followup', FollowupSchema);
export const TeamModel = mongoose.models.Team || mongoose.model('Team', TeamSchema);
export const BranchModel = mongoose.models.Branch || mongoose.model('Branch', BranchSchema);
export const CostSheetModel = mongoose.models.CostSheet || mongoose.model('CostSheet', CostSheetSchema);
export const MatchingRequestModel = mongoose.models.MatchingRequest || mongoose.model('MatchingRequest', MatchingRequestSchema);
export const ProjectVisitAgreementModel = mongoose.models.ProjectVisitAgreement || mongoose.model('ProjectVisitAgreement', ProjectVisitAgreementSchema);
export const SourcingRequestModel = mongoose.models.SourcingRequest || mongoose.model('SourcingRequest', SourcingRequestSchema);
export const VisitFeedbackModel = mongoose.models.VisitFeedback || mongoose.model('VisitFeedback', VisitFeedbackSchema);
export const DeveloperModel = mongoose.models.Developer || mongoose.model('Developer', DeveloperSchema);
export const RatingInviteModel = mongoose.models.RatingInvite || mongoose.model('RatingInvite', RatingInviteSchema);
export const RecycleBinModel = mongoose.models.RecycleBin || mongoose.model('RecycleBin', RecycleBinSchema);
export const FileModel = mongoose.models.File || mongoose.model('File', FileSchema);
export const AgencyBankDetailModel = mongoose.models.AgencyBankDetail || mongoose.model('AgencyBankDetail', AgencyBankDetailSchema, 'agency_bank_details');
export const CostSheetShareModel = mongoose.models.CostSheetShare || mongoose.model('CostSheetShare', CostSheetShareSchema);
export const PropertyUnitModel = mongoose.models.PropertyUnit || mongoose.model('PropertyUnit', PropertyUnitSchema);
export const ParkingStockModel = mongoose.models.ParkingStock || mongoose.model('ParkingStock', ParkingStockSchema);
export const RolePermissionModel = mongoose.models.RolePermission || mongoose.model('RolePermission', RolePermissionSchema);
export const CustomRoleModel = mongoose.models.CustomRole || mongoose.model('CustomRole', CustomRoleSchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const UserSessionModel = mongoose.models.UserSession || mongoose.model('UserSession', UserSessionSchema, 'user_sessions');
export const VerifiedDevProjectModel = mongoose.models.VerifiedDevProject || mongoose.model('VerifiedDevProject', VerifiedDevProjectSchema, 'verified_dev_projects');
export const WebsiteFavoriteModel = mongoose.models.WebsiteFavorite || mongoose.model('WebsiteFavorite', WebsiteFavoriteSchema, 'website_favorites');
export const CounterModel = mongoose.models.Counter || mongoose.model('Counter', CounterSchema, 'counters');
export const AuditLogModel = mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema, 'audit_logs');

export type SequenceType =
  | 'customer'
  | 'lead'
  | 'matching'
  | 'visit'
  | 'invoice'
  | 'dev_invoice'
  | 'agr'
  | 'dev_agr'
  | 'property'
  | 'dev'
  | 'project'
  | 'booking'
  | 'pva'
  | 'costsheet';

const SEQUENCE_PREFIX_MAP: Record<SequenceType, string> = {
  customer: 'SRM-CUS',
  lead: 'SRM-LEAD',
  matching: 'SRM-MAT',
  visit: 'SRM-VS',
  invoice: 'SRM-INV',
  dev_invoice: 'SRM-DEV-INV',
  agr: 'SRM-AGR',
  dev_agr: 'SRM-AGR-DEV',
  property: 'SRM-PROP',
  dev: 'SRM-DEV',
  project: 'SRM-PROJ',
  booking: 'SRM-BKG',
  pva: 'SRM-PVA',
  costsheet: 'SRM-CS',
};

export const VALID_SEQUENCE_TYPES = Object.keys(SEQUENCE_PREFIX_MAP) as SequenceType[];

export function formatSequenceCode(type: SequenceType, seq: number, year: number = new Date().getFullYear()): string {
  return `${SEQUENCE_PREFIX_MAP[type]}-${year}-${String(seq).padStart(6, '0')}`;
}

function parseSeqNumber(raw: any, regex: RegExp, maxCap = 100000, ignoreVals: number[] = []): number {
  if (!raw) return 0;
  const match = String(raw).trim().match(regex);
  if (!match || !match[1]) return 0;
  const num = parseInt(match[1], 10);
  if (isNaN(num) || num <= 0 || num >= maxCap || ignoreVals.includes(num)) return 0;
  return num;
}

export function computeMaxSequencesFromData(data: any): Partial<Record<SequenceType, number>> {
  const maxes: Partial<Record<SequenceType, number>> = {};
  if (!data || typeof data !== 'object') return maxes;

  const bump = (type: SequenceType, val: number) => {
    if (val > (maxes[type] || 0)) maxes[type] = val;
  };

  const recycled = Array.isArray(data.recycled_items) ? data.recycled_items : [];
  const checkRecycled = (item: any, type: SequenceType, regex: RegExp, fields: string[], maxCap = 100000, ignoreVals: number[] = []) => {
    for (const f of fields) {
      bump(type, parseSeqNumber(item?.[f], regex, maxCap, ignoreVals));
      bump(type, parseSeqNumber(item?.originalData?.[f], regex, maxCap, ignoreVals));
    }
  };

  // Customer
  const cusRegex = /(?:SRM-CUS-(?:20\d{2}-)?|CUS-)(\d+)/i;
  for (const c of (Array.isArray(data.customers) ? data.customers : [])) {
    bump('customer', parseSeqNumber(c?.customer_number || c?.customerNumber || c?.customerId, cusRegex, 10000));
  }
  for (const r of recycled) {
    const cat = String(r?.category || r?.type || '').toLowerCase();
    if (!cat || cat.includes('customer')) {
      checkRecycled(r, 'customer', cusRegex, ['id', 'customer_number', 'customerNumber', 'customerId'], 10000);
    }
  }

  // Lead
  const leadRegex = /(?:SRM-LEAD-(?:20\d{2}-)?|LEAD-)(\d+)/i;
  for (const l of (Array.isArray(data.leads) ? data.leads : [])) {
    bump('lead', parseSeqNumber(l?.lead_number || l?.id, leadRegex, 100000));
  }
  for (const r of recycled) {
    const cat = String(r?.category || r?.type || '').toLowerCase();
    if (!cat || cat.includes('lead')) {
      checkRecycled(r, 'lead', leadRegex, ['id', 'lead_number'], 100000);
    }
  }

  // Matching
  const matRegex = /(?:SRM-MAT-(?:20\d{2}-)?|MAT-)(\d+)/i;
  for (const m of (Array.isArray(data.matching_requests) ? data.matching_requests : [])) {
    bump('matching', parseSeqNumber(m?.matchingId || m?.requestId || m?.id, matRegex, 10000));
  }
  for (const r of recycled) {
    const cat = String(r?.category || r?.type || '').toLowerCase();
    if (!cat || cat.includes('match') || cat.includes('customer')) {
      checkRecycled(r, 'matching', matRegex, ['id', 'requestId', 'matchingId', 'matchId'], 10000);
    }
  }

  // Visit
  const vsRegex = /(?:SRM-VS-(?:20\d{2}-)?|VS-)(\d+)/i;
  for (const v of (Array.isArray(data.site_visits) ? data.site_visits : [])) {
    bump('visit', parseSeqNumber(v?.visitPlanId || v?.visitScheduleId || v?.visitId || v?.id, vsRegex, 100000, [87, 88, 89, 90]));
  }
  for (const r of recycled) {
    checkRecycled(r, 'visit', vsRegex, ['id', 'visitId', 'visitScheduleId', 'visitPlanId'], 100000, [87, 88, 89, 90]);
  }

  // Invoices (customer & developer)
  const custInvRegex = /(?:SRM-INV-(?:20\d{2}-)?|^INV-)(\d+)/i;
  const devInvRegex = /(?:SRM-DEV-INV-(?:20\d{2}-)?|^DEV-INV-)(\d+)/i;
  for (const inv of (Array.isArray(data.invoices) ? data.invoices : [])) {
    const numStr = String(inv?.invoice_number || inv?.invoiceNumber || inv?.id || '');
    if (numStr.toUpperCase().includes('DEV')) {
      bump('dev_invoice', parseSeqNumber(numStr, devInvRegex, 100000, [88, 188]));
    } else {
      bump('invoice', parseSeqNumber(numStr, custInvRegex, 100000, [88, 188]));
    }
  }
  for (const b of (Array.isArray(data.bookings) ? data.bookings : [])) {
    if (b?.customer_invoice_number) bump('invoice', parseSeqNumber(b.customer_invoice_number, custInvRegex, 100000, [88, 188]));
    if (b?.developer_invoice_number) bump('dev_invoice', parseSeqNumber(b.developer_invoice_number, devInvRegex, 100000, [88, 188]));
  }
  for (const r of recycled) {
    const cat = String(r?.category || '').toLowerCase();
    if (!cat || cat.includes('bill') || cat.includes('inv')) {
      const n1 = String(r?.invoice_number || r?.originalData?.invoice_number || r?.id || '');
      if (n1.toUpperCase().includes('DEV')) {
        bump('dev_invoice', parseSeqNumber(n1, devInvRegex, 100000, [88, 188]));
      } else {
        bump('invoice', parseSeqNumber(n1, custInvRegex, 100000, [88, 188]));
      }
    }
  }

  // Agreements (standard & developer)
  const devAgrRegex = /(?:SRM-AGR-DEV-(?:20\d{2}-)?|^AGR-DEV-)(\d+)/i;
  const agrRegex = /(?:SRM-AGR-(?:20\d{2}-)?|^AGR-)(\d+)/i;
  for (const a of (Array.isArray(data.agreements) ? data.agreements : [])) {
    const code = String(a?.agreement_code || a?.agreementCode || a?.id || '');
    if (code.toUpperCase().includes('DEV')) {
      bump('dev_agr', parseSeqNumber(code, devAgrRegex, 100000, [595101]));
    } else {
      bump('agr', parseSeqNumber(code, agrRegex, 100000, [595101]));
    }
  }
  for (const r of recycled) {
    const cat = String(r?.category || '').toLowerCase();
    if (!cat || cat.includes('agr')) {
      const code = String(r?.originalData?.agreement_code || r?.agreement_code || r?.id || '');
      if (code.toUpperCase().includes('DEV')) {
        bump('dev_agr', parseSeqNumber(code, devAgrRegex, 100000, [595101]));
      } else {
        bump('agr', parseSeqNumber(code, agrRegex, 100000, [595101]));
      }
    }
  }

  // Properties
  const propRegex = /(?:SRM-PROP-(?:20\d{2}-)?|^PROP-)(\d+)/i;
  for (const p of (Array.isArray(data.properties) ? data.properties : [])) {
    bump('property', parseSeqNumber(p?.property_code || p?.code || p?.propertyCode || p?.id, propRegex, 100000));
  }
  for (const r of recycled) {
    const cat = String(r?.category || '').toLowerCase();
    if (!cat || cat.includes('prop')) {
      checkRecycled(r, 'property', propRegex, ['id', 'property_code', 'code', 'propertyCode'], 100000);
    }
  }

  // Developers & Projects
  const devRegex = /(?:SRM-DEV-(?:20\d{2}-)?|DEV-)(\d+)/i;
  const projRegex = /(?:SRM-PROJ-(?:20\d{2}-)?|PROJ-)(\d+)/i;
  for (const d of (Array.isArray(data.developers) ? data.developers : [])) {
    bump('dev', parseSeqNumber(d?.id, devRegex, 50000));
    for (const proj of (Array.isArray(d?.projects) ? d.projects : [])) {
      bump('project', parseSeqNumber(proj?.project_id || proj?.code || proj?.id, projRegex, 50000, [88]));
    }
  }
  for (const p of (Array.isArray(data.properties) ? data.properties : [])) {
    bump('project', parseSeqNumber(p?.project_id || p?.code, projRegex, 50000, [88]));
  }
  for (const r of recycled) {
    checkRecycled(r, 'dev', devRegex, ['id'], 50000);
    checkRecycled(r, 'project', projRegex, ['id', 'code', 'project_id'], 50000, [88]);
    if (Array.isArray(r?.originalData?.projects)) {
      for (const rp of r.originalData.projects) {
        bump('project', parseSeqNumber(rp?.project_id || rp?.code || rp?.id, projRegex, 50000, [88]));
      }
    }
  }

  // Bookings, PVA, Cost Sheets
  const bkgRegex = /(?:SRM-BKG-(?:20\d{2}-)?|^BKG-)(\d+)/i;
  for (const b of (Array.isArray(data.bookings) ? data.bookings : [])) {
    bump('booking', parseSeqNumber(b?.booking_code || b?.bookingCode || b?.id, bkgRegex, 100000, [87, 188]));
  }
  const pvaRegex = /(?:SRM-PVA-(?:20\d{2}-)?|^PVA-)(\d+)/i;
  for (const p of (Array.isArray(data.pva_agreements) ? data.pva_agreements : [])) {
    bump('pva', parseSeqNumber(p?.projectVisitAgreementId || p?.pvaId || p?.agreement_code || p?.id, pvaRegex, 100000));
  }
  const csRegex = /(?:COST-SHEET-(?:20\d{2}-)?|SRM-CS-(?:20\d{2}-)?|^CS-)(\d+)/i;
  for (const cs of (Array.isArray(data.cost_sheets) ? data.cost_sheets : [])) {
    bump('costsheet', parseSeqNumber(cs?.costSheetId || cs?.id, csRegex, 100000));
  }
  for (const share of (Array.isArray(data.cost_sheet_shares) ? data.cost_sheet_shares : [])) {
    bump('costsheet', parseSeqNumber(share?.costSheetId || share?.id, csRegex, 100000));
  }
  for (const sv of (Array.isArray(data.site_visits) ? data.site_visits : [])) {
    bump('costsheet', parseSeqNumber(sv?.costSheetId, csRegex, 100000));
    if (Array.isArray(sv?.stops)) {
      for (const st of sv.stops) bump('costsheet', parseSeqNumber(st?.costSheetId, csRegex, 100000));
    }
  }
  for (const fol of (Array.isArray(data.followups) ? data.followups : [])) {
    bump('costsheet', parseSeqNumber(fol?.costSheetId, csRegex, 100000));
    if (Array.isArray(fol?.costSheetIds)) {
      for (const cid of fol.costSheetIds) bump('costsheet', parseSeqNumber(cid, csRegex, 100000));
    }
    if (Array.isArray(fol?.costSheetDetails)) {
      for (const det of fol.costSheetDetails) bump('costsheet', parseSeqNumber(det?.costSheetId, csRegex, 100000));
    }
  }
  for (const r of recycled) {
    checkRecycled(r, 'costsheet', csRegex, ['id', 'costSheetId'], 100000);
    if (r?.originalData) checkRecycled(r.originalData, 'costsheet', csRegex, ['costSheetId', 'id'], 100000);
  }

  return maxes;
}

export async function syncCountersFromData(data: any): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;
  const maxes = computeMaxSequencesFromData(data);
  const ops = (Object.entries(maxes) as [SequenceType, number][])
    .filter(([, val]) => typeof val === 'number' && val > 0)
    .map(([type, val]) => ({
      updateOne: {
        filter: { _id: type },
        update: { $max: { seq: val } },
        upsert: true
      }
    }));
  if (ops.length > 0) {
    await CounterModel.bulkWrite(ops, { ordered: false }).catch(() => {});
  }
}

export async function getCountersSnapshot(fallbackData?: any): Promise<Record<SequenceType, number>> {
  const maxes = computeMaxSequencesFromData(fallbackData || {});
  const snapshot = {} as Record<SequenceType, number>;
  for (const t of VALID_SEQUENCE_TYPES) {
    snapshot[t] = maxes[t] || 0;
  }

  if (mongoose.connection.readyState === 1) {
    try {
      const docs = await CounterModel.find({}).lean();
      const upsertOps: any[] = [];
      const docMap = new Map<string, number>();
      for (const d of docs as any[]) {
        docMap.set(String(d._id), Number(d.seq || 0));
      }
      for (const t of VALID_SEQUENCE_TYPES) {
        const dbVal = docMap.get(t) || 0;
        const dataMax = maxes[t] || 0;
        const best = Math.max(dbVal, dataMax);
        snapshot[t] = best;
        if (best > dbVal) {
          upsertOps.push({
            updateOne: {
              filter: { _id: t },
              update: { $max: { seq: best } },
              upsert: true
            }
          });
        }
      }
      if (upsertOps.length > 0) {
        await CounterModel.bulkWrite(upsertOps, { ordered: false }).catch(() => {});
      }
    } catch (_e) {}
  }

  return snapshot;
}

const inMemoryCounterFallback: Partial<Record<SequenceType, number>> = {};

export async function reserveNextSequenceCodes(
  type: SequenceType,
  count: number = 1,
  fallbackData?: any
): Promise<{ seq: number; startSeq: number; codes: string[] }> {
  const safeCount = Math.max(1, Math.min(500, Math.floor(Number(count) || 1)));
  const dataMax = computeMaxSequencesFromData(fallbackData || {})[type] || 0;

  if (mongoose.connection.readyState === 1) {
    // Ensure counter is at least as high as existing records before incrementing
    if (dataMax > 0) {
      await CounterModel.updateOne(
        { _id: type },
        { $max: { seq: dataMax } },
        { upsert: true }
      ).catch(() => {});
    }
    const updated: any = await CounterModel.findOneAndUpdate(
      { _id: type },
      { $inc: { seq: safeCount } },
      { upsert: true, new: true }
    ).lean();

    const endSeq = Number(updated?.seq || safeCount);
    const startSeq = endSeq - safeCount + 1;
    const codes = Array.from({ length: safeCount }, (_, idx) => formatSequenceCode(type, startSeq + idx));
    return { seq: endSeq, startSeq, codes };
  }

  // Fallback when MongoDB is disconnected
  const cur = Math.max(inMemoryCounterFallback[type] || 0, dataMax);
  const startSeq = cur + 1;
  const endSeq = cur + safeCount;
  inMemoryCounterFallback[type] = endSeq;
  const codes = Array.from({ length: safeCount }, (_, idx) => formatSequenceCode(type, startSeq + idx));
  return { seq: endSeq, startSeq, codes };
}

// Helper function to sync array of records into a model (handles permanent deletions)
async function syncCollection(
  model: mongoose.Model<any>,
  records: any[],
  opts?: { runCustomerDedupe?: boolean }
) {
  if (!records || !Array.isArray(records)) {
    return;
  }

  try {
    if (records.length === 0) {
      return;
    }

    // Extract valid record identifiers specific to model primary keys
    const recordConditions: any[] = [];

    records.forEach((r: any) => {
      if (r._id && mongoose.Types.ObjectId.isValid(String(r._id))) recordConditions.push({ _id: r._id });
      if (r.id) recordConditions.push({ id: String(r.id) });
      if (r.code) recordConditions.push({ code: String(r.code) });
      if (r.project_id) recordConditions.push({ project_id: String(r.project_id) });
      if (r.invoice_number) recordConditions.push({ invoice_number: String(r.invoice_number) });
      if (r.booking_code) recordConditions.push({ booking_code: String(r.booking_code) });
      if (r.agreement_code) recordConditions.push({ agreement_code: String(r.agreement_code) });
      if (r.customer_number && model.modelName === 'Customer') recordConditions.push({ customer_number: String(r.customer_number) });
      if (r.property_code && model.modelName === 'Property') recordConditions.push({ property_code: String(r.property_code) });
      if (r.lead_number && model.modelName === 'Lead') recordConditions.push({ lead_number: String(r.lead_number) });
      if (r.costSheetId) recordConditions.push({ costSheetId: String(r.costSheetId) });
      if (r.projectVisitAgreementId) recordConditions.push({ projectVisitAgreementId: String(r.projectVisitAgreementId) });
      if (r.pvaId) recordConditions.push({ pvaId: String(r.pvaId) });
      if (r.visitId) recordConditions.push({ visitId: String(r.visitId) });
      if (r.visitScheduleId) recordConditions.push({ visitScheduleId: String(r.visitScheduleId) });
      if (r.visitPlanId) recordConditions.push({ visitPlanId: String(r.visitPlanId) });
      if (r.planId) recordConditions.push({ planId: String(r.planId) });
      if (r.requestId) recordConditions.push({ requestId: String(r.requestId) });
      if (r.selectionId) recordConditions.push({ selectionId: String(r.selectionId) });
      if (r.team_name && model.modelName === 'Team') recordConditions.push({ team_name: String(r.team_name) });
      if (r.branch_name && model.modelName === 'Branch') recordConditions.push({ branch_name: String(r.branch_name) });
      if (r.name && (model.modelName === 'User' || model.modelName === 'Developer')) recordConditions.push({ name: String(r.name) });
    });


    // Upsert remaining active records
    const ops = records.map(rec => {
      let filter: any;
      if (model.modelName === 'CostSheet' && (rec.costSheetId || rec.id)) {
        filter = { costSheetId: String(rec.costSheetId || rec.id) };
      } else if (model.modelName === 'Customer' && rec.customer_number) {
        filter = { customer_number: String(rec.customer_number) };
      } else if (model.modelName === 'Lead' && rec.lead_number) {
        filter = { lead_number: String(rec.lead_number) };
      } else if (model.modelName === 'Property' && rec.property_code) {
        filter = { property_code: String(rec.property_code) };
      } else if (model.modelName === 'Booking') {
        filter = rec.booking_code
          ? { booking_code: String(rec.booking_code) }
          : (rec.id ? { id: String(rec.id) } : rec);
      } else if (model.modelName === 'Invoice' && rec.invoice_number) {
        filter = { invoice_number: String(rec.invoice_number) };
      } else if (model.modelName === 'Agreement' && (rec.agreement_code || rec.id)) {
        filter = rec.agreement_code
          ? { agreement_code: String(rec.agreement_code) }
          : { id: String(rec.id) };
      } else if (model.modelName === 'ProjectVisitAgreement' && (rec.projectVisitAgreementId || rec.id)) {
        filter = rec.projectVisitAgreementId
          ? { projectVisitAgreementId: String(rec.projectVisitAgreementId) }
          : { id: String(rec.id) };
      } else if (model.modelName === 'SiteVisit') {
        const vKey = rec.visitId || rec.visitScheduleId || rec.site_visit_code || rec.id;
        filter = vKey
          ? { $or: [{ visitId: String(vKey) }, { visitScheduleId: String(vKey) }, { id: String(vKey) }] }
          : (rec._id ? { _id: rec._id } : rec);
      } else if (model.modelName === 'RolePermission' && (rec.role_key || rec.role_code || rec.id)) {
        filter = { role_key: String(rec.role_key || rec.role_code || rec.id) };
      } else if (model.modelName === 'CustomRole' && (rec.key || rec.id)) {
        filter = { key: String(rec.key || rec.id) };
      } else if (model.modelName === 'User') {
        filter = rec.id
          ? { id: String(rec.id) }
          : (rec.email ? { email: String(rec.email) } : (rec.username ? { username: String(rec.username) } : rec));
      } else if (model.modelName === 'VerifiedDevProject') {
        const devKey = String(rec.developer || '').toLowerCase().trim();
        const projKey = String(rec.project || '').toLowerCase().trim();
        const combinedKey = rec.key ? String(rec.key) : `${devKey}:::${projKey}`;
        filter = { key: combinedKey };
      } else if (rec.id) {
        filter = { id: String(rec.id) };
      } else {
        filter = rec.visitId ? { visitId: rec.visitId }
          : (rec.visitScheduleId ? { visitScheduleId: rec.visitScheduleId }
          : (rec.costSheetId ? { costSheetId: rec.costSheetId }
          : (rec.name ? { name: rec.name } : rec)));
      }
      
      const toSet = { ...rec };
      delete toSet._id;
      delete toSet.__v;
      if (model.modelName === 'User') {
        delete toSet.avatar; // Keep only profileImage; never store duplicate avatar field
      }
      if (model.modelName === 'VerifiedDevProject') {
        const devKey = String(rec.developer || '').toLowerCase().trim();
        const projKey = String(rec.project || '').toLowerCase().trim();
        toSet.key = rec.key ? String(rec.key) : `${devKey}:::${projKey}`;
      }
      if (model.modelName === 'Booking') {
        if (!toSet.id) toSet.id = String(toSet.booking_code || `BKG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        if (!toSet.booking_code) toSet.booking_code = String(toSet.id);
      }
      if (model.modelName === 'CostSheet' && !toSet.id && toSet.costSheetId) {
        toSet.id = String(toSet.costSheetId);
      }
      if (model.modelName === 'SiteVisit') {
        const vKey = rec.visitId || rec.visitScheduleId || rec.site_visit_code || rec.id || `VISIT-${Date.now()}`;
        if (!toSet.id) toSet.id = String(vKey);
        if (!toSet.visitId) toSet.visitId = String(vKey);
        if (!toSet.visitScheduleId) toSet.visitScheduleId = String(vKey);
      }
      if (model.modelName === 'Agreement') {
        if (!toSet.id) toSet.id = String(toSet.agreement_code || `AGR-${Date.now()}`);
        if (!toSet.agreement_code) toSet.agreement_code = String(toSet.id);
      }
      if (model.modelName === 'ProjectVisitAgreement') {
        if (!toSet.id) toSet.id = String(toSet.projectVisitAgreementId || `PVA-${Date.now()}`);
        if (!toSet.projectVisitAgreementId) toSet.projectVisitAgreementId = String(toSet.id);
      }

      return {
        updateOne: {
          filter,
          update: { $set: toSet },
          upsert: true
        }
      };
    });

    if (ops.length > 0) {
      try {
        await model.bulkWrite(ops, { ordered: false });
      } catch (bulkErr: any) {
        console.warn(`MongoDB BulkWrite Partial Note [${model.modelName}]:`, bulkErr.message);
        for (const op of ops) {
          try {
            await model.updateOne(op.updateOne.filter, op.updateOne.update, { upsert: true });
          } catch (singleErr: any) {
            const fallbackId = op.updateOne.update?.$set?.id;
            if (fallbackId) {
              try {
                await model.updateOne({ id: String(fallbackId) }, op.updateOne.update, { upsert: true });
              } catch (_inner) {
                console.warn(`MongoDB SingleUpsert Note [${model.modelName}]:`, singleErr.message);
              }
            }
          }
        }
      }
    }

    // Only run full Customer collection dedupe scan when explicitly requested (e.g., import/full reset)
    if (model.modelName === 'Customer' && opts?.runCustomerDedupe === true) {
      try {
        const allCustDocs = await model.find({});
        const seenCustNums = new Set<string>();
        const toDelete: any[] = [];
        for (const doc of allCustDocs) {
          const num = doc.customer_number;
          if (num) {
            if (seenCustNums.has(num)) {
              toDelete.push(doc._id);
            } else {
              seenCustNums.add(num);
            }
          }
        }
        if (toDelete.length > 0) {
          await model.deleteMany({ _id: { $in: toDelete } });
        }
      } catch (e) {}
    }
  } catch (err: any) {
    console.warn(`MongoDB Sync Note [${model.modelName}]:`, err.message);
  }
}

// Sync memory data to MongoDB Atlas (parallel independent collection writes)
export async function syncToMongoDB(data: any) {
  if (mongoose.connection.readyState !== 1) {
    return;
  }

  try {
    const allowDiffDeletes = !data._isImplicitBulkSave;
    const deltaCols = new Set<string>(
      Array.isArray(data._deltaCollections) ? data._deltaCollections : []
    );
    const canDiffDelete = (colKey: string): boolean =>
      allowDiffDeletes && !deltaCols.has(colKey);
    const runCustomerDedupe = data._runCustomerDedupe === true || data._allowFullReset === true;

    const tasks: Array<Promise<any>> = [];

    if (Array.isArray(data.users) && data.users.length > 0) {
      tasks.push(syncCollection(UserModel, data.users));
    }
    if (Array.isArray(data.properties) && data.properties.length > 0) {
      tasks.push(syncCollection(PropertyModel, data.properties));
    }
    if (Array.isArray(data.customers)) {
      tasks.push((async () => {
        if (canDiffDelete('customers')) {
          if (data.customers.length === 0) {
            if (data._allowFullReset === true) {
              await CustomerModel.deleteMany({});
            }
          } else {
            const activeCustNums = data.customers.map((c: any) => String(c.customer_number || c.customerNumber || c.id || '')).filter(Boolean);
            const activeCustIds = data.customers.map((c: any) => String(c.id || c._id || '')).filter(Boolean);
            await CustomerModel.deleteMany({
              $and: [
                { customer_number: { $nin: activeCustNums } },
                { id: { $nin: [...activeCustNums, ...activeCustIds] } }
              ]
            }).catch(() => {});
          }
        }
        await syncCollection(CustomerModel, data.customers, { runCustomerDedupe });
      })());
    }
    if (Array.isArray(data.recycled_items)) {
      tasks.push((async () => {
        if (canDiffDelete('recycled_items') && data.recycled_items.length === 0) {
          await RecycleBinModel.deleteMany({});
        } else if (data.recycled_items.length > 0) {
          if (canDiffDelete('recycled_items')) {
            const currentIds = data.recycled_items.map((r: any) => String(r.id)).filter(Boolean);
            await RecycleBinModel.deleteMany({ id: { $nin: currentIds } });
          }
          await syncCollection(RecycleBinModel, data.recycled_items);
        }
      })());
    }
    if (Array.isArray(data.leads)) {
      tasks.push((async () => {
        if (data._allowFullReset === true) {
          if (data.leads.length === 0) {
            await LeadModel.deleteMany({});
          } else {
            const activeLeadNums = data.leads.map((l: any) => String(l.lead_number || l.id || '')).filter(Boolean);
            await LeadModel.deleteMany({
              lead_number: { $nin: activeLeadNums },
              id: { $nin: activeLeadNums }
            }).catch(() => {});
          }
        } else {
          const explicitDeleteIds = new Set<string>();
          if (Array.isArray(data.deleted_lead_ids)) {
            data.deleted_lead_ids.forEach((v: any) => {
              const s = String(v || '').trim();
              if (s) explicitDeleteIds.add(s);
            });
          }
          if (Array.isArray(data.recycled_items)) {
            data.recycled_items.forEach((r: any) => {
              const cat = String(r?.category || r?.type || '').toLowerCase();
              if (cat.includes('lead')) {
                [r.id, r.lead_number, r.originalData?.id, r.originalData?.lead_number]
                  .map((x: any) => String(x || '').trim())
                  .filter(Boolean)
                  .forEach(s => explicitDeleteIds.add(s));
              }
            });
          }
          if (explicitDeleteIds.size > 0) {
            const delArr = Array.from(explicitDeleteIds);
            await LeadModel.deleteMany({
              $or: [
                { id: { $in: delArr } },
                { lead_number: { $in: delArr } }
              ]
            }).catch(() => {});
          }
        }
        await syncCollection(LeadModel, data.leads);
      })());
    }
    if (Array.isArray(data.bookings)) {
      tasks.push((async () => {
        if (data.bookings.length === 0) {
          if (canDiffDelete('bookings')) await BookingModel.deleteMany({});
        } else {
          await syncCollection(BookingModel, data.bookings);
          if (canDiffDelete('bookings')) {
            const activeBkgCodes = data.bookings.map((b: any) => String(b.booking_code || b.id || '')).filter(Boolean);
            const activeBkgIds = data.bookings.map((b: any) => String(b.id || b.booking_code || '')).filter(Boolean);
            await BookingModel.deleteMany({
              $and: [
                { booking_code: { $nin: activeBkgCodes } },
                { id: { $nin: activeBkgIds } }
              ]
            }).catch(() => {});
          }
        }
      })());
    }
    if (Array.isArray(data.invoices)) {
      tasks.push(syncCollection(InvoiceModel, data.invoices));
    }
    if (data._syncBankDetails === true && (Array.isArray(data.agency_bank_details) || Array.isArray(data.bank_details))) {
      const bList = data.agency_bank_details || data.bank_details;
      tasks.push(syncCollection(AgencyBankDetailModel, bList));
    }
    if (Array.isArray(data.agreements)) {
      tasks.push((async () => {
        if (data.agreements.length === 0) {
          if (canDiffDelete('agreements')) await AgreementModel.deleteMany({});
        } else {
          await syncCollection(AgreementModel, data.agreements);
          if (canDiffDelete('agreements')) {
            const activeCodes = data.agreements.map((a: any) => String(a.agreement_code || a.id || '')).filter(Boolean);
            const activeIds = data.agreements.map((a: any) => String(a.id || a.agreement_code || '')).filter(Boolean);
            await AgreementModel.deleteMany({
              $and: [
                { agreement_code: { $nin: activeCodes } },
                { id: { $nin: activeIds } }
              ]
            }).catch(() => {});
          }
        }
      })());
    }
    const siteVisitsList = Array.isArray(data.site_visits)
      ? data.site_visits
      : (Array.isArray(data.scheduledVisits)
        ? data.scheduledVisits
        : (Array.isArray(data.scheduled_visits) ? data.scheduled_visits : null));

    if (Array.isArray(siteVisitsList) || (Array.isArray(data.deleted_visit_ids) && data.deleted_visit_ids.length > 0)) {
      tasks.push((async () => {
        if (data._allowFullReset === true) {
          const safeList = siteVisitsList || [];
          if (safeList.length === 0) {
            await SiteVisitModel.deleteMany({});
          } else {
            const activeVisitIds = safeList
              .map((v: any) => String(v.visitId || v.visitScheduleId || v.site_visit_code || v.id || ''))
              .filter(Boolean);
            if (activeVisitIds.length > 0) {
              await SiteVisitModel.deleteMany({
                $and: [
                  { visitId: { $nin: activeVisitIds } },
                  { visitScheduleId: { $nin: activeVisitIds } },
                  { id: { $nin: activeVisitIds } }
                ]
              }).catch(() => {});
            }
          }
        } else {
          const explicitDeleteVisitIds = new Set<string>();
          if (Array.isArray(data.deleted_visit_ids)) {
            data.deleted_visit_ids.forEach((v: any) => {
              const s = String(v || '').trim();
              if (s) explicitDeleteVisitIds.add(s);
            });
          }
          if (Array.isArray(data.recycled_items)) {
            data.recycled_items.forEach((r: any) => {
              const cat = String(r?.category || r?.type || '').toLowerCase();
              if (cat.includes('visit')) {
                [r.id, r.visitId, r.visitScheduleId, r.visitPlanId, r.originalData?.id, r.originalData?.visitId, r.originalData?.visitScheduleId, r.originalData?.visitPlanId]
                  .map((x: any) => String(x || '').trim())
                  .filter(Boolean)
                  .forEach(s => explicitDeleteVisitIds.add(s));
              }
            });
          }
          if (explicitDeleteVisitIds.size > 0) {
            const delArr = Array.from(explicitDeleteVisitIds);
            await SiteVisitModel.deleteMany({
              $or: [
                { id: { $in: delArr } },
                { visitId: { $in: delArr } },
                { visitScheduleId: { $in: delArr } },
                { site_visit_code: { $in: delArr } }
              ]
            }).catch(() => {});
          }
        }
        if (Array.isArray(siteVisitsList)) {
          await syncCollection(SiteVisitModel, siteVisitsList);
        }
      })());
    }
    if (Array.isArray(data.brokerage_records)) {
      tasks.push(syncCollection(BrokerageModel, data.brokerage_records));
    }
    if (Array.isArray(data.followups) || (Array.isArray(data.deleted_followup_ids) && data.deleted_followup_ids.length > 0)) {
      tasks.push((async () => {
        if (data._allowFullReset === true) {
          const safeFolList = data.followups || [];
          if (safeFolList.length === 0) {
            await FollowupModel.deleteMany({});
          } else {
            const currentIds = safeFolList.map((f: any) => String(f.id || f._id)).filter(Boolean);
            if (currentIds.length > 0) {
              await FollowupModel.deleteMany({ id: { $nin: currentIds } }).catch(() => {});
            }
          }
        } else if (Array.isArray(data.deleted_followup_ids) && data.deleted_followup_ids.length > 0) {
          const delIds = data.deleted_followup_ids.map((id: any) => String(id || '').trim()).filter(Boolean);
          if (delIds.length > 0) {
            await FollowupModel.deleteMany({ id: { $in: delIds } }).catch(() => {});
          }
        }
        if (Array.isArray(data.followups)) {
          await syncCollection(FollowupModel, data.followups);
        }
      })());
    }
    if (Array.isArray(data.teams)) tasks.push(syncCollection(TeamModel, data.teams));
    if (Array.isArray(data.branches)) tasks.push(syncCollection(BranchModel, data.branches));
    if (Array.isArray(data.cost_sheets)) tasks.push(syncCollection(CostSheetModel, data.cost_sheets));
    if (Array.isArray(data.cost_sheet_shares)) {
      tasks.push((async () => {
        if (data.cost_sheet_shares.length === 0) {
          if (canDiffDelete('cost_sheet_shares')) await CostSheetShareModel.deleteMany({});
        } else {
          if (canDiffDelete('cost_sheet_shares')) {
            const currentIds = data.cost_sheet_shares.map((s: any) => String(s.id || s._id)).filter(Boolean);
            if (currentIds.length > 0) {
              await CostSheetShareModel.deleteMany({ id: { $nin: currentIds } }).catch(() => {});
            }
          }
          await syncCollection(CostSheetShareModel, data.cost_sheet_shares);
        }
      })());
    }
    if (Array.isArray(data.property_units)) {
      tasks.push((async () => {
        if (data.property_units.length === 0) {
          if (canDiffDelete('property_units')) await PropertyUnitModel.deleteMany({});
        } else {
          if (canDiffDelete('property_units')) {
            const currentIds = data.property_units.map((u: any) => String(u.id || u.unit_code || u._id)).filter(Boolean);
            if (currentIds.length > 0) {
              await PropertyUnitModel.deleteMany({ id: { $nin: currentIds } }).catch(() => {});
            }
          }
          await syncCollection(PropertyUnitModel, data.property_units);
        }
      })());
    }
    if (data.parking_stock_config && typeof data.parking_stock_config === 'object') {
      tasks.push(ParkingStockModel.updateOne(
        { id: 'GLOBAL_PARKING_CONFIG' },
        { $set: { id: 'GLOBAL_PARKING_CONFIG', config: data.parking_stock_config } },
        { upsert: true }
      ).catch(() => {}));
    }
    if (data.project_parking_stock && typeof data.project_parking_stock === 'object') {
      tasks.push(ParkingStockModel.updateOne(
        { id: 'PROJECT_PARKING_MAP' },
        { $set: { id: 'PROJECT_PARKING_MAP', map: data.project_parking_stock } },
        { upsert: true }
      ).catch(() => {}));
    }
    if (Array.isArray(data.role_permissions)) {
      tasks.push((async () => {
        if (data.role_permissions.length === 0) {
          if (canDiffDelete('role_permissions')) await RolePermissionModel.deleteMany({});
        } else {
          if (canDiffDelete('role_permissions')) {
            const currentKeys = data.role_permissions.map((r: any) => String(r.role_key || r.role_code || r.id)).filter(Boolean);
            if (currentKeys.length > 0) {
              await RolePermissionModel.deleteMany({ role_key: { $nin: currentKeys } }).catch(() => {});
            }
          }
          await syncCollection(RolePermissionModel, data.role_permissions);
        }
      })());
    }
    if (Array.isArray(data.custom_roles)) {
      tasks.push((async () => {
        if (data.custom_roles.length === 0) {
          if (canDiffDelete('custom_roles')) await CustomRoleModel.deleteMany({});
        } else {
          if (canDiffDelete('custom_roles')) {
            const currentKeys = data.custom_roles.map((r: any) => String(r.key || r.id)).filter(Boolean);
            if (currentKeys.length > 0) {
              await CustomRoleModel.deleteMany({ key: { $nin: currentKeys } }).catch(() => {});
            }
          }
          await syncCollection(CustomRoleModel, data.custom_roles);
        }
      })());
    }
    if (Array.isArray(data.notifications)) {
      tasks.push((async () => {
        if (data.notifications.length === 0) {
          if (canDiffDelete('notifications')) await NotificationModel.deleteMany({});
        } else {
          if (canDiffDelete('notifications')) {
            const currentIds = data.notifications.map((n: any) => String(n.id || n._id)).filter(Boolean);
            if (currentIds.length > 0) {
              await NotificationModel.deleteMany({ id: { $nin: currentIds } }).catch(() => {});
            }
          }
          await syncCollection(NotificationModel, data.notifications);
        }
      })());
    }
    if (Array.isArray(data.matching_requests)) {
      tasks.push((async () => {
        if (canDiffDelete('matching_requests')) {
          if (data.matching_requests.length === 0) {
            await MatchingRequestModel.deleteMany({});
          } else {
            const activeReqIds = data.matching_requests.map((r: any) => String(r.requestId || r.id || '')).filter(Boolean);
            const activeCustNums = data.matching_requests.map((r: any) => String(r.customerNumber || r.customer_number || '')).filter(Boolean);
            await MatchingRequestModel.deleteMany({
              $and: [
                { requestId: { $nin: activeReqIds } },
                { id: { $nin: activeReqIds } },
                ...(activeCustNums.length > 0 ? [{ customerNumber: { $nin: activeCustNums } }] : [])
              ]
            }).catch(() => {});
          }
        }
        await syncCollection(MatchingRequestModel, data.matching_requests);
      })());
    }
    const pvaList = Array.isArray(data.pva_agreements) ? data.pva_agreements : (Array.isArray(data.project_visit_agreements) ? data.project_visit_agreements : null);
    if (Array.isArray(pvaList)) {
      tasks.push((async () => {
        if (pvaList.length === 0) {
          if (canDiffDelete('pva_agreements')) await ProjectVisitAgreementModel.deleteMany({});
        } else {
          await syncCollection(ProjectVisitAgreementModel, pvaList);
          if (canDiffDelete('pva_agreements')) {
            const activePvaIds = pvaList.map((p: any) => String(p.projectVisitAgreementId || p.id || '')).filter(Boolean);
            const activeIds = pvaList.map((p: any) => String(p.id || p.projectVisitAgreementId || '')).filter(Boolean);
            await ProjectVisitAgreementModel.deleteMany({
              $and: [
                { projectVisitAgreementId: { $nin: activePvaIds } },
                { id: { $nin: activeIds } }
              ]
            }).catch(() => {});
          }
        }
      })());
    }
    if (Array.isArray(data.sourcing_requests)) {
      tasks.push((async () => {
        if (canDiffDelete('sourcing_requests')) {
          if (data.sourcing_requests.length === 0) {
            await SourcingRequestModel.deleteMany({});
          } else {
            const activeSrcIds = data.sourcing_requests.map((s: any) => String(s.id || s.sourcing_id || '')).filter(Boolean);
            if (activeSrcIds.length > 0) {
              await SourcingRequestModel.deleteMany({ id: { $nin: activeSrcIds } }).catch(() => {});
            }
          }
        }
        await syncCollection(SourcingRequestModel, data.sourcing_requests);
      })());
    }
    if (Array.isArray(data.visit_feedbacks)) {
      tasks.push((async () => {
        if (canDiffDelete('visit_feedbacks')) {
          if (data.visit_feedbacks.length === 0) {
            await VisitFeedbackModel.deleteMany({});
          } else {
            const activeFbIds = data.visit_feedbacks.map((fb: any) => String(fb.id || fb.visitId || '')).filter(Boolean);
            if (activeFbIds.length > 0) {
              await VisitFeedbackModel.deleteMany({ id: { $nin: activeFbIds } }).catch(() => {});
            }
          }
        }
        await syncCollection(VisitFeedbackModel, data.visit_feedbacks);
      })());
    }
    if (Array.isArray(data.developers)) {
      tasks.push((async () => {
        if (allowDiffDeletes && Array.isArray(data.recycled_items)) {
          const recycledDevIds = data.recycled_items
            .filter((r: any) => r && (r.category === 'Developer' || r.type === 'Developer'))
            .map((r: any) => String(r.id || r.originalData?.id || ''))
            .filter(Boolean);
          if (recycledDevIds.length > 0) {
            await DeveloperModel.deleteMany({ id: { $in: recycledDevIds } }).catch(() => {});
          }
        }
        await syncCollection(DeveloperModel, data.developers);
      })());
    }
    if (Array.isArray(data.verified_dev_projects)) {
      tasks.push((async () => {
        if (data.verified_dev_projects.length === 0) {
          if (canDiffDelete('verified_dev_projects')) await VerifiedDevProjectModel.deleteMany({}).catch(() => {});
        } else {
          if (canDiffDelete('verified_dev_projects')) {
            const currentKeys = data.verified_dev_projects
              .map((v: any) => v.key ? String(v.key) : `${String(v.developer || '').toLowerCase().trim()}:::${String(v.project || '').toLowerCase().trim()}`)
              .filter(Boolean);
            if (currentKeys.length > 0) {
              await VerifiedDevProjectModel.deleteMany({ key: { $nin: currentKeys } }).catch(() => {});
            }
          }
          await syncCollection(VerifiedDevProjectModel, data.verified_dev_projects);
        }
      })());
    }
    if (Array.isArray(data.rating_invites)) {
      tasks.push(syncCollection(RatingInviteModel, data.rating_invites));
    }
    if (Array.isArray(data.audit_logs) && data.audit_logs.length > 0) {
      tasks.push(syncCollection(AuditLogModel, data.audit_logs));
    }
    if (Array.isArray(data.files)) {
      tasks.push((async () => {
        if (data.files.length === 0) {
          if (canDiffDelete('files')) await FileModel.deleteMany({});
        } else {
          if (canDiffDelete('files')) {
            const currentIds = data.files.map((f: any) => String(f.id || f._id)).filter(Boolean);
            await FileModel.deleteMany({ id: { $nin: currentIds } });
          }
          await syncCollection(FileModel, data.files);
        }
      })());
    }

    if (tasks.length > 0) {
      const results = await Promise.allSettled(tasks);
      results.forEach((r) => {
        if (r.status === 'rejected') {
          console.warn('MongoDB Parallel Sync Task Warning:', r.reason?.message || r.reason);
        }
      });
    }

    if (data._skipCounters !== true) {
      await syncCountersFromData(data);
    }

    const syncedKeys = Object.keys(data || {}).filter(k => !k.startsWith('_') && Array.isArray(data[k]));
    console.log(`⚡ MongoDB Atlas Parallel Sync Complete (${syncedKeys.length > 0 ? syncedKeys.join(', ') : 'records'})`);
  } catch (e: any) {
    console.error('MongoDB Live Sync Error:', e.message);
  }
}

// Ensure explicit MongoDB collections exist even before first document insert
export async function ensureMongoCollections() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    await Promise.all([
      SourcingRequestModel.createCollection().catch(() => {}),
      VisitFeedbackModel.createCollection().catch(() => {}),
      CounterModel.createCollection().catch(() => {})
    ]);
  } catch (e) {}
}

// Load existing data from MongoDB Atlas into memory store
export async function loadDataFromMongoDB() {
  if (mongoose.connection.readyState !== 1) {
    return null;
  }

  try {
    const [
      mongoUsers,
      mongoProperties,
      mongoCustomers,
      mongoLeads,
      mongoBookings,
      mongoInvoices,
      mongoAgreements,
      mongoSiteVisits,
      mongoBrokerage,
      mongoFollowups,
      mongoTeams,
      mongoBranches,
      mongoCostSheets,
      mongoMatchingRequests,
      mongoPvaAgreements,
      mongoSourcingRequests,
      mongoVisitFeedbacks,
      mongoDevelopers,
      mongoRatingInvites,
      mongoRecycledItems,
      mongoFiles,
      mongoAgencyBankDetails,
      mongoCostSheetShares,
      mongoPropertyUnits,
      mongoParkingStocks,
      mongoRolePermissions,
      mongoCustomRoles,
      mongoNotifications,
      mongoVerifiedDevProjects,
      mongoAuditLogs
    ] = await Promise.all([
      UserModel.find({}).lean(),
      PropertyModel.find({}).lean(),
      CustomerModel.find({}).lean(),
      LeadModel.find({}).lean(),
      BookingModel.find({}).lean(),
      InvoiceModel.find({}).lean(),
      AgreementModel.find({}).lean(),
      SiteVisitModel.find({}).lean(),
      BrokerageModel.find({}).lean(),
      FollowupModel.find({}).lean(),
      TeamModel.find({}).lean(),
      BranchModel.find({}).lean(),
      CostSheetModel.find({}).lean(),
      MatchingRequestModel.find({}).lean(),
      ProjectVisitAgreementModel.find({}).lean(),
      SourcingRequestModel.find({}).lean(),
      VisitFeedbackModel.find({}).lean(),
      DeveloperModel.find({}).lean(),
      RatingInviteModel.find({}).lean(),
      RecycleBinModel.find({}).lean(),
      FileModel.find({}).lean(),
      AgencyBankDetailModel.find({}).lean(),
      CostSheetShareModel.find({}).lean(),
      PropertyUnitModel.find({}).lean(),
      ParkingStockModel.find({}).lean(),
      RolePermissionModel.find({}).lean(),
      CustomRoleModel.find({}).lean(),
      NotificationModel.find({}).lean(),
      VerifiedDevProjectModel.find({}).lean(),
      AuditLogModel.find({}).sort({ timestamp: -1 }).limit(500).lean()
    ]);

    console.log(`📥 Loaded existing data from MongoDB Atlas: ${mongoUsers.length} users, ${mongoTeams.length} teams, ${mongoBranches.length} branches, ${mongoProperties.length} properties, ${mongoCustomers.length} customers, ${mongoDevelopers.length} developers, ${mongoRatingInvites.length} rating invites`);

    // Dynamic validator to identify corrupted or explicitly flagged test records without hardcoded names
    const isTestRecord = (rec: any) => {
      if (!rec || typeof rec !== 'object') return true;
      // Dynamically flag records explicitly marked as test or demo
      if (rec.is_test === true || rec.is_demo === true || rec.is_dummy === true || rec.test_record === true) {
        return true;
      }
      const name = (rec.name || rec.full_name || rec.customer_name || '').toString().trim();
      const mob = (rec.mobile || rec.phone || '').toString().trim();
      const num = (rec.customer_number || rec.lead_number || rec.id || rec.customer_id || '').toString().trim();
      // Corrupt or blank records lacking any name, phone, or identification
      if (!name && !mob && !num) return true;
      return false;
    };

    const recycledLeadIds = new Set<string>();
    (mongoRecycledItems || []).forEach((r: any) => {
      const cat = String(r?.category || r?.type || '').toLowerCase();
      if (cat.includes('lead')) {
        [r.id, r.lead_number, r.originalData?.id, r.originalData?.lead_number]
          .map((v: any) => String(v || '').trim().toLowerCase())
          .filter(Boolean)
          .forEach((v: string) => recycledLeadIds.add(v));
      }
    });

    const sanitizedCustomers = mongoCustomers.filter(c => !isTestRecord(c));
    const sanitizedLeads = mongoLeads
      .filter(l => {
        if (isTestRecord(l)) return false;
        const lid = String(l.id || '').trim().toLowerCase();
        const lnum = String(l.lead_number || '').trim().toLowerCase();
        if (lid && recycledLeadIds.has(lid)) return false;
        if (lnum && recycledLeadIds.has(lnum)) return false;
        return true;
      })
      .sort((a: any, b: any) => {
        const ta = new Date(a?.updated_at || a?.created_at || 0).getTime() || 0;
        const tb = new Date(b?.updated_at || b?.created_at || 0).getTime() || 0;
        return tb - ta;
      });

    // Exclude any properties that have been moved to the recycle bin
    const recycledPropCodes = new Set<string>();
    (mongoRecycledItems || []).forEach((r: any) => {
      if (r.id) recycledPropCodes.add(String(r.id).toLowerCase().trim());
      const orig = r.originalData || {};
      if (orig.property_code) recycledPropCodes.add(String(orig.property_code).toLowerCase().trim());
      if (orig.code) recycledPropCodes.add(String(orig.code).toLowerCase().trim());
      if (orig.id) recycledPropCodes.add(String(orig.id).toLowerCase().trim());
      if (r.property_code) recycledPropCodes.add(String(r.property_code).toLowerCase().trim());
      if (r.code) recycledPropCodes.add(String(r.code).toLowerCase().trim());
    });

    const activeMongoProperties = mongoProperties
      .filter((p: any) => {
        const pCode = String(p.property_code || p.code || '').toLowerCase().trim();
        const pId = String(p.id || p._id || '').toLowerCase().trim();
        if (pCode && recycledPropCodes.has(pCode)) return false;
        if (pId && recycledPropCodes.has(pId)) return false;
        return true;
      })
      .map((p: any) => {
        const resolved = resolvePropertyLocation(p);
        const cleanFullAddress = String(resolved.full_address || '')
          .replace(/,\s*Greater Kolkata\b/gi, '')
          .replace(/^Greater Kolkata,\s*/gi, '')
          .trim();
        const cleanLocality = !isGenericLocation(resolved.locality)
          ? resolved.locality
          : (cleanFullAddress.split(',')[0]?.trim() || resolved.locality);
        return {
          ...p,
          locality: cleanLocality,
          full_address: cleanFullAddress || cleanLocality,
          address: !isGenericLocation(p.address)
            ? String(p.address).replace(/,\s*Greater Kolkata\b/gi, '').trim()
            : (cleanFullAddress || cleanLocality),
          city: resolved.city,
          resolvedSearchText: resolved.searchText
        };
      });

    // Clean up soft-deleted properties from PropertyModel collection if they are in recycle bin
    if (recycledPropCodes.size > 0) {
      const codesArr = Array.from(recycledPropCodes);
      PropertyModel.deleteMany({
        $or: [
          { property_code: { $in: codesArr.map(c => new RegExp(`^${c}$`, 'i')) } },
          { id: { $in: codesArr.map(c => new RegExp(`^${c}$`, 'i')) } }
        ]
      }).catch(() => {});
    }

    const globalParkingDoc = (mongoParkingStocks || []).find((p: any) => p.id === 'GLOBAL_PARKING_CONFIG');
    const projectParkingDoc = (mongoParkingStocks || []).find((p: any) => p.id === 'PROJECT_PARKING_MAP');

    const loadedPayload = {
      users: mongoUsers,
      properties: activeMongoProperties,
      customers: sanitizedCustomers,
      leads: sanitizedLeads,
      bookings: mongoBookings,
      invoices: mongoInvoices,
      agreements: mongoAgreements,
      site_visits: mongoSiteVisits,
      brokerage_records: mongoBrokerage,
      followups: mongoFollowups,
      teams: mongoTeams,
      branches: mongoBranches,
      cost_sheets: mongoCostSheets,
      cost_sheet_shares: mongoCostSheetShares,
      property_units: mongoPropertyUnits,
      parking_stock_config: globalParkingDoc?.config || null,
      project_parking_stock: projectParkingDoc?.map || null,
      role_permissions: mongoRolePermissions,
      custom_roles: mongoCustomRoles,
      notifications: mongoNotifications,
      matching_requests: mongoMatchingRequests,
      pva_agreements: mongoPvaAgreements,
      sourcing_requests: mongoSourcingRequests,
      visit_feedbacks: mongoVisitFeedbacks,
      developers: mongoDevelopers,
      verified_dev_projects: mongoVerifiedDevProjects,
      rating_invites: mongoRatingInvites,
      audit_logs: mongoAuditLogs,
      recycled_items: mongoRecycledItems,
      files: mongoFiles,
      agency_bank_details: mongoAgencyBankDetails || [],
      bank_details: mongoAgencyBankDetails || []
    };

    const counters = await getCountersSnapshot(loadedPayload);

    return {
      ...loadedPayload,
      counters
    };
  } catch (e: any) {
    console.warn('MongoDB Data Loading Warning:', e.message);
    return null;
  }
}
